import { domainToMatchPattern } from './domainFilter';
import type {
  AdShinobiSettings,
  CategoryCounts,
  SensitivityLevel,
  SiteStatEntry,
  SlopActionMode,
  StatCategory,
  StatsRecord,
} from './types';

export const SETTINGS_STORAGE_KEY = 'adshinobi_settings';
export const STATS_STORAGE_KEY = 'adshinobi_stats';
export const SYNC_ENABLED_KEY = 'adshinobi_sync_enabled';
export const SYNC_LAST_AT_KEY = 'adshinobi_sync_last_at';
const SYNC_BACKUP_KEY = 'adshinobi_sync_settings_v1';
const SYNC_MAX_BYTES = 7_500;
export const LEGACY_SETTINGS_STORAGE_KEY = 'webbroom_settings';
export const LEGACY_STATS_STORAGE_KEY = 'webbroom_stats';
export const CURRENT_SCHEMA_VERSION = 4;

export const ALL_STAT_CATEGORIES: readonly StatCategory[] = [
  'shorts',
  'watched',
  'aiOverview',
  'aiSlop',
  'ads',
  'domains',
  'redirects',
];

export interface KeyValueStorage {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove?: (keys: string | string[]) => Promise<void>;
}

export function createEmptyCounts(): CategoryCounts {
  return {
    shorts: 0,
    watched: 0,
    aiOverview: 0,
    aiSlop: 0,
    ads: 0,
    domains: 0,
    redirects: 0,
  };
}

export function sumCounts(counts: CategoryCounts): number {
  let total = 0;
  for (const cat of ALL_STAT_CATEGORIES) {
    total += counts[cat] ?? 0;
  }
  return total;
}

export const DEFAULT_SETTINGS: AdShinobiSettings = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  globalEnabled: true,
  cloudSyncEnabled: false,
  trackIncognitoStats: false,
  pause: {
    pausedUntil: null,
    pausedIndefinitely: false,
    defaultDurationMinutes: 15,
    sitePauses: {},
  },
  aiSlop: {
    enabled: false,
    mode: 'collapse',
    sensitivity: 'balanced',
  },
  slopActionMode: 'collapse',
  sensitivity: 'balanced',
  stripTrackingParams: false,
  allowlist: {
    authors: [],
    channels: [],
    domains: [],
  },
  adBlock: {
    enabled: true,
    blockAdsTrackers: true,
    blockPopunderNetworks: true,
    blockAnnoyances: true,
    cosmeticFiltering: true,
    antiAdblockBypass: true,
    youtubeAdSkip: true,
    allowlistedSites: [],
  },
  antiRedirect: {
    enabled: true,
    blockPopunders: true,
    neutralizeOverlays: true,
    unwrapRedirectLinks: true,
    trustedSites: [],
    allSitesEnabled: true,
  },
  sites: {
    youtube: {
      enabled: true,
      hideShorts: true,
      redirectShorts: true,
      hideWatchedHome: true,
      hideWatchedSearch: true,
      hideWatchedSubscriptions: false,
      watchedThresholdPercent: 80,
      hideMixes: true,
      hidePlayables: true,
      hideBreakingNews: false,
      filterClickbaitTitles: true,
      blockedChannels: [],
      blockedKeywords: [],
    },
    google: {
      enabled: true,
      hideAiOverview: true,
      hidePeopleAlsoAsk: false,
      hideDiscussions: false,
      hideShortVideos: true,
      hideSponsored: true,
      useStarterSpamList: true,
      showInlineBlockButton: true,
      blockedDomains: [],
    },
    reddit: {
      enabled: true,
      hidePromoted: true,
      filterAiSlopPosts: true,
      filterAiSlopComments: true,
      collapseLowSignalComments: true,
    },
    x: {
      enabled: true,
      hidePromoted: true,
      filterAiSlopTweets: true,
      filterEngagementBait: true,
      filterAiReplies: true,
      hideWhoToFollow: true,
      hideWhatsHappening: true,
    },
    instagram: {
      enabled: true,
      hideReels: true,
      redirectReels: true,
      hideSponsored: true,
      hideSuggested: false,
    },
    facebook: {
      enabled: true,
      hideReels: true,
      hideSponsored: true,
      hideStories: false,
      hidePeopleYouMayKnow: true,
    },
    linkedin: {
      enabled: true,
      hidePromoted: true,
      hideSuggested: true,
      hideSidebarClutter: true,
      filterAiSlopPosts: true,
    },
    tiktok: {
      enabled: true,
      hideSponsored: true,
      hideLiveCards: true,
      hidePromoNags: true,
    },
    threads: {
      enabled: true,
      hideSponsored: true,
      hideSuggested: false,
      filterAiSlopPosts: true,
    },
    twitch: {
      enabled: true,
      hidePromoted: true,
      hideAdBanners: true,
      hideSidebarClutter: false,
    },
    pinterest: {
      enabled: true,
      hidePromoted: true,
      hideShoppingClutter: true,
      filterAiSlopPins: true,
    },
    bluesky: {
      enabled: true,
      hideSuggested: true,
      hidePromos: true,
      filterAiSlopPosts: true,
    },
    quora: {
      enabled: true,
      hideSponsored: true,
      hideRelatedClutter: true,
      hideLoginNags: true,
      filterAiSlopAnswers: true,
    },
    bing: {
      enabled: true,
      hideCopilotAi: true,
      hideSponsored: true,
      hideClutterModules: true,
    },
    duckduckgo: {
      enabled: true,
      hideAiAssist: true,
      hideSponsored: true,
    },
    medium: {
      enabled: true,
      hideMembershipNags: true,
      hideSidebarClutter: true,
      filterAiSlopPosts: true,
    },
    tumblr: {
      enabled: true,
      hideSponsored: true,
      hideSidebarClutter: true,
      filterAiSlopPosts: true,
    },
  },
};

export const DEFAULT_STATS: StatsRecord = {
  totals: createEmptyCounts(),
  daily: {},
  bySite: {},
  byHost: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const MAX_STRING_ARRAY_ITEMS = 500;
const MAX_STRING_ITEM_LENGTH = 256;

function normalizeStringArray(value: unknown, lowercase = false): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === 'string')
        .map((item) => {
          const t = item.trim().slice(0, MAX_STRING_ITEM_LENGTH);
          return lowercase ? t.toLowerCase() : t;
        })
        .filter((item) => item.length > 0),
    ),
  ).slice(0, MAX_STRING_ARRAY_ITEMS);
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function asSlopMode(value: unknown): SlopActionMode {
  if (value === 'collapse' || value === 'hide' || value === 'badge') {
    return value;
  }
  return DEFAULT_SETTINGS.aiSlop.mode;
}

function asSensitivity(value: unknown): SensitivityLevel {
  if (value === 'light' || value === 'balanced' || value === 'strict') {
    return value;
  }
  return DEFAULT_SETTINGS.aiSlop.sensitivity;
}

export function normalizeHostname(hostOrUrl: string): string {
  const trimmed = hostOrUrl.trim().toLowerCase();
  if (!trimmed) return '';
  let host = '';
  if (trimmed.includes('://')) {
    try {
      host = new URL(trimmed).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      return '';
    }
  } else {
    host = (trimmed.replace(/^www\./, '').split('/')[0] ?? '').replace(/:\d+$/, '');
  }
  if (!host || /\s/.test(host) || !/^[a-z0-9.-]+$/.test(host)) {
    return '';
  }
  return host.replace(/^\.+|\.+$/g, '');
}

export function shouldTrackStatsForTab(
  isIncognito: boolean,
  settings: AdShinobiSettings,
): boolean {
  if (!isIncognito) return true;
  return Boolean(settings.trackIncognitoStats);
}

export function isHostAllowlisted(
  hostOrUrl: string,
  allowlistedSites: readonly string[],
): boolean {
  const host = normalizeHostname(hostOrUrl);
  if (!host) return false;
  return allowlistedSites.some((entry) => {
    const clean = normalizeHostname(entry);
    return clean.length > 0 && (host === clean || host.endsWith(`.${clean}`));
  });
}

/**
 * Migrates any legacy v0/v1/v2/v3 or partial settings payload into a validated v4 AdShinobiSettings object.
 */
export function migrateSettings(raw: unknown): AdShinobiSettings {
  if (!isRecord(raw)) {
    return structuredClone(DEFAULT_SETTINGS);
  }

  const rawPause = isRecord(raw.pause) ? raw.pause : {};
  const rawAllowlist = isRecord(raw.allowlist) ? raw.allowlist : {};
  const rawAiSlop = isRecord(raw.aiSlop) ? raw.aiSlop : {};
  const rawAdBlock = isRecord(raw.adBlock) ? raw.adBlock : {};
  const rawAntiRedirect = isRecord(raw.antiRedirect) ? raw.antiRedirect : {};
  const rawSites = isRecord(raw.sites) ? raw.sites : {};

  // Support v1 flat site keys if migrating from an older prototype
  const rawYt = isRecord(rawSites.youtube)
    ? rawSites.youtube
    : isRecord(raw.youtube)
      ? raw.youtube
      : {};
  const rawGoogle = isRecord(rawSites.google)
    ? rawSites.google
    : isRecord(raw.google)
      ? raw.google
      : {};
  const rawReddit = isRecord(rawSites.reddit)
    ? rawSites.reddit
    : isRecord(raw.reddit)
      ? raw.reddit
      : {};
  const rawX = isRecord(rawSites.x)
    ? rawSites.x
    : isRecord(raw.x)
      ? raw.x
      : {};
  const rawInstagram = isRecord(rawSites.instagram) ? rawSites.instagram : {};
  const rawFacebook = isRecord(rawSites.facebook) ? rawSites.facebook : {};
  const rawLinkedIn = isRecord(rawSites.linkedin) ? rawSites.linkedin : {};
  const rawTikTok = isRecord(rawSites.tiktok) ? rawSites.tiktok : {};
  const rawThreads = isRecord(rawSites.threads) ? rawSites.threads : {};
  const rawTwitch = isRecord(rawSites.twitch) ? rawSites.twitch : {};
  const rawPinterest = isRecord(rawSites.pinterest) ? rawSites.pinterest : {};
  const rawBluesky = isRecord(rawSites.bluesky) ? rawSites.bluesky : {};
  const rawQuora = isRecord(rawSites.quora) ? rawSites.quora : {};
  const rawBing = isRecord(rawSites.bing) ? rawSites.bing : {};
  const rawDuckDuckGo = isRecord(rawSites.duckduckgo) ? rawSites.duckduckgo : {};
  const rawMedium = isRecord(rawSites.medium) ? rawSites.medium : {};
  const rawTumblr = isRecord(rawSites.tumblr) ? rawSites.tumblr : {};

  const slopActionMode = asSlopMode(rawAiSlop.mode ?? raw.slopActionMode ?? raw.actionMode);
  const sensitivity = asSensitivity(rawAiSlop.sensitivity ?? raw.sensitivity);
  const aiSlopEnabled = asBoolean(rawAiSlop.enabled, DEFAULT_SETTINGS.aiSlop.enabled);

  const legacyHideWatched =
    typeof rawYt.hideWatched === 'boolean' ? rawYt.hideWatched : undefined;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    globalEnabled: asBoolean(raw.globalEnabled, DEFAULT_SETTINGS.globalEnabled),
    cloudSyncEnabled: asBoolean(raw.cloudSyncEnabled, DEFAULT_SETTINGS.cloudSyncEnabled),
    trackIncognitoStats: asBoolean(
      raw.trackIncognitoStats,
      DEFAULT_SETTINGS.trackIncognitoStats,
    ),
    pause: {
      pausedUntil:
        typeof rawPause.pausedUntil === 'number' && Number.isFinite(rawPause.pausedUntil)
          ? rawPause.pausedUntil
          : null,
      pausedIndefinitely: asBoolean(rawPause.pausedIndefinitely, false),
      defaultDurationMinutes:
        typeof rawPause.defaultDurationMinutes === 'number' &&
        Number.isFinite(rawPause.defaultDurationMinutes)
          ? Math.max(1, Math.min(180, Math.round(rawPause.defaultDurationMinutes)))
          : DEFAULT_SETTINGS.pause.defaultDurationMinutes,
      sitePauses: (() => {
        const out: Record<string, number> = {};
        if (isRecord(rawPause.sitePauses)) {
          for (const [rawHost, rawUntil] of Object.entries(rawPause.sitePauses)) {
            const clean = normalizeHostname(rawHost);
            if (clean && typeof rawUntil === 'number' && Number.isFinite(rawUntil) && rawUntil > 0) {
              out[clean] = rawUntil;
            }
          }
        }
        return out;
      })(),
    },
    aiSlop: {
      enabled: aiSlopEnabled,
      mode: slopActionMode,
      sensitivity,
    },
    slopActionMode,
    sensitivity,
    stripTrackingParams: asBoolean(
      raw.stripTrackingParams,
      DEFAULT_SETTINGS.stripTrackingParams,
    ),
    allowlist: {
      authors: normalizeStringArray(rawAllowlist.authors, true),
      channels: normalizeStringArray(rawAllowlist.channels, true),
      domains: normalizeStringArray(rawAllowlist.domains, true),
    },
    adBlock: {
      enabled: asBoolean(rawAdBlock.enabled, DEFAULT_SETTINGS.adBlock.enabled),
      blockAdsTrackers: asBoolean(
        rawAdBlock.blockAdsTrackers,
        DEFAULT_SETTINGS.adBlock.blockAdsTrackers,
      ),
      blockPopunderNetworks: asBoolean(
        rawAdBlock.blockPopunderNetworks,
        DEFAULT_SETTINGS.adBlock.blockPopunderNetworks,
      ),
      blockAnnoyances: asBoolean(
        rawAdBlock.blockAnnoyances,
        DEFAULT_SETTINGS.adBlock.blockAnnoyances,
      ),
      cosmeticFiltering: asBoolean(
        rawAdBlock.cosmeticFiltering,
        DEFAULT_SETTINGS.adBlock.cosmeticFiltering,
      ),
      antiAdblockBypass: asBoolean(
        rawAdBlock.antiAdblockBypass,
        DEFAULT_SETTINGS.adBlock.antiAdblockBypass,
      ),
      youtubeAdSkip: asBoolean(
        rawAdBlock.youtubeAdSkip,
        DEFAULT_SETTINGS.adBlock.youtubeAdSkip,
      ),
      allowlistedSites: normalizeStringArray(rawAdBlock.allowlistedSites, true),
    },
    antiRedirect: {
      enabled: asBoolean(rawAntiRedirect.enabled, DEFAULT_SETTINGS.antiRedirect.enabled),
      blockPopunders: asBoolean(
        rawAntiRedirect.blockPopunders,
        DEFAULT_SETTINGS.antiRedirect.blockPopunders,
      ),
      neutralizeOverlays: asBoolean(
        rawAntiRedirect.neutralizeOverlays,
        DEFAULT_SETTINGS.antiRedirect.neutralizeOverlays,
      ),
      unwrapRedirectLinks: asBoolean(
        rawAntiRedirect.unwrapRedirectLinks,
        DEFAULT_SETTINGS.antiRedirect.unwrapRedirectLinks,
      ),
      trustedSites: normalizeStringArray(rawAntiRedirect.trustedSites, true),
      allSitesEnabled: asBoolean(
        rawAntiRedirect.allSitesEnabled,
        DEFAULT_SETTINGS.antiRedirect.allSitesEnabled,
      ),
    },
    sites: {
      youtube: {
        enabled: asBoolean(rawYt.enabled, DEFAULT_SETTINGS.sites.youtube.enabled),
        hideShorts: asBoolean(rawYt.hideShorts, DEFAULT_SETTINGS.sites.youtube.hideShorts),
        redirectShorts: asBoolean(
          rawYt.redirectShorts,
          DEFAULT_SETTINGS.sites.youtube.redirectShorts,
        ),
        hideWatchedHome: asBoolean(
          rawYt.hideWatchedHome ?? legacyHideWatched,
          DEFAULT_SETTINGS.sites.youtube.hideWatchedHome,
        ),
        hideWatchedSearch: asBoolean(
          rawYt.hideWatchedSearch ?? legacyHideWatched,
          DEFAULT_SETTINGS.sites.youtube.hideWatchedSearch,
        ),
        hideWatchedSubscriptions: asBoolean(
          rawYt.hideWatchedSubscriptions,
          DEFAULT_SETTINGS.sites.youtube.hideWatchedSubscriptions,
        ),
        watchedThresholdPercent: asNumber(
          rawYt.watchedThresholdPercent,
          DEFAULT_SETTINGS.sites.youtube.watchedThresholdPercent,
          50,
          100,
        ),
        hideMixes: asBoolean(rawYt.hideMixes, DEFAULT_SETTINGS.sites.youtube.hideMixes),
        hidePlayables: asBoolean(
          rawYt.hidePlayables,
          DEFAULT_SETTINGS.sites.youtube.hidePlayables,
        ),
        hideBreakingNews: asBoolean(
          rawYt.hideBreakingNews,
          DEFAULT_SETTINGS.sites.youtube.hideBreakingNews,
        ),
        filterClickbaitTitles: asBoolean(
          rawYt.filterClickbaitTitles,
          DEFAULT_SETTINGS.sites.youtube.filterClickbaitTitles,
        ),
        blockedChannels: normalizeStringArray(rawYt.blockedChannels),
        blockedKeywords: normalizeStringArray(rawYt.blockedKeywords),
      },
      google: {
        enabled: asBoolean(rawGoogle.enabled, DEFAULT_SETTINGS.sites.google.enabled),
        hideAiOverview: asBoolean(
          rawGoogle.hideAiOverview,
          DEFAULT_SETTINGS.sites.google.hideAiOverview,
        ),
        hidePeopleAlsoAsk: asBoolean(
          rawGoogle.hidePeopleAlsoAsk,
          DEFAULT_SETTINGS.sites.google.hidePeopleAlsoAsk,
        ),
        hideDiscussions: asBoolean(
          rawGoogle.hideDiscussions,
          DEFAULT_SETTINGS.sites.google.hideDiscussions,
        ),
        hideShortVideos: asBoolean(
          rawGoogle.hideShortVideos,
          DEFAULT_SETTINGS.sites.google.hideShortVideos,
        ),
        hideSponsored: asBoolean(
          rawGoogle.hideSponsored,
          DEFAULT_SETTINGS.sites.google.hideSponsored,
        ),
        useStarterSpamList: asBoolean(
          rawGoogle.useStarterSpamList,
          DEFAULT_SETTINGS.sites.google.useStarterSpamList,
        ),
        showInlineBlockButton: asBoolean(
          rawGoogle.showInlineBlockButton,
          DEFAULT_SETTINGS.sites.google.showInlineBlockButton,
        ),
        blockedDomains: normalizeStringArray(rawGoogle.blockedDomains),
      },
      reddit: {
        enabled: asBoolean(rawReddit.enabled, DEFAULT_SETTINGS.sites.reddit.enabled),
        hidePromoted: asBoolean(
          rawReddit.hidePromoted,
          DEFAULT_SETTINGS.sites.reddit.hidePromoted,
        ),
        filterAiSlopPosts: asBoolean(
          rawReddit.filterAiSlopPosts,
          DEFAULT_SETTINGS.sites.reddit.filterAiSlopPosts,
        ),
        filterAiSlopComments: asBoolean(
          rawReddit.filterAiSlopComments,
          DEFAULT_SETTINGS.sites.reddit.filterAiSlopComments,
        ),
        collapseLowSignalComments: asBoolean(
          rawReddit.collapseLowSignalComments,
          DEFAULT_SETTINGS.sites.reddit.collapseLowSignalComments,
        ),
      },
      x: {
        enabled: asBoolean(rawX.enabled, DEFAULT_SETTINGS.sites.x.enabled),
        hidePromoted: asBoolean(rawX.hidePromoted, DEFAULT_SETTINGS.sites.x.hidePromoted),
        filterAiSlopTweets: asBoolean(
          rawX.filterAiSlopTweets,
          DEFAULT_SETTINGS.sites.x.filterAiSlopTweets,
        ),
        filterEngagementBait: asBoolean(
          rawX.filterEngagementBait,
          DEFAULT_SETTINGS.sites.x.filterEngagementBait,
        ),
        filterAiReplies: asBoolean(
          rawX.filterAiReplies,
          DEFAULT_SETTINGS.sites.x.filterAiReplies,
        ),
        hideWhoToFollow: asBoolean(
          rawX.hideWhoToFollow,
          DEFAULT_SETTINGS.sites.x.hideWhoToFollow,
        ),
        hideWhatsHappening: asBoolean(
          rawX.hideWhatsHappening,
          DEFAULT_SETTINGS.sites.x.hideWhatsHappening,
        ),
      },
      instagram: {
        enabled: asBoolean(
          rawInstagram.enabled,
          DEFAULT_SETTINGS.sites.instagram.enabled,
        ),
        hideReels: asBoolean(
          rawInstagram.hideReels,
          DEFAULT_SETTINGS.sites.instagram.hideReels,
        ),
        redirectReels: asBoolean(
          rawInstagram.redirectReels,
          DEFAULT_SETTINGS.sites.instagram.redirectReels,
        ),
        hideSponsored: asBoolean(
          rawInstagram.hideSponsored,
          DEFAULT_SETTINGS.sites.instagram.hideSponsored,
        ),
        hideSuggested: asBoolean(
          rawInstagram.hideSuggested,
          DEFAULT_SETTINGS.sites.instagram.hideSuggested,
        ),
      },
      facebook: {
        enabled: asBoolean(
          rawFacebook.enabled,
          DEFAULT_SETTINGS.sites.facebook.enabled,
        ),
        hideReels: asBoolean(
          rawFacebook.hideReels,
          DEFAULT_SETTINGS.sites.facebook.hideReels,
        ),
        hideSponsored: asBoolean(
          rawFacebook.hideSponsored,
          DEFAULT_SETTINGS.sites.facebook.hideSponsored,
        ),
        hideStories: asBoolean(
          rawFacebook.hideStories,
          DEFAULT_SETTINGS.sites.facebook.hideStories,
        ),
        hidePeopleYouMayKnow: asBoolean(
          rawFacebook.hidePeopleYouMayKnow,
          DEFAULT_SETTINGS.sites.facebook.hidePeopleYouMayKnow,
        ),
      },
      linkedin: {
        enabled: asBoolean(rawLinkedIn.enabled, DEFAULT_SETTINGS.sites.linkedin.enabled),
        hidePromoted: asBoolean(
          rawLinkedIn.hidePromoted,
          DEFAULT_SETTINGS.sites.linkedin.hidePromoted,
        ),
        hideSuggested: asBoolean(
          rawLinkedIn.hideSuggested,
          DEFAULT_SETTINGS.sites.linkedin.hideSuggested,
        ),
        hideSidebarClutter: asBoolean(
          rawLinkedIn.hideSidebarClutter,
          DEFAULT_SETTINGS.sites.linkedin.hideSidebarClutter,
        ),
        filterAiSlopPosts: asBoolean(
          rawLinkedIn.filterAiSlopPosts,
          DEFAULT_SETTINGS.sites.linkedin.filterAiSlopPosts,
        ),
      },
      tiktok: {
        enabled: asBoolean(rawTikTok.enabled, DEFAULT_SETTINGS.sites.tiktok.enabled),
        hideSponsored: asBoolean(
          rawTikTok.hideSponsored,
          DEFAULT_SETTINGS.sites.tiktok.hideSponsored,
        ),
        hideLiveCards: asBoolean(
          rawTikTok.hideLiveCards,
          DEFAULT_SETTINGS.sites.tiktok.hideLiveCards,
        ),
        hidePromoNags: asBoolean(
          rawTikTok.hidePromoNags,
          DEFAULT_SETTINGS.sites.tiktok.hidePromoNags,
        ),
      },
      threads: {
        enabled: asBoolean(rawThreads.enabled, DEFAULT_SETTINGS.sites.threads.enabled),
        hideSponsored: asBoolean(
          rawThreads.hideSponsored,
          DEFAULT_SETTINGS.sites.threads.hideSponsored,
        ),
        hideSuggested: asBoolean(
          rawThreads.hideSuggested,
          DEFAULT_SETTINGS.sites.threads.hideSuggested,
        ),
        filterAiSlopPosts: asBoolean(
          rawThreads.filterAiSlopPosts,
          DEFAULT_SETTINGS.sites.threads.filterAiSlopPosts,
        ),
      },
      twitch: {
        enabled: asBoolean(rawTwitch.enabled, DEFAULT_SETTINGS.sites.twitch.enabled),
        hidePromoted: asBoolean(
          rawTwitch.hidePromoted,
          DEFAULT_SETTINGS.sites.twitch.hidePromoted,
        ),
        hideAdBanners: asBoolean(
          rawTwitch.hideAdBanners,
          DEFAULT_SETTINGS.sites.twitch.hideAdBanners,
        ),
        hideSidebarClutter: asBoolean(
          rawTwitch.hideSidebarClutter,
          DEFAULT_SETTINGS.sites.twitch.hideSidebarClutter,
        ),
      },
      pinterest: {
        enabled: asBoolean(rawPinterest.enabled, DEFAULT_SETTINGS.sites.pinterest.enabled),
        hidePromoted: asBoolean(
          rawPinterest.hidePromoted,
          DEFAULT_SETTINGS.sites.pinterest.hidePromoted,
        ),
        hideShoppingClutter: asBoolean(
          rawPinterest.hideShoppingClutter,
          DEFAULT_SETTINGS.sites.pinterest.hideShoppingClutter,
        ),
        filterAiSlopPins: asBoolean(
          rawPinterest.filterAiSlopPins,
          DEFAULT_SETTINGS.sites.pinterest.filterAiSlopPins,
        ),
      },
      bluesky: {
        enabled: asBoolean(rawBluesky.enabled, DEFAULT_SETTINGS.sites.bluesky.enabled),
        hideSuggested: asBoolean(
          rawBluesky.hideSuggested,
          DEFAULT_SETTINGS.sites.bluesky.hideSuggested,
        ),
        hidePromos: asBoolean(rawBluesky.hidePromos, DEFAULT_SETTINGS.sites.bluesky.hidePromos),
        filterAiSlopPosts: asBoolean(
          rawBluesky.filterAiSlopPosts,
          DEFAULT_SETTINGS.sites.bluesky.filterAiSlopPosts,
        ),
      },
      quora: {
        enabled: asBoolean(rawQuora.enabled, DEFAULT_SETTINGS.sites.quora.enabled),
        hideSponsored: asBoolean(
          rawQuora.hideSponsored,
          DEFAULT_SETTINGS.sites.quora.hideSponsored,
        ),
        hideRelatedClutter: asBoolean(
          rawQuora.hideRelatedClutter,
          DEFAULT_SETTINGS.sites.quora.hideRelatedClutter,
        ),
        hideLoginNags: asBoolean(
          rawQuora.hideLoginNags,
          DEFAULT_SETTINGS.sites.quora.hideLoginNags,
        ),
        filterAiSlopAnswers: asBoolean(
          rawQuora.filterAiSlopAnswers,
          DEFAULT_SETTINGS.sites.quora.filterAiSlopAnswers,
        ),
      },
      bing: {
        enabled: asBoolean(rawBing.enabled, DEFAULT_SETTINGS.sites.bing.enabled),
        hideCopilotAi: asBoolean(
          rawBing.hideCopilotAi,
          DEFAULT_SETTINGS.sites.bing.hideCopilotAi,
        ),
        hideSponsored: asBoolean(
          rawBing.hideSponsored,
          DEFAULT_SETTINGS.sites.bing.hideSponsored,
        ),
        hideClutterModules: asBoolean(
          rawBing.hideClutterModules,
          DEFAULT_SETTINGS.sites.bing.hideClutterModules,
        ),
      },
      duckduckgo: {
        enabled: asBoolean(rawDuckDuckGo.enabled, DEFAULT_SETTINGS.sites.duckduckgo.enabled),
        hideAiAssist: asBoolean(
          rawDuckDuckGo.hideAiAssist,
          DEFAULT_SETTINGS.sites.duckduckgo.hideAiAssist,
        ),
        hideSponsored: asBoolean(
          rawDuckDuckGo.hideSponsored,
          DEFAULT_SETTINGS.sites.duckduckgo.hideSponsored,
        ),
      },
      medium: {
        enabled: asBoolean(rawMedium.enabled, DEFAULT_SETTINGS.sites.medium.enabled),
        hideMembershipNags: asBoolean(
          rawMedium.hideMembershipNags,
          DEFAULT_SETTINGS.sites.medium.hideMembershipNags,
        ),
        hideSidebarClutter: asBoolean(
          rawMedium.hideSidebarClutter,
          DEFAULT_SETTINGS.sites.medium.hideSidebarClutter,
        ),
        filterAiSlopPosts: asBoolean(
          rawMedium.filterAiSlopPosts,
          DEFAULT_SETTINGS.sites.medium.filterAiSlopPosts,
        ),
      },
      tumblr: {
        enabled: asBoolean(rawTumblr.enabled, DEFAULT_SETTINGS.sites.tumblr.enabled),
        hideSponsored: asBoolean(
          rawTumblr.hideSponsored,
          DEFAULT_SETTINGS.sites.tumblr.hideSponsored,
        ),
        hideSidebarClutter: asBoolean(
          rawTumblr.hideSidebarClutter,
          DEFAULT_SETTINGS.sites.tumblr.hideSidebarClutter,
        ),
        filterAiSlopPosts: asBoolean(
          rawTumblr.filterAiSlopPosts,
          DEFAULT_SETTINGS.sites.tumblr.filterAiSlopPosts,
        ),
      },
    },
  };
}

export function isFilteringPaused(
  settings: AdShinobiSettings,
  now: number = Date.now(),
): boolean {
  if (!settings.globalEnabled) return true;
  if (settings.pause.pausedIndefinitely) return true;
  if (settings.pause.pausedUntil !== null && settings.pause.pausedUntil > now) {
    return true;
  }
  return false;
}

export function resolveDefaultStorage(): KeyValueStorage {
  const g = globalThis as unknown as {
    browser?: { storage?: { local?: KeyValueStorage } };
    chrome?: { storage?: { local?: KeyValueStorage } };
  };
  const backend = g.browser?.storage?.local ?? g.chrome?.storage?.local;
  if (backend) {
    return backend;
  }
  throw new Error('AdShinobi storage backend is unavailable in this environment');
}

/**
 * Migrates saved settings and stats from WebBroom v1.0.x storage keys
 * (`webbroom_settings`, `webbroom_stats`) into AdShinobi keys so upgrades lose nothing.
 */
export async function migrateLegacyStorage(
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<{ migratedSettings: boolean; migratedStats: boolean }> {
  const result = await storage.get([
    SETTINGS_STORAGE_KEY,
    LEGACY_SETTINGS_STORAGE_KEY,
    STATS_STORAGE_KEY,
    LEGACY_STATS_STORAGE_KEY,
  ]);

  let migratedSettings = false;
  let migratedStats = false;
  const toSet: Record<string, unknown> = {};
  const toRemove: string[] = [];

  if (
    result[SETTINGS_STORAGE_KEY] === undefined &&
    result[LEGACY_SETTINGS_STORAGE_KEY] !== undefined
  ) {
    toSet[SETTINGS_STORAGE_KEY] = migrateSettings(result[LEGACY_SETTINGS_STORAGE_KEY]);
    toRemove.push(LEGACY_SETTINGS_STORAGE_KEY);
    migratedSettings = true;
  }

  if (
    result[STATS_STORAGE_KEY] === undefined &&
    result[LEGACY_STATS_STORAGE_KEY] !== undefined
  ) {
    toSet[STATS_STORAGE_KEY] = normalizeStats(result[LEGACY_STATS_STORAGE_KEY]);
    toRemove.push(LEGACY_STATS_STORAGE_KEY);
    migratedStats = true;
  }

  if (Object.keys(toSet).length > 0) {
    await storage.set(toSet);
  }
  if (toRemove.length > 0 && typeof storage.remove === 'function') {
    await storage.remove(toRemove);
  }

  return { migratedSettings, migratedStats };
}

function resolveSyncArea(): KeyValueStorage | null {
  try {
    const g = globalThis as unknown as {
      browser?: { storage?: { sync?: KeyValueStorage } };
      chrome?: { storage?: { sync?: KeyValueStorage } };
    };
    const sync = g.browser?.storage?.sync ?? g.chrome?.storage?.sync ?? null;
    if (sync && typeof sync.get === 'function' && typeof sync.set === 'function') {
      return sync;
    }
  } catch {
    // Sync storage unavailable in this environment
  }
  return null;
}

export interface BrowserSyncState {
  enabled: boolean;
  available: boolean;
  lastSyncedAt: number | null;
}

export async function getBrowserSyncState(
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<BrowserSyncState> {
  const available = resolveSyncArea() !== null;
  try {
    const res = await storage.get([SYNC_ENABLED_KEY, SYNC_LAST_AT_KEY, SETTINGS_STORAGE_KEY]);
    const rawSettings = isRecord(res[SETTINGS_STORAGE_KEY]) ? res[SETTINGS_STORAGE_KEY] : null;
    const enabled =
      typeof res[SYNC_ENABLED_KEY] === 'boolean'
        ? res[SYNC_ENABLED_KEY]
        : typeof rawSettings?.cloudSyncEnabled === 'boolean'
          ? rawSettings.cloudSyncEnabled
          : false;
    const lastSyncedAt =
      typeof res[SYNC_LAST_AT_KEY] === 'number' && Number.isFinite(res[SYNC_LAST_AT_KEY])
        ? res[SYNC_LAST_AT_KEY]
        : null;
    return { enabled, available, lastSyncedAt };
  } catch {
    return { enabled: false, available, lastSyncedAt: null };
  }
}

export async function setBrowserSyncEnabled(
  enabled: boolean,
  settings?: AdShinobiSettings,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<BrowserSyncState> {
  await storage.set({ [SYNC_ENABLED_KEY]: enabled });
  if (settings) {
    const updated = migrateSettings({ ...settings, cloudSyncEnabled: enabled });
    await storage.set({ [SETTINGS_STORAGE_KEY]: updated });
    if (enabled) {
      await syncSettingsNow(updated, storage);
    }
  }
  return getBrowserSyncState(storage);
}

export async function syncSettingsNow(
  settings: AdShinobiSettings,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<{ ok: boolean; syncedAt?: number; error?: string }> {
  const syncStorage = resolveSyncArea();
  if (!syncStorage) {
    return { ok: false, error: 'Browser sync is unavailable in this browser' };
  }
  try {
    const normalized = migrateSettings({ ...settings, cloudSyncEnabled: true });
    const serialized = JSON.stringify(normalized);
    const bytes =
      typeof TextEncoder === 'function'
        ? new TextEncoder().encode(serialized).byteLength + SYNC_BACKUP_KEY.length
        : serialized.length * 2;
    if (bytes > SYNC_MAX_BYTES) {
      return {
        ok: false,
        error: 'Settings exceed browser sync size limit (7.5 KB). Use JSON file backup instead.',
      };
    }
    const now = Date.now();
    await syncStorage.set({
      [SYNC_BACKUP_KEY]: normalized,
      adshinobi_sync_meta_v1: { updatedAt: now },
    });
    await storage.set({ [SYNC_LAST_AT_KEY]: now, [SYNC_ENABLED_KEY]: true });
    return { ok: true, syncedAt: now };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not sync settings (quota or offline)',
    };
  }
}

export async function pullSettingsFromSync(
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<{ ok: boolean; settings?: AdShinobiSettings; error?: string }> {
  const syncStorage = resolveSyncArea();
  if (!syncStorage) {
    return { ok: false, error: 'Browser sync is unavailable in this browser' };
  }
  try {
    const res = await syncStorage.get([SYNC_BACKUP_KEY, SETTINGS_STORAGE_KEY]);
    const raw = res[SYNC_BACKUP_KEY] ?? res[SETTINGS_STORAGE_KEY];
    if (raw === undefined) {
      return { ok: false, error: 'No synced settings found on your browser account yet' };
    }
    const restored = migrateSettings(raw);
    await storage.set({
      [SETTINGS_STORAGE_KEY]: restored,
      [SYNC_LAST_AT_KEY]: Date.now(),
    });
    return { ok: true, settings: restored };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not load synced settings',
    };
  }
}

export async function getSettings(
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<AdShinobiSettings> {
  const result = await storage.get([SETTINGS_STORAGE_KEY, LEGACY_SETTINGS_STORAGE_KEY]);
  if (result[SETTINGS_STORAGE_KEY] !== undefined) {
    return migrateSettings(result[SETTINGS_STORAGE_KEY]);
  }
  if (result[LEGACY_SETTINGS_STORAGE_KEY] !== undefined) {
    const migrated = migrateSettings(result[LEGACY_SETTINGS_STORAGE_KEY]);
    await storage.set({ [SETTINGS_STORAGE_KEY]: migrated });
    if (typeof storage.remove === 'function') {
      await storage.remove(LEGACY_SETTINGS_STORAGE_KEY);
    }
    return migrated;
  }
  return migrateSettings(undefined);
}

export async function saveSettings(
  settings: AdShinobiSettings,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<AdShinobiSettings> {
  const normalized = migrateSettings(settings);
  await storage.set({ [SETTINGS_STORAGE_KEY]: normalized });
  return normalized;
}

export async function updateSettings(
  updater: (current: AdShinobiSettings) => AdShinobiSettings,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<AdShinobiSettings> {
  const current = await getSettings(storage);
  const next = updater(current);
  return saveSettings(next, storage);
}

export async function addToAllowlist(
  kind: 'authors' | 'channels' | 'domains',
  entry: string,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<AdShinobiSettings> {
  const clean = entry.trim().toLowerCase();
  if (!clean) return getSettings(storage);

  return updateSettings((current) => {
    const existing = current.allowlist[kind];
    if (existing.includes(clean)) return current;
    return {
      ...current,
      allowlist: {
        ...current.allowlist,
        [kind]: [...existing, clean],
      },
    };
  }, storage);
}

export async function addTrustedRedirectSite(
  hostname: string,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<AdShinobiSettings> {
  const clean = normalizeHostname(hostname);
  if (!clean) return getSettings(storage);

  return updateSettings((current) => {
    if (current.antiRedirect.trustedSites.includes(clean)) return current;
    return {
      ...current,
      antiRedirect: {
        ...current.antiRedirect,
        trustedSites: [...current.antiRedirect.trustedSites, clean],
      },
    };
  }, storage);
}

export function setHostProtectionEnabled(
  settings: AdShinobiSettings,
  hostname: string,
  enabled: boolean,
): AdShinobiSettings {
  const clean = normalizeHostname(hostname);
  if (!clean) return settings;

  const nextAdAllow = enabled
    ? settings.adBlock.allowlistedSites.filter((h) => normalizeHostname(h) !== clean)
    : Array.from(new Set([...settings.adBlock.allowlistedSites, clean]));

  const nextTrusted = enabled
    ? settings.antiRedirect.trustedSites.filter((h) => normalizeHostname(h) !== clean)
    : Array.from(new Set([...settings.antiRedirect.trustedSites, clean]));

  const nextSitePauses = { ...settings.pause.sitePauses };
  if (enabled) {
    delete nextSitePauses[clean];
  }

  return {
    ...settings,
    pause: {
      ...settings.pause,
      sitePauses: nextSitePauses,
    },
    adBlock: {
      ...settings.adBlock,
      allowlistedSites: nextAdAllow,
    },
    antiRedirect: {
      ...settings.antiRedirect,
      trustedSites: nextTrusted,
    },
  };
}

export function getHostPauseUntil(
  settings: AdShinobiSettings,
  hostname: string,
  now = Date.now(),
): number | null {
  const clean = normalizeHostname(hostname);
  if (!clean) return null;
  const until = settings.pause.sitePauses[clean];
  return typeof until === 'number' && until > now ? until : null;
}

export function pauseHostForMinutes(
  settings: AdShinobiSettings,
  hostname: string,
  minutes: number,
  now = Date.now(),
): AdShinobiSettings {
  const clean = normalizeHostname(hostname);
  if (!clean) return settings;
  const clamped = Math.max(1, Math.min(180, Math.round(minutes)));
  const disabled = setHostProtectionEnabled(settings, clean, false);
  return {
    ...disabled,
    pause: {
      ...disabled.pause,
      sitePauses: {
        ...disabled.pause.sitePauses,
        [clean]: now + clamped * 60_000,
      },
    },
  };
}

export function clearExpiredPauses(
  settings: AdShinobiSettings,
  now = Date.now(),
): { next: AdShinobiSettings; changed: boolean } {
  let changed = false;
  let next = settings;

  if (next.pause.pausedUntil !== null && next.pause.pausedUntil <= now) {
    next = {
      ...next,
      pause: {
        ...next.pause,
        pausedUntil: null,
      },
    };
    changed = true;
  }

  for (const [host, until] of Object.entries(next.pause.sitePauses)) {
    if (until <= now) {
      next = setHostProtectionEnabled(next, host, true);
      changed = true;
    }
  }

  return { next, changed };
}

export async function addBlockedDomain(
  hostnameOrRule: string,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<AdShinobiSettings> {
  const trimmed = hostnameOrRule.trim();
  if (!trimmed) return getSettings(storage);

  const rule =
    trimmed.includes('://') || trimmed.startsWith('/')
      ? trimmed
      : domainToMatchPattern(trimmed);

  return updateSettings((current) => {
    const existing = current.sites.google.blockedDomains;
    if (existing.includes(rule)) return current;
    return {
      ...current,
      sites: {
        ...current.sites,
        google: {
          ...current.sites.google,
          blockedDomains: [...existing, rule],
        },
      },
    };
  }, storage);
}

export async function addBlockedChannel(
  channelNameOrHandle: string,
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<AdShinobiSettings> {
  const clean = channelNameOrHandle.trim();
  if (!clean) return getSettings(storage);

  return updateSettings((current) => {
    const existing = current.sites.youtube.blockedChannels;
    const exists = existing.some((c) => c.toLowerCase() === clean.toLowerCase());
    if (exists) return current;
    return {
      ...current,
      sites: {
        ...current.sites,
        youtube: {
          ...current.sites.youtube,
          blockedChannels: [...existing, clean],
        },
      },
    };
  }, storage);
}

export function exportSettingsJson(settings: AdShinobiSettings): string {
  return JSON.stringify(migrateSettings(settings), null, 2);
}

export const MAX_IMPORT_JSON_BYTES = 512_000;

export function importSettingsJson(jsonText: string): AdShinobiSettings {
  if (typeof jsonText !== 'string' || jsonText.length > MAX_IMPORT_JSON_BYTES) {
    throw new Error('Settings backup exceeds maximum allowed size (512 KB)');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON format');
  }
  if (!isRecord(parsed)) {
    throw new Error('Settings backup must be a JSON object');
  }
  return migrateSettings(parsed);
}

export function formatDayKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeCounts(raw: unknown): CategoryCounts {
  const base = createEmptyCounts();
  if (!isRecord(raw)) return base;
  for (const key of ALL_STAT_CATEGORIES) {
    const val = raw[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      base[key] = Math.floor(val);
    }
  }
  return base;
}

const MAX_TRACKED_SITES = 200;

export function normalizeStats(raw: unknown): StatsRecord {
  if (!isRecord(raw)) return structuredClone(DEFAULT_STATS);
  const daily: Record<string, CategoryCounts> = {};
  if (isRecord(raw.daily)) {
    for (const [dayKey, value] of Object.entries(raw.daily)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
        daily[dayKey] = normalizeCounts(value);
      }
    }
  }
  const bySite: Record<string, SiteStatEntry> = {};
  if (isRecord(raw.bySite)) {
    for (const [rawHost, value] of Object.entries(raw.bySite)) {
      const hostname = normalizeHostname(rawHost);
      if (!hostname || !isRecord(value)) continue;
      const counts = normalizeCounts(value.counts);
      const total = sumCounts(counts);
      if (total <= 0) continue;
      const lastSeen =
        typeof value.lastSeen === 'number' && Number.isFinite(value.lastSeen) && value.lastSeen > 0
          ? Math.floor(value.lastSeen)
          : 0;
      bySite[hostname] = { hostname, counts, total, lastSeen };
    }
  }
  const byHost: Record<string, number> = {};
  if (isRecord(raw.byHost)) {
    for (const [rawHost, count] of Object.entries(raw.byHost)) {
      const clean = normalizeHostname(rawHost);
      if (clean && typeof count === 'number' && Number.isFinite(count) && count > 0) {
        byHost[clean] = Math.floor(count);
      }
    }
  }
  for (const [host, entry] of Object.entries(bySite)) {
    byHost[host] = Math.max(byHost[host] ?? 0, entry.total);
  }
  return {
    totals: normalizeCounts(raw.totals),
    daily,
    bySite,
    byHost,
  };
}

export async function getStats(
  storage: KeyValueStorage = resolveDefaultStorage(),
): Promise<StatsRecord> {
  const result = await storage.get([STATS_STORAGE_KEY, LEGACY_STATS_STORAGE_KEY]);
  if (result[STATS_STORAGE_KEY] !== undefined) {
    return normalizeStats(result[STATS_STORAGE_KEY]);
  }
  if (result[LEGACY_STATS_STORAGE_KEY] !== undefined) {
    const migrated = normalizeStats(result[LEGACY_STATS_STORAGE_KEY]);
    await storage.set({ [STATS_STORAGE_KEY]: migrated });
    if (typeof storage.remove === 'function') {
      await storage.remove(LEGACY_STATS_STORAGE_KEY);
    }
    return migrated;
  }
  return normalizeStats(undefined);
}

export async function recordBlockedEvents(
  delta: Partial<CategoryCounts>,
  storage: KeyValueStorage = resolveDefaultStorage(),
  now: Date = new Date(),
  hostname?: string,
): Promise<StatsRecord> {
  const stats = await getStats(storage);
  const dayKey = formatDayKey(now);
  const dayBucket = stats.daily[dayKey] ?? createEmptyCounts();
  const cleanHost = hostname ? normalizeHostname(hostname) : '';
  const siteEntry = cleanHost
    ? (stats.bySite[cleanHost] ?? {
        hostname: cleanHost,
        counts: createEmptyCounts(),
        total: 0,
        lastSeen: now.getTime(),
      })
    : null;

  let hasChange = false;
  for (const cat of ALL_STAT_CATEGORIES) {
    const inc = delta[cat];
    if (typeof inc === 'number' && inc > 0) {
      const whole = Math.floor(inc);
      stats.totals[cat] += whole;
      dayBucket[cat] += whole;
      if (siteEntry) {
        siteEntry.counts[cat] += whole;
      }
      hasChange = true;
    }
  }

  if (!hasChange) return stats;

  stats.daily[dayKey] = dayBucket;
  if (siteEntry && cleanHost) {
    siteEntry.total = sumCounts(siteEntry.counts);
    siteEntry.lastSeen = now.getTime();
    stats.bySite[cleanHost] = siteEntry;

    // Cap local per-site history to MAX_TRACKED_SITES most recently active domains
    const hosts = Object.keys(stats.bySite);
    if (hosts.length > MAX_TRACKED_SITES) {
      hosts
        .sort((a, b) => (stats.bySite[a]?.lastSeen ?? 0) - (stats.bySite[b]?.lastSeen ?? 0))
        .slice(0, hosts.length - MAX_TRACKED_SITES)
        .forEach((stale) => {
          delete stats.bySite[stale];
        });
    }

    const nextByHost: Record<string, number> = {};
    for (const [host, entry] of Object.entries(stats.bySite)) {
      if (entry.total > 0) nextByHost[host] = entry.total;
    }
    stats.byHost = nextByHost;
  }

  // Prune daily history older than 30 days
  const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const cutoffKey = formatDayKey(cutoff);
  for (const key of Object.keys(stats.daily)) {
    if (key < cutoffKey) {
      delete stats.daily[key];
    }
  }

  await storage.set({ [STATS_STORAGE_KEY]: stats });
  return stats;
}

/**
 * Returns top sites sorted by total blocked items descending (ready for Analytics bar charts).
 */
export function getTopSitesStats(stats: StatsRecord, limit = 10): SiteStatEntry[] {
  const safeLimit = Math.max(1, Math.min(MAX_TRACKED_SITES, Math.floor(limit)));
  return Object.values(stats.bySite)
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total || b.lastSeen - a.lastSeen)
    .slice(0, safeLimit);
}

/**
 * Returns a chronological daily series for the last `days` days (zero-filled for quiet days).
 */
export function getDailyTrendSeries(
  stats: StatsRecord,
  days = 14,
  now: Date = new Date(),
): Array<{ date: string; total: number; counts: CategoryCounts }> {
  const safeDays = Math.max(1, Math.min(30, Math.floor(days)));
  const series: Array<{ date: string; total: number; counts: CategoryCounts }> = [];
  for (let offset = safeDays - 1; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const date = formatDayKey(d);
    const counts = stats.daily[date] ? { ...stats.daily[date] } : createEmptyCounts();
    series.push({ date, total: sumCounts(counts), counts });
  }
  return series;
}

export interface DailySeriesPoint {
  dayKey: string;
  shortLabel: string;
  fullLabel: string;
  counts: CategoryCounts;
  total: number;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export function getDailySeries(
  stats: StatsRecord,
  days = 7,
  now: Date = new Date(),
): DailySeriesPoint[] {
  const safeDays = Math.max(1, Math.min(30, Math.floor(days)));
  const points: DailySeriesPoint[] = [];

  for (let offset = safeDays - 1; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const dayKey = formatDayKey(d);
    const counts = stats.daily[dayKey] ? { ...stats.daily[dayKey] } : createEmptyCounts();
    const shortLabel =
      safeDays <= 7
        ? WEEKDAY_SHORT[d.getUTCDay()] ?? dayKey.slice(5)
        : `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
    const fullLabel = `${WEEKDAY_SHORT[d.getUTCDay()]}, ${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
    points.push({
      dayKey,
      shortLabel,
      fullLabel,
      counts,
      total: sumCounts(counts),
    });
  }
  return points;
}

export function getCountsForLastDays(
  stats: StatsRecord,
  days: number,
  now: Date = new Date(),
): CategoryCounts {
  const sum = createEmptyCounts();
  const safeDays = Math.max(1, Math.min(30, Math.floor(days)));
  for (let offset = 0; offset < safeDays; offset++) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = formatDayKey(d);
    const bucket = stats.daily[key];
    if (!bucket) continue;
    for (const cat of ALL_STAT_CATEGORIES) {
      sum[cat] += bucket[cat];
    }
  }
  return sum;
}

export function getLast7DaysCounts(
  stats: StatsRecord,
  now: Date = new Date(),
): CategoryCounts {
  return getCountsForLastDays(stats, 7, now);
}
