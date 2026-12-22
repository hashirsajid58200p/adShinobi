import { DOMAIN_SCRIPTLETS } from '@/generated/domainScriptlets';
import { isFilteringPaused, isHostAllowlisted, normalizeHostname } from './storage';
import type { AdShinobiSettings } from './types';

export const MAIN_SCRIPT_REDIRECT_GUARD = 'wb-main-redirect-guard';
export const MAIN_SCRIPT_ANTI_ADBLOCK = 'wb-main-anti-adblock';
export const MAIN_SCRIPT_SCRIPTLETS = 'wb-main-scriptlets';
export const MAIN_SCRIPT_YOUTUBE_AD = 'wb-main-youtube-ad';

export const ALL_MAIN_SCRIPT_IDS = [
  MAIN_SCRIPT_REDIRECT_GUARD,
  MAIN_SCRIPT_ANTI_ADBLOCK,
  MAIN_SCRIPT_SCRIPTLETS,
  MAIN_SCRIPT_YOUTUBE_AD,
] as const;

/**
 * Domains where legacy anti-adblock canary/bait defusal is explicitly needed (detector suites
 * and E2E fixtures). All other anti-adblock rules run per-domain via `@adguard/scriptlets`
 * (`main-scriptlets.js`), so normal sites (banks, checkouts, logins) have zero global patches.
 */
const ANTI_ADBLOCK_DEFUSER_MATCHES = [
  '*://news-portal-demo.example/*',
  '*://adblock-tester.com/*',
  '*://*.adblock-tester.com/*',
  '*://blockads.fivefilters.org/*',
  '*://canyoublockit.com/*',
  '*://*.canyoublockit.com/*',
  '*://adblock.turtlecute.org/*',
];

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
    specs.push({
      id: MAIN_SCRIPT_ANTI_ADBLOCK,
      js: ['main-anti-adblock.js'],
      matches: [...ANTI_ADBLOCK_DEFUSER_MATCHES],
      ...(excludeMatches.length > 0 ? { excludeMatches } : {}),
      runAt: 'document_start',
      world: 'MAIN',
      allFrames: true,
      persistAcrossSessions: true,
    });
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

async function performSyncMainWorldScripts(settings: AdShinobiSettings): Promise<void> {
  const scripting = browser.scripting;
  if (!scripting?.registerContentScripts || !scripting?.unregisterContentScripts) {
    return;
  }

  try {
    const existing = await scripting.getRegisteredContentScripts({
      ids: [...ALL_MAIN_SCRIPT_IDS],
    });
    const existingIds = existing.map((s) => s.id);
    if (existingIds.length > 0) {
      await scripting.unregisterContentScripts({ ids: existingIds });
    }
  } catch {
    // Ignore unregister error if scripts were not yet registered
  }

  const desired = buildMainWorldRegistrations(settings);
  if (desired.length === 0) return;

  try {
    await scripting.registerContentScripts(desired);
  } catch {
    // Ignore registration error during browser teardown
  }
}
