import { useMemo, useState } from 'react';
import { scoreText } from '@/core/slopScorer';
import type { SensitivityLevel } from '@/core/types';
import { SegmentedControl } from '@/ui/components/SegmentedControl';
import { StatTile } from '@/ui/components/StatTile';

const TESTER_SAMPLES = {
  aiListicle: `In today's fast-paced world, let's delve into why AI workflows are a true game-changer.
Here's why:
1. **Speed:** Unlock the power of instant automation.
2. **Scale:** Revolutionize the way teams collaborate across borders.
3. **Resilience:** It's important to note this stands as a testament to modern leadership.
In conclusion, whether you're a beginner or an expert, read that again.`,
  threadBait: `Stop scrolling. Most people don't realize how easy it is to 10x output.
Thread 🧵 1/12

🚀 Automate every repetitive workflow
✨ Ship faster with zero friction
💡 Build leverage while you sleep
📌 Bookmark this thread before it gets deleted

Comment "SYSTEM" and I'll send you the playbook. Agree? 👇`,
  humanTech: `Ran into an unexpected regression after upgrading Vite — check https://github.com/vitejs/vite/issues/14221 for context.

\`\`\`ts
export function normalizeRoot(p: string) {
  return p.replace(/\\\\/g, '/');
}
\`\`\`

Running \`git bisect --first-parent\` isolated the change in \`src/core/domEngine.ts\`.`,
};

function friendlySignalType(category: string): string {
  switch (category) {
    case 'cliche':
      return 'AI phrase';
    case 'engagement-bait':
      return 'Clickbait';
    case 'cadence':
      return 'AI formatting';
    case 'bot-reply':
      return 'Bot reply';
    case 'structure':
      return 'Spam pattern';
    default:
      return category;
  }
}

interface SlopTesterPanelProps {
  sensitivity: SensitivityLevel;
}

export function SlopTesterPanel({ sensitivity }: SlopTesterPanelProps) {
  const [testerText, setTesterText] = useState(TESTER_SAMPLES.aiListicle);
  const [testerContext, setTesterContext] = useState<'post' | 'comment' | 'tweet'>('post');

  const testerResult = useMemo(
    () =>
      scoreText(testerText, {
        sensitivity,
        context: testerContext,
        flagBotReplies: testerContext === 'comment',
        flagEngagementBait: true,
      }),
    [testerText, sensitivity, testerContext],
  );

  return (
    <>
      <div className="section-header">
        <h2>Check a Post</h2>
        <p>
          Paste any post, tweet, or comment below to see whether AdShinobi would hide it
        </p>
      </div>

      <section className="options-card">
        <div className="tester-header">
          <div className="tester-presets">
            <button
              type="button"
              className="cf-btn"
              onClick={() => {
                setTesterContext('post');
                setTesterText(TESTER_SAMPLES.aiListicle);
              }}
            >
              Sample AI Post
            </button>
            <button
              type="button"
              className="cf-btn"
              onClick={() => {
                setTesterContext('tweet');
                setTesterText(TESTER_SAMPLES.threadBait);
              }}
            >
              Sample Spam Post
            </button>
            <button
              type="button"
              className="cf-btn"
              onClick={() => {
                setTesterContext('post');
                setTesterText(TESTER_SAMPLES.humanTech);
              }}
            >
              Sample Human Post
            </button>
          </div>
          <SegmentedControl<'post' | 'comment' | 'tweet'>
            label="Text context"
            value={testerContext}
            options={[
              { value: 'post', label: 'Post' },
              { value: 'comment', label: 'Comment' },
              { value: 'tweet', label: 'Tweet' },
            ]}
            onChange={setTesterContext}
          />
        </div>

        <label htmlFor="slop-tester-input" className="visually-hidden">
          Sample text to score
        </label>
        <textarea
          id="slop-tester-input"
          className="cf-textarea"
          value={testerText}
          onChange={(e) => setTesterText(e.target.value)}
        />

        <div className="tester-summary">
          <div className="cf-stat-tile">
            <span className="cf-stat-label">Result</span>
            <span
              className="cf-stat-value"
              data-testid="slop-tester-verdict"
              style={{
                color: testerResult.verdict === 'slop' ? 'var(--warn)' : 'var(--accent)',
              }}
            >
              {testerResult.verdict === 'slop' ? 'Would be hidden' : 'Looks human'}
            </span>
          </div>
          <StatTile label="AI Match" value={`${testerResult.score}%`} />
          <StatTile
            label="Filter level"
            value={sensitivity.charAt(0).toUpperCase() + sensitivity.slice(1)}
          />
        </div>

        {testerResult.matches.length > 0 || testerResult.exemptions.length > 0 ? (
          <details className="advanced-disclosure">
            <summary>See why it got this result</summary>
            <table className="signal-table">
              <caption className="visually-hidden">Why this text received its result</caption>
              <thead>
                <tr>
                  <th scope="col">Reason</th>
                  <th scope="col">Type</th>
                </tr>
              </thead>
              <tbody>
                {testerResult.matches.map((m) => (
                  <tr key={m.id}>
                    <td>{m.label}</td>
                    <td className="weight-pos">{friendlySignalType(m.category)}</td>
                  </tr>
                ))}
                {testerResult.exemptions.map((m) => (
                  <tr key={m.id}>
                    <td>{m.label}</td>
                    <td className="weight-neg">Human signal</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ) : null}
      </section>
    </>
  );
}
