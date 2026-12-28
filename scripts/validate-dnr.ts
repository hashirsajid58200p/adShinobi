import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Official Chrome MV3 Declarative Net Request limits (confirmed against developer.chrome.com):
 * - GUARANTEED_MINIMUM_STATIC_RULES: 30,000 (shared global pool allows up to 330,000 across enabled rulesets)
 * - MAX_NUMBER_OF_STATIC_RULESETS: 100
 * - MAX_NUMBER_OF_ENABLED_STATIC_RULESETS: 50
 * - MAX_NUMBER_OF_DYNAMIC_RULES: 30,000 safe / 5,000 unsafe
 * - MAX_NUMBER_OF_REGEX_RULES: 1,000 per extension
 */
export const CHROME_DNR_LIMITS = {
  GUARANTEED_MINIMUM_STATIC_RULES: 30_000,
  MAX_SHARED_STATIC_RULES_BUDGET: 330_000,
  MAX_NUMBER_OF_STATIC_RULESETS: 100,
  MAX_NUMBER_OF_ENABLED_STATIC_RULESETS: 50,
  MAX_NUMBER_OF_DYNAMIC_RULES: 30_000,
  MAX_NUMBER_OF_REGEX_RULES: 1_000,
} as const;

const RULESETS = [
  { id: 'easylist_1', path: 'rules/easylist-1.json', enabledByDefault: true, safeOnly: true },
  { id: 'easylist_2', path: 'rules/easylist-2.json', enabledByDefault: true, safeOnly: true },
  { id: 'easyprivacy_1', path: 'rules/easyprivacy-1.json', enabledByDefault: true, safeOnly: true },
  { id: 'easyprivacy_2', path: 'rules/easyprivacy-2.json', enabledByDefault: true, safeOnly: true },
  { id: 'ublock_core', path: 'rules/ublock-core.json', enabledByDefault: true, safeOnly: true },
  { id: 'badware_urlhaus', path: 'rules/badware-urlhaus.json', enabledByDefault: true, safeOnly: true },
  { id: 'popunder_redirects', path: 'rules/popunder-redirects.json', enabledByDefault: true, safeOnly: true },
  { id: 'annoyances_streaming', path: 'rules/annoyances-streaming.json', enabledByDefault: true, safeOnly: true },
  { id: 'ad_redirects', path: 'rules/ad-redirects.json', enabledByDefault: true, safeOnly: false },
] as const;

const VALID_ACTIONS = new Set(['block', 'redirect', 'allow', 'upgradeScheme', 'modifyHeaders', 'allowAllRequests']);
const SAFE_ACTIONS = new Set(['block', 'allow', 'allowAllRequests', 'upgradeScheme']);

const FORBIDDEN_CMP_DOMAINS = [
  'didomi.io',
  'osano.com',
  'termly.io',
  'onetrust.com',
  'cdn.cookielaw.org',
  'cookiebot.com',
];

interface DnrRule {
  id: number;
  priority?: number;
  action?: { type?: string; redirect?: { extensionPath?: string; url?: string } };
  condition?: {
    urlFilter?: string;
    regexFilter?: string;
    resourceTypes?: string[];
    requestDomains?: string[];
    initiatorDomains?: string[];
    excludedRequestDomains?: string[];
    excludedInitiatorDomains?: string[];
  };
}

function validate(): void {
  const root = resolve(process.cwd());
  const publicDir = resolve(root, 'public');
  const errors: string[] = [];

  if (RULESETS.length > CHROME_DNR_LIMITS.MAX_NUMBER_OF_STATIC_RULESETS) {
    errors.push(`Too many static rulesets: ${RULESETS.length} > ${CHROME_DNR_LIMITS.MAX_NUMBER_OF_STATIC_RULESETS}`);
  }

  const enabledCount = RULESETS.filter((r) => r.enabledByDefault).length;
  if (enabledCount > CHROME_DNR_LIMITS.MAX_NUMBER_OF_ENABLED_STATIC_RULESETS) {
    errors.push(`Too many enabled rulesets: ${enabledCount} > ${CHROME_DNR_LIMITS.MAX_NUMBER_OF_ENABLED_STATIC_RULESETS}`);
  }

  let totalEnabledRules = 0;
  let totalRegexRules = 0;

  for (const rs of RULESETS) {
    const filePath = resolve(publicDir, rs.path);
    if (!existsSync(filePath)) {
      errors.push(`Missing ruleset file: public/${rs.path}`);
      continue;
    }

    const rawText = readFileSync(filePath, 'utf-8');
    if (rs.safeOnly) {
      if (/[^\x09\x0A\x0D\x20-\x7E]/.test(rawText)) {
        errors.push(`${rs.id}: contains non-ASCII characters (disqualifies Chrome skip-review)`);
      }
      if (rawText.includes('<')) {
        errors.push(`${rs.id}: contains '<' character (disqualifies Chrome skip-review)`);
      }
    }

    let rules: unknown;
    try {
      rules = JSON.parse(rawText);
    } catch (err) {
      errors.push(`Invalid JSON in ${rs.path}: ${(err as Error).message}`);
      continue;
    }

    if (!Array.isArray(rules) || rules.length === 0) {
      errors.push(`Ruleset ${rs.path} must be a non-empty array`);
      continue;
    }

    const seenIds = new Set<number>();
    let rsRegexCount = 0;

    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i] as DnrRule;
      if (!rule || typeof rule !== 'object') {
        errors.push(`${rs.id}[${i}]: rule must be an object`);
        continue;
      }
      if (!Number.isInteger(rule.id) || rule.id <= 0) {
        errors.push(`${rs.id}[${i}]: invalid id ${String(rule.id)}`);
      } else if (seenIds.has(rule.id)) {
        errors.push(`${rs.id}[${i}]: duplicate rule id ${rule.id}`);
      } else {
        seenIds.add(rule.id);
      }

      const actionType = rule.action?.type ?? '';
      if (!VALID_ACTIONS.has(actionType)) {
        errors.push(`${rs.id}#${rule.id}: invalid action.type "${actionType}"`);
      }
      if (rs.safeOnly && !SAFE_ACTIONS.has(actionType)) {
        errors.push(`${rs.id}#${rule.id}: non-safe action "${actionType}" inside safe-only ruleset`);
      }

      if (actionType === 'redirect' && rule.action?.redirect?.extensionPath) {
        const target = resolve(publicDir, rule.action.redirect.extensionPath.replace(/^\/+/, ''));
        if (!existsSync(target)) {
          errors.push(`${rs.id}#${rule.id}: redirect target missing: ${rule.action.redirect.extensionPath}`);
        }
      }

      const cond = rule.condition;
      if (!cond || typeof cond !== 'object') {
        errors.push(`${rs.id}#${rule.id}: missing condition`);
        continue;
      }

      if (cond.urlFilter && cond.regexFilter) {
        errors.push(`${rs.id}#${rule.id}: cannot specify both urlFilter and regexFilter`);
      }

      if (cond.urlFilter && /[^\x20-\x7E]/.test(cond.urlFilter)) {
        errors.push(`${rs.id}#${rule.id}: non-ASCII urlFilter`);
      }

      if (cond.regexFilter) {
        rsRegexCount++;
        if (/[^\x20-\x7E]/.test(cond.regexFilter)) {
          errors.push(`${rs.id}#${rule.id}: non-ASCII regexFilter`);
        }
        // Chrome RE2 enforces a strict 2KB compiled memory limit per regexFilter.
        // Large bounded quantifiers like [a-f0-9]{32} expand into many NFA states and get skipped by Chrome.
        const largeQuant = cond.regexFilter.match(/\{(\d+)(?:,(\d*))?\}/);
        if (largeQuant) {
          const lo = Number(largeQuant[1]);
          const hi = largeQuant[2] ? Number(largeQuant[2]) : lo;
          if (lo >= 10 || hi >= 10) {
            errors.push(`${rs.id}#${rule.id}: regexFilter bounded quantifier ${largeQuant[0]} risks exceeding Chrome 2KB RE2 memory limit`);
          }
        }
        try {
          new RegExp(cond.regexFilter, 'i');
        } catch (err) {
          errors.push(`${rs.id}#${rule.id}: invalid regexFilter: ${(err as Error).message}`);
        }
      }

      if (Array.isArray(cond.resourceTypes) && cond.resourceTypes.length === 0) {
        errors.push(`${rs.id}#${rule.id}: empty resourceTypes`);
      }

      if (actionType === 'block') {
        const uf = (cond.urlFilter ?? '').toLowerCase();
        const rds = (cond.requestDomains ?? []).map((d) => d.toLowerCase());
        for (const cmp of FORBIDDEN_CMP_DOMAINS) {
          if (uf.includes(cmp) || rds.some((d) => d === cmp || d.endsWith(`.${cmp}`))) {
            errors.push(`${rs.id}#${rule.id}: blocks protected CMP domain ${cmp}`);
          }
        }
      }
    }

    if (rs.enabledByDefault) {
      totalEnabledRules += rules.length;
      totalRegexRules += rsRegexCount;
    }

    console.log(
      `  OK  ${rs.id.padEnd(22)} ${String(rules.length).padStart(6)} rules (${rsRegexCount} regex)${rs.safeOnly ? ' [safe]' : ' [redirect]'}`,
    );
  }

  if (totalRegexRules > CHROME_DNR_LIMITS.MAX_NUMBER_OF_REGEX_RULES) {
    errors.push(
      `Total enabled regex rules (${totalRegexRules}) exceeds Chrome/Firefox MAX_NUMBER_OF_REGEX_RULES (${CHROME_DNR_LIMITS.MAX_NUMBER_OF_REGEX_RULES})`,
    );
  }

  if (totalEnabledRules > CHROME_DNR_LIMITS.MAX_SHARED_STATIC_RULES_BUDGET) {
    errors.push(
      `Total enabled static rules (${totalEnabledRules}) exceeds shared pool budget (${CHROME_DNR_LIMITS.MAX_SHARED_STATIC_RULES_BUDGET})`,
    );
  }

  console.log(
    `\nTotal enabled static rules: ${totalEnabledRules} (guaranteed min: ${CHROME_DNR_LIMITS.GUARANTEED_MINIMUM_STATIC_RULES}, regex: ${totalRegexRules}/${CHROME_DNR_LIMITS.MAX_NUMBER_OF_REGEX_RULES})`,
  );

  if (errors.length > 0) {
    console.error(`\n[validate-dnr] FAILED with ${errors.length} error(s):`);
    for (const e of errors.slice(0, 30)) {
      console.error('  -', e);
    }
    process.exit(1);
  }

  console.log('[validate-dnr] ALL RULESETS VALID.');
}

validate();
