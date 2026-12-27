import { fastTextHash } from '@/core/domEngine';
import { scoreText } from '@/core/slopScorer';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { applySlopAction, clearSlopUiForTarget } from '@/ui/collapseStub';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export function createTumblrAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const revealedSignatures = new Set<string>();
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = () => {
    // Dynamic DOM-only adapter
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    tracker.pruneDisconnected();

    const counts = createEmptyCounts();
    const tumblr = settings.sites.tumblr;

    if (isFilteringPaused(settings) || !tumblr.enabled) {
      reset();
      return { counts, total: 0 };
    }

    const handled = new Set<HTMLElement>();
    const allowAuthors = new Set(settings.allowlist.authors.map((a) => a.trim().toLowerCase()));

    // 1. Sidebar recommended blogs / radar clutter
    if (tumblr.hideSidebarClutter) {
      const sidebars = doc.querySelectorAll<HTMLElement>(
        '[data-testid="recommended-blogs"], aside [aria-label*="Check out these blogs"], aside [aria-label*="Radar"]',
      );
      for (const sb of sidebars) {
        trackHide(sb, 'Tumblr sidebar clutter', 'shorts');
        handled.add(sb);
        counts.shorts++;
      }
    }

    // 2. Dashboard posts (Sponsored / Blaze + optional AI slop)
    const posts = doc.querySelectorAll<HTMLElement>('article, [data-testid="tumblr-post"]');
    for (const post of posts) {
      const isSponsored =
        post.hasAttribute('data-is-sponsored') ||
        hasExactLeafText(post, /^(?:sponsored|blazed|promoted|advertisement)$/i);
      if (tumblr.hideSponsored && isSponsored) {
        clearSlopUiForTarget(post);
        trackHide(post, 'Tumblr Sponsored / Blaze', 'ads');
        handled.add(post);
        counts.ads++;
        continue;
      }

      const authorEl = post.querySelector<HTMLAnchorElement>('header a[href]');
      const author = (authorEl?.textContent ?? '').trim();
      const normAuthor = author.toLowerCase();
      const text = (post.textContent ?? '').trim();
      const signature = `tumblr-${fastTextHash(`${normAuthor}|${text.slice(0, 300)}`)}`;
      const isAllowlisted = normAuthor.length > 0 && allowAuthors.has(normAuthor);

      if (
        !settings.aiSlop.enabled ||
        !tumblr.filterAiSlopPosts ||
        isAllowlisted ||
        revealedSignatures.has(signature)
      ) {
        tracker.clearSlopIfTracked(post);
        continue;
      }

      const result = scoreText(text, {
        sensitivity: settings.aiSlop.sensitivity,
        context: 'post',
      });

      if (result.verdict === 'slop') {
        applySlopAction(post, {
          mode: settings.aiSlop.mode,
          signature,
          reason: result.reasons[0] ?? 'AI slop post',
          score: result.score,
          category: 'aiSlop',
          allowLabel: author ? `Allow ${author}` : undefined,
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

    tracker.restoreNotIn(handled);

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'tumblr',
    prepaintCss: '',
    styleId: 'adshinobi-prepaint-tumblr',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
