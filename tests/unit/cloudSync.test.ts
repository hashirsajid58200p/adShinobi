import { describe, expect, it } from 'vitest';
import {
  clearCloudSync,
  getCloudSyncStatus,
  MAX_SYNC_ITEM_BYTES,
  pullSettingsFromCloudSync,
  pushSettingsToCloudSync,
} from '@/core/cloudSync';
import { DEFAULT_SETTINGS, type KeyValueStorage } from '@/core/storage';

function createMemorySyncStorage(): KeyValueStorage {
  const store = new Map<string, unknown>();
  return {
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of list) {
        if (store.has(k)) out[k] = structuredClone(store.get(k));
      }
      return out;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) {
        store.set(k, structuredClone(v));
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) store.delete(k);
    },
  };
}

describe('cloudSync (browser.storage.sync)', () => {
  it('pushes, reads status, pulls, and clears settings cleanly under browser sync item quota', async () => {
    const sync = createMemorySyncStorage();
    const initialStatus = await getCloudSyncStatus(sync);
    expect(initialStatus).toEqual({
      available: true,
      hasBackup: false,
      updatedAt: null,
      bytes: 0,
    });

    const custom = {
      ...DEFAULT_SETTINGS,
      cloudSyncEnabled: true,
      adBlock: {
        ...DEFAULT_SETTINGS.adBlock,
        allowlistedSites: ['bank.example.com'],
      },
    };

    const pushRes = await pushSettingsToCloudSync(custom, sync, 1_750_000_000_000);
    expect(pushRes.ok).toBe(true);
    expect(pushRes.bytes).toBeGreaterThan(0);
    expect(pushRes.bytes).toBeLessThan(MAX_SYNC_ITEM_BYTES);

    const status = await getCloudSyncStatus(sync);
    expect(status.available).toBe(true);
    expect(status.hasBackup).toBe(true);
    expect(status.updatedAt).toBe(1_750_000_000_000);

    const pulled = await pullSettingsFromCloudSync(sync);
    expect(pulled?.updatedAt).toBe(1_750_000_000_000);
    expect(pulled?.settings.cloudSyncEnabled).toBe(true);
    expect(pulled?.settings.adBlock.allowlistedSites).toEqual(['bank.example.com']);

    expect(await clearCloudSync(sync)).toBe(true);
    expect((await getCloudSyncStatus(sync)).hasBackup).toBe(false);
  });

  it('rejects oversized payloads gracefully instead of throwing quota errors', async () => {
    const sync = createMemorySyncStorage();
    const huge = {
      ...DEFAULT_SETTINGS,
      cloudSyncEnabled: true,
      sites: {
        ...DEFAULT_SETTINGS.sites,
        google: {
          ...DEFAULT_SETTINGS.sites.google,
          blockedDomains: Array.from({ length: 400 }, (_, i) => `*://*.spam-domain-${i}.example/*`),
        },
      },
    };
    const res = await pushSettingsToCloudSync(huge, sync);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('quota_exceeded');
    expect(res.bytes).toBeGreaterThan(MAX_SYNC_ITEM_BYTES);
  });

  it('handles unavailable sync storage safely', async () => {
    expect(await getCloudSyncStatus(null)).toEqual({
      available: false,
      hasBackup: false,
      updatedAt: null,
      bytes: 0,
    });
    expect((await pushSettingsToCloudSync(DEFAULT_SETTINGS, null)).reason).toBe('unavailable');
    expect(await pullSettingsFromCloudSync(null)).toBeNull();
  });
});
