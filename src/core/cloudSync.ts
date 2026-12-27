import { type KeyValueStorage, migrateSettings } from './storage';
import type { AdShinobiSettings } from './types';

export const SYNC_SETTINGS_KEY = 'adshinobi_sync_settings_v1';
export const SYNC_META_KEY = 'adshinobi_sync_meta_v1';
/** Safe cap below Chrome/Firefox's 8,192-byte per-item `storage.sync` quota. */
export const MAX_SYNC_ITEM_BYTES = 7_500;

export interface CloudSyncMeta {
  updatedAt: number;
}

export interface CloudSyncStatus {
  available: boolean;
  hasBackup: boolean;
  updatedAt: number | null;
  bytes: number;
}

export interface CloudSyncPushResult {
  ok: boolean;
  bytes: number;
  updatedAt?: number;
  reason?: 'unavailable' | 'quota_exceeded' | 'write_failed';
}

export interface CloudSyncPullResult {
  settings: AdShinobiSettings;
  updatedAt: number;
}

/**
 * Resolves the browser's built-in profile sync storage (`browser.storage.sync`),
 * which syncs settings automatically via the user's Chrome/Edge/Firefox account
 * with zero external servers, zero OAuth, and zero extra permissions.
 */
export function resolveSyncStorage(): KeyValueStorage | null {
  const g = globalThis as unknown as {
    browser?: { storage?: { sync?: KeyValueStorage } };
    chrome?: { storage?: { sync?: KeyValueStorage } };
  };
  return g.browser?.storage?.sync ?? g.chrome?.storage?.sync ?? null;
}

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder === 'function') {
    return new TextEncoder().encode(text).byteLength;
  }
  return text.length * 2;
}

export async function pushSettingsToCloudSync(
  settings: AdShinobiSettings,
  syncStorage: KeyValueStorage | null = resolveSyncStorage(),
  now: number = Date.now(),
): Promise<CloudSyncPushResult> {
  if (!syncStorage) {
    return { ok: false, bytes: 0, reason: 'unavailable' };
  }

  const normalized = migrateSettings(settings);
  const serialized = JSON.stringify(normalized);
  const bytes = utf8ByteLength(serialized) + utf8ByteLength(SYNC_SETTINGS_KEY);
  if (bytes > MAX_SYNC_ITEM_BYTES) {
    return { ok: false, bytes, reason: 'quota_exceeded' };
  }

  try {
    const meta: CloudSyncMeta = { updatedAt: now };
    await syncStorage.set({
      [SYNC_SETTINGS_KEY]: normalized,
      [SYNC_META_KEY]: meta,
    });
    return { ok: true, bytes, updatedAt: now };
  } catch {
    return { ok: false, bytes, reason: 'write_failed' };
  }
}

export async function pullSettingsFromCloudSync(
  syncStorage: KeyValueStorage | null = resolveSyncStorage(),
): Promise<CloudSyncPullResult | null> {
  if (!syncStorage) return null;
  try {
    const data = await syncStorage.get([SYNC_SETTINGS_KEY, SYNC_META_KEY]);
    const rawSettings = data[SYNC_SETTINGS_KEY];
    if (!rawSettings || typeof rawSettings !== 'object') return null;

    const rawMeta = data[SYNC_META_KEY] as Partial<CloudSyncMeta> | undefined;
    const updatedAt =
      typeof rawMeta?.updatedAt === 'number' && Number.isFinite(rawMeta.updatedAt)
        ? rawMeta.updatedAt
        : 0;
    return {
      settings: migrateSettings(rawSettings),
      updatedAt,
    };
  } catch {
    return null;
  }
}

export async function getCloudSyncStatus(
  syncStorage: KeyValueStorage | null = resolveSyncStorage(),
): Promise<CloudSyncStatus> {
  if (!syncStorage) {
    return { available: false, hasBackup: false, updatedAt: null, bytes: 0 };
  }
  try {
    const data = await syncStorage.get([SYNC_SETTINGS_KEY, SYNC_META_KEY]);
    const rawSettings = data[SYNC_SETTINGS_KEY];
    if (!rawSettings || typeof rawSettings !== 'object') {
      return { available: true, hasBackup: false, updatedAt: null, bytes: 0 };
    }
    const rawMeta = data[SYNC_META_KEY] as Partial<CloudSyncMeta> | undefined;
    const updatedAt =
      typeof rawMeta?.updatedAt === 'number' && Number.isFinite(rawMeta.updatedAt)
        ? rawMeta.updatedAt
        : null;
    const bytes = utf8ByteLength(JSON.stringify(rawSettings)) + utf8ByteLength(SYNC_SETTINGS_KEY);
    return { available: true, hasBackup: true, updatedAt, bytes };
  } catch {
    return { available: false, hasBackup: false, updatedAt: null, bytes: 0 };
  }
}

export async function clearCloudSync(
  syncStorage: KeyValueStorage | null = resolveSyncStorage(),
): Promise<boolean> {
  if (!syncStorage || typeof syncStorage.remove !== 'function') return false;
  try {
    await syncStorage.remove([SYNC_SETTINGS_KEY, SYNC_META_KEY]);
    return true;
  } catch {
    return false;
  }
}
