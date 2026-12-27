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
      <div className="section-header">
        <h2>AI Post Filter</h2>
        <p>
          Hides repetitive AI-written posts and bot replies on social media. You can always reveal
          any hidden post in one click.
        </p>
      </div>

      <section className="options-card">
        <ToggleSwitch
          label="Turn on AI Post Filter"
          description="Works privately on your computer. Nothing is ever sent anywhere."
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
            <h3>What to do with AI posts</h3>
          </div>
          <p className="cf-switch-desc card-desc">
            Minimize hides the post behind a small &quot;Show&quot; button so nothing important is
            lost
          </p>
          <SegmentedControl<SlopActionMode>
            label="What to do with AI posts"
            value={settings.aiSlop.mode}
            options={[
              { value: 'collapse', label: 'Minimize' },
              { value: 'hide', label: 'Hide' },
              { value: 'badge', label: 'Label' },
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
            <h3>How strict should it be?</h3>
          </div>
          <p className="cf-switch-desc card-desc">
            Balanced works best for most people while keeping real human posts safe
          </p>
          <SegmentedControl<SensitivityLevel>
            label="How strict should it be"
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
          <h3>Sites to filter</h3>
        </div>
        <div className="aislop-sites-grid">
          <ToggleSwitch
            label="YouTube"
            description="Clickbait & AI titles"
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
            label="Reddit"
            description="AI posts & bot comments"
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
            label="X / Twitter"
            description="AI threads & bot replies"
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
            label="LinkedIn"
            description="Engagement-bait posts"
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
            label="Threads"
            description="AI posts & spam threads"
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
            label="Pinterest"
            description="AI & low-quality pins"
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
            label="Bluesky"
            description="AI & bait posts"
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
            label="Quora"
            description="AI-written answers"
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
            label="Medium"
            description="AI listicles & previews"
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
            label="Tumblr"
            description="AI-generated posts"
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
        </div>
      </section>
    </>
  );
}
