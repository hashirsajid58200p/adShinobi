import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Filter, FilterConverter, type DeclarativeRule } from '@adguard/dnr-converter';

const ROOT = resolve(process.cwd());
const RAW_DIR = resolve(ROOT, 'filters', 'raw');
const RULES_DIR = resolve(ROOT, 'public', 'rules');
const COSMETICS_DIR = resolve(ROOT, 'public', 'cosmetics');
const GENERATED_DIR = resolve(ROOT, 'src', 'generated');

const UPSTREAM_LISTS = [
  {
    name: 'easylist',
    file: 'easylist.txt',
    url: 'https://easylist.to/easylist/easylist.txt',
  },
  {
    name: 'easyprivacy',
    file: 'easyprivacy.txt',
    url: 'https://easylist.to/easylist/easyprivacy.txt',
  },
  {
    name: 'pgl-adservers',
    file: 'pgl-adservers.txt',
    url: 'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=1&mimetype=plaintext',
  },
  {
    name: 'ublock-filters',
    file: 'ublock-filters.txt',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters.txt',
  },
  {
    name: 'ublock-privacy',
    file: 'ublock-privacy.txt',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/privacy.txt',
  },
  {
    name: 'ublock-badware',
    file: 'ublock-badware.txt',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt',
  },
  {
    name: 'ublock-quick-fixes',
    file: 'ublock-quick-fixes.txt',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/quick-fixes.txt',
  },
] as const;

// Consent management platforms & critical auth/payment domains we never want blocked by network rules
const PROTECTED_DOMAINS = [
  'didomi.io',
  'sdk.privacy-center.org',
  'osano.com',
  'cmp.osano.com',
  'termly.io',
  'app.termly.io',
  'onetrust.com',
  'cdn.cookielaw.org',
  'optanon.blob.core.windows.net',
  'cookiebot.com',
  'consent.cookiebot.com',
  'trustarc.com',
  'consent.trustarc.com',
  'usercentrics.eu',
  'iubenda.com',
  'stripe.com',
  'checkout.stripe.com',
  'js.stripe.com',
  'paypal.com',
  'chase.com',
  'accounts.google.com',
  'github.com',
];

// Reviewed safe scriptlet aliases mapped to @adguard/scriptlets canonical names
const REVIEWED_SCRIPTLET_MAP: Record<string, string> = {
  'set': 'set-constant',
  'set-constant': 'set-constant',
  'aopr': 'abort-on-property-read',
  'abort-on-property-read': 'abort-on-property-read',
  'aopw': 'abort-on-property-write',
  'abort-on-property-write': 'abort-on-property-write',
  'acis': 'abort-current-inline-script',
  'abort-current-inline-script': 'abort-current-inline-script',
  'nostif': 'prevent-setTimeout',
  'no-setTimeout-if': 'prevent-setTimeout',
  'prevent-setTimeout': 'prevent-setTimeout',
  'nosiif': 'prevent-setInterval',
  'no-setInterval-if': 'prevent-setInterval',
  'prevent-setInterval': 'prevent-setInterval',
  'nowoif': 'prevent-window-open',
  'no-window-open-if': 'prevent-window-open',
  'prevent-window-open': 'prevent-window-open',
  'json-prune': 'json-prune',
  'noeval': 'noeval',
  'noeval-if': 'prevent-eval-if',
  'prevent-eval-if': 'prevent-eval-if',
};

const EXTENDED_CSS_PATTERN =
  /(?::has\(|:has-text\(|:matches-|:upward\(|:xpath\(|:style\(|:remove\(|:nth-ancestor\(|:-abp-|\+js\(|#@#|\$|\^\^|##\^)/i;

const VALID_DOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

async function fetchList(url: string): Promise<string> {
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'AdShinobi-FilterBuilder/1.0 (+https://github.com/hashirsajid58200p/adShinobi)' },
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${resp.status}`);
  }
  return resp.text();
}

function isProtectedRule(rule: DeclarativeRule): boolean {
  const uf = (rule.condition.urlFilter ?? '').toLowerCase();
  const rf = (rule.condition.regexFilter ?? '').toLowerCase();
  const reqDomains = (rule.condition.requestDomains ?? []).map((d) => d.toLowerCase());

  // Never block protected CMP/auth/checkout domains
  for (const pd of PROTECTED_DOMAINS) {
    if (
      uf.includes(pd) ||
      rf.includes(pd) ||
      reqDomains.some((d) => d === pd || d.endsWith(`.${pd}`))
    ) {
      // Allow exception rules (`allow`), only drop blocking/redirecting rules on protected domains
      if (rule.action.type !== 'allow' && rule.action.type !== 'allowAllRequests') {
        return true;
      }
    }
  }
  return false;
}

function sanitizeDnrRules(
  rules: DeclarativeRule[],
  idOffset: number,
  maxRegex: number,
): DeclarativeRule[] {
  const out: DeclarativeRule[] = [];
  let regexCount = 0;
  let nextId = idOffset;

  for (const rule of rules) {
    if (isProtectedRule(rule)) continue;

    // Only keep actions supported reliably across Chrome, Edge & Firefox MV3
    if (rule.action.type !== 'block' && rule.action.type !== 'allow' && rule.action.type !== 'redirect') {
      continue;
    }

    // Drop redirect rules pointing to missing local resources
    if (rule.action.type === 'redirect') {
      const extPath = rule.action.redirect?.extensionPath;
      if (!extPath || !existsSync(resolve(ROOT, 'public', extPath.replace(/^\/+/, '')))) {
        continue;
      }
    }

    // Ensure urlFilter is pure ASCII (Chrome rejects non-ASCII urlFilters)
    if (rule.condition.urlFilter && /[^\x20-\x7E]/.test(rule.condition.urlFilter)) {
      continue;
    }

    // Cap regex rules cleanly within Chrome/Firefox 1,000 global limit
    if (rule.condition.regexFilter) {
      if (/[^\x20-\x7E]/.test(rule.condition.regexFilter)) continue;
      if (regexCount >= maxRegex) continue;
      regexCount++;
    }

    // Strip main_frame from generic ad/tracker lists so users are never locked out of a page they navigated to
    const rTypes = rule.condition.resourceTypes;
    if (
      rule.action.type === 'block' &&
      Array.isArray(rTypes) &&
      rTypes.includes('main_frame' as never) &&
      rTypes.length === 1
    ) {
      continue;
    }

    out.push({
      ...rule,
      id: nextId++,
    });
  }

  return out;
}

function extractDomainCosmetics(rawTexts: string[]): Record<string, string[]> {
  const domainSelectors = new Map<string, Set<string>>();
  const domainExceptions = new Map<string, Set<string>>();

  for (const text of rawTexts) {
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('!') || line.startsWith('[')) continue;

      const isException = line.includes('#@#');
      const sep = isException ? '#@#' : '##';
      const idx = line.indexOf(sep);
      if (idx <= 0) continue; // Only domain-scoped rules (idx === 0 are generic rules)

      const domainsPart = line.slice(0, idx).trim();
      const selector = line.slice(idx + sep.length).trim();
      if (!selector || selector.length > 220) continue;
      if (EXTENDED_CSS_PATTERN.test(selector)) continue;
      if (selector.includes('{') || selector.includes('}') || selector.includes('@import')) continue;

      const domains = domainsPart.split(',').map((d) => d.trim().toLowerCase());
      // Skip negated-only domain lists
      const positiveDomains = domains.filter((d) => !d.startsWith('~') && VALID_DOMAIN_RE.test(d));
      if (positiveDomains.length === 0 || positiveDomains.length > 12) continue;

      const targetMap = isException ? domainExceptions : domainSelectors;
      for (const d of positiveDomains) {
        let set = targetMap.get(d);
        if (!set) {
          set = new Set<string>();
          targetMap.set(d, set);
        }
        set.add(selector);
      }
    }
  }

  const result: Record<string, string[]> = {};
  for (const [domain, selectors] of domainSelectors) {
    const exc = domainExceptions.get(domain);
    const filtered = Array.from(selectors).filter((s) => !exc?.has(s));
    if (filtered.length > 0) {
      result[domain] = filtered.slice(0, 80);
    }
  }

  // Deterministic sorted output for clean git diffs
  const sorted: Record<string, string[]> = {};
  for (const key of Object.keys(result).sort()) {
    sorted[key] = result[key]!;
  }
  return sorted;
}

function parseScriptletArgs(rawArgs: string): string[] {
  const args: string[] = [];
  let current = '';
  let quote: string | null = null;
  let escape = false;

  for (let i = 0; i < rawArgs.length; i++) {
    const ch = rawArgs[i]!;
    if (escape) {
      current += ch;
      escape = false;
      continue;
    }
    if (ch === '\\') {
      escape = true;
      continue;
    }
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ',') {
      args.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0 || args.length > 0) {
    args.push(current.trim());
  }
  return args;
}

export type CompiledScriptletTuple = [string, ...string[]];

function extractDomainScriptlets(rawTexts: string[]): Record<string, CompiledScriptletTuple[]> {
  const byDomain = new Map<string, Map<string, CompiledScriptletTuple>>();

  for (const text of rawTexts) {
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('!') || line.includes('#@#')) continue;

      const idx = line.indexOf('##+js(');
      if (idx <= 0 || !line.endsWith(')')) continue;

      const domainsPart = line.slice(0, idx).trim();
      const body = line.slice(idx + 6, -1).trim();
      const parts = parseScriptletArgs(body);
      const rawName = (parts[0] ?? '').replace(/\.js$/i, '').trim();
      const canonical = REVIEWED_SCRIPTLET_MAP[rawName];
      if (!canonical) continue;

      const args = parts.slice(1).filter((a) => a.length <= 160);
      if (args.length > 4) continue;

      const positiveDomains = domainsPart
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter((d) => !d.startsWith('~') && VALID_DOMAIN_RE.test(d));
      if (positiveDomains.length === 0 || positiveDomains.length > 10) continue;

      const tuple: CompiledScriptletTuple = [canonical, ...args];
      const dedupeKey = JSON.stringify(tuple);

      for (const domain of positiveDomains) {
        if (PROTECTED_DOMAINS.some((pd) => domain === pd || domain.endsWith(`.${pd}`))) continue;
        let map = byDomain.get(domain);
        if (!map) {
          map = new Map();
          byDomain.set(domain, map);
        }
        if (map.size < 12) {
          map.set(dedupeKey, tuple);
        }
      }
    }
  }

  const sorted: Record<string, CompiledScriptletTuple[]> = {};
  for (const domain of Array.from(byDomain.keys()).sort()) {
    sorted[domain] = Array.from(byDomain.get(domain)!.values());
  }
  return sorted;
}

async function compileRuleset(
  converter: FilterConverter,
  filterId: number,
  rawText: string,
  maxRules: number,
  maxRegex: number,
  idOffset: number,
): Promise<DeclarativeRule[]> {
  const [res] = await converter.convert([new Filter(filterId, rawText)], {
    maxNumberOfRules: maxRules,
    maxNumberOfRegexpRules: maxRegex,
    resourcesPath: '/noop',
  });
  const rawRules = res?.ruleset.getDeclarativeRules() ?? [];
  return sanitizeDnrRules(rawRules, idOffset, maxRegex);
}

async function main() {
  const refresh = process.argv.includes('--refresh');
  mkdirSync(RAW_DIR, { recursive: true });
  mkdirSync(RULES_DIR, { recursive: true });
  mkdirSync(COSMETICS_DIR, { recursive: true });
  mkdirSync(GENERATED_DIR, { recursive: true });

  const texts: Record<string, string> = {};
  for (const src of UPSTREAM_LISTS) {
    const localPath = resolve(RAW_DIR, src.file);
    if (refresh || !existsSync(localPath)) {
      console.log(`Fetching ${src.name} from ${src.url} ...`);
      const content = await fetchList(src.url);
      writeFileSync(localPath, content, 'utf-8');
      texts[src.name] = content;
    } else {
      texts[src.name] = readFileSync(localPath, 'utf-8');
    }
  }

  const converter = new FilterConverter();

  // Compile 3 maintained upstream rulesets (keeping total regex rules safely under 1,000 across all 5 rulesets!)
  console.log('Compiling EasyList -> public/rules/easylist.json ...');
  const easylistRules = await compileRuleset(
    converter,
    1,
    texts.easylist!,
    45_000,
    350,
    10_000,
  );
  writeFileSync(resolve(RULES_DIR, 'easylist.json'), JSON.stringify(easylistRules), 'utf-8');

  console.log('Compiling EasyPrivacy -> public/rules/easyprivacy.json ...');
  const easyprivacyRules = await compileRuleset(
    converter,
    2,
    texts.easyprivacy!,
    45_000,
    300,
    100_000,
  );
  writeFileSync(resolve(RULES_DIR, 'easyprivacy.json'), JSON.stringify(easyprivacyRules), 'utf-8');

  console.log('Compiling uBlock Core + Peter Lowe -> public/rules/ublock-core.json ...');
  const ublockCombined = [
    texts['pgl-adservers']!,
    texts['ublock-filters']!,
    texts['ublock-privacy']!,
    texts['ublock-badware']!,
    texts['ublock-quick-fixes']!,
  ].join('\n');
  const ublockRules = await compileRuleset(
    converter,
    3,
    ublockCombined,
    30_000,
    250,
    200_000,
  );
  writeFileSync(resolve(RULES_DIR, 'ublock-core.json'), JSON.stringify(ublockRules), 'utf-8');

  // Extract per-domain cosmetic CSS rules (injected via chrome.scripting.insertCSS per domain)
  console.log('Extracting per-domain cosmetic CSS -> public/cosmetics/domain-cosmetics.json ...');
  const domainCosmetics = extractDomainCosmetics([
    texts.easylist!,
    texts['ublock-filters']!,
    texts['ublock-quick-fixes']!,
  ]);
  writeFileSync(
    resolve(COSMETICS_DIR, 'domain-cosmetics.json'),
    JSON.stringify(domainCosmetics),
    'utf-8',
  );

  // Extract reviewed domain-targeted scriptlets (run via @adguard/scriptlets ONLY on matching domains)
  console.log('Extracting reviewed per-domain scriptlets -> src/generated/domainScriptlets.ts ...');
  const domainScriptlets = extractDomainScriptlets([
    texts['ublock-filters']!,
    texts['ublock-quick-fixes']!,
  ]);
  const scriptletModule = `// Auto-generated by scripts/build-filters.ts — DO NOT EDIT MANUALLY.
// Contains only reviewed @adguard/scriptlets rules scoped to specific domains.
export type DomainScriptletEntry = readonly [string, ...string[]];

export const DOMAIN_SCRIPTLETS: Record<string, readonly DomainScriptletEntry[]> = ${JSON.stringify(
    domainScriptlets,
  )};
`;
  writeFileSync(resolve(GENERATED_DIR, 'domainScriptlets.ts'), scriptletModule, 'utf-8');

  const regexCounts = {
    easylist: easylistRules.filter((r) => Boolean(r.condition.regexFilter)).length,
    easyprivacy: easyprivacyRules.filter((r) => Boolean(r.condition.regexFilter)).length,
    ublockCore: ublockRules.filter((r) => Boolean(r.condition.regexFilter)).length,
  };

  console.log('\n=== Filter Compilation Summary ===');
  console.log(`EasyList DNR rules:     ${easylistRules.length} (regex: ${regexCounts.easylist})`);
  console.log(`EasyPrivacy DNR rules:  ${easyprivacyRules.length} (regex: ${regexCounts.easyprivacy})`);
  console.log(`uBlock Core DNR rules:  ${ublockRules.length} (regex: ${regexCounts.ublockCore})`);
  console.log(`Domain cosmetic maps:   ${Object.keys(domainCosmetics).length} domains`);
  console.log(`Domain scriptlet maps:  ${Object.keys(domainScriptlets).length} domains`);
}

main().catch((err) => {
  console.error('[build-filters] FAILED:', err);
  process.exit(1);
});
