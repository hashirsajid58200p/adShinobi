import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { formatUBlacklistText } from '@/core/domainFilter';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  getSettings,
  getStats,
  migrateSettings,
  normalizeStats,
  saveSettings,
  SETTINGS_STORAGE_KEY,
  STATS_STORAGE_KEY,
} from '@/core/storage';
import type { AdShinobiSettings, StatsRecord } from '@/core/types';
import { BrandMark } from '@/ui/components/BrandMark';
import { SupportBanner } from '@/ui/components/SupportBanner';
import {
  ArchiveIcon,
  BarChartIcon,
  ChevronRightIcon,
  DiscordIcon,
  FlaskIcon,
  GitHubIcon,
  GlobeIcon,
  HelpCircleIcon,
  ListFilterIcon,
  ShieldBanIcon,
  ShieldIcon,
  SlidersIcon,
  XIcon,
} from '@/ui/components/Icons';
import { AiSlopPanel } from './panels/AiSlopPanel';
import { AnalyticsPanel } from './panels/AnalyticsPanel';
import { BackupPanel } from './panels/BackupPanel';
import { BlocklistsPanel } from './panels/BlocklistsPanel';
import { ShieldPanel } from './panels/ShieldPanel';
import { SlopTesterPanel } from './panels/SlopTesterPanel';
import { PlatformsPanel } from './PlatformsPanel';

const SUPPORT_LINKS = {
  patreon: 'https://www.patreon.com/HashirSajid/posts/tip-adshinobi-179518135',
  website: 'https://adshinobi.xyz/',
  x: 'https://x.com/hs58200p',
  discord: 'https://discord.com/users/1348037205976940547',
  github: 'https://github.com/hashirsajid58200p',
} as const;

type TabId = 'shield' | 'analytics' | 'sites' | 'sensitivity' | 'lists' | 'tester' | 'backup';

const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: 'analytics', label: 'Analytics' },
  { id: 'shield', label: 'Ads & Popups' },
  { id: 'sites', label: 'Platforms' },
  { id: 'sensitivity', label: 'AI Slop' },
  { id: 'lists', label: 'Blocked Sites' },
  { id: 'tester', label: 'Filter Test' },
  { id: 'backup', label: 'Sync & Backup' },
];

const TOUR_STORAGE_KEY = 'adshinobi_settings_tour_done_v2';

interface TourStep {
  tab: TabId;
  title: string;
  body: string;
  mascot: string;
  flip?: boolean;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    tab: 'analytics',
    title: 'Your Blocking Stats',
    body: 'See how many ads, popups, and AI posts AdShinobi stopped over the last week or month, along with your top cleaned websites.',
    mascot: '/icons/mascot-analytics.png',
  },
  {
    tab: 'shield',
    title: 'Ads, Popups & Trusted Sites',
    body: 'Turn ad blocking, popup blocking, and your pause timer on or off, or add websites you want to leave untouched.',
    mascot: '/icons/mascot-sweep.png',
  },
  {
    tab: 'sites',
    title: '17 Social & Search Sites',
    body: 'Every site is on by default. Click any card like YouTube or Instagram to pick what gets hidden, or switch a site off.',
    mascot: '/icons/mascot-platforms.png',
    flip: true,
  },
  {
    tab: 'sensitivity',
    title: 'AI Post Filter',
    body: 'Choose how strictly AdShinobi hides repetitive AI posts, spam threads, and bot comments on social media.',
    mascot: '/icons/mascot-detective.png',
  },
  {
    tab: 'lists',
    title: 'Blocked Sites & Channels',
    body: 'Hide unwanted websites from Google Search, mute YouTube channels or topics, or protect favorite creators.',
    mascot: '/icons/mascot-shield.png',
  },
  {
    tab: 'tester',
    title: 'Check Any Post',
    body: 'Paste any post or comment here to check whether AdShinobi would hide it and see why.',
    mascot: '/icons/mascot-tester.png',
  },
  {
    tab: 'backup',
    title: 'Sync & Backup',
    body: 'Keep your settings synced across your computers automatically, or save and restore a backup file in one click.',
    mascot: '/icons/mascot-backup.png',
  },
];

interface TourLayout {
  spotTop: number;
  spotLeft: number;
  spotWidth: number;
  spotHeight: number;
  cardTop: number;
  cardLeft: number;
  placement: 'right' | 'bottom';
  arrowOffset: number;
}

function shouldAutoStartTour(): boolean {
  try {
    return localStorage.getItem(TOUR_STORAGE_KEY) !== '1';
  } catch {
    return false;
  }
}

function TabIcon({ id }: { id: TabId }) {
  switch (id) {
    case 'shield':
      return <ShieldBanIcon size={15} />;
    case 'analytics':
      return <BarChartIcon size={15} />;
    case 'sites':
      return <SlidersIcon size={15} />;
    case 'sensitivity':
      return <ShieldIcon size={15} />;
    case 'lists':
      return <ListFilterIcon size={15} />;
    case 'tester':
      return <FlaskIcon size={15} />;
    case 'backup':
      return <ArchiveIcon size={15} />;
  }
}

function getInitialTab(): TabId {
  try {
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param && TABS.some((t) => t.id === param)) {
      return param as TabId;
    }
  } catch {
    // Ignore malformed URLs
  }
  return 'analytics';
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>(getInitialTab);
  const [settings, setSettings] = useState<AdShinobiSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<StatsRecord>(DEFAULT_STATS);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [domainDraft, setDomainDraft] = useState('');
  const [incognitoAllowed, setIncognitoAllowed] = useState<boolean | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(() => (shouldAutoStartTour() ? 0 : null));
  const [tourLayout, setTourLayout] = useState<TourLayout | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tourCardRef = useRef<HTMLElement | null>(null);

  const finishTour = useCallback(() => {
    setTourStep(null);
    setTourLayout(null);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const goToTourStep = useCallback((idx: number) => {
    const step = TOUR_STEPS[idx];
    if (!step) {
      finishTour();
      return;
    }
    setTourStep(idx);
    setActiveTab(step.tab);
  }, [finishTour]);

  const activeTourStep = tourStep !== null ? TOUR_STEPS[tourStep] ?? null : null;

  useLayoutEffect(() => {
    if (!activeTourStep) {
      setTourLayout(null);
      return;
    }

    const computeLayout = () => {
      const targetEl = document.getElementById(`tab-btn-${activeTourStep.tab}`);
      if (!targetEl) return;
      const rect = targetEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cardW = Math.min(340, vw - 24);
      const cardH = tourCardRef.current?.offsetHeight || 184;
      const gap = 16;

      let placement: 'right' | 'bottom' = 'right';
      let cardLeft = rect.right + gap;
      let cardTop = rect.top - 14;
      let arrowOffset = 28;

      if (cardLeft + cardW > vw - 12) {
        placement = 'bottom';
        cardTop = rect.bottom + 14;
        cardLeft = Math.max(12, Math.min(vw - cardW - 12, rect.left + rect.width / 2 - cardW / 2));
        arrowOffset = Math.max(20, Math.min(cardW - 28, rect.left + rect.width / 2 - cardLeft - 6));
      } else {
        cardTop = Math.max(12, Math.min(vh - cardH - 12, cardTop));
        arrowOffset = Math.max(16, Math.min(cardH - 28, rect.top + rect.height / 2 - cardTop - 6));
      }

      setTourLayout({
        spotTop: rect.top - 4,
        spotLeft: rect.left - 4,
        spotWidth: rect.width + 8,
        spotHeight: rect.height + 8,
        cardTop,
        cardLeft,
        placement,
        arrowOffset,
      });
    };

    computeLayout();
    const raf = window.requestAnimationFrame(computeLayout);
    window.addEventListener('resize', computeLayout);
    window.addEventListener('scroll', computeLayout, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', computeLayout);
      window.removeEventListener('scroll', computeLayout, true);
    };
  }, [activeTourStep]);

  useEffect(() => {
    if (!activeTourStep) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        finishTour();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTourStep, finishTour]);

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
        setDomainDraft(formatUBlacklistText(loadedSettings.sites.google.blockedDomains));

        if (typeof browser.extension?.isAllowedIncognitoAccess === 'function') {
          try {
            const allowed = await browser.extension.isAllowedIncognitoAccess();
            if (mounted) setIncognitoAllowed(Boolean(allowed));
          } catch {
            // Ignore in environments without extension incognito API
          }
        }
      } catch {
        // Use defaults if storage unavailable
      }
    };
    void load();

    const handleStorageChange = (
      changes: Record<string, { oldValue?: unknown; newValue?: unknown }>,
      areaName: string,
    ) => {
      if (!mounted || areaName !== 'local') return;
      if (changes[SETTINGS_STORAGE_KEY]?.newValue) {
        const nextSettings = migrateSettings(changes[SETTINGS_STORAGE_KEY].newValue);
        const prevSettings = changes[SETTINGS_STORAGE_KEY].oldValue
          ? migrateSettings(changes[SETTINGS_STORAGE_KEY].oldValue)
          : null;
        setSettings(nextSettings);
        if (
          !prevSettings ||
          JSON.stringify(prevSettings.sites.google.blockedDomains) !==
            JSON.stringify(nextSettings.sites.google.blockedDomains)
        ) {
          setDomainDraft(formatUBlacklistText(nextSettings.sites.google.blockedDomains));
        }
      }
      if (changes[STATS_STORAGE_KEY]?.newValue) {
        setStats(normalizeStats(changes[STATS_STORAGE_KEY].newValue));
      }
    };

    browser.storage?.onChanged?.addListener(handleStorageChange);
    return () => {
      mounted = false;
      browser.storage?.onChanged?.removeListener(handleStorageChange);
    };
  }, []);

  const persist = useCallback(async (next: AdShinobiSettings, notice = 'Saved') => {
    setSettings(next);
    await saveSettings(next);
    setSavedNotice(notice);
  }, []);

  useEffect(() => {
    if (!savedNotice) return;
    const t = setTimeout(() => setSavedNotice(''), 2000);
    return () => clearTimeout(t);
  }, [savedNotice]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const target = TABS[nextIndex];
    if (target) {
      setActiveTab(target.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="options-page">
      <a href="#options-main" className="skip-link visually-hidden">
        Skip to settings
      </a>

      <header className="options-topbar">
        <div className="options-brand">
          <BrandMark size={24} />
          <h1>
            Ad<span className="brand-accent">Shinobi</span> Settings
          </h1>
        </div>
        <div className="options-topbar-actions">
          {savedNotice ? (
            <span className="cf-badge cf-badge-active" role="status" aria-live="polite">
              {savedNotice}
            </span>
          ) : null}
          <button
            type="button"
            className="cf-btn cf-btn-ghost"
            data-testid="start-tour-btn"
            onClick={() => goToTourStep(0)}
          >
            <HelpCircleIcon size={14} />
            <span>Quick Tour</span>
          </button>
        </div>
      </header>

      <div className="options-layout">
        <aside className="options-sidebar">
          <nav
            className="options-rail"
            role="tablist"
            aria-label="Settings sections"
            aria-orientation="vertical"
          >
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`tab-btn-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`tabpanel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                data-testid={`tab-${tab.id}`}
                data-tour-focus={activeTourStep?.tab === tab.id ? 'true' : undefined}
                className="rail-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                <TabIcon id={tab.id} />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>

          <div className="rail-support" aria-label="Support and community links">
            <SupportBanner href={SUPPORT_LINKS.patreon} compact />
            <div className="rail-follow-block">
              <span className="rail-follow-label">Community</span>
              <div className="rail-social-links">
                <a
                  href={SUPPORT_LINKS.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rail-social-btn rail-social-website"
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
                  className="rail-social-btn rail-social-x"
                  aria-label="Follow on X"
                  data-testid="link-x"
                >
                  <XIcon size={13} />
                </a>
                <a
                  href={SUPPORT_LINKS.discord}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rail-social-btn rail-social-discord"
                  aria-label="Connect on Discord"
                  data-testid="link-discord"
                >
                  <DiscordIcon size={14} />
                </a>
                <a
                  href={SUPPORT_LINKS.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rail-social-btn rail-social-github"
                  aria-label="View source on GitHub"
                  data-testid="link-github"
                >
                  <GitHubIcon size={14} />
                </a>
              </div>
            </div>
            <a
              href={SUPPORT_LINKS.website}
              target="_blank"
              rel="noopener noreferrer"
              className="rail-website-link"
              data-testid="rail-website-link"
            >
              <span className="rail-website-left">
                <GlobeIcon size={14} />
                <span>adshinobi.xyz</span>
              </span>
              <ChevronRightIcon size={13} />
            </a>
          </div>
        </aside>

        <main
          id="options-main"
          tabIndex={-1}
          className="options-main"
          role="tabpanel"
          aria-labelledby={`tab-btn-${activeTab}`}
        >
          {activeTab === 'shield' ? (
            <ShieldPanel
              settings={settings}
              incognitoAllowed={incognitoAllowed}
              onPersist={(next, notice) => void persist(next, notice)}
            />
          ) : null}

          {activeTab === 'analytics' ? (
            <AnalyticsPanel
              settings={settings}
              stats={stats}
              onPersist={(next, notice) => void persist(next, notice)}
              onStatsReset={() => {
                setStats(structuredClone(DEFAULT_STATS));
                setSavedNotice('Stats reset');
              }}
            />
          ) : null}

          {activeTab === 'sites' ? (
            <PlatformsPanel
              settings={settings}
              onPersist={(next, notice) => void persist(next, notice)}
            />
          ) : null}

          {activeTab === 'sensitivity' ? (
            <AiSlopPanel
              settings={settings}
              onPersist={(next, notice) => void persist(next, notice)}
            />
          ) : null}

          {activeTab === 'lists' ? (
            <BlocklistsPanel
              settings={settings}
              domainDraft={domainDraft}
              onDomainDraftChange={setDomainDraft}
              onPersist={(next, notice) => void persist(next, notice)}
            />
          ) : null}

          {activeTab === 'tester' ? (
            <SlopTesterPanel sensitivity={settings.aiSlop.sensitivity} />
          ) : null}

          {activeTab === 'backup' ? (
            <BackupPanel
              settings={settings}
              stats={stats}
              onPersist={(next, notice) => void persist(next, notice)}
              onStatsReset={() => {
                setStats(structuredClone(DEFAULT_STATS));
                setSavedNotice('Stats reset');
              }}
              onDomainDraftSync={setDomainDraft}
            />
          ) : null}
        </main>
      </div>

      {activeTourStep && tourStep !== null && tourLayout ? (
        <div className="tour-overlay-root" role="dialog" aria-label="AdShinobi settings tour">
          <div className="tour-click-shield" onClick={finishTour} aria-hidden="true" />
          <div
            className="tour-spotlight"
            aria-hidden="true"
            style={{
              top: `${tourLayout.spotTop}px`,
              left: `${tourLayout.spotLeft}px`,
              width: `${tourLayout.spotWidth}px`,
              height: `${tourLayout.spotHeight}px`,
            }}
          />
          <section
            ref={tourCardRef}
            className={`mascot-tour-popover mascot-tour-${tourLayout.placement}`}
            data-testid="mascot-tour-card"
            style={{
              top: `${tourLayout.cardTop}px`,
              left: `${tourLayout.cardLeft}px`,
              ['--tour-arrow-offset' as string]: `${tourLayout.arrowOffset}px`,
            }}
          >
            <img
              src={activeTourStep.mascot}
              alt="AdShinobi guide mascot"
              width={72}
              height={72}
              className={`mascot-tour-img ${activeTourStep.flip && tourLayout.placement === 'right' ? 'mascot-tour-flip' : ''}`}
            />
            <div className="mascot-tour-content">
              <div className="mascot-tour-top">
                <span className="mascot-tour-step">
                  Step {tourStep + 1} of {TOUR_STEPS.length}
                </span>
                <button
                  type="button"
                  className="mascot-tour-skip"
                  data-testid="tour-skip-btn"
                  onClick={finishTour}
                >
                  Skip
                </button>
              </div>
              <h2 className="mascot-tour-title">{activeTourStep.title}</h2>
              <p className="mascot-tour-body">{activeTourStep.body}</p>
              <div className="mascot-tour-actions">
                {tourStep > 0 ? (
                  <button
                    type="button"
                    className="cf-btn cf-btn-ghost"
                    data-testid="tour-prev-btn"
                    onClick={() => goToTourStep(tourStep - 1)}
                  >
                    Back
                  </button>
                ) : null}
                {tourStep < TOUR_STEPS.length - 1 ? (
                  <button
                    type="button"
                    className="cf-btn cf-btn-accent"
                    data-testid="tour-next-btn"
                    onClick={() => goToTourStep(tourStep + 1)}
                  >
                    Next
                  </button>
                ) : (
                  <button
                    type="button"
                    className="cf-btn cf-btn-accent"
                    data-testid="tour-done-btn"
                    onClick={finishTour}
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
