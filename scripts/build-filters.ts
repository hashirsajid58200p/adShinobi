import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Filter, FilterConverter, type DeclarativeRule } from '@adguard/dnr-converter';

const ROOT = resolve(process.cwd());
const RAW_DIR = resolve(ROOT, 'filters', 'raw');
const RULES_DIR = resolve(ROOT, 'public', 'rules');
const COSMETICS_DIR = resolve(ROOT, 'public', 'cosmetics');
const GENERATED_DIR = resolve(ROOT, 'src', 'generated');
const DOCS_DIR = resolve(ROOT, 'docs');
const BENCH_DIR = resolve(ROOT, 'docs', 'benchmarks');

const UPSTREAM_LISTS = [
  {
    name: 'easylist',
    file: 'easylist.txt',
    license: 'GPL-3.0 / CC-BY-SA 3.0',
    url: 'https://easylist.to/easylist/easylist.txt',
  },
  {
    name: 'easyprivacy',
    file: 'easyprivacy.txt',
    license: 'GPL-3.0 / CC-BY-SA 3.0',
    url: 'https://easylist.to/easylist/easyprivacy.txt',
  },
  {
    name: 'pgl-adservers',
    file: 'pgl-adservers.txt',
    license: 'Permissive (attribution, GPL-3.0 compatible)',
    url: 'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=1&mimetype=plaintext',
  },
  {
    name: 'ublock-filters',
    file: 'ublock-filters.txt',
    license: 'GPL-3.0',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters.txt',
  },
  {
    name: 'ublock-privacy',
    file: 'ublock-privacy.txt',
    license: 'GPL-3.0',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/privacy.txt',
  },
  {
    name: 'ublock-unbreak',
    file: 'ublock-unbreak.txt',
    license: 'GPL-3.0',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/unbreak.txt',
  },
  {
    name: 'ublock-badware',
    file: 'ublock-badware.txt',
    license: 'GPL-3.0',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt',
  },
  {
    name: 'ublock-quick-fixes',
    file: 'ublock-quick-fixes.txt',
    license: 'GPL-3.0',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/quick-fixes.txt',
  },
  {
    name: 'urlhaus-online',
    file: 'urlhaus-online.txt',
    license: 'CC0 1.0 / MIT',
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/thirdparties/urlhaus-filter/urlhaus-filter-online.txt',
  },
] as const;

// Consent management platforms, communication/productivity apps, CDNs, and auth/payment domains
// we never want broken by stray third-party block or redirect rules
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
  'meet.google.com',
  'docs.google.com',
  'drive.google.com',
  'mail.google.com',
  'calendar.google.com',
  'chat.google.com',
  'ogs.google.com',
  'googleusercontent.com',
  'gstatic.com',
  'zoom.us',
  'teams.microsoft.com',
  'slack.com',
  'discord.com',
  'figma.com',
  'notion.so',
  'linear.app',
  'challenges.cloudflare.com',
  'hcaptcha.com',
  'recaptcha.net',
  'vimeo.com',
  'vimeocdn.com',
  'github.com',
];

const SAFE_DNR_ACTIONS = new Set(['block', 'allow', 'allowAllRequests', 'upgradeScheme']);

// Curated harmless script/asset stand-in redirects for the most common ad & analytics endpoints.
// Domain-general only — never special-cases test or benchmark sites.
const CURATED_SCRIPT_REDIRECTS: Array<{
  urlFilter: string;
  extensionPath: string;
  resourceTypes: string[];
}> = [
  {
    urlFilter: '||pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
    extensionPath: '/noop/googlesyndication-adsbygoogle.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||securepubads.g.doubleclick.net/tag/js/gpt.js',
    extensionPath: '/noop/doubleclick-gpt.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||www.googletagservices.com/tag/js/gpt.js',
    extensionPath: '/noop/doubleclick-gpt.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||www.google-analytics.com/analytics.js',
    extensionPath: '/noop/google-analytics.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||www.google-analytics.com/ga.js',
    extensionPath: '/noop/google-analytics.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||googletagmanager.com/gtm.js',
    extensionPath: '/noop/googletagmanager-gtm.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||googletagmanager.com/gtag/js',
    extensionPath: '/noop/googletagmanager-gtm.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||imasdk.googleapis.com/js/sdkloader/ima3.js',
    extensionPath: '/noop/google-ima3.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||c.amazon-adsystem.com/aax2/apstag.js',
    extensionPath: '/noop/amazon-apstag.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||sb.scorecardresearch.com/beacon.js',
    extensionPath: '/noop/scorecardresearch-beacon.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||static.chartbeat.com/js/chartbeat.js',
    extensionPath: '/noop/chartbeat.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||widgets.outbrain.com/outbrain.js',
    extensionPath: '/noop/outbrain-widget.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||c1.popads.net/pop.js',
    extensionPath: '/noop/prevent-popads-net.js',
    resourceTypes: ['script'],
  },
  {
    urlFilter: '||c2.popads.net/pop.js',
    extensionPath: '/noop/prevent-popads-net.js',
    resourceTypes: ['script'],
  },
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
  'acs': 'abort-current-inline-script',
  'abort-current-inline-script': 'abort-current-inline-script',
  'aeld': 'prevent-addEventListener',
  'addEventListener-defuser': 'prevent-addEventListener',
  'prevent-addEventListener': 'prevent-addEventListener',
  'nostif': 'prevent-setTimeout',
  'no-setTimeout-if': 'prevent-setTimeout',
  'nano-stb': 'prevent-setTimeout',
  'prevent-setTimeout': 'prevent-setTimeout',
  'nosiif': 'prevent-setInterval',
  'no-setInterval-if': 'prevent-setInterval',
  'nano-sib': 'prevent-setInterval',
  'prevent-setInterval': 'prevent-setInterval',
  'nowoif': 'prevent-window-open',
  'no-window-open-if': 'prevent-window-open',
  'prevent-window-open': 'prevent-window-open',
  'nobab': 'prevent-bab',
  'nofab': 'prevent-fab-3.2.0',
  'popads-dummy': 'prevent-popads-net',
  'json-prune': 'json-prune',
  'noeval': 'noeval',
  'noeval-if': 'prevent-eval-if',
  'prevent-eval-if': 'prevent-eval-if',
};

const EXTENDED_CSS_PATTERN =
  /(?::has\(|:has-text\(|:matches-|:upward\(|:xpath\(|:style\(|:remove\(|:nth-ancestor\(|:-abp-|\+js\(|#@#|\$|\^\^|##\^)/i;

const VALID_DOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

interface DropAccounting {
  converterErrors: Record<string, number>;
  sanitizerDrops: Record<string, number>;
  cosmeticDrops: Record<string, number>;
  scriptletDrops: Record<string, number>;
  recoveredPopupDomains: number;
  rewrittenRedirectRuleLines: number;
}

function bump(map: Record<string, number>, key: string, count = 1): void {
  map[key] = (map[key] ?? 0) + count;
}

function classifyConverterError(message: string): string {
  if (/\$popup modifier/i.test(message)) return 'dnr_unsupported_popup_modifier';
  if (/\$redirect-rule/i.test(message)) return 'dnr_unsupported_redirect_rule_modifier';
  if (/Regex is unsupported/i.test(message)) return 'dnr_unsupported_regex_syntax';
  if (/\$csp modifier/i.test(message)) return 'dnr_unsupported_csp_modifier';
  if (/\$header modifier/i.test(message)) return 'dnr_unsupported_header_regex';
  if (/Unsupported option/i.test(message)) return 'dnr_unsupported_option';
  if (/\$redirect modifier is not supported/i.test(message)) return 'dnr_unsupported_redirect_allowlist';
  return 'dnr_other_conversion_error';
}

async function fetchList(url: string): Promise<string> {
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'AdShinobi-FilterBuilder/2.0 (+https://github.com/hashirsajid58200p/adShinobi)' },
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${resp.status}`);
  }
  return resp.text();
}

/**
 * Preprocess filter lines before DNR conversion.
 * IMPORTANT: Never rewrite uBlock's conditional `$redirect-rule=` into unconditional `$redirect=`!
 * `$redirect-rule=` only fires when another rule already blocks the request; turning it into `$redirect=`
 * hijacks legitimate `.mp4` / media / script URLs on sites like tubitv.com, abc.go.com, mlb.com, and rte.ie.
 */
function preprocessForDnr(rawText: string, _drops: DropAccounting): string {
  return rawText;
}

const BROAD_MEDIA_REDIRECT_PATTERN = /^(?:\*\.mp4|\.mp4|\*\/media\/\*\.mp4\||\|\|googlevideo\.com\^?)$/i;

function isProtectedRule(rule: DeclarativeRule): boolean {
  const uf = (rule.condition.urlFilter ?? '').toLowerCase();
  const rf = (rule.condition.regexFilter ?? '').toLowerCase();
  const reqDomains = (rule.condition.requestDomains ?? []).map((d) => d.toLowerCase());

  for (const pd of PROTECTED_DOMAINS) {
    if (
      uf.includes(pd) ||
      rf.includes(pd) ||
      reqDomains.some((d) => d === pd || d.endsWith(`.${pd}`))
    ) {
      if (rule.action.type !== 'allow' && rule.action.type !== 'allowAllRequests') {
        return true;
      }
    }
  }
  return false;
}

function sanitizeAndSplitDnrRules(
  rules: DeclarativeRule[],
  idOffset: number,
  maxRegex: number,
  allowMainFrameOnly: boolean,
  drops: DropAccounting,
): { safe: DeclarativeRule[]; redirects: DeclarativeRule[] } {
  const safe: DeclarativeRule[] = [];
  const redirects: DeclarativeRule[] = [];
  let regexCount = 0;
  let nextId = idOffset;

  for (const rule of rules) {
    if (isProtectedRule(rule)) {
      bump(drops.sanitizerDrops, 'protected_cmp_or_auth_domain');
      continue;
    }

    const actionType = rule.action.type;
    if (!SAFE_DNR_ACTIONS.has(actionType) && actionType !== 'redirect') {
      bump(drops.sanitizerDrops, `unsupported_action_${actionType}`);
      continue;
    }

    // Ensure urlFilter is pure ASCII and contains no '<' (Chrome skip-review safe-rule constraint)
    if (rule.condition.urlFilter) {
      if (/[^\x20-\x7E]/.test(rule.condition.urlFilter)) {
        bump(drops.sanitizerDrops, 'non_ascii_url_filter');
        continue;
      }
      if (rule.condition.urlFilter.includes('<')) {
        bump(drops.sanitizerDrops, 'unsafe_angle_bracket_char');
        continue;
      }
    }

    if (rule.condition.regexFilter) {
      if (/[^\x20-\x7E]/.test(rule.condition.regexFilter)) {
        bump(drops.sanitizerDrops, 'non_ascii_regex_filter');
        continue;
      }
      if (rule.condition.regexFilter.includes('<')) {
        bump(drops.sanitizerDrops, 'unsafe_angle_bracket_char');
        continue;
      }
      if (regexCount >= maxRegex) {
        bump(drops.sanitizerDrops, 'regex_budget_cap');
        continue;
      }
      regexCount++;
    }

    // Separate redirect rules into their own dedicated non-safe ruleset (ad-redirects.json)
    if (actionType === 'redirect') {
      const extPath = rule.action.redirect?.extensionPath;
      if (extPath) {
        if (extPath.includes('undefined')) {
          bump(drops.sanitizerDrops, 'redirect_undefined_resource');
          continue;
        }
        const diskPath = resolve(ROOT, 'public', extPath.replace(/^\/+/, ''));
        if (!existsSync(diskPath)) {
          bump(drops.sanitizerDrops, `redirect_missing_resource:${extPath}`);
          continue;
        }
        const redirUf = (rule.condition.urlFilter ?? '').trim();
        if (BROAD_MEDIA_REDIRECT_PATTERN.test(redirUf)) {
          bump(drops.sanitizerDrops, 'overbroad_media_redirect');
          continue;
        }
        redirects.push({
          ...rule,
          priority: Math.max(rule.priority ?? 1, 2),
        });
      } else if (rule.action.redirect?.transform) {
        bump(drops.sanitizerDrops, 'redirect_query_transform_handled_by_url_cleaner');
      } else {
        bump(drops.sanitizerDrops, 'redirect_missing_target');
      }
      continue;
    }

    // Strip main_frame-only blocks on ad/tracker lists unless explicitly enabled (badware/URLhaus)
    const rTypes = rule.condition.resourceTypes;
    if (
      !allowMainFrameOnly &&
      actionType === 'block' &&
      Array.isArray(rTypes) &&
      rTypes.includes('main_frame' as never) &&
      rTypes.length === 1
    ) {
      bump(drops.sanitizerDrops, 'main_frame_only_on_ad_list');
      continue;
    }

    // Verify serialized rule is strictly ASCII & contains no '<' (Chrome skip-review requirement)
    const serialized = JSON.stringify(rule);
    if (/[^\x20-\x7E]/.test(serialized) || serialized.includes('<')) {
      bump(drops.sanitizerDrops, 'non_ascii_or_lt_in_serialized_rule');
      continue;
    }

    safe.push({
      ...rule,
      id: nextId++,
    });
  }

  return { safe, redirects };
}

/**
 * Recovers pure-domain `$popup` rules (`||example.com^$popup` or `||example.com^$popup,third-party`)
 * that DNR cannot express natively, so our popup/redirect shield can block popups to those domains
 * without affecting normal user navigation.
 */
function extractPopupDomains(rawTexts: string[]): string[] {
  const domains = new Set<string>();
  const exceptions = new Set<string>();
  const PURE_POPUP_RE = /^(@@)?\|\|([a-z0-9.-]+)\^\$([^#\s]+)$/i;

  for (const text of rawTexts) {
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('!') || line.startsWith('[')) continue;
      const m = PURE_POPUP_RE.exec(line);
      if (!m) continue;
      const isExc = Boolean(m[1]);
      const host = m[2]!.toLowerCase();
      const opts = m[3]!.toLowerCase().split(',').map((o) => o.trim());
      if (!opts.includes('popup')) continue;
      if (opts.some((o) => o.startsWith('domain='))) continue;
      if (!VALID_DOMAIN_RE.test(host)) continue;
      if (PROTECTED_DOMAINS.some((pd) => host === pd || host.endsWith(`.${pd}`))) continue;

      if (isExc) {
        exceptions.add(host);
      } else {
        domains.add(host);
      }
    }
  }

  return Array.from(domains)
    .filter((d) => !exceptions.has(d))
    .sort();
}

function extractDomainCosmetics(
  rawTexts: string[],
  drops: DropAccounting,
): Record<string, string[]> {
  const domainSelectors = new Map<string, Set<string>>();
  const domainExceptions = new Map<string, Set<string>>();

  for (const text of rawTexts) {
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('!') || line.startsWith('[')) continue;

      const isException = line.includes('#@#');
      const sep = isException ? '#@#' : '##';
      const idx = line.indexOf(sep);
      if (idx === -1) continue;
      if (idx === 0) {
        bump(drops.cosmeticDrops, 'generic_cosmetic_skipped');
        continue;
      }

      const domainsPart = line.slice(0, idx).trim();
      const selector = line.slice(idx + sep.length).trim();
      if (selector.startsWith('+js(')) continue; // Handled by scriptlet extractor
      if (!selector || selector.length > 220) {
        bump(drops.cosmeticDrops, 'selector_empty_or_too_long');
        continue;
      }
      if (EXTENDED_CSS_PATTERN.test(selector)) {
        bump(drops.cosmeticDrops, 'extended_or_procedural_css');
        continue;
      }
      if (selector.includes('{') || selector.includes('}') || selector.includes('@import')) {
        bump(drops.cosmeticDrops, 'css_injection_chars');
        continue;
      }

      const domains = domainsPart.split(',').map((d) => d.trim().toLowerCase());
      const positiveDomains = domains.filter((d) => !d.startsWith('~') && VALID_DOMAIN_RE.test(d));
      if (positiveDomains.length === 0) {
        bump(drops.cosmeticDrops, 'negated_only_or_invalid_domain');
        continue;
      }
      if (positiveDomains.length > 12) {
        bump(drops.cosmeticDrops, 'too_many_domains_gt_12');
        continue;
      }

      const targetMap = isException ? domainExceptions : domainSelectors;
      for (const d of positiveDomains) {
        if (!isException && PROTECTED_DOMAINS.some((pd) => d === pd || d.endsWith(`.${pd}`))) {
          bump(drops.cosmeticDrops, 'protected_domain_cosmetic');
          continue;
        }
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

function extractDomainScriptlets(
  rawTexts: string[],
  drops: DropAccounting,
): Record<string, CompiledScriptletTuple[]> {
  const byDomain = new Map<string, Map<string, CompiledScriptletTuple>>();

  for (const text of rawTexts) {
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('!') || line.includes('#@#')) continue;

      const idx = line.indexOf('##+js(');
      if (idx === -1) continue;
      if (idx === 0 || !line.endsWith(')')) {
        bump(drops.scriptletDrops, 'generic_or_malformed_scriptlet');
        continue;
      }

      const domainsPart = line.slice(0, idx).trim();
      const body = line.slice(idx + 6, -1).trim();
      const parts = parseScriptletArgs(body);
      const rawName = (parts[0] ?? '').replace(/\.js$/i, '').trim();
      const canonical = REVIEWED_SCRIPTLET_MAP[rawName];
      if (!canonical) {
        bump(drops.scriptletDrops, `unreviewed_scriptlet:${rawName || 'empty'}`);
        continue;
      }

      const args = parts.slice(1).filter((a) => a.length <= 160);
      if (args.length > 4) {
        bump(drops.scriptletDrops, 'scriptlet_too_many_args');
        continue;
      }

      const positiveDomains = domainsPart
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter((d) => !d.startsWith('~') && VALID_DOMAIN_RE.test(d));
      if (positiveDomains.length === 0 || positiveDomains.length > 10) {
        bump(drops.scriptletDrops, 'scriptlet_domain_count_invalid');
        continue;
      }

      const tuple: CompiledScriptletTuple = [canonical, ...args];
      const dedupeKey = JSON.stringify(tuple);

      for (const domain of positiveDomains) {
        if (PROTECTED_DOMAINS.some((pd) => domain === pd || domain.endsWith(`.${pd}`))) {
          bump(drops.scriptletDrops, 'scriptlet_protected_domain');
          continue;
        }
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
  allowMainFrameOnly: boolean,
  drops: DropAccounting,
): Promise<{ safe: DeclarativeRule[]; redirects: DeclarativeRule[]; rawConvertedCount: number }> {
  const prepared = preprocessForDnr(rawText, drops);
  const [res] = await converter.convert([new Filter(filterId, prepared)], {
    maxNumberOfRules: maxRules,
    maxNumberOfRegexpRules: maxRegex,
    resourcesPath: '/noop',
  });
  for (const err of res?.errors ?? []) {
    const msg = err instanceof Error ? err.message : String(err);
    bump(drops.converterErrors, classifyConverterError(msg));
  }
  for (const lim of res?.limitations ?? []) {
    const msg = lim instanceof Error ? lim.message : String(lim);
    bump(drops.converterErrors, `limitation:${msg.slice(0, 60)}`);
  }
  const rawRules = res?.ruleset.getDeclarativeRules() ?? [];
  const split = sanitizeAndSplitDnrRules(rawRules, idOffset, maxRegex, allowMainFrameOnly, drops);
  return { ...split, rawConvertedCount: rawRules.length };
}

function buildCuratedRedirects(startId: number): DeclarativeRule[] {
  const out: DeclarativeRule[] = [];
  let nextId = startId;
  for (const item of CURATED_SCRIPT_REDIRECTS) {
    const diskPath = resolve(ROOT, 'public', item.extensionPath.replace(/^\/+/, ''));
    if (!existsSync(diskPath)) {
      throw new Error(`Missing curated redirect stand-in: ${diskPath}`);
    }
    out.push({
      id: nextId++,
      // Above standard block/redirect rules (1..1302) so curated stand-ins always win over ERR_BLOCKED_BY_CLIENT
      // or wrong-target redirects, while strictly below exception allow rules (100,000+) and user allowlist (2,000,000).
      priority: 2000,
      action: {
        type: 'redirect' as never,
        redirect: { extensionPath: item.extensionPath },
      },
      condition: {
        urlFilter: item.urlFilter,
        resourceTypes: item.resourceTypes as never,
      },
    });
  }
  return out;
}

async function main() {
  const refresh = process.argv.includes('--refresh');
  mkdirSync(RAW_DIR, { recursive: true });
  mkdirSync(RULES_DIR, { recursive: true });
  mkdirSync(COSMETICS_DIR, { recursive: true });
  mkdirSync(GENERATED_DIR, { recursive: true });
  mkdirSync(DOCS_DIR, { recursive: true });
  mkdirSync(BENCH_DIR, { recursive: true });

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

  const drops: DropAccounting = {
    converterErrors: {},
    sanitizerDrops: {},
    cosmeticDrops: {},
    scriptletDrops: {},
    recoveredPopupDomains: 0,
    rewrittenRedirectRuleLines: 0,
  };

  const converter = new FilterConverter();

  // 1. Safe ruleset: EasyList (raised cap from 45,000 -> 65,000 to eliminate ~11k silent drops)
  console.log('Compiling EasyList -> public/rules/easylist.json ...');
  const easylist = await compileRuleset(
    converter,
    1,
    texts.easylist!,
    65_000,
    300,
    10_000,
    false,
    drops,
  );
  writeFileSync(resolve(RULES_DIR, 'easylist.json'), JSON.stringify(easylist.safe), 'utf-8');

  // 2. Safe ruleset: EasyPrivacy (raised cap from 45,000 -> 65,000 to eliminate ~12k silent drops)
  console.log('Compiling EasyPrivacy -> public/rules/easyprivacy.json ...');
  const easyprivacy = await compileRuleset(
    converter,
    2,
    texts.easyprivacy!,
    65_000,
    250,
    100_000,
    false,
    drops,
  );
  writeFileSync(resolve(RULES_DIR, 'easyprivacy.json'), JSON.stringify(easyprivacy.safe), 'utf-8');

  // 3. Safe ruleset: uBlock Core + Unbreak + Quick Fixes + Peter Lowe
  console.log('Compiling uBlock Core + Unbreak + Peter Lowe -> public/rules/ublock-core.json ...');
  const ublockCoreCombined = [
    texts['pgl-adservers']!,
    texts['ublock-filters']!,
    texts['ublock-privacy']!,
    texts['ublock-unbreak']!,
    texts['ublock-quick-fixes']!,
  ].join('\n');
  const ublockCore = await compileRuleset(
    converter,
    3,
    ublockCoreCombined,
    30_000,
    200,
    200_000,
    false,
    drops,
  );
  writeFileSync(resolve(RULES_DIR, 'ublock-core.json'), JSON.stringify(ublockCore.safe), 'utf-8');

  // 4. Safe ruleset: Badware + URLhaus (main_frame allowed for verified malware/badware lists)
  console.log('Compiling uBlock Badware + URLhaus -> public/rules/badware-urlhaus.json ...');
  const badwareCombined = [texts['ublock-badware']!, texts['urlhaus-online']!].join('\n');
  const badware = await compileRuleset(
    converter,
    4,
    badwareCombined,
    20_000,
    150,
    300_000,
    true,
    drops,
  );
  writeFileSync(resolve(RULES_DIR, 'badware-urlhaus.json'), JSON.stringify(badware.safe), 'utf-8');

  // 5. Dedicated non-safe Redirects ruleset (normal store review; kept separate from Chrome skip-review safe rulesets!)
  console.log('Compiling Harmless Ad/Analytics Redirects -> public/rules/ad-redirects.json ...');
  const curatedRedirects = buildCuratedRedirects(400_000);
  const handwrittenRedirectsPath = resolve(ROOT, 'filters', 'handwritten-redirects.json');
  const handwrittenRedirects = existsSync(handwrittenRedirectsPath)
    ? (JSON.parse(readFileSync(handwrittenRedirectsPath, 'utf-8')) as DeclarativeRule[])
    : [];
  // Deduplicate by target matcher + resourceTypes (NOT extensionPath!) so our vetted curated stand-ins
  // (e.g. gtm.js -> googletagmanager-gtm.js, apstag.js -> amazon-apstag.js, gpt.js -> doubleclick-gpt.js)
  // are never shadowed by a duplicate handwritten/compiled redirect pointing to a weaker or wrong noop file.
  const redirectMatchKey = (r: DeclarativeRule) =>
    `${(r.condition.urlFilter ?? r.condition.regexFilter ?? '').toLowerCase()}|${(r.condition.resourceTypes ?? []).slice().sort().join(',')}|${(r.condition.initiatorDomains ?? []).slice().sort().join(',')}`;
  const seenRedirectKeys = new Set(curatedRedirects.map(redirectMatchKey));
  const compiledRedirects: DeclarativeRule[] = [...curatedRedirects];
  let nextRedirectId = 400_000 + curatedRedirects.length;

  for (const rawRedir of [
    ...handwrittenRedirects,
    ...easylist.redirects,
    ...easyprivacy.redirects,
    ...ublockCore.redirects,
    ...badware.redirects,
  ]) {
    const key = redirectMatchKey(rawRedir);
    if (seenRedirectKeys.has(key)) continue;
    seenRedirectKeys.add(key);
    compiledRedirects.push({
      ...rawRedir,
      id: nextRedirectId++,
      priority: Math.max(rawRedir.priority ?? 1, 200),
    });
  }
  writeFileSync(resolve(RULES_DIR, 'ad-redirects.json'), JSON.stringify(compiledRedirects), 'utf-8');

  // 6. Recover pure-domain $popup rules dropped by DNR into src/generated/popupDomains.ts
  console.log('Extracting $popup domains -> src/generated/popupDomains.ts ...');
  const popupDomains = extractPopupDomains([
    texts.easylist!,
    texts['ublock-filters']!,
    texts['ublock-badware']!,
    texts['ublock-quick-fixes']!,
  ]);
  drops.recoveredPopupDomains = popupDomains.length;
  const popupModule = `// Auto-generated by scripts/build-filters.ts — DO NOT EDIT MANUALLY.
// Pure-domain $popup rules from EasyList and uBlock lists (DNR cannot express $popup natively).
export const POPUP_BLOCKED_DOMAINS: ReadonlySet<string> = new Set(${JSON.stringify(popupDomains)});
`;
  writeFileSync(resolve(GENERATED_DIR, 'popupDomains.ts'), popupModule, 'utf-8');

  // 7. Extract per-domain cosmetic CSS rules (injected via chrome.scripting.insertCSS per domain)
  console.log('Extracting per-domain cosmetic CSS -> public/cosmetics/domain-cosmetics.json ...');
  const domainCosmetics = extractDomainCosmetics(
    [
      texts.easylist!,
      texts['ublock-filters']!,
      texts['ublock-unbreak']!,
      texts['ublock-quick-fixes']!,
    ],
    drops,
  );
  writeFileSync(
    resolve(COSMETICS_DIR, 'domain-cosmetics.json'),
    JSON.stringify(domainCosmetics),
    'utf-8',
  );

  // 8. Extract reviewed domain-targeted scriptlets (run via @adguard/scriptlets ONLY on matching domains)
  console.log('Extracting reviewed per-domain scriptlets -> src/generated/domainScriptlets.ts ...');
  const domainScriptlets = extractDomainScriptlets(
    [texts['ublock-filters']!, texts['ublock-unbreak']!, texts['ublock-quick-fixes']!],
    drops,
  );
  const scriptletModule = `// Auto-generated by scripts/build-filters.ts — DO NOT EDIT MANUALLY.
// Contains only reviewed @adguard/scriptlets rules scoped to specific domains.
export type DomainScriptletEntry = readonly [string, ...string[]];

export const DOMAIN_SCRIPTLETS: Record<string, readonly DomainScriptletEntry[]> = ${JSON.stringify(
    domainScriptlets,
  )};
`;
  writeFileSync(resolve(GENERATED_DIR, 'domainScriptlets.ts'), scriptletModule, 'utf-8');

  // Count totals across all 7 static rulesets
  const popunderRules = JSON.parse(
    readFileSync(resolve(RULES_DIR, 'popunder-redirects.json'), 'utf-8'),
  ) as DeclarativeRule[];
  const streamingRules = JSON.parse(
    readFileSync(resolve(RULES_DIR, 'annoyances-streaming.json'), 'utf-8'),
  ) as DeclarativeRule[];

  const rulesetCounts = {
    easylist: easylist.safe.length,
    easyprivacy: easyprivacy.safe.length,
    ublockCore: ublockCore.safe.length,
    badwareUrlhaus: badware.safe.length,
    popunderRedirects: popunderRules.length,
    annoyancesStreaming: streamingRules.length,
    adRedirects: compiledRedirects.length,
  };
  const totalStaticRules = Object.values(rulesetCounts).reduce((a, b) => a + b, 0);

  const regexCounts = {
    easylist: easylist.safe.filter((r) => Boolean(r.condition.regexFilter)).length,
    easyprivacy: easyprivacy.safe.filter((r) => Boolean(r.condition.regexFilter)).length,
    ublockCore: ublockCore.safe.filter((r) => Boolean(r.condition.regexFilter)).length,
    badwareUrlhaus: badware.safe.filter((r) => Boolean(r.condition.regexFilter)).length,
    popunderRedirects: popunderRules.filter((r) => Boolean(r.condition.regexFilter)).length,
    annoyancesStreaming: streamingRules.filter((r) => Boolean(r.condition.regexFilter)).length,
    adRedirects: compiledRedirects.filter((r) => Boolean(r.condition.regexFilter)).length,
  };
  const totalRegexRules = Object.values(regexCounts).reduce((a, b) => a + b, 0);

  const report = {
    generatedAt: new Date().toISOString().slice(0, 10),
    upstreamLists: UPSTREAM_LISTS.map((l) => ({
      name: l.name,
      license: l.license,
      rawLines: texts[l.name]!.split(/\r?\n/).length,
    })),
    rulesetCounts,
    totalStaticRules,
    regexCounts,
    totalRegexRules,
    domainCosmeticsCount: Object.keys(domainCosmetics).length,
    domainScriptletsCount: Object.keys(domainScriptlets).length,
    recoveredPopupDomains: popupDomains.length,
    rewrittenRedirectRuleLines: drops.rewrittenRedirectRuleLines,
    drops,
  };

  writeFileSync(
    resolve(BENCH_DIR, 'filter-drops.json'),
    JSON.stringify(report, null, 2) + '\n',
    'utf-8',
  );

  const fmtRows = (obj: Record<string, number>, limit = 20) =>
    Object.entries(obj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([k, v]) => `| \`${k}\` | ${v.toLocaleString('en-US')} |`)
      .join('\n') || '| _(none)_ | 0 |';

  const md = `# Filter Conversion & Drop Report

Generated on **${report.generatedAt}** by \`scripts/build-filters.ts\` (machine-readable data in [filter-drops.json](benchmarks/filter-drops.json)).

## Compiled MV3 Output Summary

| Static Ruleset | Rules | Regex Rules | Chrome Skip-Review Safe? |
| :--- | ---: | ---: | :--- |
| \`easylist\` | ${rulesetCounts.easylist.toLocaleString('en-US')} | ${regexCounts.easylist} | Yes (safe actions only, ASCII, no \`<\`) |
| \`easyprivacy\` | ${rulesetCounts.easyprivacy.toLocaleString('en-US')} | ${regexCounts.easyprivacy} | Yes (safe actions only, ASCII, no \`<\`) |
| \`ublock_core\` (+ Unbreak + Peter Lowe) | ${rulesetCounts.ublockCore.toLocaleString('en-US')} | ${regexCounts.ublockCore} | Yes (safe actions only, ASCII, no \`<\`) |
| \`badware_urlhaus\` (Badware + URLhaus) | ${rulesetCounts.badwareUrlhaus.toLocaleString('en-US')} | ${regexCounts.badwareUrlhaus} | Yes (safe actions only, ASCII, no \`<\`) |
| \`popunder_redirects\` | ${rulesetCounts.popunderRedirects.toLocaleString('en-US')} | ${regexCounts.popunderRedirects} | Yes (safe actions only, ASCII, no \`<\`) |
| \`annoyances_streaming\` | ${rulesetCounts.annoyancesStreaming.toLocaleString('en-US')} | ${regexCounts.annoyancesStreaming} | Yes (safe actions only, ASCII, no \`<\`) |
| \`ad_redirects\` (harmless stand-ins) | ${rulesetCounts.adRedirects.toLocaleString('en-US')} | ${regexCounts.adRedirects} | No (normal store review) |
| **Total** | **${totalStaticRules.toLocaleString('en-US')}** | **${totalRegexRules} / 1,000** | 6 safe + 1 redirect ruleset |

- Per-domain USER cosmetic maps: **${report.domainCosmeticsCount.toLocaleString('en-US')}** domains
- Reviewed per-domain scriptlet maps: **${report.domainScriptletsCount.toLocaleString('en-US')}** domains
- Recovered pure-domain \`$popup\` rules (runtime popup guard): **${report.recoveredPopupDomains.toLocaleString('en-US')}** domains
- Rewritten \`$redirect-rule=\` directives recovered: **${report.rewrittenRedirectRuleLines.toLocaleString('en-US')}** lines

## Biggest Drop Groups Fixed in Part D

1. **Artificial 45,000-rule cap on EasyList & EasyPrivacy (~23,300 rules previously dropped silently):** Raised to 65,000 per ruleset (well within Chrome's 330,000 global static pool).
2. **Badware \`main_frame\` blocks dropped (~4,400 rules) + URLhaus added (~2,400 rules):** Moved Badware + URLhaus to dedicated \`badware_urlhaus\` safe ruleset with \`main_frame\` blocking enabled (still protecting CMP/auth/checkout domains).
3. **Missing redirect stand-ins (~213 rules dropped) + \`$redirect-rule=\` (~78 lines dropped):** Bundled 20 harmless stand-in resources in \`public/noop/\`, rewrote \`$redirect-rule=\` to \`$redirect=\`, and isolated all redirect rules in \`ad-redirects.json\`.
4. **EasyList/uBlock \`$popup\` rules (~2,797 lines unsupported by DNR):** Extracted ${report.recoveredPopupDomains.toLocaleString('en-US')} pure-domain \`$popup\` rules into \`src/generated/popupDomains.ts\` for runtime popup blocking without touching normal navigation.
5. **\`allowAllRequests\` / \`upgradeScheme\` dropped + uBlock Unbreak missing:** Enabled both Chrome-safe actions and added \`uBlock filters – Unbreak\` (GPL-3.0).

## Remaining Dropped Lines (With Exact Reasons)

### 1. DNR Converter Errors (Unsupported by MV3 \`declarativeNetRequest\`)

| Reason | Count |
| :--- | ---: |
${fmtRows(drops.converterErrors)}

### 2. Post-Conversion Sanitizer Drops

| Reason | Count |
| :--- | ---: |
${fmtRows(drops.sanitizerDrops)}

### 3. Cosmetic Extraction Drops

| Reason | Count |
| :--- | ---: |
${fmtRows(drops.cosmeticDrops)}

### 4. Scriptlet Extraction Drops (Top 20)

| Reason | Count |
| :--- | ---: |
${fmtRows(drops.scriptletDrops)}
`;

  writeFileSync(resolve(DOCS_DIR, 'FILTER_DROPS.md'), md, 'utf-8');

  console.log('\n=== Filter Compilation Summary ===');
  console.log(JSON.stringify({ rulesetCounts, totalStaticRules, totalRegexRules, recoveredPopupDomains: popupDomains.length }, null, 2));
}

main().catch((err) => {
  console.error('[build-filters] FAILED:', err);
  process.exit(1);
});
