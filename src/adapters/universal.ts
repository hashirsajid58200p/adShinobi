import { createEmptyCounts } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import type { AdapterScanResult, SiteAdapter } from './types';

/**
 * Universal fallback adapter for every non-social website (unofficial streaming,
 * news, download portals, blogs, forums, etc.).
 * Works together with `createUniversalAdBlocker` and `mountOverlayAndRedirectShield`
 * mounted by `contentRuntime.ts`.
 */
export function createUniversalAdapter(): SiteAdapter {
  return {
    site: null,
    prepaintCss: '',
    styleId: 'adshinobi-prepaint-universal',
    spaEvents: [],
    syncGates(_doc: Document, _settings: AdShinobiSettings) {
      // Handled by UniversalAdBlocker + OverlayShield
    },
    scan(_doc: Document, _settings: AdShinobiSettings): AdapterScanResult {
      return {
        counts: createEmptyCounts(),
        total: 0,
      };
    },
    reset(_doc: Document) {
      // Handled by UniversalAdBlocker
    },
  };
}
