import type { AdapterCallbacks, SiteAdapter } from '@/adapters/types';
import { createDomObserver, injectEarlyStyle } from '@/core/domEngine';
import { mountOverlayAndRedirectShield } from '@/core/overlayShield';
import { extractDocumentSiteName } from '@/core/siteName';
import {
  addBlockedChannel,
  addBlockedDomain,
  addToAllowlist,
  ALL_STAT_CATEGORIES,
  createEmptyCounts,
  DEFAULT_SETTINGS,
  getSettings,
  isFilteringPaused,
  isHostAllowlisted,
  migrateSettings,
  SETTINGS_STORAGE_KEY,
} from '@/core/storage';
import type { CategoryCounts, AdShinobiSettings, RuntimeMessage } from '@/core/types';
import { isTrustedInteractiveAppHost } from '@/core/trustedApps';
import { createUniversalAdBlocker } from '@/core/universalAdBlocker';
import { extractCleanHostname, stripTrackingParams } from '@/core/urlCleaner';

export function mountContentAdapter(
  createAdapter: (callbacks: AdapterCallbacks) => SiteAdapter,
): void {
  mountOverlayAndRedirectShield();
  const universalAdBlocker = createUniversalAdBlocker();

  let currentSettings: AdShinobiSettings = structuredClone(DEFAULT_SETTINGS);
  let highWaterCounts: CategoryCounts = createEmptyCounts();
  let lastReportedKey = '';
  let observerCtrl: ReturnType<typeof createDomObserver> | null = null;

  const isSiteOff = (): boolean =>
    isFilteringPaused(currentSettings) ||
    isHostAllowlisted(window.location.href, currentSettings.adBlock.allowlistedSites);

  const getEffectiveSettings = (): AdShinobiSettings =>
    isSiteOff() ? { ...currentSettings, globalEnabled: false } : currentSettings;

  const maybeStripUrlTracking = () => {
    if (isSiteOff() || !currentSettings.stripTrackingParams) return;
    const cleaned = stripTrackingParams(window.location.href);
    if (cleaned !== window.location.href) {
      try {
        window.history.replaceState(window.history.state, '', cleaned);
      } catch {
        // Ignore cross-origin or restricted history calls
      }
    }
  };

  const adapter = createAdapter({
    onAllowAuthor: (author) => {
      void (async () => {
        currentSettings = await addToAllowlist('authors', author);
        runScan();
      })();
    },
    onAllowChannel: (channel) => {
      void (async () => {
        currentSettings = await addToAllowlist('channels', channel);
        runScan();
      })();
    },
    onAllowDomain: (domain) => {
      void (async () => {
        currentSettings = await addToAllowlist('domains', domain);
        runScan();
      })();
    },
    onBlockChannel: (channel) => {
      void (async () => {
        currentSettings = await addBlockedChannel(channel);
        runScan();
      })();
    },
    onBlockDomain: (domain) => {
      void (async () => {
        currentSettings = await addBlockedDomain(domain);
        runScan();
      })();
    },
    onRedirect: (targetUrl) => {
      try {
        window.history.replaceState(null, '', targetUrl);
        window.location.replace(targetUrl);
      } catch {
        window.location.href = targetUrl;
      }
    },
    onRequestRescan: () => {
      observerCtrl?.scheduleScan();
    },
  });

  const syncUserOriginCosmetics = () => {
    const enabled =
      !isSiteOff() && currentSettings.adBlock.enabled && currentSettings.adBlock.cosmeticFiltering;
    const msg: RuntimeMessage = enabled
      ? { type: 'INJECT_COSMETIC_CSS', url: window.location.href }
      : { type: 'REMOVE_COSMETIC_CSS' };
    try {
      void browser.runtime.sendMessage(msg).catch(() => {});
    } catch {
      // Ignore messaging error in test/restricted environments
    }
  };

  // 1. Pre-paint CSS via browser USER-origin insertCSS (invisible to page JS, per-domain scoped)
  syncUserOriginCosmetics();
  const initialEffective = getEffectiveSettings();
  universalAdBlocker.syncGates(document, initialEffective);

  if (adapter.prepaintCss) {
    injectEarlyStyle(document, adapter.styleId, adapter.prepaintCss);
  }
  adapter.syncGates(document, initialEffective);

  const isTopFrame = window === window.top;

  const reportToBackground = async (counts: CategoryCounts) => {
    const delta: Partial<CategoryCounts> = {};
    let hasDelta = false;
    for (const cat of ALL_STAT_CATEGORIES) {
      if (counts[cat] > highWaterCounts[cat]) {
        delta[cat] = counts[cat] - highWaterCounts[cat];
        highWaterCounts[cat] = counts[cat];
        hasDelta = true;
      }
    }

    if (!isTopFrame) {
      if (!hasDelta) return;
      const subMsg: RuntimeMessage = {
        type: 'REPORT_SUBFRAME_BLOCKED',
        delta,
      };
      try {
        await browser.runtime.sendMessage(subMsg);
      } catch {
        // Ignore background restart error
      }
      return;
    }

    const siteName = extractDocumentSiteName(document);
    const reportKey = `${window.location.href}|${siteName}|${ALL_STAT_CATEGORIES.map((c) => counts[c]).join(',')}`;
    if (!hasDelta && reportKey === lastReportedKey) {
      return;
    }
    lastReportedKey = reportKey;

    const msg: RuntimeMessage = {
      type: 'REPORT_TAB_STATUS',
      site: adapter.site,
      hostname: extractCleanHostname(window.location.href),
      ...(siteName ? { siteName } : {}),
      url: window.location.href,
      counts,
      ...(hasDelta ? { delta } : {}),
    };

    try {
      await browser.runtime.sendMessage(msg);
    } catch {
      // Background worker may be restarting; ignore silently
    }
  };

  const runScan = () => {
    if (isSiteOff()) {
      const offSettings = getEffectiveSettings();
      universalAdBlocker.syncGates(document, offSettings);
      adapter.syncGates(document, offSettings);
      adapter.reset(document);
      universalAdBlocker.reset(document);
      void reportToBackground(createEmptyCounts());
      return;
    }
    maybeStripUrlTracking();
    let counts = createEmptyCounts();
    try {
      const adapterRes = adapter.scan(document, currentSettings);
      counts = adapterRes.counts;
    } catch {
      // Keep universal AdBlocker resilient even if a site-specific adapter hits an unexpected DOM edge case
    }
    try {
      const universalAds = universalAdBlocker.scan(document, currentSettings);
      if (universalAds > 0) {
        counts.ads += universalAds;
      }
    } catch {
      // Never allow scan error to stall future observer passes
    }
    void reportToBackground(counts);
  };

  const attachObserver = () => {
    if (observerCtrl) return;
    observerCtrl = createDomObserver({
      doc: document,
      getRoot: () => document.body ?? document.documentElement,
      onScan: runScan,
      spaEvents: adapter.spaEvents,
      onNavigation: () => {
        highWaterCounts = createEmptyCounts();
        lastReportedKey = '';
        if (!isSiteOff()) {
          adapter.handleNavigation?.(document, currentSettings);
        } else {
          adapter.syncGates(document, getEffectiveSettings());
        }
      },
    });
  };

  // 2. Load real persisted settings and sync gates + start observer
  const bootstrap = async () => {
    try {
      currentSettings = await getSettings();
    } catch {
      currentSettings = structuredClone(DEFAULT_SETTINGS);
    }

    syncUserOriginCosmetics();
    const effective = getEffectiveSettings();
    universalAdBlocker.syncGates(document, effective);
    adapter.syncGates(document, effective);
    if (!isSiteOff()) {
      adapter.handleNavigation?.(document, currentSettings);
    }

    const isTrustedUniversalApp =
      adapter.site === null && isTrustedInteractiveAppHost(window.location.href);

    const startScanning = () => {
      if (isTrustedUniversalApp) {
        // Zero MutationObserver / polling overhead on trusted interactive apps (Meet, Docs, Figma, etc.)
        void reportToBackground(createEmptyCounts());
        return;
      }
      attachObserver();
      runScan();
      // Catch delayed sticky/betting banners injected or revealed after initial load
      window.setTimeout(runScan, 800);
      window.setTimeout(runScan, 2500);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startScanning, { once: true });
    } else {
      startScanning();
    }
  };

  void bootstrap();

  // 3. Live settings sync when user toggles anything in Popup or Options
  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const nextRaw = changes[SETTINGS_STORAGE_KEY]?.newValue;
    if (!nextRaw) return;
    currentSettings = migrateSettings(nextRaw);
    syncUserOriginCosmetics();
    const effective = getEffectiveSettings();
    universalAdBlocker.syncGates(document, effective);
    adapter.syncGates(document, effective);
    if (isSiteOff()) {
      adapter.reset(document);
      universalAdBlocker.reset(document);
      void reportToBackground(createEmptyCounts());
    } else {
      runScan();
    }
  });
}
