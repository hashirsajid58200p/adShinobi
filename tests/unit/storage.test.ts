import { describe, expect, it } from 'vitest';
import {
  addBlockedChannel,
  addBlockedDomain,
  addToAllowlist,
  clearExpiredPauses,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_SETTINGS,
  exportSettingsJson,
  getDailySeries,
  getDailyTrendSeries,
  getHostPauseUntil,
  getLast7DaysCounts,
  getSettings,
  getStats,
  getTopSitesStats,
  importSettingsJson,
  isFilteringPaused,
  isHostAllowlisted,
  type KeyValueStorage,
  LEGACY_SETTINGS_STORAGE_KEY,
  LEGACY_STATS_STORAGE_KEY,
  migrateLegacyStorage,
  migrateSettings,
  pauseHostForMinutes,
  recordBlockedEvents,
  saveSettings,
  setHostProtectionEnabled,
  SETTINGS_STORAGE_KEY,
  shouldTrackStatsForTab,
  STATS_STORAGE_KEY,
} from '@/core/storage';
import {
  detectSiteFromUrl,
  extractCleanHostname,
  getShortsRedirectUrl,
  stripTrackingParams,
} from '@/core/urlCleaner';

function createMemoryStorage(): KeyValueStorage & { dump: () => Record<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of list) {
        if (store.has(k)) {
          out[k] = store.get(k);
        }
      }
      return out;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) {
        store.set(k, structuredClone(v));
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        store.delete(k);
      }
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

describe('storage & migrations', () => {
  it('returns default settings when storage is empty', async () => {
    const mem = createMemoryStorage();
    const settings = await getSettings(mem);
    expect(settings).toEqual(DEFAULT_SETTINGS);
    expect(settings.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('migrates legacy v1 settings payload cleanly', () => {
    const legacy = {
      schemaVersion: 1,
      actionMode: 'badge',
      sensitivity: 'strict',
      youtube: {
        hideShorts: false,
        hideWatched: false,
        watchedThresholdPercent: 250, // clamped to 100
        blockedChannels: ['SpamTV', 'SpamTV', '  '],
      },
      allowlist: {
        authors: ['alice', 'alice'],
      },
    };

    const migrated = migrateSettings(legacy);
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.aiSlop.enabled).toBe(false);
    expect(migrated.aiSlop.mode).toBe('badge');
    expect(migrated.aiSlop.sensitivity).toBe('strict');
    expect(migrated.slopActionMode).toBe('badge');
    expect(migrated.sensitivity).toBe('strict');
    expect(migrated.sites.youtube.hideShorts).toBe(false);
    expect(migrated.sites.youtube.hideWatchedHome).toBe(false);
    expect(migrated.sites.youtube.hideWatchedSearch).toBe(false);
    expect(migrated.sites.youtube.watchedThresholdPercent).toBe(100);
    expect(migrated.sites.youtube.blockedChannels).toEqual(['SpamTV']);
    expect(migrated.allowlist.authors).toEqual(['alice']);
    // Untouched fields keep defaults
    expect(migrated.sites.google.hideAiOverview).toBe(true);
    expect(migrated.adBlock.enabled).toBe(true);
    expect(migrated.adBlock.cosmeticFiltering).toBe(true);
    expect(migrated.antiRedirect.enabled).toBe(true);
    expect(migrated.sites.instagram.hideReels).toBe(true);
    expect(migrated.sites.facebook.hideReels).toBe(true);
    expect(migrated.sites.linkedin.hidePromoted).toBe(true);
    expect(migrated.sites.tiktok.hideSponsored).toBe(true);
    expect(migrated.sites.threads.hideSponsored).toBe(true);
    expect(migrated.sites.twitch.hidePromoted).toBe(true);
    expect(migrated.sites.pinterest.hidePromoted).toBe(true);
  });

  it('toggles per-host protection cleanly in allowlist and trusted sites', () => {
    const disabled = setHostProtectionEnabled(DEFAULT_SETTINGS, 'www.streamportal.example', false);
    expect(isHostAllowlisted('https://streamportal.example/watch/1', disabled.adBlock.allowlistedSites)).toBe(true);
    expect(disabled.antiRedirect.trustedSites).toContain('streamportal.example');

    const reenabled = setHostProtectionEnabled(disabled, 'streamportal.example', true);
    expect(isHostAllowlisted('https://streamportal.example/watch/1', reenabled.adBlock.allowlistedSites)).toBe(false);
    expect(reenabled.antiRedirect.trustedSites).not.toContain('streamportal.example');
  });

  it('evaluates pause states accurately', () => {
    const now = 1_700_000_000_000;
    expect(isFilteringPaused(DEFAULT_SETTINGS, now)).toBe(false);
    expect(
      isFilteringPaused({ ...DEFAULT_SETTINGS, globalEnabled: false }, now),
    ).toBe(true);
    expect(
      isFilteringPaused(
        {
          ...DEFAULT_SETTINGS,
          pause: { ...DEFAULT_SETTINGS.pause, pausedUntil: null, pausedIndefinitely: true },
        },
        now,
      ),
    ).toBe(true);
    expect(
      isFilteringPaused(
        {
          ...DEFAULT_SETTINGS,
          pause: { ...DEFAULT_SETTINGS.pause, pausedUntil: now + 60_000, pausedIndefinitely: false },
        },
        now,
      ),
    ).toBe(true);
    expect(
      isFilteringPaused(
        {
          ...DEFAULT_SETTINGS,
          pause: { ...DEFAULT_SETTINGS.pause, pausedUntil: now - 1000, pausedIndefinitely: false },
        },
        now,
      ),
    ).toBe(false);

    // Per-site timed pause & expiry recovery
    const sitePaused = pauseHostForMinutes(DEFAULT_SETTINGS, 'www.example.com', 15, now);
    expect(getHostPauseUntil(sitePaused, 'example.com', now)).toBe(now + 15 * 60_000);
    expect(isHostAllowlisted('https://example.com/page', sitePaused.adBlock.allowlistedSites)).toBe(
      true,
    );
    const { next: recovered, changed } = clearExpiredPauses(sitePaused, now + 16 * 60_000);
    expect(changed).toBe(true);
    expect(getHostPauseUntil(recovered, 'example.com', now + 16 * 60_000)).toBeNull();
    expect(isHostAllowlisted('https://example.com/page', recovered.adBlock.allowlistedSites)).toBe(
      false,
    );
  });

  it('persists allowlist, blocked domains, and blocked channels idempotently', async () => {
    const mem = createMemoryStorage();
    await saveSettings(DEFAULT_SETTINGS, mem);

    await addToAllowlist('authors', 'u/RealHuman', mem);
    await addToAllowlist('authors', 'u/realhuman', mem);
    await addBlockedDomain('www.junk-seo.example', mem);
    await addBlockedDomain('www.junk-seo.example', mem);
    await addBlockedChannel('Clickbait Daily', mem);
    await addBlockedChannel('clickbait daily', mem);

    const updated = await getSettings(mem);
    expect(updated.allowlist.authors).toEqual(['u/realhuman']);
    expect(updated.sites.google.blockedDomains).toEqual(['*://*.junk-seo.example/*']);
    expect(updated.sites.youtube.blockedChannels).toEqual(['Clickbait Daily']);
  });

  it('exports and imports JSON settings safely', () => {
    const customized = {
      ...DEFAULT_SETTINGS,
      aiSlop: {
        enabled: true,
        sensitivity: 'light' as const,
        mode: 'hide' as const,
      },
      sensitivity: 'light' as const,
      slopActionMode: 'hide' as const,
    };
    const json = exportSettingsJson(customized);
    const reimported = importSettingsJson(json);
    expect(reimported).toEqual(customized);
    expect(() => importSettingsJson('not json')).toThrow('Invalid JSON format');
  });

  it('aggregates totals and last-7-days stats while pruning old daily entries', async () => {
    const mem = createMemoryStorage();
    const day0 = new Date('2026-06-01T12:00:00Z');
    const day40 = new Date('2026-07-11T12:00:00Z');

    await recordBlockedEvents({ shorts: 4, aiSlop: 2 }, mem, day0);
    const stats = await recordBlockedEvents({ shorts: 3, aiOverview: 1 }, mem, day40);

    expect(stats.totals.shorts).toBe(7);
    expect(stats.totals.aiSlop).toBe(2);
    expect(stats.totals.aiOverview).toBe(1);
    expect(stats.daily['2026-06-01']).toBeUndefined();

    const last7 = getLast7DaysCounts(stats, day40);
    expect(last7.shorts).toBe(3);
    expect(last7.aiOverview).toBe(1);
    expect(last7.aiSlop).toBe(0);
  });

  it('tracks local per-site analytics (bySite), ranks top sites, and builds zero-filled daily trend series', async () => {
    const mem = createMemoryStorage();
    const d1 = new Date('2026-07-10T10:00:00Z');
    const d2 = new Date('2026-07-11T12:00:00Z');

    await recordBlockedEvents({ ads: 5, redirects: 2 }, mem, d1, 'www.speedtest.net');
    await recordBlockedEvents({ ads: 14, shorts: 3 }, mem, d2, 'youtube.com');
    const stats = await recordBlockedEvents({ ads: 3 }, mem, d2, 'speedtest.net');

    const top = getTopSitesStats(stats, 5);
    expect(top.map((s) => s.hostname)).toEqual(['youtube.com', 'speedtest.net']);
    expect(top[0]?.total).toBe(17);
    expect(top[1]?.counts.ads).toBe(8);
    expect(top[1]?.counts.redirects).toBe(2);
    expect(top[1]?.total).toBe(10);

    const trend = getDailyTrendSeries(stats, 3, d2);
    expect(trend).toHaveLength(3);
    expect(trend[0]).toMatchObject({ date: '2026-07-09', total: 0 });
    expect(trend[1]).toMatchObject({ date: '2026-07-10', total: 7 });
    expect(trend[2]).toMatchObject({ date: '2026-07-11', total: 20 });
    expect(stats.byHost?.['youtube.com']).toBe(17);
    expect(stats.byHost?.['speedtest.net']).toBe(10);

    const series = getDailySeries(stats, 3, d2);
    expect(series).toHaveLength(3);
    expect(series[2]?.total).toBe(20);
  });

  it('migrates v1.0.1 webbroom_settings and webbroom_stats keys into AdShinobi keys without data loss', async () => {
    const mem = createMemoryStorage();
    const v101Settings = {
      ...DEFAULT_SETTINGS,
      stripTrackingParams: true,
      aiSlop: {
        enabled: true,
        mode: 'badge' as const,
        sensitivity: 'light' as const,
      },
      adBlock: {
        ...DEFAULT_SETTINGS.adBlock,
        allowlistedSites: ['bank.example.com'],
      },
      antiRedirect: {
        ...DEFAULT_SETTINGS.antiRedirect,
        trustedSites: ['oauth.example.com'],
      },
      sites: {
        ...DEFAULT_SETTINGS.sites,
        youtube: {
          ...DEFAULT_SETTINGS.sites.youtube,
          hideShorts: false,
          blockedChannels: ['ClickbaitChannel'],
        },
        google: {
          ...DEFAULT_SETTINGS.sites.google,
          blockedDomains: ['*://*.content-farm.example/*'],
        },
      },
    };
    const v101Stats = {
      totals: {
        shorts: 14,
        watched: 3,
        aiOverview: 8,
        aiSlop: 5,
        ads: 120,
        domains: 2,
        redirects: 19,
      },
      daily: {
        '2026-12-22': {
          shorts: 4,
          watched: 1,
          aiOverview: 2,
          aiSlop: 1,
          ads: 30,
          domains: 1,
          redirects: 6,
        },
      },
    };

    await mem.set({
      [LEGACY_SETTINGS_STORAGE_KEY]: v101Settings,
      [LEGACY_STATS_STORAGE_KEY]: v101Stats,
    });

    const migrated = await migrateLegacyStorage(mem);
    expect(migrated).toEqual({ migratedSettings: true, migratedStats: true });

    const loadedSettings = await getSettings(mem);
    const loadedStats = await getStats(mem);
    expect(loadedSettings.stripTrackingParams).toBe(true);
    expect(loadedSettings.aiSlop.enabled).toBe(true);
    expect(loadedSettings.aiSlop.mode).toBe('badge');
    expect(loadedSettings.adBlock.allowlistedSites).toEqual(['bank.example.com']);
    expect(loadedSettings.antiRedirect.trustedSites).toEqual(['oauth.example.com']);
    expect(loadedSettings.sites.youtube.hideShorts).toBe(false);
    expect(loadedSettings.sites.youtube.blockedChannels).toEqual(['ClickbaitChannel']);
    expect(loadedSettings.sites.google.blockedDomains).toEqual(['*://*.content-farm.example/*']);
    expect(loadedStats.totals.ads).toBe(120);
    expect(loadedStats.totals.redirects).toBe(19);
    expect(loadedStats.daily['2026-12-22']?.ads).toBe(30);

    const rawStore = mem.dump();
    expect(rawStore[SETTINGS_STORAGE_KEY]).toBeDefined();
    expect(rawStore[STATS_STORAGE_KEY]).toBeDefined();
    expect(rawStore[LEGACY_SETTINGS_STORAGE_KEY]).toBeUndefined();
    expect(rawStore[LEGACY_STATS_STORAGE_KEY]).toBeUndefined();
  });

  it('transparently migrates legacy keys when getSettings/getStats are called directly', async () => {
    const mem = createMemoryStorage();
    await mem.set({
      [LEGACY_SETTINGS_STORAGE_KEY]: {
        ...DEFAULT_SETTINGS,
        adBlock: { ...DEFAULT_SETTINGS.adBlock, allowlistedSites: ['news.example'] },
      },
      [LEGACY_STATS_STORAGE_KEY]: {
        totals: { ads: 42, redirects: 7 },
        daily: {},
      },
    });

    const settings = await getSettings(mem);
    const stats = await getStats(mem);
    expect(settings.adBlock.allowlistedSites).toEqual(['news.example']);
    expect(stats.totals.ads).toBe(42);
    expect(stats.totals.redirects).toBe(7);
    expect(mem.dump()[LEGACY_SETTINGS_STORAGE_KEY]).toBeUndefined();
    expect(mem.dump()[LEGACY_STATS_STORAGE_KEY]).toBeUndefined();
  });
});

describe('urlCleaner', () => {
  it('redirects YouTube Shorts URLs to standard watch URLs', () => {
    expect(getShortsRedirectUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );
    expect(
      getShortsRedirectUrl('https://m.youtube.com/shorts/abc123XYZ_9?t=15'),
    ).toBe('https://m.youtube.com/watch?v=abc123XYZ_9&t=15');
    expect(getShortsRedirectUrl('https://www.youtube.com/watch?v=abc123XYZ_9')).toBeNull();
  });

  it('strips tracking parameters without removing functional query params, and scopes si/pp/feature to YouTube only', () => {
    const ytCleaned = stripTrackingParams(
      'https://www.youtube.com/watch?v=abc123&t=42&si=trackme&pp=track2&feature=shared&utm_source=x',
    );
    expect(ytCleaned).toBe('https://www.youtube.com/watch?v=abc123&t=42');

    // On non-YouTube sites, si, pp, and feature must be preserved (only global tracking params stripped)
    const appCleaned = stripTrackingParams(
      'https://app.example.com/oauth?si=session123&pp=page2&feature=sso&utm_source=email&fbclid=xyz',
    );
    expect(appCleaned).toBe('https://app.example.com/oauth?si=session123&pp=page2&feature=sso');

    // E-commerce checkout, cart, and payment URLs (Shopify, Stripe, PayPal) must remain 100% untouched
    const shopifyCheckout =
      'https://mystore.myshopify.com/checkouts/cn/abc123?utm_source=ig&fbclid=xyz&discount=SAVE10';
    expect(stripTrackingParams(shopifyCheckout)).toBe(shopifyCheckout);

    const stripeUrl = 'https://checkout.stripe.com/c/pay/cs_live_123?utm_campaign=checkout';
    expect(stripTrackingParams(stripeUrl)).toBe(stripeUrl);

    const cartUrl = 'https://shop.example.com/cart?utm_medium=social&variant=42';
    expect(stripTrackingParams(cartUrl)).toBe(cartUrl);
  });

  it('detects all 17 supported sites and extracts clean hostnames', () => {
    expect(detectSiteFromUrl('https://www.youtube.com/results?search_query=rust')).toBe('youtube');
    expect(detectSiteFromUrl('https://www.google.com.pk/search?q=wxt')).toBe('google');
    expect(detectSiteFromUrl('https://old.reddit.com/r/programming')).toBe('reddit');
    expect(detectSiteFromUrl('https://x.com/home')).toBe('x');
    expect(detectSiteFromUrl('https://twitter.com/explore')).toBe('x');
    expect(detectSiteFromUrl('https://www.instagram.com/reels/')).toBe('instagram');
    expect(detectSiteFromUrl('https://www.facebook.com/')).toBe('facebook');
    expect(detectSiteFromUrl('https://www.linkedin.com/feed/')).toBe('linkedin');
    expect(detectSiteFromUrl('https://www.tiktok.com/foryou')).toBe('tiktok');
    expect(detectSiteFromUrl('https://www.threads.net/')).toBe('threads');
    expect(detectSiteFromUrl('https://www.threads.com/')).toBe('threads');
    expect(detectSiteFromUrl('https://www.twitch.tv/directory')).toBe('twitch');
    expect(detectSiteFromUrl('https://www.pinterest.com/')).toBe('pinterest');
    expect(detectSiteFromUrl('https://bsky.app/')).toBe('bluesky');
    expect(detectSiteFromUrl('https://www.quora.com/')).toBe('quora');
    expect(detectSiteFromUrl('https://www.bing.com/search?q=test')).toBe('bing');
    expect(detectSiteFromUrl('https://duckduckgo.com/?q=test')).toBe('duckduckgo');
    expect(detectSiteFromUrl('https://medium.com/')).toBe('medium');
    expect(detectSiteFromUrl('https://www.tumblr.com/dashboard')).toBe('tumblr');
    expect(detectSiteFromUrl('https://streamportal.example/watch/123')).toBeNull();
    expect(extractCleanHostname('https://www.streamportal.example/watch/123')).toBe('streamportal.example');
    expect(extractCleanHostname('about:newtab')).toBe('');
  });

  it('rejects oversized settings imports (>512 KB) and caps allowlist sizes safely', () => {
    const oversized = `{"globalEnabled":true,"pad":"${'a'.repeat(520_000)}"}`;
    expect(() => importSettingsJson(oversized)).toThrow(/512 KB/);

    const manyHosts = Array.from({ length: 650 }, (_, i) => `site-${i}.example.com`);
    const imported = importSettingsJson(
      JSON.stringify({
        adBlock: { allowlistedSites: manyHosts },
      }),
    );
    expect(imported.adBlock.allowlistedSites).toHaveLength(500);
  });

  it('keeps Incognito stats tracking OFF by default and respects opt-in toggle', () => {
    expect(DEFAULT_SETTINGS.trackIncognitoStats).toBe(false);
    expect(shouldTrackStatsForTab(false, DEFAULT_SETTINGS)).toBe(true);
    expect(shouldTrackStatsForTab(true, DEFAULT_SETTINGS)).toBe(false);

    const optedIn = migrateSettings({ trackIncognitoStats: true });
    expect(optedIn.trackIncognitoStats).toBe(true);
    expect(shouldTrackStatsForTab(true, optedIn)).toBe(true);
    expect(shouldTrackStatsForTab(false, optedIn)).toBe(true);

    const legacy = migrateSettings({});
    expect(legacy.trackIncognitoStats).toBe(false);
  });
});
