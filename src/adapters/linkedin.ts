import { applyRootGates, fastTextHash } from '@/core/domEngine';
import { scoreText } from '@/core/slopScorer';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { applySlopAction, clearSlopUiForTarget } from '@/ui/collapseStub';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export const LINKEDIN_PREPAINT_CSS = `
html[data-adshinobi-li-sidebar="1"] aside.scaffold-layout__aside,
html[data-adshinobi-li-sidebar="1"] [data-view-name="news-module"],
html[data-adshinobi-li-sidebar="1"] .news-module,
html[data-adshinobi-li-sidebar="1"] .ad-banner-container {
  display: none !important;
}
`;

function extractPostInfo(post: HTMLElement): { author: string; text: string } {
  const author = (
    post.querySelector(
      '.update-components-actor__name span[aria-hidden="true"], .update-components-actor__title span, [data-testid="actor-name"]',
    )?.textContent ?? ''
  ).trim();
  const body = (
    post.querySelector(
      '.feed-shared-update-v2__description, .update-components-text, [data-testid="post-text"]',
    )?.textContent ?? ''
  ).trim();
  return { author, text: body };
}

export function createLinkedInAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const revealedSignatures = new Set<string>();
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = (doc: Document, settings: AdShinobiSettings) => {
    const active = !isFilteringPaused(settings) && settings.sites.linkedin.enabled;
    applyRootGates(doc, {
      'data-adshinobi-li-sidebar': active && settings.sites.linkedin.hideSidebarClutter,
    });
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    syncGates(doc, settings);
    const counts = createEmptyCounts();
    const li = settings.sites.linkedin;

    if (isFilteringPaused(settings) || !li.enabled) {
      reset();
      return { counts, total: 0 };
    }

    const allowAuthors = new Set(settings.allowlist.authors.map((a) => a.trim().toLowerCase()));

    // 1. Sidebar news / ads / games clutter
    const sidebarNodes = doc.querySelectorAll<HTMLElement>(
      '[data-view-name="news-module"], .news-module, .ad-banner-container, aside.scaffold-layout__aside .artdeco-card',
    );
    for (const node of sidebarNodes) {
      if (li.hideSidebarClutter) {
        trackHide(node, 'LinkedIn sidebar clutter', 'ads');
      } else {
        tracker.restoreIfTracked(node);
      }
    }

    // 2. Feed posts
    const posts = doc.querySelectorAll<HTMLElement>(
      '.feed-shared-update-v2, div[data-urn^="urn:li:activity"], [data-testid="linkedin-post"]',
    );
    for (const post of posts) {
      const outer = post.closest<HTMLElement>('[data-id]') ?? post;
      const isPromoted = hasExactLeafText(outer, /^promoted$/i);
      if (li.hidePromoted && isPromoted) {
        clearSlopUiForTarget(outer);
        trackHide(outer, 'LinkedIn Promoted', 'ads');
        counts.ads++;
        continue;
      }

      const isSuggested = hasExactLeafText(
        outer,
        /^(?:suggested|recommended for you|jobs recommended for you)$/i,
      );
      if (li.hideSuggested && isSuggested) {
        clearSlopUiForTarget(outer);
        trackHide(outer, 'LinkedIn Suggested', 'shorts');
        counts.shorts++;
        continue;
      }

      tracker.restoreIfTracked(outer);

      // 3. Optional AI Slop Remover (opt-in)
      const { author, text } = extractPostInfo(outer);
      const normAuthor = author.toLowerCase();
      const isAllowlisted = normAuthor.length > 0 && allowAuthors.has(normAuthor);
      const signature = `li-${fastTextHash(`${normAuthor}|${text.slice(0, 300)}`)}`;

      if (
        !settings.aiSlop.enabled ||
        !li.filterAiSlopPosts ||
        isAllowlisted ||
        revealedSignatures.has(signature)
      ) {
        tracker.clearSlopIfTracked(outer);
        continue;
      }

      const result = scoreText(text, {
        sensitivity: settings.aiSlop.sensitivity,
        context: 'post',
        flagEngagementBait: true,
      });

      if (result.verdict === 'slop') {
        applySlopAction(outer, {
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
        tracker.slopTargets.add(outer);
        counts.aiSlop++;
      } else {
        tracker.clearSlopIfTracked(outer);
      }
    }

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'linkedin',
    prepaintCss: LINKEDIN_PREPAINT_CSS,
    styleId: 'adshinobi-prepaint-linkedin',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
