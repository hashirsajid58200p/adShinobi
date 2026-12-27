import { applyRootGates } from '@/core/domEngine';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterScanResult, SiteAdapter } from './types';

export const FACEBOOK_PREPAINT_CSS = `
html[data-adshinobi-fb-reels="1"] [aria-label="Reels"],
html[data-adshinobi-fb-reels="1"] [data-adshinobi-fb-reels-shelf] {
  display: none !important;
}

html[data-adshinobi-fb-stories="1"] [aria-label="Stories"],
html[data-adshinobi-fb-stories="1"] [data-pagelet="Stories"] {
  display: none !important;
}
`;

const FB_LEAF_SELECTOR = 'span, div, a, h2, h3, h4';

export function createFacebookAdapter(): SiteAdapter {
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = (doc: Document, settings: AdShinobiSettings) => {
    const active = !isFilteringPaused(settings) && settings.sites.facebook.enabled;
    applyRootGates(doc, {
      'data-adshinobi-fb-reels': active && settings.sites.facebook.hideReels,
      'data-adshinobi-fb-stories': active && settings.sites.facebook.hideStories,
    });
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    syncGates(doc, settings);
    const counts = createEmptyCounts();
    const fb = settings.sites.facebook;

    if (isFilteringPaused(settings) || !fb.enabled) {
      reset();
      return { counts, total: 0 };
    }

    // 1. Stories tray
    const storiesNodes = doc.querySelectorAll<HTMLElement>(
      '[aria-label="Stories"], [data-pagelet="Stories"]',
    );
    for (const stories of storiesNodes) {
      if (fb.hideStories) {
        trackHide(stories, 'Facebook Stories', 'shorts');
        counts.shorts++;
      } else {
        tracker.restoreIfTracked(stories);
      }
    }

    // 2. Reels shelves & Reels nav links
    const reelsShelves = doc.querySelectorAll<HTMLElement>(
      '[data-adshinobi-fb-reels-shelf], [aria-label="Reels"], [data-pagelet^="FeedUnit"]',
    );
    const handledUnits = new Set<HTMLElement>();

    for (const unit of reelsShelves) {
      if (handledUnits.has(unit)) continue;
      const isReelsShelf =
        unit.hasAttribute('data-adshinobi-fb-reels-shelf') ||
        unit.getAttribute('aria-label') === 'Reels' ||
        hasExactLeafText(unit, /^reels(?: and short videos)?$/i, FB_LEAF_SELECTOR) ||
        unit.querySelector('a[href*="/reel/"]') !== null;

      if (isReelsShelf) {
        if (fb.hideReels) {
          trackHide(unit, 'Facebook Reels', 'shorts');
          handledUnits.add(unit);
          counts.shorts++;
          continue;
        }
        tracker.restoreIfTracked(unit);
      }

      const isPymk = hasExactLeafText(unit, /^people you may know$/i, FB_LEAF_SELECTOR);
      if (isPymk) {
        if (fb.hidePeopleYouMayKnow) {
          trackHide(unit, 'People You May Know', 'ads');
          handledUnits.add(unit);
          counts.ads++;
          continue;
        }
        tracker.restoreIfTracked(unit);
      }
    }

    // 3. Feed posts (`[role="article"]`)
    const articles = doc.querySelectorAll<HTMLElement>('[role="article"]');
    for (const article of articles) {
      const outer = article.closest<HTMLElement>('[data-pagelet^="FeedUnit"]') ?? article;
      if (handledUnits.has(outer)) continue;

      const isSponsored =
        hasExactLeafText(article, /^sponsored$/i, FB_LEAF_SELECTOR) ||
        article.querySelector('a[aria-label="Sponsored"]') !== null;
      if (fb.hideSponsored && isSponsored) {
        trackHide(outer, 'Facebook Sponsored', 'ads');
        handledUnits.add(outer);
        counts.ads++;
        continue;
      }

      const isReelCard = article.querySelector('a[href*="/reel/"]') !== null;
      if (fb.hideReels && isReelCard) {
        trackHide(outer, 'Facebook Reel', 'shorts');
        handledUnits.add(outer);
        counts.shorts++;
        continue;
      }

      tracker.restoreIfTracked(outer);
    }

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'facebook',
    prepaintCss: FACEBOOK_PREPAINT_CSS,
    styleId: 'adshinobi-prepaint-facebook',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
