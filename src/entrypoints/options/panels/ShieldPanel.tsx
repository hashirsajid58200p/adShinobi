import { useState } from 'react';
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
      <div className="section-header section-header-mascot">
        <img
          src="/icons/mascot-shinobi.png"
          alt=""
          width={56}
          height={56}
          className="section-mascot"
        />
        <div className="section-header-text">
          <h2>Universal Ad &amp; Redirect Shield</h2>
          <p>Blocks ads, popups, and trackers on every website using local MV3 rules</p>
        </div>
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
              <h3>Universal AdBlocker</h3>
            </div>
            <ToggleSwitch
              label=""
              ariaLabel="Enable Universal AdBlocker"
              checked={settings.adBlock.enabled}
              onChange={(v) =>
                onPersist({ ...settings, adBlock: { ...settings.adBlock, enabled: v } })
              }
            />
          </div>
          <ToggleSwitch
            label="Block ads & trackers"
            description="Stops ads and trackers before they load (EasyList, EasyPrivacy, uBlock)"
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
            label="Block popup & redirect sites"
            description="Stops known popunder and fake redirect networks"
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
            label="Block adblock warnings & nags"
            description="Stops adblock detector scripts and streaming overlays"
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
            label="Hide leftover banners"
            description="Applies per-domain cosmetic CSS to hide empty ad boxes"
            checked={settings.adBlock.cosmeticFiltering}
            disabled={!settings.adBlock.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                adBlock: { ...settings.adBlock, cosmeticFiltering: v },
              })
            }
          />
          <ToggleSwitch
            label='Close "disable adblocker" walls'
            description="Runs bundled scriptlets only on sites that need anti-adblock resistance"
            checked={settings.adBlock.antiAdblockBypass}
            disabled={!settings.adBlock.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                adBlock: { ...settings.adBlock, antiAdblockBypass: v },
              })
            }
          />
          <ToggleSwitch
            label="Skip YouTube video ads"
            description="Skips video ads and hides player overlays"
            checked={settings.adBlock.youtubeAdSkip}
            disabled={!settings.adBlock.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                adBlock: { ...settings.adBlock, youtubeAdSkip: v },
              })
            }
          />
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <div className="card-title-left">
              <ShieldIcon size={16} />
              <h3>Anti-Redirect &amp; Click-Hijack</h3>
            </div>
            <ToggleSwitch
              label=""
              ariaLabel="Enable Anti-Redirect Shield"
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
            label="Block surprise tabs"
            description="Stops hidden popunders from opening when you click"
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
            label="Remove invisible click traps"
            description="Neutralizes transparent overlays placed over video players"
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
            label="Open direct links"
            description="Skips tracking jump pages on Google, Facebook, and Reddit"
            checked={settings.antiRedirect.unwrapRedirectLinks}
            disabled={!settings.antiRedirect.enabled}
            onChange={(v) =>
              onPersist({
                ...settings,
                antiRedirect: { ...settings.antiRedirect, unwrapRedirectLinks: v },
              })
            }
          />
          <ToggleSwitch
            label="Clean link addresses"
            description="Removes tracking parameters (utm_*, fbclid, etc.) from URLs"
            checked={settings.stripTrackingParams}
            onChange={(v) => onPersist({ ...settings, stripTrackingParams: v })}
          />
        </section>
      </div>

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <h3>Allowlisted Sites</h3>
          </div>
          <label htmlFor="ad-allow-input" className="cf-switch-desc">
            Pause all AdShinobi protection on specific domains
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
            <h3>Trusted Redirect Sites</h3>
          </div>
          <label htmlFor="trusted-redirect-input" className="cf-switch-desc">
            Let specific sites open popups freely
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
