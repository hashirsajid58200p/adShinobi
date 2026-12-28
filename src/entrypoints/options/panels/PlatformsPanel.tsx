import { useMemo, useState } from 'react';
import { ALL_PLATFORMS, PLATFORM_MAP } from '@/core/platformRegistry';
import type { SiteId, AdShinobiSettings } from '@/core/types';
import { ArrowLeftIcon, ChevronRightIcon, PlatformIcon } from '@/ui/components/Icons';
import { ToggleSwitch } from '@/ui/components/ToggleSwitch';

interface PlatformsPanelProps {
  settings: AdShinobiSettings;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
}

const AI_SLOP_TAB_KEYS = new Set([
  'filterAiSlopPosts',
  'filterAiSlopComments',
  'filterAiSlopTweets',
  'filterEngagementBait',
  'filterAiReplies',
  'filterAiSlopPins',
  'filterAiSlopAnswers',
  'filterClickbaitTitles',
]);

function countActiveSiteFilters(siteConfig: Record<string, unknown>): {
  active: number;
  total: number;
} {
  let active = 0;
  let total = 0;
  for (const [key, val] of Object.entries(siteConfig)) {
    if (key === 'enabled' || AI_SLOP_TAB_KEYS.has(key)) continue;
    // YouTube combines hideWatchedHome + hideWatchedSearch into one UI switch
    if (key === 'hideWatchedSearch') continue;
    if (typeof val === 'boolean') {
      total += 1;
      if (val) active += 1;
    }
  }
  return { active, total };
}

export function PlatformsPanel({ settings, onPersist }: PlatformsPanelProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<SiteId | null>(null);
  const [query, setQuery] = useState('');

  const filteredPlatforms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_PLATFORMS;
    return ALL_PLATFORMS.filter(
      (p) => p.label.toLowerCase().includes(q) || p.domain.toLowerCase().includes(q),
    );
  }, [query]);

  const setPlatformEnabled = (id: SiteId, enabled: boolean) => {
    onPersist({
      ...settings,
      sites: {
        ...settings.sites,
        [id]: {
          ...settings.sites[id],
          enabled,
        },
      },
    });
  };

  if (selectedPlatform) {
    const meta = PLATFORM_MAP[selectedPlatform];
    const isEnabled = settings.sites[selectedPlatform].enabled;

    return (
      <>
        <div className="platform-detail-bar">
          <button
            type="button"
            className="cf-btn cf-btn-ghost"
            data-testid="platforms-back-btn"
            onClick={() => setSelectedPlatform(null)}
          >
            <ArrowLeftIcon size={14} />
            <span>All Platforms</span>
          </button>
        </div>

        <section
          className="options-card"
          data-testid={`platform-detail-${selectedPlatform}`}
        >
          <div className="card-title-row">
            <div className="card-title-left">
              <PlatformIcon site={selectedPlatform} size={20} />
              <div>
                <h3>{meta.label}</h3>
                <a
                  href={`https://${meta.domain}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="options-subline platform-detail-url"
                >
                  {`https://${meta.domain}`}
                </a>
              </div>
            </div>
            <ToggleSwitch
              label=""
              ariaLabel={`Enable cleaning on ${meta.label}`}
              checked={isEnabled}
              onChange={(v) => setPlatformEnabled(selectedPlatform, v)}
            />
          </div>

          {selectedPlatform === 'youtube' ? (
            <>
              <ToggleSwitch
                label="Hide Shorts"
                checked={settings.sites.youtube.hideShorts}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, youtube: { ...settings.sites.youtube, hideShorts: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Open Shorts as normal videos"
                checked={settings.sites.youtube.redirectShorts}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, youtube: { ...settings.sites.youtube, redirectShorts: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide already-watched videos on Home & Search"
                checked={settings.sites.youtube.hideWatchedHome}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      youtube: {
                        ...settings.sites.youtube,
                        hideWatchedHome: v,
                        hideWatchedSearch: v,
                      },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide already-watched videos on Subscriptions"
                checked={settings.sites.youtube.hideWatchedSubscriptions}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      youtube: { ...settings.sites.youtube, hideWatchedSubscriptions: v },
                    },
                  })
                }
              />
              <div className="slider-row">
                <span className="cf-switch-label">
                  Mark video as watched after {settings.sites.youtube.watchedThresholdPercent}%
                </span>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={5}
                  disabled={!isEnabled}
                  value={settings.sites.youtube.watchedThresholdPercent}
                  onChange={(e) =>
                    onPersist({
                      ...settings,
                      sites: {
                        ...settings.sites,
                        youtube: {
                          ...settings.sites.youtube,
                          watchedThresholdPercent: Number(e.target.value),
                        },
                      },
                    })
                  }
                />
              </div>
              <ToggleSwitch
                label="Hide YouTube Mixes & Radio"
                checked={settings.sites.youtube.hideMixes}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, youtube: { ...settings.sites.youtube, hideMixes: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide YouTube games (Playables)"
                checked={settings.sites.youtube.hidePlayables}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, youtube: { ...settings.sites.youtube, hidePlayables: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Breaking News shelves"
                checked={settings.sites.youtube.hideBreakingNews}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      youtube: { ...settings.sites.youtube, hideBreakingNews: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'google' ? (
            <>
              <ToggleSwitch
                label="Hide AI Overviews"
                checked={settings.sites.google.hideAiOverview}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, google: { ...settings.sites.google, hideAiOverview: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Sponsored results"
                checked={settings.sites.google.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, google: { ...settings.sites.google, hideSponsored: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Short videos"
                checked={settings.sites.google.hideShortVideos}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, google: { ...settings.sites.google, hideShortVideos: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide People also ask"
                checked={settings.sites.google.hidePeopleAlsoAsk}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      google: { ...settings.sites.google, hidePeopleAlsoAsk: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Discussions & Forums"
                checked={settings.sites.google.hideDiscussions}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, google: { ...settings.sites.google, hideDiscussions: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Block known spam sites automatically"
                checked={settings.sites.google.useStarterSpamList}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      google: { ...settings.sites.google, useStarterSpamList: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label='Show a "Hide site" button next to results'
                checked={settings.sites.google.showInlineBlockButton}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      google: { ...settings.sites.google, showInlineBlockButton: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'reddit' ? (
            <>
              <ToggleSwitch
                label="Hide Promoted posts"
                checked={settings.sites.reddit.hidePromoted}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, reddit: { ...settings.sites.reddit, hidePromoted: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Collapse spam & bot comments"
                checked={settings.sites.reddit.collapseLowSignalComments}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      reddit: { ...settings.sites.reddit, collapseLowSignalComments: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'x' ? (
            <>
              <ToggleSwitch
                label="Hide Promoted tweets"
                checked={settings.sites.x.hidePromoted}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, x: { ...settings.sites.x, hidePromoted: v } },
                  })
                }
              />
              <ToggleSwitch
                label='Hide "Who to follow" sidebar'
                checked={settings.sites.x.hideWhoToFollow}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, x: { ...settings.sites.x, hideWhoToFollow: v } },
                  })
                }
              />
              <ToggleSwitch
                label='Hide "What’s happening" trends'
                checked={settings.sites.x.hideWhatsHappening}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, x: { ...settings.sites.x, hideWhatsHappening: v } },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'instagram' ? (
            <>
              <ToggleSwitch
                label="Hide Reels"
                checked={settings.sites.instagram.hideReels}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      instagram: { ...settings.sites.instagram, hideReels: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Open Reels as regular posts"
                checked={settings.sites.instagram.redirectReels}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      instagram: { ...settings.sites.instagram, redirectReels: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Sponsored posts"
                checked={settings.sites.instagram.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      instagram: { ...settings.sites.instagram, hideSponsored: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Suggested for you"
                checked={settings.sites.instagram.hideSuggested}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      instagram: { ...settings.sites.instagram, hideSuggested: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'facebook' ? (
            <>
              <ToggleSwitch
                label="Hide Reels"
                checked={settings.sites.facebook.hideReels}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, facebook: { ...settings.sites.facebook, hideReels: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Sponsored posts"
                checked={settings.sites.facebook.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      facebook: { ...settings.sites.facebook, hideSponsored: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Stories"
                checked={settings.sites.facebook.hideStories}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, facebook: { ...settings.sites.facebook, hideStories: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide People You May Know"
                checked={settings.sites.facebook.hidePeopleYouMayKnow}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      facebook: { ...settings.sites.facebook, hidePeopleYouMayKnow: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'linkedin' ? (
            <>
              <ToggleSwitch
                label="Hide Promoted posts"
                checked={settings.sites.linkedin.hidePromoted}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, linkedin: { ...settings.sites.linkedin, hidePromoted: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Suggested posts"
                checked={settings.sites.linkedin.hideSuggested}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      linkedin: { ...settings.sites.linkedin, hideSuggested: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide News & sidebar clutter"
                checked={settings.sites.linkedin.hideSidebarClutter}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      linkedin: { ...settings.sites.linkedin, hideSidebarClutter: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'tiktok' ? (
            <>
              <ToggleSwitch
                label="Hide Sponsored posts"
                checked={settings.sites.tiktok.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, tiktok: { ...settings.sites.tiktok, hideSponsored: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide LIVE cards"
                checked={settings.sites.tiktok.hideLiveCards}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, tiktok: { ...settings.sites.tiktok, hideLiveCards: v } },
                  })
                }
              />
              <ToggleSwitch
                label='Hide "Get the app" popups'
                checked={settings.sites.tiktok.hidePromoNags}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, tiktok: { ...settings.sites.tiktok, hidePromoNags: v } },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'threads' ? (
            <>
              <ToggleSwitch
                label="Hide Sponsored threads"
                checked={settings.sites.threads.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, threads: { ...settings.sites.threads, hideSponsored: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Suggested threads"
                checked={settings.sites.threads.hideSuggested}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, threads: { ...settings.sites.threads, hideSuggested: v } },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'twitch' ? (
            <>
              <ToggleSwitch
                label="Hide Promoted streams"
                checked={settings.sites.twitch.hidePromoted}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, twitch: { ...settings.sites.twitch, hidePromoted: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide ad banners"
                checked={settings.sites.twitch.hideAdBanners}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, twitch: { ...settings.sites.twitch, hideAdBanners: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide recommended sidebar"
                checked={settings.sites.twitch.hideSidebarClutter}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      twitch: { ...settings.sites.twitch, hideSidebarClutter: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'pinterest' ? (
            <>
              <ToggleSwitch
                label="Hide Promoted pins"
                checked={settings.sites.pinterest.hidePromoted}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      pinterest: { ...settings.sites.pinterest, hidePromoted: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide shopping clutter"
                checked={settings.sites.pinterest.hideShoppingClutter}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      pinterest: { ...settings.sites.pinterest, hideShoppingClutter: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'bluesky' ? (
            <>
              <ToggleSwitch
                label="Hide Suggested & Trending sidebar"
                checked={settings.sites.bluesky.hideSuggested}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, bluesky: { ...settings.sites.bluesky, hideSuggested: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide promo banners"
                checked={settings.sites.bluesky.hidePromos}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, bluesky: { ...settings.sites.bluesky, hidePromos: v } },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'quora' ? (
            <>
              <ToggleSwitch
                label="Hide Sponsored & Promoted stories"
                checked={settings.sites.quora.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, quora: { ...settings.sites.quora, hideSponsored: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Related answer clutter"
                checked={settings.sites.quora.hideRelatedClutter}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      quora: { ...settings.sites.quora, hideRelatedClutter: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide sign-in & app popups"
                checked={settings.sites.quora.hideLoginNags}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, quora: { ...settings.sites.quora, hideLoginNags: v } },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'bing' ? (
            <>
              <ToggleSwitch
                label="Hide Copilot AI answers"
                checked={settings.sites.bing.hideCopilotAi}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, bing: { ...settings.sites.bing, hideCopilotAi: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Sponsored search ads"
                checked={settings.sites.bing.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, bing: { ...settings.sites.bing, hideSponsored: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide shopping & short-video clutter"
                checked={settings.sites.bing.hideClutterModules}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      bing: { ...settings.sites.bing, hideClutterModules: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'duckduckgo' ? (
            <>
              <ToggleSwitch
                label="Hide DuckAssist AI answers"
                checked={settings.sites.duckduckgo.hideAiAssist}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      duckduckgo: { ...settings.sites.duckduckgo, hideAiAssist: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide Sponsored ads"
                checked={settings.sites.duckduckgo.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      duckduckgo: { ...settings.sites.duckduckgo, hideSponsored: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'medium' ? (
            <>
              <ToggleSwitch
                label="Hide membership popups"
                checked={settings.sites.medium.hideMembershipNags}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      medium: { ...settings.sites.medium, hideMembershipNags: v },
                    },
                  })
                }
              />
              <ToggleSwitch
                label="Hide sidebar staff picks & topics"
                checked={settings.sites.medium.hideSidebarClutter}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      medium: { ...settings.sites.medium, hideSidebarClutter: v },
                    },
                  })
                }
              />
            </>
          ) : null}

          {selectedPlatform === 'tumblr' ? (
            <>
              <ToggleSwitch
                label="Hide sponsored posts"
                checked={settings.sites.tumblr.hideSponsored}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: { ...settings.sites, tumblr: { ...settings.sites.tumblr, hideSponsored: v } },
                  })
                }
              />
              <ToggleSwitch
                label="Hide recommended blogs & Radar sidebar"
                checked={settings.sites.tumblr.hideSidebarClutter}
                disabled={!isEnabled}
                onChange={(v) =>
                  onPersist({
                    ...settings,
                    sites: {
                      ...settings.sites,
                      tumblr: { ...settings.sites.tumblr, hideSidebarClutter: v },
                    },
                  })
                }
              />
            </>
          ) : null}
        </section>
      </>
    );
  }

  return (
    <>
      <div className="platforms-header">
        <div className="section-header">
          <h2>Platforms</h2>
          <p>Pick any site below to choose what gets hidden, or switch it off</p>
        </div>
        <input
          type="search"
          className="cf-input platform-search-input"
          data-testid="platform-search"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="platform-cards-grid" data-testid="platform-cards-grid">
        {filteredPlatforms.map((platform) => {
          const siteConfig = settings.sites[platform.id];
          const enabled = siteConfig.enabled;
          const { active, total } = countActiveSiteFilters(siteConfig as unknown as Record<string, unknown>);
          const statusLabel = !enabled
            ? 'Off'
            : total > 0
              ? `${active} ${active === 1 ? 'filter' : 'filters'} active`
              : 'On';
          return (
            <div
              key={platform.id}
              role="button"
              tabIndex={0}
              className="platform-card"
              data-enabled={enabled ? 'true' : 'false'}
              data-testid={`platform-card-${platform.id}`}
              onClick={() => setSelectedPlatform(platform.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedPlatform(platform.id);
                }
              }}
            >
              <div className="platform-card-top">
                <span className="platform-card-icon">
                  <PlatformIcon site={platform.id} size={20} />
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${platform.label}`}
                  className="cf-switch"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPlatformEnabled(platform.id, !enabled);
                  }}
                >
                  <span className="cf-switch-thumb" aria-hidden="true" />
                </button>
              </div>
              <div className="platform-card-body">
                <span className="platform-card-name">{platform.label}</span>
                <div className="platform-card-subrow">
                  <span className="platform-card-status">{statusLabel}</span>
                  <ChevronRightIcon size={13} className="platform-card-arrow" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
