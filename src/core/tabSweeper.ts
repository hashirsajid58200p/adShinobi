import { isKnownClickunderUrl, isSiteTrusted } from './redirectGuard';
import { isFilteringPaused, isHostAllowlisted } from './storage';
import type { AdShinobiSettings } from './types';

export interface ChildTabEvalInput {
  openerTabId?: number;
  openerUrl?: string;
  url?: string;
  pendingUrl?: string;
  status?: string;
  elapsedMs: number;
  settings: AdShinobiSettings;
}

export interface ChildTabSweepDecision {
  close: boolean;
  reason: string;
}

const INTERNAL_SCHEME_PATTERN = /^(?:about:|chrome:|chrome-extension:|moz-extension:|edge:|view-source:)/i;

/**
 * Pure decision function determining whether a newly spawned child tab is a confirmed
 * clickunder/popunder tab.
 *
 * CRITICAL: Never close a tab whose URL is unknown/empty (e.g. `chrome://newtab`, `blob:`,
 * `data:`, or slow redirects when `tabs` permission is absent) or `about:blank`.
 * Close ONLY on positive evidence that the destination URL is a known clickunder/popunder.
 */
export function evaluateChildTabForSweep(input: ChildTabEvalInput): ChildTabSweepDecision {
  const {
    openerTabId,
    openerUrl = '',
    url = '',
    pendingUrl = '',
    settings,
  } = input;

  // Never touch manually opened tabs (Ctrl+T, '+' button, bookmarks)
  if (typeof openerTabId !== 'number') {
    return { close: false, reason: 'No opener tab' };
  }

  if (isFilteringPaused(settings) || !settings.antiRedirect.enabled) {
    return { close: false, reason: 'Anti-redirect disabled or paused' };
  }

  // Only ever sweep child tabs spawned by an actual http(s) website
  if (!openerUrl || !/^https?:\/\//i.test(openerUrl) || INTERNAL_SCHEME_PATTERN.test(openerUrl)) {
    return { close: false, reason: 'Non-web opener tab' };
  }

  // Respect per-site allowlist & trusted redirect sites on the opener page
  if (
    isSiteTrusted(openerUrl, settings.antiRedirect.trustedSites) ||
    isHostAllowlisted(openerUrl, settings.adBlock.allowlistedSites)
  ) {
    return { close: false, reason: 'Opener site is trusted or allowlisted' };
  }

  const candidateUrl = (pendingUrl || url).trim();

  // Never close tabs with unknown/empty/internal URLs (`chrome://newtab`, `about:blank`, `blob:`, `data:`, etc.)
  if (!candidateUrl || !/^https?:\/\//i.test(candidateUrl)) {
    return { close: false, reason: 'URL unknown or non-HTTP(S); never close without positive evidence' };
  }

  // Close ONLY on positive evidence: destination matches a known clickunder / rotating popunder URL
  if (isKnownClickunderUrl(candidateUrl)) {
    return { close: true, reason: 'Blocked clickunder tab' };
  }

  return { close: false, reason: 'Legitimate navigation' };
}

interface TrackedChildTab {
  openerTabId: number;
  openerUrl: string;
  isIncognito: boolean;
  createdAt: number;
  timerId: ReturnType<typeof setTimeout> | null;
}

export interface TabSweeperCallbacks {
  getSettings: () => Promise<AdShinobiSettings>;
  onSweptTab: (
    openerTabId: number,
    openerUrl: string,
    reason: string,
    isIncognito: boolean,
  ) => Promise<void>;
}

/**
 * Installs background MV3 tab listeners that auto-close clickunder tabs and orphaned
 * `about:blank` tabs left behind by DNR main_frame blocks, then restore focus to the opener tab.
 */
export function installTabSweeper(callbacks: TabSweeperCallbacks): void {
  if (!browser.tabs?.onCreated || !browser.tabs?.onUpdated) return;

  const tracked = new Map<number, TrackedChildTab>();

  const cleanup = (tabId: number) => {
    const entry = tracked.get(tabId);
    if (entry?.timerId) {
      clearTimeout(entry.timerId);
    }
    tracked.delete(tabId);
  };

  const inspectTab = async (
    tabId: number,
    urlHint?: string,
    pendingUrlHint?: string,
    statusHint?: string,
  ) => {
    const entry = tracked.get(tabId);
    if (!entry) return;

    const elapsedMs = Date.now() - entry.createdAt;
    // Stop tracking normal tabs after 4 seconds
    if (elapsedMs > 4000) {
      cleanup(tabId);
      return;
    }

    let url = urlHint ?? '';
    let pendingUrl = pendingUrlHint ?? '';
    let status = statusHint ?? '';

    try {
      const liveTab = await browser.tabs.get(tabId);
      url = liveTab.url ?? url;
      pendingUrl = (liveTab as { pendingUrl?: string }).pendingUrl ?? pendingUrl;
      status = liveTab.status ?? status;
    } catch {
      cleanup(tabId);
      return;
    }

    const settings = await callbacks.getSettings();
    const decision = evaluateChildTabForSweep({
      openerTabId: entry.openerTabId,
      openerUrl: entry.openerUrl,
      url,
      pendingUrl,
      status,
      elapsedMs,
      settings,
    });

    if (decision.close) {
      cleanup(tabId);
      try {
        await browser.tabs.remove(tabId);
      } catch {
        // Tab already closed
      }
      try {
        await browser.tabs.update(entry.openerTabId, { active: true });
      } catch {
        // Opener tab may no longer exist
      }
      await callbacks.onSweptTab(
        entry.openerTabId,
        entry.openerUrl,
        decision.reason,
        entry.isIncognito,
      );
      return;
    }

    // If the child tab resolved cleanly to a legitimate HTTP(S) page, stop tracking immediately
    const resolved = (pendingUrl || url).trim();
    if (/^https?:\/\//i.test(resolved) && !isKnownClickunderUrl(resolved)) {
      cleanup(tabId);
    }
  };

  browser.tabs.onCreated.addListener((tab) => {
    if (typeof tab.id !== 'number' || typeof tab.openerTabId !== 'number') return;
    const tabId = tab.id;
    const openerTabId = tab.openerTabId;
    const pendingUrl = (tab as { pendingUrl?: string }).pendingUrl ?? '';
    const initialUrl = tab.url ?? '';

    void (async () => {
      let openerUrl = '';
      let isIncognito = Boolean(tab.incognito);
      try {
        const opener = await browser.tabs.get(openerTabId);
        openerUrl = opener.url ?? '';
        isIncognito = isIncognito || Boolean(opener.incognito);
      } catch {
        // Fail closed for privacy if opener tab state cannot be read
        isIncognito = true;
      }

      if (!openerUrl || !/^https?:\/\//i.test(openerUrl)) {
        return;
      }

      const timerId = setTimeout(() => {
        cleanup(tabId);
      }, 4000);

      tracked.set(tabId, {
        openerTabId,
        openerUrl,
        isIncognito,
        createdAt: Date.now(),
        timerId,
      });

      await inspectTab(tabId, initialUrl, pendingUrl, tab.status);
    })();
  });

  browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (!tracked.has(tabId)) return;
    const pendingUrl = (tab as { pendingUrl?: string }).pendingUrl ?? '';
    void inspectTab(
      tabId,
      changeInfo.url ?? tab.url,
      pendingUrl,
      changeInfo.status ?? tab.status,
    );
  });

  browser.tabs.onRemoved.addListener((tabId) => {
    cleanup(tabId);
  });
}
