import {
  getCloudSyncStatus,
  pullSettingsFromCloudSync,
  pushSettingsToCloudSync,
  SYNC_SETTINGS_KEY,
} from '@/core/cloudSync';
import {
  clearTrackedCosmeticTab,
  injectCosmeticCssForFrame,
  removeCosmeticCssForFrame,
} from '@/core/cosmeticInjector';
import { syncDnrRules } from '@/core/dnrManager';
import { syncMainWorldScripts } from '@/core/mainWorldManager';
import {
  clearExpiredPauses,
  createEmptyCounts,
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  getSettings,
  getStats,
  isFilteringPaused,
  migrateLegacyStorage,
  migrateSettings,
  recordBlockedEvents,
  saveSettings,
  SETTINGS_STORAGE_KEY,
  shouldTrackStatsForTab,
  STATS_STORAGE_KEY,
  sumCounts,
  SYNC_LAST_AT_KEY,
} from '@/core/storage';
import { installTabSweeper } from '@/core/tabSweeper';
import type { AdShinobiSettings, RuntimeMessage, SessionTabStatus } from '@/core/types';
import { detectSiteFromUrl, extractCleanHostname } from '@/core/urlCleaner';

const TAB_STATUS_PREFIX = 'adshinobi_tab_';
const PAUSE_RESUME_ALARM = 'adshinobi_pause_resume';
const LEGACY_PAUSE_RESUME_ALARM = 'webbroom_pause_resume';

function getSessionStorageArea() {
  return browser.storage.session ?? browser.storage.local;
}

// Serializes read-modify-write storage updates so concurrent main-frame + subframe reports never drop counts
let storageWriteChain: Promise<void> = Promise.resolve();
function enqueueStorageWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = storageWriteChain.then(task, task);
  storageWriteChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function formatBadgeCount(count: number): string {
  if (count <= 0) return '';
  if (count > 999) return '999+';
  return String(count);
}

let lastIconPausedState: boolean | null = null;
async function syncActionIcon(paused: boolean): Promise<void> {
  if (lastIconPausedState === paused || typeof browser.action?.setIcon !== 'function') return;
  lastIconPausedState = paused;
  const prefix = paused ? 'icon-paused' : 'icon';
  try {
    await browser.action.setIcon({
      path: {
        16: `/icons/${prefix}-16.png`,
        32: `/icons/${prefix}-32.png`,
        48: `/icons/${prefix}-48.png`,
        128: `/icons/${prefix}-128.png`,
      },
    });
  } catch {
    lastIconPausedState = null;
  }
}

async function updateTabBadge(tabId: number, total: number): Promise<void> {
  try {
    await browser.action.setBadgeText({
      tabId,
      text: formatBadgeCount(total),
    });
    if (total > 0) {
      await browser.action.setBadgeBackgroundColor({
        tabId,
        color: '#16A34A',
      });
      if (typeof browser.action.setBadgeTextColor === 'function') {
        await browser.action.setBadgeTextColor({
          tabId,
          color: '#FFFFFF',
        });
      }
    }
  } catch {
    // Tab may have closed before badge update completed
  }
}

export default defineBackground(() => {
  const checkAndRecoverExpiredPause = async (settings?: AdShinobiSettings) => {
    try {
      const current = settings ?? (await getSettings());
      const now = Date.now();
      const { next, changed } = clearExpiredPauses(current, now);
      if (changed) {
        const resumed = await saveSettings(next);
        await schedulePauseResume(resumed);
        await Promise.all([
          syncDnrRules(resumed),
          syncMainWorldScripts(resumed),
          syncActionIcon(isFilteringPaused(resumed)),
        ]);
        return;
      }
      await schedulePauseResume(current);
    } catch {
      // Ignore transient storage errors during wake
    }
  };

  const schedulePauseResume = async (settings: AdShinobiSettings) => {
    try {
      await browser.alarms?.clear(PAUSE_RESUME_ALARM);
      await browser.alarms?.clear(LEGACY_PAUSE_RESUME_ALARM);
    } catch {
      // Ignore alarms cleanup error
    }
    const now = Date.now();
    const upcoming: number[] = [];
    if (settings.pause.pausedUntil !== null && !settings.pause.pausedIndefinitely) {
      upcoming.push(settings.pause.pausedUntil);
    }
    for (const until of Object.values(settings.pause.sitePauses ?? {})) {
      if (typeof until === 'number' && Number.isFinite(until)) {
        upcoming.push(until);
      }
    }
    if (upcoming.length === 0) return;

    const earliest = Math.min(...upcoming);
    if (earliest <= now) {
      await checkAndRecoverExpiredPause(settings);
      return;
    }

    try {
      browser.alarms?.create(PAUSE_RESUME_ALARM, { when: earliest });
    } catch {
      // Ignore alarms scheduling error in unsupported environments
    }
  };

  if (browser.alarms?.onAlarm) {
    browser.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === PAUSE_RESUME_ALARM || alarm.name === LEGACY_PAUSE_RESUME_ALARM) {
        void checkAndRecoverExpiredPause();
      }
    });
  }

  const initializeRules = async () => {
    try {
      await migrateLegacyStorage();
      const settings = await getSettings();
      await Promise.all([
        syncDnrRules(settings),
        syncMainWorldScripts(settings),
        syncActionIcon(isFilteringPaused(settings)),
      ]);
      await schedulePauseResume(settings);
    } catch {
      // Ignore transient startup error
    }
  };

  // Sync DNR rules & pause alarm whenever the MV3 service worker wakes up
  void initializeRules();

  browser.runtime.onInstalled.addListener(async () => {
    try {
      await migrateLegacyStorage();
      // If fresh install on a new device with zero local settings yet, auto-restore from profile sync
      const existingLocal = await browser.storage.local.get(SETTINGS_STORAGE_KEY);
      let settings = await getSettings();
      if (existingLocal[SETTINGS_STORAGE_KEY] === undefined) {
        const synced = await pullSettingsFromCloudSync();
        if (synced && synced.settings.cloudSyncEnabled) {
          settings = synced.settings;
        }
      }
      const saved = await saveSettings(settings ?? DEFAULT_SETTINGS);
      const stats = await getStats();
      await browser.storage.local.set({ [STATS_STORAGE_KEY]: stats ?? DEFAULT_STATS });
      await Promise.all([
        syncDnrRules(saved),
        syncMainWorldScripts(saved),
        syncActionIcon(isFilteringPaused(saved)),
      ]);
      await schedulePauseResume(saved);
    } catch {
      // Ignore transient install storage error
    }
  });

  if (browser.runtime.onStartup) {
    browser.runtime.onStartup.addListener(() => {
      void initializeRules();
    });
  }

  // Firefox MV3 treats host_permissions as user-granted; re-sync DNR & MAIN-world scripts
  // immediately once the user grants site access so no browser restart is needed.
  if (browser.permissions?.onAdded) {
    browser.permissions.onAdded.addListener(() => {
      void initializeRules();
    });
  }

  if (browser.tabs?.onActivated) {
    browser.tabs.onActivated.addListener(() => {
      void checkAndRecoverExpiredPause();
    });
  }

  let suppressNextSyncPush = false;

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'sync') {
      const syncedRaw = changes[SYNC_SETTINGS_KEY]?.newValue;
      if (!syncedRaw) return;
      void (async () => {
        const localSettings = await getSettings();
        if (!localSettings.cloudSyncEnabled) return;
        const incoming = migrateSettings(syncedRaw);
        if (JSON.stringify(incoming) === JSON.stringify(localSettings)) return;
        suppressNextSyncPush = true;
        try {
          await saveSettings(incoming);
        } finally {
          suppressNextSyncPush = false;
        }
      })().catch(() => {
        suppressNextSyncPush = false;
      });
      return;
    }
    if (areaName !== 'local') return;
    const nextRaw = changes[SETTINGS_STORAGE_KEY]?.newValue;
    if (!nextRaw) return;
    const nextSettings = migrateSettings(nextRaw);
    void syncDnrRules(nextSettings);
    void syncMainWorldScripts(nextSettings);
    void syncActionIcon(isFilteringPaused(nextSettings));
    void schedulePauseResume(nextSettings);
    if (nextSettings.cloudSyncEnabled && !suppressNextSyncPush) {
      void pushSettingsToCloudSync(nextSettings).then((res) => {
        if (res.ok && res.updatedAt) {
          void browser.storage.local.set({ [SYNC_LAST_AT_KEY]: res.updatedAt }).catch(() => {});
        }
      });
    }
    if (!nextSettings.trackIncognitoStats && incognitoTabStatus.size > 0) {
      for (const [tabId, existing] of incognitoTabStatus.entries()) {
        incognitoTabStatus.set(tabId, {
          ...existing,
          counts: createEmptyCounts(),
          total: 0,
          updatedAt: Date.now(),
        });
        void updateTabBadge(tabId, 0);
      }
    }
  });

  // Keep Incognito / Private Window tab statuses strictly in memory (zero disk footprint)
  const incognitoTabStatus = new Map<number, SessionTabStatus>();

  // Track genuinely blocked redirect URLs per tab so OPEN_ALLOWED_URL only opens recently blocked targets
  const BLOCKED_URL_TTL_MS = 20_000;
  const recentBlockedRedirects = new Map<number, Map<string, number>>();

  const recordRecentBlockedUrl = (tabId: number, rawUrl: string | undefined) => {
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return;
    let normalized = '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
      normalized = parsed.toString();
    } catch {
      return;
    }
    const now = Date.now();
    let tabMap = recentBlockedRedirects.get(tabId);
    if (!tabMap) {
      tabMap = new Map<string, number>();
      recentBlockedRedirects.set(tabId, tabMap);
    }
    for (const [k, ts] of tabMap) {
      if (now - ts > BLOCKED_URL_TTL_MS) tabMap.delete(k);
    }
    if (tabMap.size >= 25) {
      const oldestKey = tabMap.keys().next().value;
      if (oldestKey) tabMap.delete(oldestKey);
    }
    tabMap.set(normalized, now);
  };

  const consumeRecentBlockedUrl = (tabId: number, rawUrl: string): string | null => {
    let normalized = '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      normalized = parsed.toString();
    } catch {
      return null;
    }
    const tabMap = recentBlockedRedirects.get(tabId);
    if (!tabMap) return null;
    const ts = tabMap.get(normalized);
    if (ts === undefined || Date.now() - ts > BLOCKED_URL_TTL_MS) {
      tabMap.delete(normalized);
      return null;
    }
    tabMap.delete(normalized);
    return normalized;
  };

  const readTabStatus = async (
    tabId: number,
    isIncognito: boolean,
  ): Promise<SessionTabStatus | undefined> => {
    if (isIncognito || incognitoTabStatus.has(tabId)) {
      return incognitoTabStatus.get(tabId);
    }
    const key = `${TAB_STATUS_PREFIX}${tabId}`;
    const data = await getSessionStorageArea().get(key);
    return data[key] as SessionTabStatus | undefined;
  };

  const writeTabStatus = async (
    tabId: number,
    status: SessionTabStatus,
    isIncognito: boolean,
  ): Promise<void> => {
    if (isIncognito) {
      incognitoTabStatus.set(tabId, status);
      return;
    }
    await getSessionStorageArea().set({ [`${TAB_STATUS_PREFIX}${tabId}`]: status });
  };

  browser.tabs.onRemoved.addListener(async (tabId) => {
    incognitoTabStatus.delete(tabId);
    recentBlockedRedirects.delete(tabId);
    clearTrackedCosmeticTab(tabId);
    try {
      await getSessionStorageArea().remove(`${TAB_STATUS_PREFIX}${tabId}`);
    } catch {
      // Ignore cleanup failures
    }
  });

  if (browser.tabs?.onUpdated) {
    browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (!changeInfo.url) return;
      const isIncognito = Boolean(tab.incognito);
      void enqueueStorageWrite(async () => {
        const prev = await readTabStatus(tabId, isIncognito);
        if (prev && prev.url === changeInfo.url) return;
        incognitoTabStatus.delete(tabId);
        recentBlockedRedirects.delete(tabId);
        clearTrackedCosmeticTab(tabId);
        try {
          await getSessionStorageArea().remove(`${TAB_STATUS_PREFIX}${tabId}`);
        } catch {
          // Ignore cleanup failures
        }
        await updateTabBadge(tabId, 0);
      });
    });
  }

  // Auto-close clickunder tabs and orphaned `about:blank` ghost tabs left after DNR blocks
  installTabSweeper({
    getSettings: () => getSettings(),
    onSweptTab: async (openerTabId, openerUrl, _reason, sweptIsIncognito) => {
      await enqueueStorageWrite(async () => {
        let isIncognito = sweptIsIncognito || incognitoTabStatus.has(openerTabId);
        if (!isIncognito) {
          try {
            const openerTab = await browser.tabs.get(openerTabId);
            isIncognito = Boolean(openerTab.incognito);
          } catch {
            // Fail closed if opener tab is already closed so private sites can never leak to disk
            isIncognito = true;
          }
        }
        const settings = await getSettings();
        const allowStats = shouldTrackStatsForTab(isIncognito, settings);
        if (!allowStats) {
          await updateTabBadge(openerTabId, 0);
          return;
        }
        const prevStatus = await readTabStatus(openerTabId, isIncognito);
        const counts = prevStatus?.counts
          ? { ...createEmptyCounts(), ...prevStatus.counts }
          : createEmptyCounts();
        counts.redirects += 1;

        const total = sumCounts(counts);
        const status: SessionTabStatus = {
          site: prevStatus?.site ?? detectSiteFromUrl(openerUrl),
          hostname: prevStatus?.hostname || extractCleanHostname(openerUrl),
          siteName: prevStatus?.siteName,
          url: prevStatus?.url || openerUrl,
          counts,
          total,
          updatedAt: Date.now(),
        };
        await writeTabStatus(openerTabId, status, isIncognito);
        await updateTabBadge(openerTabId, total);
        await recordBlockedEvents({ redirects: 1 }, undefined, undefined, status.hostname);
      });
    },
  });

  const MAX_REPORTED_DELTA_PER_EVENT = 500;
  const clampDelta = (
    raw: Partial<Record<keyof ReturnType<typeof createEmptyCounts>, number>> | undefined,
  ) => {
    if (!raw || typeof raw !== 'object') return undefined;
    const safe: Partial<ReturnType<typeof createEmptyCounts>> = {};
    for (const [cat, inc] of Object.entries(raw)) {
      if (typeof inc === 'number' && Number.isFinite(inc) && inc > 0) {
        safe[cat as keyof ReturnType<typeof createEmptyCounts>] = Math.min(
          MAX_REPORTED_DELTA_PER_EVENT,
          Math.floor(inc),
        );
      }
    }
    return safe;
  };

  const isExtensionUiSender = (sender: { id?: string; tab?: unknown; url?: string }): boolean => {
    if (browser.runtime?.id && sender.id !== browser.runtime.id) return false;
    if (sender.tab) return false;
    if (sender.url && typeof browser.runtime?.getURL === 'function') {
      const extPrefix = browser.runtime.getURL('' as never);
      if (extPrefix && !sender.url.startsWith(extPrefix)) return false;
    }
    return true;
  };

  browser.runtime.onMessage.addListener((rawMessage: unknown, sender, sendResponse) => {
    if (browser.runtime?.id && sender.id && sender.id !== browser.runtime.id) {
      return false;
    }
    const message = rawMessage as RuntimeMessage | undefined;
    if (!message || typeof message !== 'object' || typeof message.type !== 'string') {
      return false;
    }

    (async () => {
      try {
        const senderTabId = sender.tab?.id;
        let isIncognito =
          Boolean(sender.tab?.incognito) ||
          (typeof senderTabId === 'number' && incognitoTabStatus.has(senderTabId));
        if (!isIncognito && typeof senderTabId === 'number' && sender.tab?.incognito === undefined) {
          try {
            const liveTab = await browser.tabs.get(senderTabId);
            isIncognito = Boolean(liveTab.incognito);
          } catch {
            // Fail closed for privacy if tab metadata is unavailable
            isIncognito = true;
          }
        }
        switch (message.type) {
          case 'REPORT_TAB_STATUS': {
            const tabId = sender.tab?.id;
            const safeDelta = clampDelta(message.delta);
            const total = await enqueueStorageWrite(async () => {
              const settings = await getSettings();
              const allowStats = shouldTrackStatsForTab(isIncognito, settings);
              if (!allowStats) {
                if (typeof tabId === 'number') {
                  const status: SessionTabStatus = {
                    site: message.site,
                    hostname: message.hostname ?? extractCleanHostname(message.url),
                    siteName: message.siteName,
                    url: message.url,
                    counts: createEmptyCounts(),
                    total: 0,
                    updatedAt: Date.now(),
                  };
                  await writeTabStatus(tabId, status, true);
                  await updateTabBadge(tabId, 0);
                }
                return 0;
              }

              const reportedTotal = sumCounts(message.counts);

              if (typeof tabId === 'number') {
                const prevStatus = await readTabStatus(tabId, isIncognito);
                const sameUrl = Boolean(prevStatus && prevStatus.url === message.url);
                const preservedRedirects = sameUrl
                  ? Math.max(prevStatus!.counts.redirects ?? 0, message.counts.redirects ?? 0)
                  : message.counts.redirects ?? 0;
                const preservedAds = sameUrl
                  ? Math.max(prevStatus!.counts.ads ?? 0, message.counts.ads ?? 0)
                  : message.counts.ads ?? 0;

                const mergedCounts = {
                  ...message.counts,
                  ads: preservedAds,
                  redirects: preservedRedirects,
                };
                const mergedTotal = sumCounts(mergedCounts);

                const status: SessionTabStatus = {
                  site: message.site,
                  hostname: message.hostname ?? extractCleanHostname(message.url),
                  siteName:
                    message.siteName ||
                    (prevStatus?.url === message.url ? prevStatus.siteName : undefined),
                  url: message.url,
                  counts: mergedCounts,
                  total: mergedTotal,
                  updatedAt: Date.now(),
                };
                await writeTabStatus(tabId, status, isIncognito);
                await updateTabBadge(tabId, mergedTotal);
              }

              if (safeDelta) {
                const host = message.hostname ?? extractCleanHostname(message.url);
                await recordBlockedEvents(safeDelta, undefined, undefined, host);
              }
              return reportedTotal;
            });
            sendResponse({ ok: true, total });
            return;
          }

          case 'REPORT_SUBFRAME_BLOCKED': {
            const tabId = sender.tab?.id;
            const safeDelta = clampDelta(message.delta) ?? {};
            await enqueueStorageWrite(async () => {
              const settings = await getSettings();
              if (!shouldTrackStatsForTab(isIncognito, settings)) {
                if (typeof tabId === 'number') {
                  await updateTabBadge(tabId, 0);
                }
                return;
              }
              if (typeof tabId === 'number') {
                const prevStatus = await readTabStatus(tabId, isIncognito);
                const counts = prevStatus?.counts
                  ? { ...createEmptyCounts(), ...prevStatus.counts }
                  : createEmptyCounts();
                for (const [cat, inc] of Object.entries(safeDelta)) {
                  if (typeof inc === 'number' && inc > 0 && cat in counts) {
                    counts[cat as keyof typeof counts] += Math.floor(inc);
                  }
                }
                const total = sumCounts(counts);
                const tabUrl = sender.tab?.url ?? prevStatus?.url ?? '';
                const status: SessionTabStatus = {
                  site: prevStatus?.site ?? detectSiteFromUrl(tabUrl),
                  hostname: prevStatus?.hostname || extractCleanHostname(tabUrl),
                  siteName: prevStatus?.siteName,
                  url: tabUrl,
                  counts,
                  total,
                  updatedAt: Date.now(),
                };
                await writeTabStatus(tabId, status, isIncognito);
                await updateTabBadge(tabId, total);
              }
              const host = extractCleanHostname(sender.tab?.url ?? '');
              await recordBlockedEvents(safeDelta, undefined, undefined, host);
            });
            sendResponse({ ok: true });
            return;
          }

          case 'REPORT_REDIRECT_BLOCKED': {
            const tabId = sender.tab?.id;
            if (typeof tabId === 'number' && message.blockedUrl) {
              recordRecentBlockedUrl(tabId, message.blockedUrl);
            }
            await enqueueStorageWrite(async () => {
              const settings = await getSettings();
              if (!shouldTrackStatsForTab(isIncognito, settings)) {
                if (typeof tabId === 'number') {
                  await updateTabBadge(tabId, 0);
                }
                return;
              }
              if (typeof tabId === 'number') {
                const prevStatus = await readTabStatus(tabId, isIncognito);
                const counts = prevStatus?.counts
                  ? { ...createEmptyCounts(), ...prevStatus.counts }
                  : createEmptyCounts();
                counts.redirects += 1;

                const total = sumCounts(counts);
                const status: SessionTabStatus = {
                  site: prevStatus?.site ?? detectSiteFromUrl(message.url),
                  hostname: prevStatus?.hostname || extractCleanHostname(message.url),
                  siteName: prevStatus?.siteName,
                  url: message.url,
                  counts,
                  total,
                  updatedAt: Date.now(),
                };
                await writeTabStatus(tabId, status, isIncognito);
                await updateTabBadge(tabId, total);
              }
              const host = extractCleanHostname(message.url);
              await recordBlockedEvents({ redirects: 1 }, undefined, undefined, host);
            });
            sendResponse({ ok: true });
            return;
          }

          case 'OPEN_ALLOWED_URL': {
            const tabId = sender.tab?.id;
            const rawUrl = typeof message.url === 'string' ? message.url.trim() : '';
            const verifiedUrl =
              typeof tabId === 'number' && rawUrl
                ? consumeRecentBlockedUrl(tabId, rawUrl)
                : null;
            if (verifiedUrl && browser.tabs?.create) {
              await browser.tabs.create({
                url: verifiedUrl,
                active: true,
                ...(typeof sender.tab?.windowId === 'number'
                  ? { windowId: sender.tab.windowId }
                  : {}),
              });
              sendResponse({ ok: true });
            } else {
              sendResponse({ ok: false, error: 'URL was not recently blocked on this tab' });
            }
            return;
          }

          case 'GET_TAB_STATUS': {
            if (!isExtensionUiSender(sender)) {
              sendResponse({ ok: false, error: 'Unauthorized sender' });
              return;
            }
            const status = (await readTabStatus(message.tabId, false)) ?? null;
            sendResponse({ ok: true, status });
            return;
          }

          case 'GET_SETTINGS': {
            if (!isExtensionUiSender(sender)) {
              sendResponse({ ok: false, error: 'Unauthorized sender' });
              return;
            }
            const settings = await getSettings();
            sendResponse({ ok: true, settings });
            return;
          }

          case 'GET_STATS': {
            if (!isExtensionUiSender(sender)) {
              sendResponse({ ok: false, error: 'Unauthorized sender' });
              return;
            }
            const stats = await getStats();
            sendResponse({ ok: true, stats });
            return;
          }

          case 'INJECT_COSMETIC_CSS': {
            const tabId = sender.tab?.id;
            const frameId = sender.frameId ?? 0;
            const verifiedUrl =
              typeof sender.url === 'string' && /^https?:\/\//i.test(sender.url)
                ? sender.url
                : message.url;
            if (typeof tabId === 'number' && verifiedUrl) {
              const settings = await getSettings();
              await injectCosmeticCssForFrame(tabId, frameId, verifiedUrl, settings);
            }
            sendResponse({ ok: true });
            return;
          }

          case 'REMOVE_COSMETIC_CSS': {
            const tabId = sender.tab?.id;
            const frameId = sender.frameId ?? 0;
            if (typeof tabId === 'number') {
              await removeCosmeticCssForFrame(tabId, frameId);
            }
            sendResponse({ ok: true });
            return;
          }

          case 'RESET_STATS': {
            if (!isExtensionUiSender(sender)) {
              sendResponse({ ok: false, error: 'Unauthorized sender' });
              return;
            }
            await browser.storage.local.set({
              [STATS_STORAGE_KEY]: structuredClone(DEFAULT_STATS),
            });
            sendResponse({ ok: true });
            return;
          }

          case 'GET_CLOUD_SYNC_STATUS': {
            if (!isExtensionUiSender(sender)) {
              sendResponse({ ok: false, error: 'Unauthorized sender' });
              return;
            }
            const syncStatus = await getCloudSyncStatus();
            sendResponse({ ok: true, status: syncStatus });
            return;
          }

          case 'PUSH_CLOUD_SYNC': {
            if (!isExtensionUiSender(sender)) {
              sendResponse({ ok: false, error: 'Unauthorized sender' });
              return;
            }
            const settings = await getSettings();
            const result = await pushSettingsToCloudSync(settings);
            if (result.ok && result.updatedAt) {
              await browser.storage.local.set({ [SYNC_LAST_AT_KEY]: result.updatedAt }).catch(() => {});
            }
            sendResponse({ ok: result.ok, result });
            return;
          }

          case 'PULL_CLOUD_SYNC': {
            if (!isExtensionUiSender(sender)) {
              sendResponse({ ok: false, error: 'Unauthorized sender' });
              return;
            }
            const pulled = await pullSettingsFromCloudSync();
            if (!pulled) {
              sendResponse({ ok: false, error: 'No synced profile backup found' });
              return;
            }
            suppressNextSyncPush = true;
            try {
              const saved = await saveSettings(pulled.settings);
              await browser.storage.local
                .set({ [SYNC_LAST_AT_KEY]: pulled.updatedAt || Date.now() })
                .catch(() => {});
              sendResponse({ ok: true, settings: saved, updatedAt: pulled.updatedAt });
            } finally {
              suppressNextSyncPush = false;
            }
            return;
          }

          default: {
            sendResponse({ ok: false, error: 'Unknown message type' });
          }
        }
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : 'Background error',
        });
      }
    })();

    return true;
  });
});
