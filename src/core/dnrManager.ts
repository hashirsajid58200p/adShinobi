import { isFilteringPaused, normalizeHostname } from './storage';
import type { AdShinobiSettings } from './types';

export const RULESET_EASYLIST_1 = 'easylist_1';
export const RULESET_EASYLIST_2 = 'easylist_2';
export const RULESET_EASYPRIVACY_1 = 'easyprivacy_1';
export const RULESET_EASYPRIVACY_2 = 'easyprivacy_2';
export const RULESET_UBLOCK_CORE = 'ublock_core';
export const RULESET_BADWARE_URLHAUS = 'badware_urlhaus';
export const RULESET_POPUNDER_REDIRECTS = 'popunder_redirects';
export const RULESET_ANNOYANCES_STREAMING = 'annoyances_streaming';
export const RULESET_AD_REDIRECTS = 'ad_redirects';

const ALLOWLIST_RULE_ID_BASE = 50_000;
const MAX_ALLOWLIST_RULES = 999;
// Must outrank all compiled static block/redirect/important rules (up to ~1,001,302)
export const ALLOWLIST_RULE_PRIORITY = 2_000_000;

let syncChain: Promise<void> = Promise.resolve();

/**
 * Syncs static MV3 declarativeNetRequest rulesets & per-site allowlist dynamic rules
 * with current settings and pause state. Serialized to prevent concurrent ID collisions.
 */
export function syncDnrRules(settings: AdShinobiSettings): Promise<void> {
  const run = syncChain.then(
    () => performSyncDnrRules(settings),
    () => performSyncDnrRules(settings),
  );
  syncChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function performSyncDnrRules(settings: AdShinobiSettings): Promise<void> {
  if (!browser.declarativeNetRequest) return;

  const active = !isFilteringPaused(settings) && settings.adBlock.enabled;
  const enableRulesetIds: string[] = [];
  const disableRulesetIds: string[] = [];

  const adTrackerRulesets = [
    RULESET_EASYLIST_1,
    RULESET_EASYLIST_2,
    RULESET_EASYPRIVACY_1,
    RULESET_EASYPRIVACY_2,
    RULESET_UBLOCK_CORE,
    RULESET_BADWARE_URLHAUS,
    RULESET_AD_REDIRECTS,
  ];
  if (active && settings.adBlock.blockAdsTrackers) {
    enableRulesetIds.push(...adTrackerRulesets);
  } else {
    disableRulesetIds.push(...adTrackerRulesets);
  }

  if (active && settings.adBlock.blockPopunderNetworks) {
    enableRulesetIds.push(RULESET_POPUNDER_REDIRECTS);
  } else {
    disableRulesetIds.push(RULESET_POPUNDER_REDIRECTS);
  }

  if (active && settings.adBlock.blockAnnoyances) {
    enableRulesetIds.push(RULESET_ANNOYANCES_STREAMING);
  } else {
    disableRulesetIds.push(RULESET_ANNOYANCES_STREAMING);
  }

  try {
    await browser.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds,
      disableRulesetIds,
    });
  } catch {
    // Fallback if global static rule budget is tight (e.g. another ad blocker installed alongside
    // AdShinobi): disable unwanted rulesets first, then enable critical rulesets individually.
    if (disableRulesetIds.length > 0) {
      await browser.declarativeNetRequest
        .updateEnabledRulesets({ disableRulesetIds })
        .catch(() => {});
    }
    const priorityOrder = [
      RULESET_AD_REDIRECTS,
      RULESET_POPUNDER_REDIRECTS,
      RULESET_ANNOYANCES_STREAMING,
      RULESET_UBLOCK_CORE,
      RULESET_BADWARE_URLHAUS,
      RULESET_EASYLIST_1,
      RULESET_EASYLIST_2,
      RULESET_EASYPRIVACY_1,
      RULESET_EASYPRIVACY_2,
    ];
    for (const id of priorityOrder) {
      if (!enableRulesetIds.includes(id)) continue;
      await browser.declarativeNetRequest
        .updateEnabledRulesets({ enableRulesetIds: [id] })
        .catch(() => {});
    }
  }

  // Sync per-site ad-block allowlist via dynamic allowAllRequests rules
  try {
    const existing = await browser.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existing
      .filter(
        (r) =>
          r.id >= ALLOWLIST_RULE_ID_BASE && r.id <= ALLOWLIST_RULE_ID_BASE + MAX_ALLOWLIST_RULES,
      )
      .map((r) => r.id);

    const sites = Array.from(
      new Set(
        settings.adBlock.allowlistedSites
          .map((s) => normalizeHostname(s))
          .filter((host) => host.length > 0 && host.includes('.')),
      ),
    ).slice(0, MAX_ALLOWLIST_RULES);

    const addRules = sites.map((domain, idx) => ({
      id: ALLOWLIST_RULE_ID_BASE + idx + 1,
      priority: ALLOWLIST_RULE_PRIORITY,
      action: { type: 'allowAllRequests' as const },
      condition: {
        requestDomains: [domain],
        resourceTypes: ['main_frame' as const, 'sub_frame' as const],
      },
    }));

    await browser.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules,
    });
  } catch {
    // Ignore transient dynamic rule sync failure
  }
}
