import { describe, expect, it, vi } from 'vitest';
import {
  buildExcludeMatches,
  buildMainWorldRegistrations,
  MAIN_SCRIPT_REDIRECT_GUARD,
  MAIN_SCRIPT_SCRIPTLETS,
  MAIN_SCRIPT_YOUTUBE_AD,
  syncMainWorldScripts,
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

    expect(specs).toHaveLength(3);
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
    expect(byId[MAIN_SCRIPT_SCRIPTLETS]?.matches).not.toContain('http://*/*');
    expect(byId[MAIN_SCRIPT_SCRIPTLETS]?.matches).not.toContain('https://*/*');
    expect(byId[MAIN_SCRIPT_YOUTUBE_AD]?.matches).toEqual([
      '*://youtube.com/*',
      '*://*.youtube.com/*',
    ]);
  });

  it('never special-cases ad blocker test sites or demo fixtures in MAIN-world registrations', () => {
    const specs = buildMainWorldRegistrations(structuredClone(DEFAULT_SETTINGS));
    const allMatches = specs.flatMap((s) => s.matches);
    const forbiddenHosts = [
      'adblock-tester.com',
      'adblock.turtlecute.org',
      'blockads.fivefilters.org',
      'canyoublockit.com',
      'd3ward.github.io',
      'news-portal-demo.example',
    ];
    for (const host of forbiddenHosts) {
      expect(allMatches.some((m) => m.includes(host))).toBe(false);
    }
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

  it('uses atomic updateContentScripts instead of unregister+register when allowlist changes', async () => {
    const baseSpecs = buildMainWorldRegistrations(structuredClone(DEFAULT_SETTINGS));
    const unregisterContentScripts = vi.fn(async (_opts: unknown) => undefined);
    const registerContentScripts = vi.fn(async (_scripts: unknown) => undefined);
    const updateContentScripts = vi.fn(async (_scripts: Array<{ id: string }>) => undefined);
    const getRegisteredContentScripts = vi.fn(async () => baseSpecs);

    const prevBrowser = (globalThis as Record<string, unknown>).browser;
    (globalThis as Record<string, unknown>).browser = {
      scripting: {
        getRegisteredContentScripts,
        unregisterContentScripts,
        registerContentScripts,
        updateContentScripts,
      },
    };
    try {
      const updated = structuredClone(DEFAULT_SETTINGS);
      updated.adBlock.allowlistedSites = ['bank.example.com'];
      await syncMainWorldScripts(updated);

      expect(unregisterContentScripts).not.toHaveBeenCalled();
      expect(registerContentScripts).not.toHaveBeenCalled();
      expect(updateContentScripts).toHaveBeenCalled();
      const updatedIds = updateContentScripts.mock.calls.map(
        (call) => (call[0] as Array<{ id: string }>)[0]?.id,
      );
      expect(updatedIds).toContain(MAIN_SCRIPT_REDIRECT_GUARD);
    } finally {
      (globalThis as Record<string, unknown>).browser = prevBrowser;
    }
  });
});
