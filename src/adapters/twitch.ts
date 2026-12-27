import { applyRootGates } from '@/core/domEngine';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterScanResult, SiteAdapter } from './types';

export const TWITCH_PREPAINT_CSS = `
html[data-adshinobi-tw-ads="1"] [data-a-target="video-ad-banner"],
html[data-adshinobi-tw-ads="1"] .stream-display-ad__container,
html[data-adshinobi-tw-ads="1"] .channel-leaderboard,
html[data-adshinobi-tw-ads="1"] [data-test-selector="ad-banner-default-text"],
html[data-adshinobi-tw-ads="1"] .prime-offers__pill {
  display: none !important;
}

html[data-adshinobi-tw-sidebar="1"] [aria-label="Recommended Channels"],
html[data-adshinobi-tw-sidebar="1"] [data-a-target="side-nav-recommended-section"] {
  display: none !important;
}
`;

export function createTwitchAdapter(): SiteAdapter {
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = (doc: Document, settings: AdShinobiSettings) => {
    const active = !isFilteringPaused(settings) && settings.sites.twitch.enabled;
    applyRootGates(doc, {
      'data-adshinobi-tw-ads': active && settings.sites.twitch.hideAdBanners,
      'data-adshinobi-tw-sidebar': active && settings.sites.twitch.hideSidebarClutter,
    });
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    syncGates(doc, settings);
    const counts = createEmptyCounts();
    const tw = settings.sites.twitch;

    if (isFilteringPaused(settings) || !tw.enabled) {
      reset();
      return { counts, total: 0 };
    }

    // 1. Display / banner ad containers & Prime/Bits promos
    const banners = doc.querySelectorAll<HTMLElement>(
      '[data-a-target="video-ad-banner"], .stream-display-ad__container, [data-test-selector="ad-banner-default-text"], .prime-offers__pill, [data-testid="twitch-ad-banner"]',
    );
    for (const banner of banners) {
      if (tw.hideAdBanners) {
        trackHide(banner, 'Twitch ad banner', 'ads');
        counts.ads++;
      } else {
        tracker.restoreIfTracked(banner);
      }
    }

    // 2. Sidebar recommended channels
    const sidebars = doc.querySelectorAll<HTMLElement>(
      '[aria-label="Recommended Channels"], [data-a-target="side-nav-recommended-section"]',
    );
    for (const sb of sidebars) {
      if (tw.hideSidebarClutter) {
        trackHide(sb, 'Twitch sidebar recommended', 'shorts');
        counts.shorts++;
      } else {
        tracker.restoreIfTracked(sb);
      }
    }

    // 3. Promoted stream cards
    const cards = doc.querySelectorAll<HTMLElement>(
      '[data-target="directory-first-item"], article, [data-testid="twitch-stream-card"]',
    );
    for (const card of cards) {
      const isPromoted = hasExactLeafText(card, /^(?:promoted|sponsored|promoted by)$/i);
      if (tw.hidePromoted && isPromoted) {
        trackHide(card, 'Twitch Promoted stream', 'ads');
        counts.ads++;
      } else {
        tracker.restoreIfTracked(card);
      }
    }

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'twitch',
    prepaintCss: TWITCH_PREPAINT_CSS,
    styleId: 'adshinobi-prepaint-twitch',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
