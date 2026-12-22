import type { AdShinobiSettings, SensitivityLevel, SlopActionMode } from '@/core/types';
import { SegmentedControl } from '@/ui/components/SegmentedControl';
import { ToggleSwitch } from '@/ui/components/ToggleSwitch';

interface AiSlopPanelProps {
  settings: AdShinobiSettings;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
}

export function AiSlopPanel({ settings, onPersist }: AiSlopPanelProps) {
  return (
    <>
      <div className="section-header section-header-mascot">
        <img
          src="/icons/mascot-detective.png"
          alt=""
          width={60}
          height={60}
          className="section-mascot"
        />
        <div className="section-header-text">
          <h2>AI Slop Filter (Optional)</h2>
          <p>
            Collapse repetitive AI listicles, engagement-bait threads, and bot replies. Off by
            default, with a &quot;Show anyway&quot; option on every collapsed item.
          </p>
        </div>
      </div>

      <section className="options-card">
        <ToggleSwitch
          label="Enable AI Slop Filter"
          description="Runs 100% locally on your device across 10 platforms"
          checked={settings.aiSlop.enabled}
          testId="options-toggle-ai-slop"
          onChange={(v) =>
            onPersist({
              ...settings,
              aiSlop: { ...settings.aiSlop, enabled: v },
            })
          }
        />
      </section>

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <h3>Action Mode</h3>
          </div>
          <p className="cf-switch-desc card-desc">
            Collapse Stub shows why an item was hidden and lets you reveal it with one click
          </p>
          <SegmentedControl<SlopActionMode>
            label="Action mode"
            value={settings.aiSlop.mode}
            options={[
              { value: 'collapse', label: 'Collapse Stub' },
              { value: 'hide', label: 'Hard Hide' },
              { value: 'badge', label: 'Badge Only' },
            ]}
            onChange={(mode) =>
              onPersist({
                ...settings,
                slopActionMode: mode,
                aiSlop: { ...settings.aiSlop, mode },
              })
            }
          />
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <h3>Detection Sensitivity</h3>
          </div>
          <p className="cf-switch-desc card-desc">
            Balanced is recommended; code snippets, measurements, and source links are protected
          </p>
          <SegmentedControl<SensitivityLevel>
            label="Sensitivity level"
            value={settings.aiSlop.sensitivity}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'balanced', label: 'Balanced' },
              { value: 'strict', label: 'Strict' },
            ]}
            onChange={(sensitivity) =>
              onPersist({
                ...settings,
                sensitivity,
                aiSlop: { ...settings.aiSlop, sensitivity },
              })
            }
          />
        </section>
      </div>

      <section className="options-card">
        <div className="card-title-row">
          <h3>Where AI Slop Filtering Applies (when enabled)</h3>
        </div>
        <ToggleSwitch
          label="YouTube clickbait & AI titles"
          checked={settings.sites.youtube.filterClickbaitTitles}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                youtube: { ...settings.sites.youtube, filterClickbaitTitles: v },
              },
            })
          }
        />
        <ToggleSwitch
          label="Reddit AI slop posts & bot comments"
          checked={
            settings.sites.reddit.filterAiSlopPosts && settings.sites.reddit.filterAiSlopComments
          }
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                reddit: {
                  ...settings.sites.reddit,
                  filterAiSlopPosts: v,
                  filterAiSlopComments: v,
                },
              },
            })
          }
        />
        <ToggleSwitch
          label="X / Twitter AI slop, threads & bot replies"
          checked={settings.sites.x.filterAiSlopTweets}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                x: {
                  ...settings.sites.x,
                  filterAiSlopTweets: v,
                  filterEngagementBait: v,
                  filterAiReplies: v,
                },
              },
            })
          }
        />
        <ToggleSwitch
          label="LinkedIn AI engagement-bait posts"
          checked={settings.sites.linkedin.filterAiSlopPosts}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                linkedin: { ...settings.sites.linkedin, filterAiSlopPosts: v },
              },
            })
          }
        />
        <ToggleSwitch
          label="Threads AI slop & engagement bait"
          checked={settings.sites.threads.filterAiSlopPosts}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                threads: { ...settings.sites.threads, filterAiSlopPosts: v },
              },
            })
          }
        />
        <ToggleSwitch
          label="Pinterest low-signal / AI slop pins"
          checked={settings.sites.pinterest.filterAiSlopPins}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                pinterest: { ...settings.sites.pinterest, filterAiSlopPins: v },
              },
            })
          }
        />
        <ToggleSwitch
          label="Bluesky AI slop & engagement-bait posts"
          checked={settings.sites.bluesky.filterAiSlopPosts}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                bluesky: { ...settings.sites.bluesky, filterAiSlopPosts: v },
              },
            })
          }
        />
        <ToggleSwitch
          label="Quora AI-generated slop answers"
          checked={settings.sites.quora.filterAiSlopAnswers}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                quora: { ...settings.sites.quora, filterAiSlopAnswers: v },
              },
            })
          }
        />
        <ToggleSwitch
          label="Medium AI listicles & slop previews"
          checked={settings.sites.medium.filterAiSlopPosts}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                medium: { ...settings.sites.medium, filterAiSlopPosts: v },
              },
            })
          }
        />
        <ToggleSwitch
          label="Tumblr AI slop posts"
          checked={settings.sites.tumblr.filterAiSlopPosts}
          disabled={!settings.aiSlop.enabled}
          onChange={(v) =>
            onPersist({
              ...settings,
              sites: {
                ...settings.sites,
                tumblr: { ...settings.sites.tumblr, filterAiSlopPosts: v },
              },
            })
          }
        />
      </section>
    </>
  );
}
