import { fastTextHash } from '@/core/domEngine';
import { scoreText } from '@/core/slopScorer';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { applySlopAction } from '@/ui/collapseStub';
import { createAdapterTracker } from './helpers';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export function createMediumAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const revealedSignatures = new Set<string>();
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = () => {
    // Dynamic DOM-only adapter
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    tracker.pruneDisconnected();

    const counts = createEmptyCounts();
    const med = settings.sites.medium;

    if (isFilteringPaused(settings) || !med.enabled) {
      reset();
      return { counts, total: 0 };
    }

    const handled = new Set<HTMLElement>();
    const allowAuthors = new Set(settings.allowlist.authors.map((a) => a.trim().toLowerCase()));

    // 1. Membership / Get-the-app promo banners
    if (med.hideMembershipNags) {
      const nags = doc.querySelectorAll<HTMLElement>(
        '[data-testid="membership-banner"], [data-testid="promo-banner"], [aria-label*="Get the Medium app"], [class*="meteredContent"] ~ div[role="dialog"]',
      );
      for (const nag of nags) {
        trackHide(nag, 'Medium membership nag', 'ads');
        handled.add(nag);
        counts.ads++;
      }
    }

    // 2. Sidebar staff picks / recommended clutter
    if (med.hideSidebarClutter) {
      const sidebars = doc.querySelectorAll<HTMLElement>(
        'aside [data-testid="staff-picks"], aside [data-testid="who-to-follow"], [data-testid="recommended-topics"]',
      );
      for (const sb of sidebars) {
        if (handled.has(sb)) continue;
        trackHide(sb, 'Medium sidebar clutter', 'shorts');
        handled.add(sb);
        counts.shorts++;
      }
    }

    // 3. Feed preview cards (optional AI slop)
    const cards = doc.querySelectorAll<HTMLElement>('article, [data-testid="post-preview"]');
    for (const card of cards) {
      if (handled.has(card)) continue;
      const authorEl = card.querySelector<HTMLAnchorElement>('a[href*="/@"]');
      const author = (authorEl?.textContent ?? '').trim().replace(/^@/, '');
      const normAuthor = author.toLowerCase();
      const text = (card.textContent ?? '').trim();
      const signature = `med-${fastTextHash(`${normAuthor}|${text.slice(0, 300)}`)}`;
      const isAllowlisted = normAuthor.length > 0 && allowAuthors.has(normAuthor);

      if (
        !settings.aiSlop.enabled ||
        !med.filterAiSlopPosts ||
        isAllowlisted ||
        revealedSignatures.has(signature)
      ) {
        tracker.clearSlopIfTracked(card);
        continue;
      }

      const result = scoreText(text, {
        sensitivity: settings.aiSlop.sensitivity,
        context: 'post',
      });

      if (result.verdict === 'slop') {
        applySlopAction(card, {
          mode: settings.aiSlop.mode,
          signature,
          reason: result.reasons[0] ?? 'AI slop article',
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
        tracker.slopTargets.add(card);
        counts.aiSlop++;
      } else {
        tracker.clearSlopIfTracked(card);
      }
    }

    tracker.restoreNotIn(handled);

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'medium',
    prepaintCss: '',
    styleId: 'adshinobi-prepaint-medium',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
