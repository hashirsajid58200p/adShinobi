import { fastTextHash } from '@/core/domEngine';
import { scoreText } from '@/core/slopScorer';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { applySlopAction } from '@/ui/collapseStub';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export function createBlueskyAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const revealedSignatures = new Set<string>();
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = () => {
    // Dynamic DOM-only adapter
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    tracker.pruneDisconnected();

    const counts = createEmptyCounts();
    const bsky = settings.sites.bluesky;

    if (isFilteringPaused(settings) || !bsky.enabled) {
      reset();
      return { counts, total: 0 };
    }

    const allowAuthors = new Set(settings.allowlist.authors.map((a) => a.trim().toLowerCase()));

    // 1. Promo / Suggested feed banners & Trending sidebar modules
    const modules = doc.querySelectorAll<HTMLElement>(
      '[data-testid="trendingTopics"], [data-testid="suggestedFollows"], [data-testid="promoBanner"], aside > div',
    );
    for (const mod of modules) {
      const isPromo =
        mod.getAttribute('data-testid') === 'promoBanner' ||
        hasExactLeafText(mod, /^(?:promoted|sponsored|download the app)$/i);
      if (bsky.hidePromos && isPromo) {
        trackHide(mod, 'Bluesky promo', 'ads');
        counts.ads++;
        continue;
      }

      const isSuggested =
        mod.getAttribute('data-testid') === 'trendingTopics' ||
        mod.getAttribute('data-testid') === 'suggestedFollows' ||
        hasExactLeafText(mod, /^(?:trending|suggested for you|who to follow|discover new feeds)$/i);
      if (bsky.hideSuggested && isSuggested) {
        trackHide(mod, 'Bluesky suggested clutter', 'shorts');
        counts.shorts++;
        continue;
      }

      tracker.restoreIfTracked(mod);
    }

    // 2. Feed posts (optional AI slop filtering)
    const posts = doc.querySelectorAll<HTMLElement>(
      '[data-testid^="feedItem"], [data-testid="postThreadItem"], article',
    );
    for (const post of posts) {
      const authorEl = post.querySelector<HTMLAnchorElement>('a[href^="/profile/"]');
      const author = (authorEl?.textContent ?? '').trim().replace(/^@/, '');
      const normAuthor = author.toLowerCase();
      const text = (post.textContent ?? '').trim();
      const signature = `bsky-${fastTextHash(`${normAuthor}|${text.slice(0, 300)}`)}`;
      const isAllowlisted = normAuthor.length > 0 && allowAuthors.has(normAuthor);

      if (
        !settings.aiSlop.enabled ||
        !bsky.filterAiSlopPosts ||
        isAllowlisted ||
        revealedSignatures.has(signature)
      ) {
        tracker.clearSlopIfTracked(post);
        continue;
      }

      const result = scoreText(text, {
        sensitivity: settings.aiSlop.sensitivity,
        context: 'tweet',
        flagEngagementBait: true,
      });

      if (result.verdict === 'slop') {
        applySlopAction(post, {
          mode: settings.aiSlop.mode,
          signature,
          reason: result.reasons[0] ?? 'AI slop post',
          score: result.score,
          category: 'aiSlop',
          allowLabel: author ? `Allow @${author}` : undefined,
          onShowAnyway: () => {
            revealedSignatures.add(signature);
            callbacks.onRequestRescan?.();
          },
          onAllow: normAuthor
            ? () => {
                callbacks.onAllowAuthor?.(normAuthor);
                callbacks.onRequestRescan?.();
              }
            : undefined,
        });
        tracker.slopTargets.add(post);
        counts.aiSlop++;
      } else {
        tracker.clearSlopIfTracked(post);
      }
    }

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'bluesky',
    prepaintCss: '',
    styleId: 'adshinobi-prepaint-bluesky',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
