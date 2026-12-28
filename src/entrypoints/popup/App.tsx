import { useCallback, useEffect, useState } from 'react';
import { buildGitHubIssueReportUrl } from '@/core/issueReporter';
import { resolveDisplaySiteName } from '@/core/siteName';
import {
  clearExpiredPauses,
  DEFAULT_SETTINGS,
  getHostPauseUntil,
  getSettings,
  isFilteringPaused,
  isHostAllowlisted,
  migrateSettings,
  pauseHostForMinutes,
  saveSettings,
  setHostProtectionEnabled,
  SETTINGS_STORAGE_KEY,
} from '@/core/storage';
import type {
  AdShinobiSettings,
  SessionTabStatus,
  SiteId,
} from '@/core/types';
import { detectSiteFromUrl, extractCleanHostname } from '@/core/urlCleaner';
import { BrandMark } from '@/ui/components/BrandMark';
import {
  ChevronRightIcon,
  DiscordIcon,
  FlagIcon,
  GitHubIcon,
  GlobeIcon,
  PauseIcon,
  PlayIcon,
  PowerIcon,
  SettingsIcon,
  ShieldIcon,
  XIcon,
} from '@/ui/components/Icons';
import { SlidingNumber } from '@/ui/components/SlidingNumber';
import { SupportBanner } from '@/ui/components/SupportBanner';
import { ToggleSwitch } from '@/ui/components/ToggleSwitch';

const SUPPORT_LINKS = {
  patreon: 'https://www.patreon.com/HashirSajid/posts/tip-adshinobi-179518135',
  website: 'https://adshinobi.xyz/',
  x: 'https://x.com/hs58200p',
  discord: 'https://discord.com/users/1348037205976940547',
  github: 'https://github.com/hashirsajid58200p',
} as const;

function isSafeFaviconUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url) || /^data:image\//i.test(url);
}

function formatCountdown(msRemaining: number): string {
  const totalSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function App() {
  const [settings, setSettings] = useState<AdShinobiSettings>(DEFAULT_SETTINGS);
  const [activeSite, setActiveSite] = useState<SiteId | null>(null);
  const [activeHost, setActiveHost] = useState<string>('');
  const [activeUrl, setActiveUrl] = useState<string>('');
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
        const loadedSettings = await getSettings();
        if (!mounted) return;
        setSettings(loadedSettings);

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
          if (/^https?:\/\//i.test(activeTab.url)) {
            setActiveUrl(activeTab.url);
          }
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
              if (resp.status.url && /^https?:\/\//i.test(resp.status.url)) {
                setActiveUrl(resp.status.url);
              }
            }
          }
        }
      } catch {
        // Fallback cleanly to defaults if browser APIs are unavailable
      }
    };
    void load();

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (!mounted || areaName !== 'local') return;
      if (changes[SETTINGS_STORAGE_KEY]?.newValue) {
        setSettings(migrateSettings(changes[SETTINGS_STORAGE_KEY].newValue));
        setNow(Date.now());
      }
    };

    browser.storage?.onChanged?.addListener(handleStorageChange);
    return () => {
      mounted = false;
      browser.storage?.onChanged?.removeListener(handleStorageChange);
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

  const pauseDurationMinutes = settings.pause.defaultDurationMinutes || 15;
  const globalPauseMs =
    settings.pause.pausedUntil && settings.pause.pausedUntil > now
      ? settings.pause.pausedUntil - now
      : null;

  const hostPauseUntil = activeHost ? getHostPauseUntil(settings, activeHost, now) : null;
  const hostPauseMs = hostPauseUntil && hostPauseUntil > now ? hostPauseUntil - now : null;
  const isHostTimedPaused = hostPauseMs !== null;

  // Tick live every second while any timed pause countdown is active
  useEffect(() => {
    if (!isHostTimedPaused && globalPauseMs === null) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isHostTimedPaused, globalPauseMs !== null]);

  // Immediately clear expired timed pauses when the live countdown hits 00:00
  useEffect(() => {
    const { next, changed } = clearExpiredPauses(settings, now);
    if (changed) {
      void persist(next);
    }
  }, [now, settings, persist]);

  const isHostAllowed = activeHost
    ? isHostAllowlisted(activeHost, settings.adBlock.allowlistedSites)
    : false;

  const hasWebPage = Boolean(activeSite || activeHost);
  const isCurrentSiteEnabled = hasWebPage
    ? isMainOn && !isHostAllowed && !isHostTimedPaused
    : isMainOn;

  const handleMainPower = (enable: boolean) => {
    setNow(Date.now());
    void persist({
      ...settings,
      globalEnabled: enable,
      pause: {
        ...settings.pause,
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

  const handleTimedPause = () => {
    const ts = Date.now();
    setNow(ts);
    if (activeHost) {
      void persist(pauseHostForMinutes(settings, activeHost, pauseDurationMinutes, ts));
      return;
    }
    void persist({
      ...settings,
      globalEnabled: true,
      pause: {
        ...settings.pause,
        pausedUntil: ts + pauseDurationMinutes * 60_000,
        pausedIndefinitely: false,
      },
    });
  };

  const handleResume = () => {
    setNow(Date.now());
    if (isHostTimedPaused && activeHost) {
      void persist(setHostProtectionEnabled(settings, activeHost, true));
      return;
    }
    void persist({
      ...settings,
      globalEnabled: true,
      pause: {
        ...settings.pause,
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
    setNow(Date.now());
    const baseSettings: AdShinobiSettings =
      enable && (!settings.adBlock.enabled || !settings.antiRedirect.enabled)
        ? {
            ...settings,
            adBlock: { ...settings.adBlock, enabled: true },
            antiRedirect: { ...settings.antiRedirect, enabled: true },
          }
        : settings;

    if (activeHost) {
      void persist(setHostProtectionEnabled(baseSettings, activeHost, enable));
      return;
    }

    if (activeSite) {
      void persist({
        ...baseSettings,
        sites: {
          ...baseSettings.sites,
          [activeSite]: {
            ...baseSettings.sites[activeSite],
            enabled: enable,
          },
        },
      });
    }
  };

  const handleAdBlockerToggle = (enable: boolean) => {
    void persist({
      ...settings,
      adBlock: {
        ...settings.adBlock,
        enabled: enable,
      },
    });
  };

  const handlePopupBlockerToggle = (enable: boolean) => {
    void persist({
      ...settings,
      antiRedirect: {
        ...settings.antiRedirect,
        enabled: enable,
      },
    });
  };

  const handleFeedCleanerToggle = (enable: boolean) => {
    const nextSites = { ...settings.sites };
    (Object.keys(nextSites) as SiteId[]).forEach((siteId) => {
      nextSites[siteId] = {
        ...nextSites[siteId],
        enabled: enable,
      } as never;
    });
    void persist({
      ...settings,
      sites: nextSites,
    });
  };

  const handleAiSlopToggle = (enable: boolean) => {
    void persist({
      ...settings,
      aiSlop: {
        ...settings.aiSlop,
        enabled: enable,
      },
    });
  };

  const handleCleanLinksToggle = (enable: boolean) => {
    void persist({
      ...settings,
      stripTrackingParams: enable,
    });
  };

  const openOptions = () => {
    if (typeof browser.runtime.openOptionsPage === 'function') {
      void browser.runtime.openOptionsPage();
    }
  };

  const openAnalytics = () => {
    try {
      const url =
        typeof browser.runtime?.getURL === 'function'
          ? browser.runtime.getURL('/options.html?tab=analytics')
          : '/options.html?tab=analytics';
      if (typeof browser.tabs?.create === 'function') {
        void browser.tabs.create({ url });
        return;
      }
      window.open(url, '_blank');
    } catch {
      openOptions();
    }
  };

  const tabBlockedCount = sessionStatus?.total ?? 0;

  const displaySiteName = resolveDisplaySiteName({
    site: activeSite,
    hostname: activeHost,
    metaSiteName: sessionStatus?.siteName,
    tabTitle: activeTabTitle,
  });
  const displayUrl = activeUrl || (activeHost ? `https://${activeHost}` : '');
  const showSiteFavicon = Boolean(activeFavicon) && !faviconFailed;

  const mainStatusLabel = isTimedOrManualPause
    ? globalPauseMs !== null
      ? `Resumes in ${formatCountdown(globalPauseMs)}`
      : 'Paused'
    : settings.globalEnabled
      ? 'Protection On'
      : 'Protection Off';

  const isFeedCleanerEnabled = Object.values(settings.sites).some((site) => site.enabled);

  const extensionVersion =
    typeof browser.runtime?.getManifest === 'function'
      ? browser.runtime.getManifest().version
      : '2.0.0';
  const reportIssueUrl = buildGitHubIssueReportUrl({
    siteOrUrl: activeHost,
    extensionVersion,
  });

  const handleSpotlightMove = useCallback((event: React.MouseEvent<HTMLElement>) => {
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  }, []);

  return (
    <div className="popup-shell">
      <header className="popup-header">
        <div className="popup-brand">
          <BrandMark size={22} />
          <h1>
            Ad<span className="brand-accent">Shinobi</span>
          </h1>
        </div>
        <div className="popup-header-actions">
          <button
            type="button"
            className="cf-btn cf-btn-ghost cf-btn-icon"
            aria-label="Open settings"
            title="Settings"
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
              width={24}
              height={24}
              className="pause-mascot"
            />
            <span className="pause-notice-text">
              {globalPauseMs !== null
                ? `Resumes in ${formatCountdown(globalPauseMs)}`
                : 'Protection paused'}
            </span>
          </span>
          <button
            type="button"
            className="cf-btn cf-btn-primary pause-resume-btn"
            data-testid="resume-btn"
            onClick={handleResume}
          >
            <PlayIcon size={11} />
            <span>Resume</span>
          </button>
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
          className="main-power-card spotlight-card"
          data-active={isMainOn ? 'true' : 'false'}
          aria-label="Global protection"
          onMouseMove={handleSpotlightMove}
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
              className={`status-text ${isMainOn ? 'status-on' : isTimedOrManualPause ? 'status-paused' : 'status-off'}`}
              data-testid="main-status-label"
            >
              {mainStatusLabel}
            </span>
          </div>

          <button
            type="button"
            className="page-stat-strip"
            onClick={openAnalytics}
            title="View full analytics"
            aria-label={`${tabBlockedCount} blocked on this page. Open analytics`}
          >
            <span className="page-stat-left">
              <SlidingNumber
                value={tabBlockedCount}
                className="page-stat-value"
                testId="session-count"
              />
              <span className="page-stat-label">blocked on this page</span>
            </span>
            <span className="page-stat-action">
              <span>Analytics</span>
              <ChevronRightIcon size={12} />
            </span>
          </button>

          <div className="module-grid" role="group" aria-label="Protection modules">
            <div className="module-row module-row-3">
              <button
                type="button"
                role="switch"
                aria-checked={isMainOn && settings.adBlock.enabled}
                disabled={!isMainOn}
                data-active={isMainOn && settings.adBlock.enabled ? 'true' : 'false'}
                data-testid="popup-adblock-toggle"
                className="module-pill"
                title="Block ads, banners & trackers"
                onClick={() => handleAdBlockerToggle(!settings.adBlock.enabled)}
              >
                <span className="module-pill-label">Ads</span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={isMainOn && settings.antiRedirect.enabled}
                disabled={!isMainOn}
                data-active={isMainOn && settings.antiRedirect.enabled ? 'true' : 'false'}
                data-testid="popup-popups-toggle"
                className="module-pill"
                title="Stop surprise popup tabs & click traps"
                onClick={() => handlePopupBlockerToggle(!settings.antiRedirect.enabled)}
              >
                <span className="module-pill-label">Popups</span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={isMainOn && settings.aiSlop.enabled}
                disabled={!isMainOn}
                data-active={isMainOn && settings.aiSlop.enabled ? 'true' : 'false'}
                data-testid="popup-ai-slop-toggle"
                className="module-pill"
                title="Filter AI-generated posts & bot replies"
                onClick={() => handleAiSlopToggle(!settings.aiSlop.enabled)}
              >
                <span className="module-pill-label">AI Slop</span>
              </button>
            </div>

            <div className="module-row module-row-2">
              <button
                type="button"
                role="switch"
                aria-checked={isMainOn && isFeedCleanerEnabled}
                disabled={!isMainOn}
                data-active={isMainOn && isFeedCleanerEnabled ? 'true' : 'false'}
                data-testid="popup-feed-toggle"
                className="module-pill"
                title="Hide Shorts, Reels & promoted feed clutter"
                onClick={() => handleFeedCleanerToggle(!isFeedCleanerEnabled)}
              >
                <span className="module-pill-label">Shorts &amp; Reels</span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={isMainOn && settings.stripTrackingParams}
                disabled={!isMainOn}
                data-active={isMainOn && settings.stripTrackingParams ? 'true' : 'false'}
                data-testid="popup-links-toggle"
                className="module-pill"
                title="Remove tracking tags (utm, fbclid) from links"
                onClick={() => handleCleanLinksToggle(!settings.stripTrackingParams)}
              >
                <span className="module-pill-label">Link Trackers</span>
              </button>
            </div>
          </div>
        </section>

        {/* Current Site Card */}
        <section
          className="site-card spotlight-card"
          data-active={isCurrentSiteEnabled ? 'true' : 'false'}
          data-testid="active-site-hero"
          aria-label="Current site controls"
          onMouseMove={handleSpotlightMove}
        >
          <div className="site-card-header">
            <div className="site-card-meta">
              <span className="site-card-icon">
                {showSiteFavicon ? (
                  <img
                    src={activeFavicon}
                    alt=""
                    width={18}
                    height={18}
                    className="site-card-favicon"
                    onError={() => setFaviconFailed(true)}
                  />
                ) : activeHost ? (
                  <GlobeIcon size={17} />
                ) : (
                  <ShieldIcon size={17} />
                )}
              </span>
              <div className="site-card-copy">
                <h2 className="site-card-name" data-testid="active-site-name">
                  {displaySiteName}
                </h2>
                {displayUrl ? (
                  <span className="site-card-host" title={displayUrl}>
                    {displayUrl}
                  </span>
                ) : (
                  <span className="site-card-host">Open a site to toggle</span>
                )}
              </div>
            </div>

            <ToggleSwitch
              label=""
              ariaLabel={
                !hasWebPage
                  ? 'Open a website to manage per-site protection'
                  : isCurrentSiteEnabled
                    ? `Disable protection on ${displaySiteName}`
                    : `Enable protection on ${displaySiteName}`
              }
              checked={isCurrentSiteEnabled}
              disabled={!hasWebPage || !isMainOn}
              testId="active-site-power"
              onChange={handleCurrentSitePower}
            />
          </div>

          {isHostTimedPaused ? (
            <button
              type="button"
              className="site-pause-trigger site-pause-resuming"
              data-testid="resume-btn"
              onClick={handleResume}
              title="Click to resume protection on this site"
            >
              <PlayIcon size={11} />
              <span data-testid="site-pause-countdown">
                Resume (<strong className="site-pause-timer">{formatCountdown(hostPauseMs)}</strong>)
              </span>
            </button>
          ) : !paused && isCurrentSiteEnabled ? (
            <button
              type="button"
              className="site-pause-trigger"
              data-testid="pause-15m-btn"
              onClick={handleTimedPause}
            >
              <PauseIcon size={11} />
              <span>Pause {pauseDurationMinutes}m</span>
            </button>
          ) : null}
        </section>
      </main>

      <footer className="popup-footer">
        <div className="popup-support-footer" aria-label="Support and quick links">
          <SupportBanner href={SUPPORT_LINKS.patreon} />
          <div className="popup-social-row">
            <a
              href={reportIssueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cf-btn cf-btn-ghost popup-report-btn"
              title="Report broken site or missed ad"
              aria-label="Report broken site or missed ad"
              data-testid="popup-report-issue-link"
            >
              <FlagIcon size={13} />
              <span>Report Issue</span>
            </a>
            <div className="popup-social-links">
              <a
                href={SUPPORT_LINKS.website}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-link social-website"
                title="Visit adshinobi.xyz"
                aria-label="Visit AdShinobi website"
                data-testid="link-website"
              >
                <GlobeIcon size={14} />
              </a>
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
