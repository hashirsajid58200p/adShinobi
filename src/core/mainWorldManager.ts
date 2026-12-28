import { DOMAIN_SCRIPTLETS } from '@/generated/domainScriptlets';
import { isFilteringPaused, isHostAllowlisted, normalizeHostname } from './storage';
import type { AdShinobiSettings } from './types';

export const MAIN_SCRIPT_REDIRECT_GUARD = 'wb-main-redirect-guard';
export const MAIN_SCRIPT_SCRIPTLETS = 'wb-main-scriptlets';
export const MAIN_SCRIPT_YOUTUBE_AD = 'wb-main-youtube-ad';

export const ALL_MAIN_SCRIPT_IDS = [
  MAIN_SCRIPT_REDIRECT_GUARD,
  MAIN_SCRIPT_SCRIPTLETS,
  MAIN_SCRIPT_YOUTUBE_AD,
] as const;

const LEGACY_MAIN_SCRIPT_IDS = ['wb-main-anti-adblock'] as const;

const MAX_EXCLUDE_HOSTS = 500;

export interface MainWorldScriptSpec {
  id: string;
  js: string[];
  matches: string[];
  excludeMatches?: string[];
  runAt: 'document_start';
  world: 'MAIN';
  allFrames: boolean;
  persistAcrossSessions: boolean;
}

function buildDomainMatchPatterns(hosts: readonly string[]): string[] {
  const patterns: string[] = [];
  for (const raw of hosts) {
    const host = normalizeHostname(raw);
    if (!host || !host.includes('.')) continue;
    patterns.push(`*://${host}/*`);
    if (!/^\d+(?:\.\d+){3}$/.test(host)) {
      patterns.push(`*://*.${host}/*`);
    }
  }
  return patterns;
}

/**
 * Converts normalized hostnames into MV3 `excludeMatches` patterns covering apex + subdomains.
 */
export function buildExcludeMatches(hosts: readonly string[]): string[] {
  const uniqueHosts = Array.from(
    new Set(
      hosts
        .map((h) => normalizeHostname(h))
        .filter((h) => h.length > 0 && (h.includes('.') || h === 'localhost')),
    ),
  ).slice(0, MAX_EXCLUDE_HOSTS);

  const patterns: string[] = [];
  for (const host of uniqueHosts) {
    patterns.push(`*://${host}/*`);
    // Subdomain wildcard is valid for DNS names (not IPv4 literals)
    if (!/^\d+(?:\.\d+){3}$/.test(host)) {
      patterns.push(`*://*.${host}/*`);
    }
  }
  return patterns;
}

/**
 * Computes the set of MAIN-world scripts to register with `scripting.registerContentScripts`.
 * Disabled/allowlisted/trusted sites are excluded at the browser level so page scripts
 * can never tamper with protection flags.
 */
export function buildMainWorldRegistrations(
  settings: AdShinobiSettings,
): MainWorldScriptSpec[] {
  if (isFilteringPaused(settings)) {
    return [];
  }

  const specs: MainWorldScriptSpec[] = [];
  const allowlisted = settings.adBlock.allowlistedSites;
  const trusted = settings.antiRedirect.trustedSites;

  if (settings.antiRedirect.enabled && settings.antiRedirect.blockPopunders) {
    const excludeMatches = buildExcludeMatches([...allowlisted, ...trusted]);
    specs.push({
      id: MAIN_SCRIPT_REDIRECT_GUARD,
      js: ['main-redirect-guard.js'],
      matches: ['http://*/*', 'https://*/*'],
      ...(excludeMatches.length > 0 ? { excludeMatches } : {}),
      runAt: 'document_start',
      world: 'MAIN',
      allFrames: true,
      persistAcrossSessions: true,
    });
  }

  if (settings.adBlock.enabled && settings.adBlock.antiAdblockBypass) {
    const excludeMatches = buildExcludeMatches(allowlisted);
    const scriptletMatches = buildDomainMatchPatterns(Object.keys(DOMAIN_SCRIPTLETS));
    if (scriptletMatches.length > 0) {
      specs.push({
        id: MAIN_SCRIPT_SCRIPTLETS,
        js: ['main-scriptlets.js'],
        matches: scriptletMatches,
        ...(excludeMatches.length > 0 ? { excludeMatches } : {}),
        runAt: 'document_start',
        world: 'MAIN',
        allFrames: true,
        persistAcrossSessions: true,
      });
    }
  }

  if (
    settings.adBlock.enabled &&
    settings.adBlock.youtubeAdSkip &&
    !isHostAllowlisted('youtube.com', allowlisted)
  ) {
    const excludeMatches = buildExcludeMatches(allowlisted);
    specs.push({
      id: MAIN_SCRIPT_YOUTUBE_AD,
      js: ['main-youtube-ad.js'],
      matches: ['*://youtube.com/*', '*://*.youtube.com/*'],
      ...(excludeMatches.length > 0 ? { excludeMatches } : {}),
      runAt: 'document_start',
      world: 'MAIN',
      allFrames: true,
      persistAcrossSessions: true,
    });
  }

  return specs;
}

let syncChain: Promise<void> = Promise.resolve();

/**
 * Serializes `scripting.unregisterContentScripts` + `scripting.registerContentScripts`
 * so rapid settings toggles never collide on script IDs.
 */
export function syncMainWorldScripts(settings: AdShinobiSettings): Promise<void> {
  const run = syncChain.then(
    () => performSyncMainWorldScripts(settings),
    () => performSyncMainWorldScripts(settings),
  );
  syncChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function sameStringList(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  const aa = a ?? [];
  const bb = b ?? [];
  if (aa.length !== bb.length) return false;
  for (let i = 0; i < aa.length; i++) {
    if (aa[i] !== bb[i]) return false;
  }
  return true;
}

async function performSyncMainWorldScripts(settings: AdShinobiSettings): Promise<void> {
  const scripting = browser.scripting;
  if (!scripting?.registerContentScripts || !scripting?.unregisterContentScripts) {
    return;
  }

  let existing: Array<{
    id: string;
    matches?: string[];
    excludeMatches?: string[];
    js?: string[];
  }> = [];
  try {
    const found = await scripting.getRegisteredContentScripts({
      ids: [...ALL_MAIN_SCRIPT_IDS, ...LEGACY_MAIN_SCRIPT_IDS],
    });
    if (Array.isArray(found)) {
      existing = found;
    }
  } catch {
    existing = [];
  }

  const desired = buildMainWorldRegistrations(settings);
  const desiredById = new Map(desired.map((s) => [s.id, s]));
  const existingById = new Map(existing.map((s) => [s.id, s]));

  // Separate truly removed/legacy scripts from in-place updates so active guards are never
  // temporarily unregistered during an allowlist/pause toggle (zero protection gap).
  const toRemove: string[] = [];
  const toUpdate: MainWorldScriptSpec[] = [];
  for (const ex of existing) {
    const want = desiredById.get(ex.id);
    if (!want) {
      toRemove.push(ex.id);
      continue;
    }
    if (
      !sameStringList(ex.matches, want.matches) ||
      !sameStringList(ex.excludeMatches, want.excludeMatches) ||
      !sameStringList(ex.js, want.js)
    ) {
      toUpdate.push(want);
    }
  }

  if (toRemove.length > 0) {
    try {
      await scripting.unregisterContentScripts({ ids: toRemove });
    } catch {
      // Ignore unregister error if scripts were not yet registered
    }
  }

  const canAtomicUpdate = typeof scripting.updateContentScripts === 'function';
  for (const spec of toUpdate) {
    if (canAtomicUpdate) {
      try {
        // Explicit `excludeMatches: []` ensures cleared allowlists are removed atomically in place
        await scripting.updateContentScripts([
          { ...spec, excludeMatches: spec.excludeMatches ?? [] },
        ]);
        continue;
      } catch {
        // Fall back to unregister + register if browser rejects in-place update
      }
    }
    try {
      await scripting.unregisterContentScripts({ ids: [spec.id] }).catch(() => {});
      await scripting.registerContentScripts([spec]);
    } catch {
      // Ignore registration error during browser teardown
    }
  }

  const toRegister = desired.filter((spec) => !existingById.has(spec.id));

  // Register each new script independently so fast 2-pattern guards (redirect-guard) never wait on
  // large domain-scoped scriptlet lists.
  for (const spec of toRegister) {
    try {
      await scripting.registerContentScripts([spec]);
    } catch {
      // Ignore registration error during browser teardown
    }
  }
}
