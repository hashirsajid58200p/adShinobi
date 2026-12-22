import { describe, expect, it } from 'vitest';
import {
  buildExcludeMatches,
  buildMainWorldRegistrations,
  MAIN_SCRIPT_ANTI_ADBLOCK,
  MAIN_SCRIPT_REDIRECT_GUARD,
  MAIN_SCRIPT_SCRIPTLETS,
  MAIN_SCRIPT_YOUTUBE_AD,
} from '@/core/mainWorldManager';
import { DEFAULT_SETTINGS } from '@/core/storage';

describe('mainWorldManager', () => {
  it('builds valid excludeMatches for apex, subdomains, localhost, and IPv4 hosts', () => {
    const patterns = buildExcludeMatches([
      'https://www.Example.com/path',
      'example.com',
      '127.0.0.1',
      'localhost',
      'invalid host with spaces',
    ]);

    expect(patterns).toEqual([
      '*://example.com/*',
      '*://*.example.com/*',
      '*://127.0.0.1/*',
      '*://localhost/*',
      '*://*.localhost/*',
    ]);
  });

  it('registers all 3 MAIN-world scripts by default and attaches excludeMatches for allowlisted/trusted sites', () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.adBlock.allowlistedSites = ['bank.example.com'];
    settings.antiRedirect.trustedSites = ['sso.example.org'];

    const specs = buildMainWorldRegistrations(settings);
    const byId = Object.fromEntries(specs.map((s) => [s.id, s]));

    expect(specs).toHaveLength(4);
    expect(byId[MAIN_SCRIPT_REDIRECT_GUARD]?.world).toBe('MAIN');
    expect(byId[MAIN_SCRIPT_REDIRECT_GUARD]?.excludeMatches).toEqual([
      '*://bank.example.com/*',
      '*://*.bank.example.com/*',
      '*://sso.example.org/*',
      '*://*.sso.example.org/*',
    ]);
    expect(byId[MAIN_SCRIPT_SCRIPTLETS]?.excludeMatches).toEqual([
      '*://bank.example.com/*',
      '*://*.bank.example.com/*',
    ]);
    expect(byId[MAIN_SCRIPT_ANTI_ADBLOCK]?.matches).not.toContain('http://*/*');
    expect(byId[MAIN_SCRIPT_ANTI_ADBLOCK]?.matches).not.toContain('https://*/*');
    expect(byId[MAIN_SCRIPT_YOUTUBE_AD]?.matches).toEqual([
      '*://youtube.com/*',
      '*://*.youtube.com/*',
    ]);
  });

  it('registers zero MAIN-world scripts when paused or globally disabled', () => {
    const paused = structuredClone(DEFAULT_SETTINGS);
    paused.pause.pausedIndefinitely = true;
    expect(buildMainWorldRegistrations(paused)).toEqual([]);

    const disabled = structuredClone(DEFAULT_SETTINGS);
    disabled.globalEnabled = false;
    expect(buildMainWorldRegistrations(disabled)).toEqual([]);
  });

  it('skips YouTube MAIN-world script when youtube.com is allowlisted', () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.adBlock.allowlistedSites = ['youtube.com'];
    const ids = buildMainWorldRegistrations(settings).map((s) => s.id);
    expect(ids).not.toContain(MAIN_SCRIPT_YOUTUBE_AD);
  });
});
