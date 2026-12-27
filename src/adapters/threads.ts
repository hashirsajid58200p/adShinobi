import { fastTextHash } from '@/core/domEngine';
import { scoreText } from '@/core/slopScorer';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { applySlopAction, clearSlopUiForTarget } from '@/ui/collapseStub';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export function createThreadsAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const revealedSignatures = new Set<string>();
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = () => {
    // Dynamic DOM-only adapter
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    const counts = createEmptyCounts();
    const th = settings.sites.threads;

    if (isFilteringPaused(settings) || !th.enabled) {
      reset();
      return { counts, total: 0 };
    }

    const allowAuthors = new Set(settings.allowlist.authors.map((a) => a.trim().toLowerCase()));
    const posts = doc.querySelectorAll<HTMLElement>(
      '[data-pressable-container="true"], article, [data-testid="threads-post"]',
    );

    for (const post of posts) {
      const isSponsored = hasExactLeafText(post, /^(?:sponsored|paid partnership)$/i);
      if (th.hideSponsored && isSponsored) {
        clearSlopUiForTarget(post);
        trackHide(post, 'Threads Sponsored', 'ads');
        counts.ads++;
        continue;
      }

      const isSuggested = hasExactLeafText(post, /^(?:suggested for you|get the app)$/i);
      if (th.hideSuggested && isSuggested) {
        clearSlopUiForTarget(post);
        trackHide(post, 'Threads Suggested', 'shorts');
        counts.shorts++;
        continue;
      }

      tracker.restoreIfTracked(post);

      const authorLink = post.querySelector<HTMLAnchorElement>('a[href^="/@"]');
      const author = (authorLink?.textContent ?? '').trim().replace(/^@/, '');
      const normAuthor = author.toLowerCase();
      const text = (post.textContent ?? '').trim();
      const signature = `th-${fastTextHash(`${normAuthor}|${text.slice(0, 300)}`)}`;
      const isAllowlisted = normAuthor.length > 0 && allowAuthors.has(normAuthor);

      if (
        !settings.aiSlop.enabled ||
        !th.filterAiSlopPosts ||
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
          reason: result.reasons[0] ?? 'AI slop thread',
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
    site: 'threads',
    prepaintCss: '',
    styleId: 'adshinobi-prepaint-threads',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
