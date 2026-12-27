import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { formatUBlacklistText } from '@/core/domainFilter';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  getSettings,
  getStats,
  saveSettings,
} from '@/core/storage';
import type { AdShinobiSettings, StatsRecord } from '@/core/types';
import { BrandMark } from '@/ui/components/BrandMark';
import {
  ArchiveIcon,
  DiscordIcon,
  FlaskIcon,
  GitHubIcon,
  ListFilterIcon,
  ShieldBanIcon,
  ShieldIcon,
  SlidersIcon,
  XIcon,
} from '@/ui/components/Icons';
import { AiSlopPanel } from './panels/AiSlopPanel';
import { BackupPanel } from './panels/BackupPanel';
import { BlocklistsPanel } from './panels/BlocklistsPanel';
import { ShieldPanel } from './panels/ShieldPanel';
import { SlopTesterPanel } from './panels/SlopTesterPanel';
import { PlatformsPanel } from './PlatformsPanel';

const SUPPORT_LINKS = {
  patreon: 'https://www.patreon.com/HashirSajid/posts/tip-adshinobi-179518135',
  x: 'https://x.com/hs58200p',
  discord: 'https://discord.com/users/1348037205976940547',
  github: 'https://github.com/hashirsajid58200p',
} as const;

type TabId = 'shield' | 'sites' | 'sensitivity' | 'lists' | 'tester' | 'backup';

const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: 'shield', label: 'Ads & Popups' },
  { id: 'sites', label: 'Platforms' },
  { id: 'sensitivity', label: 'AI Slop' },
  { id: 'lists', label: 'Blocklists' },
  { id: 'tester', label: 'Slop Tester' },
  { id: 'backup', label: 'Backup' },
];

function TabIcon({ id }: { id: TabId }) {
  switch (id) {
    case 'shield':
      return <ShieldBanIcon size={15} />;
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

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('shield');
  const [settings, setSettings] = useState<AdShinobiSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<StatsRecord>(DEFAULT_STATS);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [domainDraft, setDomainDraft] = useState('');
  const [incognitoAllowed, setIncognitoAllowed] = useState<boolean | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
    return () => {
      mounted = false;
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
          <h1>AdShinobi Settings</h1>
        </div>
        {savedNotice ? (
          <span className="cf-badge cf-badge-active" role="status" aria-live="polite">
            {savedNotice}
          </span>
        ) : null}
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
            <a
              href={SUPPORT_LINKS.patreon}
              target="_blank"
              rel="noopener noreferrer"
              className="rail-tip-banner"
              aria-label="Tip me — Support on Patreon"
              data-testid="link-patreon"
            >
              <img
                src="/icons/tip-patreon-banner.png"
                alt="Tip me — Support on Patreon"
                className="rail-tip-banner-img"
              />
            </a>
            <div className="rail-follow-block">
              <span className="rail-follow-label">Community</span>
              <div className="rail-social-links">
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
    </div>
  );
}
