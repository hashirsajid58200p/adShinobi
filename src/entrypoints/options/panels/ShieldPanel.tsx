import { useEffect, useState } from 'react';
import { normalizeHostname } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import { ShieldBanIcon, ShieldIcon } from '@/ui/components/Icons';
import { ToggleSwitch } from '@/ui/components/ToggleSwitch';

interface ShieldPanelProps {
  settings: AdShinobiSettings;
  incognitoAllowed: boolean | null;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
}

export function ShieldPanel({ settings, incognitoAllowed, onPersist }: ShieldPanelProps) {
  const [adAllowInput, setAdAllowInput] = useState('');
  const [trustedRedirectInput, setTrustedRedirectInput] = useState('');
  const [pauseDurationDraft, setPauseDurationDraft] = useState(
    String(settings.pause.defaultDurationMinutes),
  );

  useEffect(() => {
    setPauseDurationDraft(String(settings.pause.defaultDurationMinutes));
  }, [settings.pause.defaultDurationMinutes]);

  const addHost = (
    raw: string,
    clear: () => void,
    updater: (host: string) => AdShinobiSettings,
  ) => {
    const clean = normalizeHostname(raw);
    if (!clean) return;
    onPersist(updater(clean));
    clear();
  };

  return (
    <>
      <div className="section-header">
        <h2>Ads &amp; Popups</h2>
        <p>Stops ads, surprise tabs, and trackers automatically on every website</p>
      </div>

      {incognitoAllowed === false ? (
        <div className="status-banner" data-testid="incognito-status">
          To block ads in Private windows, turn on &quot;Allow in Private Windows&quot; on your
          browser&apos;s Extensions page.
        </div>
      ) : null}

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <div className="card-title-left">
              <ShieldBanIcon size={16} />
              <h3>Ad Blocker</h3>
            </div>
            <ToggleSwitch
              label=""
              ariaLabel="Enable Ad Blocker"
              checked={settings.adBlock.enabled}
              onChange={(v) =>
                onPersist({ ...settings, adBlock: { ...settings.adBlock, enabled: v } })
              }
            />
          </div>
          <ToggleSwitch
            label="Block ads & trackers"
            description="Stops website ads and trackers automatically"
            checked={settings.adBlock.blockAdsTrackers}
            disabled={!settings.adBlock.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                adBlock: { ...settings.adBlock, blockAdsTrackers: v },
              })
            }
          />
          <ToggleSwitch
            label="Skip YouTube video ads"
            description="Automatically skips video ads on YouTube"
            checked={settings.adBlock.youtubeAdSkip}
            disabled={!settings.adBlock.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                adBlock: { ...settings.adBlock, youtubeAdSkip: v },
              })
            }
          />
          <ToggleSwitch
            label='Close "disable ad blocker" popups'
            description="Stops sites from asking you to turn off your ad blocker"
            checked={settings.adBlock.antiAdblockBypass}
            disabled={!settings.adBlock.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                adBlock: { ...settings.adBlock, antiAdblockBypass: v },
              })
            }
          />

          <details className="advanced-disclosure">
            <summary>More ad-blocking options</summary>
            <div className="advanced-disclosure-body">
              <ToggleSwitch
                label="Block popup ad networks"
                description="Stops known fake redirect and popup sites"
                checked={settings.adBlock.blockPopunderNetworks}
                disabled={!settings.adBlock.enabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    adBlock: { ...settings.adBlock, blockPopunderNetworks: v },
                  })
                }
              />
              <ToggleSwitch
                label="Hide adblock warning banners"
                description="Clears smaller warning bars and streaming overlays"
                checked={settings.adBlock.blockAnnoyances}
                disabled={!settings.adBlock.enabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    adBlock: { ...settings.adBlock, blockAnnoyances: v },
                  })
                }
              />
              <ToggleSwitch
                label="Collapse empty ad spaces"
                description="Removes blank boxes left behind after an ad is blocked"
                checked={settings.adBlock.cosmeticFiltering}
                disabled={!settings.adBlock.enabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    adBlock: { ...settings.adBlock, cosmeticFiltering: v },
                  })
                }
              />
            </div>
          </details>
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <div className="card-title-left">
              <ShieldIcon size={16} />
              <h3>Popups &amp; Links</h3>
            </div>
            <ToggleSwitch
              label=""
              ariaLabel="Enable Popups & Links"
              checked={settings.antiRedirect.enabled}
              onChange={(v) =>
                onPersist({
                  ...settings,
                  antiRedirect: { ...settings.antiRedirect, enabled: v },
                })
              }
            />
          </div>
          <ToggleSwitch
            label="Block surprise popup tabs"
            description="Stops unwanted new tabs from opening when you click"
            checked={settings.antiRedirect.blockPopunders}
            disabled={!settings.antiRedirect.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                antiRedirect: { ...settings.antiRedirect, blockPopunders: v },
              })
            }
          />
          <ToggleSwitch
            label="Remove tracking from links"
            description="Cleans extra tracking info out of links before you open them"
            checked={settings.stripTrackingParams}
            onChange={(v) => onPersist({ ...settings, stripTrackingParams: v })}
          />
          <div className="slider-row">
            <div className="cf-switch-copy">
              <label htmlFor="pause-duration-input" className="cf-switch-label">
                Pause duration (minutes)
              </label>
              <span className="cf-switch-desc">
                How long the Pause button turns off blocking on a site
              </span>
            </div>
            <input
              id="pause-duration-input"
              type="number"
              min={1}
              max={180}
              className="cf-input"
              style={{ width: '78px', textAlign: 'center' }}
              value={pauseDurationDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setPauseDurationDraft(raw);
                if (raw.trim() === '') return;
                const parsed = Number(raw);
                if (!Number.isFinite(parsed) || parsed < 1) return;
                const clamped = Math.max(1, Math.min(180, Math.round(parsed)));
                onPersist({
                  ...settings,
                  pause: { ...settings.pause, defaultDurationMinutes: clamped },
                });
              }}
              onBlur={() => {
                const parsed = Number(pauseDurationDraft);
                const clamped =
                  Number.isFinite(parsed) && parsed >= 1
                    ? Math.max(1, Math.min(180, Math.round(parsed)))
                    : settings.pause.defaultDurationMinutes;
                setPauseDurationDraft(String(clamped));
                if (clamped !== settings.pause.defaultDurationMinutes) {
                  onPersist({
                    ...settings,
                    pause: { ...settings.pause, defaultDurationMinutes: clamped },
                  });
                }
              }}
            />
          </div>

          <details className="advanced-disclosure">
            <summary>More popup &amp; link options</summary>
            <div className="advanced-disclosure-body">
              <ToggleSwitch
                label="Remove invisible click traps"
                description="Blocks hidden transparent overlays placed over video players"
                checked={settings.antiRedirect.neutralizeOverlays}
                disabled={!settings.antiRedirect.enabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    antiRedirect: { ...settings.antiRedirect, neutralizeOverlays: v },
                  })
                }
              />
              <ToggleSwitch
                label="Open links directly"
                description="Skips extra tracking jump pages on Google, Facebook, and Reddit"
                checked={settings.antiRedirect.unwrapRedirectLinks}
                disabled={!settings.antiRedirect.enabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    antiRedirect: { ...settings.antiRedirect, unwrapRedirectLinks: v },
                  })
                }
              />
            </div>
          </details>
        </section>
      </div>

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <h3>Websites Where Blocking Is Off</h3>
          </div>
          <label htmlFor="ad-allow-input" className="cf-switch-desc">
            Add any website you want to leave completely untouched
          </label>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              addHost(adAllowInput, () => setAdAllowInput(''), (host) => ({
                ...settings,
                adBlock: {
                  ...settings.adBlock,
                  allowlistedSites: Array.from(
                    new Set([...settings.adBlock.allowlistedSites, host]),
                  ),
                },
              }));
            }}
          >
            <input
              id="ad-allow-input"
              className="cf-input"
              placeholder="example.com"
              value={adAllowInput}
              onChange={(e) => setAdAllowInput(e.target.value)}
            />
            <button type="submit" className="cf-btn">
              Add
            </button>
          </form>
          <div className="chip-list">
            {settings.adBlock.allowlistedSites.map((site) => (
              <span key={site} className="chip">
                <span>{site}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove ${site} from allowlist`}
                  onClick={() =>
                    onPersist({
                      ...settings,
                      adBlock: {
                        ...settings.adBlock,
                        allowlistedSites: settings.adBlock.allowlistedSites.filter(
                          (s) => s !== site,
                        ),
                      },
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <h3>Websites Allowed to Open Popups</h3>
          </div>
          <label htmlFor="trusted-redirect-input" className="cf-switch-desc">
            For sites that need new windows, like banking or sign-in pages
          </label>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              addHost(trustedRedirectInput, () => setTrustedRedirectInput(''), (host) => ({
                ...settings,
                antiRedirect: {
                  ...settings.antiRedirect,
                  trustedSites: Array.from(
                    new Set([...settings.antiRedirect.trustedSites, host]),
                  ),
                },
              }));
            }}
          >
            <input
              id="trusted-redirect-input"
              className="cf-input"
              placeholder="app.example.com"
              value={trustedRedirectInput}
              onChange={(e) => setTrustedRedirectInput(e.target.value)}
            />
            <button type="submit" className="cf-btn">
              Add
            </button>
          </form>
          <div className="chip-list">
            {settings.antiRedirect.trustedSites.map((site) => (
              <span key={site} className="chip">
                <span>{site}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove ${site} from trusted redirect sites`}
                  onClick={() =>
                    onPersist({
                      ...settings,
                      antiRedirect: {
                        ...settings.antiRedirect,
                        trustedSites: settings.antiRedirect.trustedSites.filter((s) => s !== site),
                      },
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
