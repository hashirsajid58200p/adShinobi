import { applyRootGates, fastTextHash } from '@/core/domEngine';
import { scoreText } from '@/core/slopScorer';
import { createEmptyCounts, isFilteringPaused, sumCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { applySlopAction, clearSlopUiForTarget } from '@/ui/collapseStub';
import { createAdapterTracker, hasExactLeafText } from './helpers';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export const PINTEREST_PREPAINT_CSS = `
html[data-adshinobi-pin-ads="1"] [data-test-id="pin-promoted"],
html[data-adshinobi-pin-ads="1"] [data-test-id="promoted-pin-badge"] {
  display: none !important;
}
`;

export function createPinterestAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const revealedSignatures = new Set<string>();
  const tracker = createAdapterTracker();
  const { trackHide, reset } = tracker;

  const syncGates = (doc: Document, settings: AdShinobiSettings) => {
    const active = !isFilteringPaused(settings) && settings.sites.pinterest.enabled;
    applyRootGates(doc, {
      'data-adshinobi-pin-ads': active && settings.sites.pinterest.hidePromoted,
    });
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    syncGates(doc, settings);
    const counts = createEmptyCounts();
    const pin = settings.sites.pinterest;

    if (isFilteringPaused(settings) || !pin.enabled) {
      reset();
      return { counts, total: 0 };
    }

    const pins = doc.querySelectorAll<HTMLElement>(
      '[data-test-id="pin"], [data-test-id="pin-promoted"], [data-grid-item="true"], [data-testid="pinterest-pin"]',
    );

    for (const item of pins) {
      const isPromoted =
        item.getAttribute('data-test-id') === 'pin-promoted' ||
        item.querySelector('[data-test-id="promoted-pin-badge"]') !== null ||
        hasExactLeafText(item, /^(?:promoted|promoted by|sponsored)$/i);

      if (pin.hidePromoted && isPromoted) {
        clearSlopUiForTarget(item);
        trackHide(item, 'Promoted Pin', 'ads');
        counts.ads++;
        continue;
      }

      const isShopping =
        hasExactLeafText(item, /^(?:shop similar|shop the look|buy now)$/i) ||
        item.querySelector('[data-test-id="shop-similar"]') !== null;

      if (pin.hideShoppingClutter && isShopping) {
        clearSlopUiForTarget(item);
        trackHide(item, 'Pinterest Shopping clutter', 'shorts');
        counts.shorts++;
        continue;
      }

      tracker.restoreIfTracked(item);

      // Optional AI Slop pin check
      const text = (item.textContent ?? '').trim();
      const signature = `pin-${fastTextHash(text.slice(0, 260))}`;
      if (
        !settings.aiSlop.enabled ||
        !pin.filterAiSlopPins ||
        revealedSignatures.has(signature)
      ) {
        tracker.clearSlopIfTracked(item);
        continue;
      }

      const result = scoreText(text, {
        sensitivity: settings.aiSlop.sensitivity,
        context: 'post',
      });
      if (result.verdict === 'slop') {
        applySlopAction(item, {
          mode: settings.aiSlop.mode,
          signature,
          reason: result.reasons[0] ?? 'AI slop pin',
          score: result.score,
          category: 'aiSlop',
          onShowAnyway: () => {
            revealedSignatures.add(signature);
            callbacks.onRequestRescan?.();
          },
        });
        tracker.slopTargets.add(item);
        counts.aiSlop++;
      } else {
        tracker.clearSlopIfTracked(item);
      }
    }

    return { counts, total: sumCounts(counts) };
  };

  return {
    site: 'pinterest',
    prepaintCss: PINTEREST_PREPAINT_CSS,
    styleId: 'adshinobi-prepaint-pinterest',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
