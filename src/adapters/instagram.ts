import { applyRootGates } from '@/core/domEngine';
import { createEmptyCounts, isFilteringPaused, isHostAllowlisted, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { getInstagramReelsRedirectUrl } from '@/core/urlCleaner';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export const INSTAGRAM_PREPAINT_CSS = `
html[data-adshinobi-ig-reels="1"] nav a[href="/reels/"],
html[data-adshinobi-ig-reels="1"] a[href="/reels/"],
html[data-adshinobi-ig-reels="1"] [data-adshinobi-ig-reels-shelf] {
  display: none !important;
}
`;

export function createInstagramAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = (doc: Document, settings: AdShinobiSettings) => {
    const href = doc.defaultView?.location?.href ?? '';
    const siteAllowlisted = Boolean(href && isHostAllowlisted(href, settings.adBlock.allowlistedSites));
    const active = !isFilteringPaused(settings) && settings.sites.instagram.enabled && !siteAllowlisted;
    applyRootGates(doc, {
      'data-adshinobi-ig-reels': active && settings.sites.instagram.hideReels,
    });
  };

  const handleNavigation = (doc: Document, settings: AdShinobiSettings) => {
    syncGates(doc, settings);
    const href = doc.defaultView?.location?.href;
    if (!href) return;
    if (isHostAllowlisted(href, settings.adBlock.allowlistedSites)) return;
    const active = !isFilteringPaused(settings) && settings.sites.instagram.enabled;
    if (!active || !settings.sites.instagram.redirectReels) return;
    const target = getInstagramReelsRedirectUrl(href);
    if (target && target !== href) {
      callbacks.onRedirect?.(target);
    }
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    syncGates(doc, settings);
    const counts = createEmptyCounts();
    const ig = settings.sites.instagram;
    const href = doc.defaultView?.location?.href ?? '';
    const siteAllowlisted = Boolean(href && isHostAllowlisted(href, settings.adBlock.allowlistedSites));

    if (isFilteringPaused(settings) || !ig.enabled || siteAllowlisted) {
      reset();
      return { counts, total: 0 };
    }

    if (ig.redirectReels) {
      const href = doc.defaultView?.location?.href;
      if (href) {
        const target = getInstagramReelsRedirectUrl(href);
        if (target && target !== href) {
          callbacks.onRedirect?.(target);
        }
      }
    }

    // 1. Reels navigation links & Reels shelves
    const reelNavLinks = doc.querySelectorAll<HTMLElement>(
      'nav a[href="/reels/"], a[href="/reels/"], [data-adshinobi-ig-reels-shelf]',
    );
    for (const node of reelNavLinks) {
      const container = node.closest<HTMLElement>('li, [data-adshinobi-ig-reels-shelf]') ?? node;
      if (ig.hideReels) {
        trackHide(container, 'Instagram Reels', 'shorts');
        counts.shorts++;
      } else {
        tracker.restoreIfTracked(container);
      }
    }

    // 2. Feed articles (Reels in feed, Sponsored posts, Suggested posts)
    const articles = doc.querySelectorAll<HTMLElement>('article');
    for (const article of articles) {
      const isSponsored = hasExactLeafText(article, /^sponsored$/i);
      if (ig.hideSponsored && isSponsored) {
        trackHide(article, 'Instagram Sponsored', 'ads');
        counts.ads++;
        continue;
      }

      const isReelPost =
        article.querySelector('a[href*="/reel/"], a[href*="/reels/"]') !== null ||
        hasExactLeafText(article, /^reels?$/i);
      if (ig.hideReels && isReelPost) {
        trackHide(article, 'Instagram Reel', 'shorts');
        counts.shorts++;
        continue;
      }

      const isSuggested = hasExactLeafText(article, /^suggested for you$/i);
      if (ig.hideSuggested && isSuggested) {
        trackHide(article, 'Instagram Suggested', 'aiSlop');
        counts.aiSlop++;
        continue;
      }

      tracker.restoreIfTracked(article);
    }

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'instagram',
    prepaintCss: INSTAGRAM_PREPAINT_CSS,
    styleId: 'adshinobi-prepaint-instagram',
    spaEvents: [],
    syncGates,
    scan,
    reset,
    handleNavigation,
  };
}
