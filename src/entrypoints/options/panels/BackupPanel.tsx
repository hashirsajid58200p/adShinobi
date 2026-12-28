import { useEffect, useRef, useState } from 'react';
import { formatUBlacklistText, parseUBlacklistText } from '@/core/domainFilter';
import {
  exportSettingsJson,
  getBrowserSyncState,
  importSettingsJson,
  pullSettingsFromSync,
  syncSettingsNow,
  SYNC_ENABLED_KEY,
  type BrowserSyncState,
} from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { CloudSyncIcon } from '@/ui/components/Icons';
import { ToggleSwitch } from '@/ui/components/ToggleSwitch';

function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return 'Not synced yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Synced just now';
  try {
    return `Last synced at ${new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    return 'Synced';
  }
}

interface BackupPanelProps {
  settings: AdShinobiSettings;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
  onStatsReset: () => void;
  onDomainDraftSync: (text: string) => void;
}

export function BackupPanel({
  settings,
  onPersist,
  onStatsReset,
  onDomainDraftSync,
}: BackupPanelProps) {
  const [jsonImportDraft, setJsonImportDraft] = useState('');
  const [ublacklistImportDraft, setUblacklistImportDraft] = useState('');
  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );
  const [syncState, setSyncState] = useState<BrowserSyncState>({
    enabled: settings.cloudSyncEnabled,
    available: true,
    lastSyncedAt: null,
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let mounted = true;
    void getBrowserSyncState().then((state) => {
      if (mounted) {
        setSyncState({ ...state, enabled: settings.cloudSyncEnabled });
      }
    });
    return () => {
      mounted = false;
    };
  }, [settings.cloudSyncEnabled]);

  const handleToggleSync = async (enabled: boolean) => {
    const updatedSettings: AdShinobiSettings = {
      ...settings,
      cloudSyncEnabled: enabled,
    };
    try {
      await browser.storage?.local?.set({ [SYNC_ENABLED_KEY]: enabled });
    } catch {
      // Ignore in standalone preview environments
    }
    onPersist(
      updatedSettings,
      enabled ? 'Browser sync enabled' : 'Browser sync paused',
    );
    setSyncState((prev) => ({
      ...prev,
      enabled,
      ...(enabled ? { lastSyncedAt: Date.now() } : {}),
    }));
    setBackupMessage({
      kind: 'ok',
      text: enabled
        ? 'Browser sync turned on. Your settings will follow your browser account.'
        : 'Browser sync paused. Settings stay on this device only.',
    });
  };

  const handleSyncNow = async () => {
    const res = await syncSettingsNow(settings);
    if (res.ok) {
      if (!settings.cloudSyncEnabled) {
        onPersist({ ...settings, cloudSyncEnabled: true }, 'Settings synced');
      }
      setSyncState((prev) => ({ ...prev, enabled: true, lastSyncedAt: res.syncedAt ?? Date.now() }));
      setBackupMessage({ kind: 'ok', text: 'Settings synced with your browser account.' });
    } else {
      setBackupMessage({ kind: 'error', text: res.error ?? 'Sync failed' });
    }
  };

  const handlePullSync = async () => {
    // Prefer background PULL_CLOUD_SYNC so suppressNextSyncPush prevents an echo write back to storage.sync
    try {
      if (typeof browser.runtime?.sendMessage === 'function') {
        const resp = (await browser.runtime.sendMessage({ type: 'PULL_CLOUD_SYNC' })) as
          | { ok?: boolean; settings?: AdShinobiSettings; updatedAt?: number; error?: string }
          | undefined;
        if (resp?.ok && resp.settings) {
          onDomainDraftSync(formatUBlacklistText(resp.settings.sites.google.blockedDomains));
          setSyncState((prev) => ({
            ...prev,
            enabled: resp.settings!.cloudSyncEnabled,
            lastSyncedAt: resp.updatedAt || Date.now(),
          }));
          setBackupMessage({ kind: 'ok', text: 'Loaded settings from your browser account.' });
          return;
        }
        if (resp && resp.ok === false) {
          setBackupMessage({ kind: 'error', text: resp.error ?? 'No synced settings found.' });
          return;
        }
      }
    } catch {
      // Fall back to direct storage helper if runtime messaging is unavailable
    }

    const res = await pullSettingsFromSync();
    if (res.ok && res.settings) {
      onPersist(res.settings, 'Restored from browser sync');
      onDomainDraftSync(formatUBlacklistText(res.settings.sites.google.blockedDomains));
      setSyncState((prev) => ({ ...prev, lastSyncedAt: Date.now() }));
      setBackupMessage({ kind: 'ok', text: 'Loaded settings from your browser account.' });
    } else {
      setBackupMessage({ kind: 'error', text: res.error ?? 'No synced settings found.' });
    }
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const imported = importSettingsJson(text);
        onPersist(imported, 'Backup restored');
        onDomainDraftSync(formatUBlacklistText(imported.sites.google.blockedDomains));
        setBackupMessage({ kind: 'ok', text: `Restored settings from ${file.name}.` });
      } catch (err) {
        setBackupMessage({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Could not read that backup file.',
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <>
      <div className="section-header">
        <h2>Sync &amp; Backup</h2>
        <p>
          Keep your settings synced across your computers, or save a backup file
        </p>
      </div>

      {/* Browser Account Sync */}
      <section className="options-card" data-testid="browser-sync-card">
        <div className="card-title-row">
          <div className="card-title-left">
            <CloudSyncIcon size={17} />
            <h3>Sync Across Devices</h3>
          </div>
          <span className="cf-badge" data-testid="sync-status-badge">
            {!syncState.available
              ? 'Local only'
              : syncState.enabled
                ? formatSyncTime(syncState.lastSyncedAt)
                : 'Paused'}
          </span>
        </div>

        <ToggleSwitch
          label="Keep my settings synced automatically"
          description="Saves your settings to your signed-in browser account so they work on all your computers"
          checked={syncState.enabled}
          disabled={!syncState.available}
          testId="toggle-browser-sync"
          onChange={(v) => void handleToggleSync(v)}
        />

        <div className="actions-row">
          <button
            type="button"
            className="cf-btn cf-btn-primary"
            disabled={!syncState.available || !syncState.enabled}
            data-testid="sync-now-btn"
            onClick={() => void handleSyncNow()}
          >
            Sync now
          </button>
          <button
            type="button"
            className="cf-btn"
            disabled={!syncState.available}
            data-testid="pull-sync-btn"
            onClick={() => void handlePullSync()}
          >
            Restore synced settings
          </button>
        </div>
      </section>

      {/* One-Click File Backup & Restore */}
      <section className="options-card">
        <div className="card-title-row">
          <h3>Save or Restore Settings</h3>
        </div>
        <p className="cf-switch-desc card-desc">
          Save a copy of your settings to your computer, or pick a saved file to bring them back
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          onChange={handleFileImport}
        />

        <div className="actions-row">
          <button
            type="button"
            className="cf-btn cf-btn-primary"
            onClick={() =>
              downloadTextFile(
                'adshinobi-backup.json',
                exportSettingsJson(settings),
                'application/json',
              )
            }
          >
            Save backup
          </button>
          <button
            type="button"
            className="cf-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            Restore backup
          </button>
        </div>

        <details className="advanced-disclosure">
          <summary>Advanced import</summary>
          <div className="grid-2" style={{ marginTop: '12px' }}>
            <div>
              <label htmlFor="json-backup-input" className="cf-switch-label">
                Paste backup text
              </label>
              <textarea
                id="json-backup-input"
                className="cf-textarea mono"
                style={{ marginTop: '6px' }}
                placeholder="Paste saved backup text here..."
                value={jsonImportDraft}
                onChange={(e) => setJsonImportDraft(e.target.value)}
              />
              <div className="actions-row">
                <button
                  type="button"
                  className="cf-btn"
                  onClick={() => {
                    try {
                      const imported = importSettingsJson(jsonImportDraft);
                      onPersist(imported, 'Settings restored');
                      onDomainDraftSync(formatUBlacklistText(imported.sites.google.blockedDomains));
                      setBackupMessage({ kind: 'ok', text: 'Restored settings from pasted text.' });
                    } catch (err) {
                      setBackupMessage({
                        kind: 'error',
                        text: err instanceof Error ? err.message : 'Could not import that text',
                      });
                    }
                  }}
                >
                  Import text
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="ublacklist-import-input" className="cf-switch-label">
                Import Google blocklist
              </label>
              <textarea
                id="ublacklist-import-input"
                className="cf-textarea mono"
                style={{ marginTop: '6px' }}
                placeholder="*://*.example.com/*"
                value={ublacklistImportDraft}
                onChange={(e) => setUblacklistImportDraft(e.target.value)}
              />
              <div className="actions-row">
                <button
                  type="button"
                  className="cf-btn"
                  onClick={() => {
                    const parsed = parseUBlacklistText(ublacklistImportDraft);
                    if (parsed.rules.length === 0) {
                      setBackupMessage({ kind: 'error', text: 'No valid rules found.' });
                      return;
                    }
                    const merged = Array.from(
                      new Set([
                        ...settings.sites.google.blockedDomains,
                        ...parsed.rules.map((r) => r.raw),
                      ]),
                    );
                    onPersist(
                      {
                        ...settings,
                        sites: {
                          ...settings.sites,
                          google: { ...settings.sites.google, blockedDomains: merged },
                        },
                      },
                      `Added ${parsed.rules.length} sites`,
                    );
                    onDomainDraftSync(formatUBlacklistText(merged));
                    setBackupMessage({
                      kind: 'ok',
                      text: `Added ${parsed.rules.length} sites to your Google blocklist.`,
                    });
                  }}
                >
                  Add to Google list
                </button>
              </div>
            </div>
          </div>
        </details>
      </section>

      {/* Compact Local Stats Reset */}
      <section className="options-card">
        <div className="card-title-row" style={{ marginBottom: 0 }}>
          <div className="cf-switch-copy">
            <h3>Clear Blocking History</h3>
            <span className="cf-switch-desc">
              Resets your Analytics numbers to zero. Your settings stay safe.
            </span>
          </div>
          <button
            type="button"
            className="cf-btn cf-btn-danger"
            onClick={() => {
              void (async () => {
                await browser.runtime.sendMessage({ type: 'RESET_STATS' });
                onStatsReset();
                setBackupMessage({ kind: 'ok', text: 'Blocking history cleared.' });
              })();
            }}
          >
            Reset stats
          </button>
        </div>
      </section>

      {backupMessage ? (
        <div
          className={`status-banner ${backupMessage.kind}`}
          role={backupMessage.kind === 'error' ? 'alert' : 'status'}
        >
          {backupMessage.text}
        </div>
      ) : null}
    </>
  );
}
