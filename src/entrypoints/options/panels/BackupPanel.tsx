import { useMemo, useState } from 'react';
import { formatUBlacklistText, parseUBlacklistText } from '@/core/domainFilter';
import {
  DEFAULT_STATS,
  exportSettingsJson,
  getLast7DaysCounts,
  importSettingsJson,
} from '@/core/storage';
import type { AdShinobiSettings, StatsRecord } from '@/core/types';
import { StatTile } from '@/ui/components/StatTile';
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

interface BackupPanelProps {
  settings: AdShinobiSettings;
  stats: StatsRecord;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
  onStatsReset: () => void;
  onDomainDraftSync: (text: string) => void;
}

export function BackupPanel({
  settings,
  stats,
  onPersist,
  onStatsReset,
  onDomainDraftSync,
}: BackupPanelProps) {
  const [jsonImportDraft, setJsonImportDraft] = useState('');
  const [ublacklistImportDraft, setUblacklistImportDraft] = useState('');
  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const weekly = useMemo(() => getLast7DaysCounts(stats), [stats]);

  return (
    <>
      <div className="section-header section-header-mascot">
        <img
          src="/icons/mascot-backup.png"
          alt=""
          width={60}
          height={60}
          className="section-mascot"
        />
        <div className="section-header-text">
          <h2>Backup &amp; Statistics</h2>
          <p>Export your settings, import a backup, or reset local counts</p>
        </div>
      </div>

      <section className="options-card">
        <div className="card-title-row">
          <h3>Last 7 Days Local Activity</h3>
          <button
            type="button"
            className="cf-btn cf-btn-danger"
            onClick={() => {
              void (async () => {
                await browser.runtime.sendMessage({ type: 'RESET_STATS' });
                onStatsReset();
              })();
            }}
          >
            Reset stats
          </button>
        </div>
        <div className="stats-6">
          <StatTile label="Ads & Banners" value={String(weekly.ads)} />
          <StatTile label="Popups & Redirects" value={String(weekly.redirects)} />
          <StatTile label="Shorts & Feed Noise" value={String(weekly.shorts)} />
          <StatTile label="Watched Videos" value={String(weekly.watched)} />
          <StatTile
            label="AI Overview & Slop"
            value={String(weekly.aiSlop + weekly.aiOverview)}
          />
          <StatTile label="Spam Domains" value={String(weekly.domains)} />
        </div>
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
          <ToggleSwitch
            label="Track Incognito / Private window stats"
            description="Off by default. Ads and popups are still blocked in Private windows without counting or saving any stats."
            checked={settings.trackIncognitoStats}
            onChange={(v) =>
              onPersist(
                { ...settings, trackIncognitoStats: v },
                v ? 'Incognito stats tracking enabled' : 'Incognito stats tracking disabled',
              )
            }
          />
        </div>
      </section>

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <label htmlFor="json-backup-input">
              <h3>JSON Settings Backup</h3>
            </label>
          </div>
          <div className="actions-row actions-row-spaced">
            <button
              type="button"
              className="cf-btn cf-btn-primary"
              onClick={() =>
                downloadTextFile(
                  'adshinobi-settings.json',
                  exportSettingsJson(settings),
                  'application/json',
                )
              }
            >
              Download JSON
            </button>
          </div>
          <textarea
            id="json-backup-input"
            className="cf-textarea mono"
            placeholder="Paste AdShinobi JSON settings backup here..."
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
                  onPersist(imported, 'Settings imported');
                  onDomainDraftSync(formatUBlacklistText(imported.sites.google.blockedDomains));
                  setBackupMessage({ kind: 'ok', text: 'Imported AdShinobi settings backup.' });
                } catch (err) {
                  setBackupMessage({
                    kind: 'error',
                    text: err instanceof Error ? err.message : 'Import failed',
                  });
                }
              }}
            >
              Import JSON
            </button>
          </div>
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <label htmlFor="ublacklist-import-input">
              <h3>Import uBlacklist Rules</h3>
            </label>
          </div>
          <textarea
            id="ublacklist-import-input"
            className="cf-textarea mono"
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
                  setBackupMessage({ kind: 'error', text: 'No valid uBlacklist rules found.' });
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
                  `Merged ${parsed.rules.length} rules`,
                );
                onDomainDraftSync(formatUBlacklistText(merged));
                setBackupMessage({
                  kind: 'ok',
                  text: `Merged ${parsed.rules.length} uBlacklist rules.`,
                });
              }}
            >
              Merge into Google blocklist
            </button>
          </div>
        </section>
      </div>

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

export { DEFAULT_STATS };
