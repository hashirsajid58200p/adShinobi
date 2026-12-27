import { useCallback, useEffect, useState } from 'react';
import { buildGitHubIssueReportUrl } from '@/core/issueReporter';
import { resolveDisplaySiteName } from '@/core/siteName';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  getLast7DaysCounts,
  getSettings,
  getStats,
  isFilteringPaused,
  isHostAllowlisted,
  saveSettings,
  setHostProtectionEnabled,
  sumCounts,
} from '@/core/storage';
import type {
  AdShinobiSettings,
  SessionTabStatus,
  SiteId,
  StatsRecord,
} from '@/core/types';
import { detectSiteFromUrl, extractCleanHostname } from '@/core/urlCleaner';
import { BrandMark } from '@/ui/components/BrandMark';
import {
  DiscordIcon,
  GitHubIcon,
  GlobeIcon,
  PauseIcon,
  PlatformIcon,
  PlayIcon,
  PowerIcon,
  SettingsIcon,
  ShieldIcon,
  XIcon,
} from '@/ui/components/Icons';
import { ToggleSwitch } from '@/ui/components/ToggleSwitch';

const SUPPORT_LINKS = {
  patreon: 'https://www.patreon.com/HashirSajid/posts/tip-adshinobi-179518135',
  x: 'https://x.com/hs58200p',
  discord: 'https://discord.com/users/1348037205976940547',
  github: 'https://github.com/hashirsajid58200p',
} as const;

function isSafeFaviconUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url) || /^data:image\//i.test(url);
}

export function App() {
  const [settings, setSettings] = useState<AdShinobiSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<StatsRecord>(DEFAULT_STATS);
  const [activeSite, setActiveSite] = useState<SiteId | null>(null);
  const [activeHost, setActiveHost] = useState<string>('');
  const [activeTabTitle, setActiveTabTitle] = useState<string>('');
  const [activeFavicon, setActiveFavicon] = useState<string>('');
  const [faviconFailed, setFaviconFailed] = useState<boolean>(false);
  const [sessionStatus, setSessionStatus] = useState<SessionTabStatus | null>(null);
  const [hasAllSitesPerm, setHasAllSitesPerm] = useState<boolean>(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [loadedSettings, loadedStats] = await Promise.all([
          getSettings(),
          getStats(),
        ]);
        if (!mounted) return;
        setSettings(loadedSettings);
        setStats(loadedStats);

        if (browser.permissions?.contains) {
          try {
            const granted = await browser.permissions.contains({
              origins: ['http://*/*', 'https://*/*'],
            });
            if (mounted) setHasAllSitesPerm(granted);
          } catch {
            // Ignore in environments without permissions API
          }
        }

        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        const activeTab = tabs[0];
        if (activeTab?.url) {
          setActiveSite(detectSiteFromUrl(activeTab.url));
          setActiveHost(extractCleanHostname(activeTab.url));
        }
        if (activeTab?.title) {
          setActiveTabTitle(activeTab.title);
        }
        if (activeTab?.favIconUrl && isSafeFaviconUrl(activeTab.favIconUrl)) {
          setActiveFavicon(activeTab.favIconUrl);
          setFaviconFailed(false);
        }

        if (typeof activeTab?.id === 'number') {
          const resp = (await browser.runtime.sendMessage({
            type: 'GET_TAB_STATUS',
            tabId: activeTab.id,
          })) as { ok?: boolean; status?: SessionTabStatus | null } | undefined;
          if (mounted && resp?.ok && resp.status) {
            setSessionStatus(resp.status);
            if (!activeTab.url) {
              if (resp.status.site) setActiveSite(resp.status.site);
              if (resp.status.hostname) setActiveHost(resp.status.hostname);
            }
          }
        }
      } catch {
        // Fallback cleanly to defaults if browser APIs are unavailable
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const persist = useCallback(async (next: AdShinobiSettings) => {
    setSettings(next);
    await saveSettings(next);
  }, []);

  const isTimedOrManualPause =
    settings.pause.pausedIndefinitely ||
    (settings.pause.pausedUntil !== null && settings.pause.pausedUntil > now);
  const paused = isFilteringPaused(settings, now);
  const isMainOn = settings.globalEnabled && !isTimedOrManualPause;

  const remainingMinutes =
    settings.pause.pausedUntil && settings.pause.pausedUntil > now
      ? Math.max(1, Math.ceil((settings.pause.pausedUntil - now) / 60_000))
      : null;

  const isHostAllowed = activeHost
    ? isHostAllowlisted(activeHost, settings.adBlock.allowlistedSites)
    : false;

  const hasWebPage = Boolean(activeSite || activeHost);
  const isCurrentSiteEnabled = activeSite
    ? isMainOn && settings.sites[activeSite].enabled && !isHostAllowed
    : activeHost
      ? isMainOn && settings.adBlock.enabled && !isHostAllowed
      : isMainOn;

  const handleMainPower = (enable: boolean) => {
    setNow(Date.now());
    void persist({
      ...settings,
      globalEnabled: enable,
      pause: {
        pausedUntil: null,
        pausedIndefinitely: false,
      },
      ...(enable
        ? {
            adBlock: { ...settings.adBlock, enabled: true },
            antiRedirect: { ...settings.antiRedirect, enabled: true },
          }
        : {}),
    });
  };

  const handlePause15m = () => {
    const ts = Date.now();
    setNow(ts);
    void persist({
      ...settings,
      globalEnabled: true,
      pause: {
        pausedUntil: ts + 15 * 60_000,
        pausedIndefinitely: false,
      },
    });
  };

  const handleResume = () => {
    setNow(Date.now());
    void persist({
      ...settings,
      globalEnabled: true,
      pause: {
        pausedUntil: null,
        pausedIndefinitely: false,
      },
    });
  };

  const handleGrantAllSites = () => {
    if (!browser.permissions?.request) return;
    void (async () => {
      try {
        const granted = await browser.permissions.request({
          origins: ['http://*/*', 'https://*/*'],
        });
        setHasAllSitesPerm(granted);
      } catch {
        // User declined permission
      }
    })();
  };

  const handleCurrentSitePower = (enable: boolean) => {
    const baseSettings: AdShinobiSettings =
      enable && (!settings.adBlock.enabled || !settings.antiRedirect.enabled)
        ? {
            ...settings,
            adBlock: { ...settings.adBlock, enabled: true },
            antiRedirect: { ...settings.antiRedirect, enabled: true },
          }
        : settings;

    if (activeSite) {
      let next: AdShinobiSettings = {
        ...baseSettings,
        sites: {
          ...baseSettings.sites,
          [activeSite]: {
            ...baseSettings.sites[activeSite],
            enabled: enable,
          },
        },
      };
      if (activeHost) {
        next = setHostProtectionEnabled(next, activeHost, enable);
      }
      void persist(next);
      return;
    }

    if (activeHost) {
      void persist(setHostProtectionEnabled(baseSettings, activeHost, enable));
    }
  };

  const openOptions = () => {
    if (typeof browser.runtime.openOptionsPage === 'function') {
      void browser.runtime.openOptionsPage();
    }
  };

  const weeklyTotal = sumCounts(getLast7DaysCounts(stats));
  const tabBlockedCount = sessionStatus?.total ?? 0;
  const displaySiteName = resolveDisplaySiteName({
    site: activeSite,
    hostname: activeHost,
    metaSiteName: sessionStatus?.siteName,
    tabTitle: activeTabTitle,
  });
  const showHostSubtitle =
    Boolean(activeHost) && activeHost.toLowerCase() !== displaySiteName.toLowerCase();
  const showSiteFavicon = !activeSite && Boolean(activeFavicon) && !faviconFailed;

  const mainStatusLabel = isTimedOrManualPause
    ? remainingMinutes
      ? `Paused for ${remainingMinutes}m`
      : 'Paused'
    : settings.globalEnabled
      ? 'Protection On'
      : 'Protection Off';

  const extensionVersion =
    typeof browser.runtime?.getManifest === 'function'
      ? browser.runtime.getManifest().version
      : '2.0.0';
  const reportIssueUrl = buildGitHubIssueReportUrl({
    siteOrUrl: activeHost,
    extensionVersion,
  });

  return (
    <div className="popup-shell">
      <header className="popup-header">
        <div className="popup-brand">
          <BrandMark size={22} />
          <h1>AdShinobi</h1>
        </div>
        <div className="popup-header-actions">
          {paused ? (
            <button
              type="button"
              className="cf-btn cf-btn-primary"
              data-testid="resume-btn"
              onClick={handleResume}
            >
              <PlayIcon size={12} />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              className="cf-btn cf-btn-ghost"
              data-testid="pause-15m-btn"
              onClick={handlePause15m}
            >
              <PauseIcon size={12} />
              <span>Pause 15m</span>
            </button>
          )}
          <button
            type="button"
            className="cf-btn cf-btn-ghost cf-btn-icon"
            aria-label="Open settings"
            data-testid="open-settings-btn"
            onClick={openOptions}
          >
            <SettingsIcon size={15} />
          </button>
        </div>
      </header>

      {isTimedOrManualPause ? (
        <div className="pause-notice" role="status">
          <span className="pause-notice-left">
            <img
              src="/icons/mascot-paused.png"
              alt=""
              width={28}
              height={28}
              className="pause-mascot"
            />
            <span>{remainingMinutes ? `Paused for ${remainingMinutes}m` : 'Protection paused'}</span>
          </span>
        </div>
      ) : null}

      {!hasAllSitesPerm ? (
        <div className="perm-notice" role="alert">
          <span>Allow site access to block ads and popups</span>
          <button
            type="button"
            className="cf-btn cf-btn-primary"
            onClick={handleGrantAllSites}
          >
            Allow
          </button>
        </div>
      ) : null}

      <main className="popup-main">
        {/* Main On/Off Switch + Blocked Count */}
        <section
          className="main-power-card"
          data-active={isMainOn ? 'true' : 'false'}
          aria-label="Global protection"
        >
          <button
            type="button"
            role="switch"
            aria-checked={isMainOn}
            aria-label="Toggle AdShinobi protection"
            data-testid="main-power-switch"
            data-active={isMainOn ? 'true' : 'false'}
            className="power-btn"
            onClick={() => handleMainPower(!isMainOn)}
          >
            <PowerIcon size={28} />
          </button>

          <div className="main-power-status">
            <span
              className={`status-pill ${isMainOn ? 'status-on' : isTimedOrManualPause ? 'status-paused' : 'status-off'}`}
              data-testid="main-status-label"
            >
              {mainStatusLabel}
            </span>
          </div>

          <div className="counts-grid" aria-label="Blocked counts">
            <div className="count-cell">
              <span className="count-value" data-testid="session-count">
                {tabBlockedCount}
              </span>
              <span className="count-label">Blocked on this page</span>
            </div>
            <div className="count-cell">
              <span className="count-value" data-testid="weekly-count">
                {weeklyTotal}
              </span>
              <span className="count-label">Blocked in 7 days</span>
            </div>
          </div>
        </section>

        {/* Per-Site Switch */}
        <section
          className="site-card"
          data-active={isCurrentSiteEnabled ? 'true' : 'false'}
          data-testid="active-site-hero"
          aria-label="Current site protection"
        >
          <div className="site-card-meta">
            <span className="site-card-icon">
              {activeSite ? (
                <PlatformIcon site={activeSite} size={18} />
              ) : showSiteFavicon ? (
                <img
                  src={activeFavicon}
                  alt=""
                  width={18}
                  height={18}
                  className="site-card-favicon"
                  onError={() => setFaviconFailed(true)}
                />
              ) : activeHost ? (
                <GlobeIcon size={18} />
              ) : (
                <ShieldIcon size={18} />
              )}
            </span>
            <div className="site-card-copy">
              <h2 className="site-card-name" data-testid="active-site-name">
                {displaySiteName}
              </h2>
              {showHostSubtitle ? (
                <span className="site-card-host">{activeHost}</span>
              ) : null}
            </div>
          </div>

          <ToggleSwitch
            label={
              !hasWebPage
                ? 'Open a website to manage per-site rules'
                : isCurrentSiteEnabled
                  ? 'Protection enabled on this site'
                  : 'Off on this site'
            }
            checked={isCurrentSiteEnabled}
            disabled={!hasWebPage || !isMainOn}
            testId="active-site-power"
            onChange={handleCurrentSitePower}
          />
        </section>
      </main>

      <footer className="popup-footer">
        <button
          type="button"
          className="cf-btn cf-btn-ghost popup-settings-btn"
          data-testid="popup-settings-link"
          onClick={openOptions}
        >
          <SettingsIcon size={14} />
          <span>Settings, platforms &amp; AI Slop</span>
        </button>

        <a
          href={reportIssueUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cf-btn cf-btn-ghost popup-report-link"
          data-testid="popup-report-issue-link"
        >
          <span>Report broken site or missed ad</span>
        </a>

        <div className="popup-support-footer" aria-label="Support and social links">
          <a
            href={SUPPORT_LINKS.patreon}
            target="_blank"
            rel="noopener noreferrer"
            className="tip-banner-link"
            aria-label="Tip me — Support on Patreon"
            data-testid="link-patreon"
          >
            <img
              src="/icons/tip-patreon-banner.png"
              alt="Tip me — Support on Patreon"
              className="tip-banner-img"
            />
          </a>
          <div className="popup-social-row">
            <span className="popup-social-label">Follow</span>
            <div className="popup-social-links">
              <a
                href={SUPPORT_LINKS.x}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-link social-x"
                aria-label="Follow on X"
                data-testid="link-x"
              >
                <XIcon size={13} />
              </a>
              <a
                href={SUPPORT_LINKS.discord}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-link social-discord"
                aria-label="Connect on Discord"
                data-testid="link-discord"
              >
                <DiscordIcon size={14} />
              </a>
              <a
                href={SUPPORT_LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-link social-github"
                aria-label="View source on GitHub"
                data-testid="link-github"
              >
                <GitHubIcon size={14} />
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
