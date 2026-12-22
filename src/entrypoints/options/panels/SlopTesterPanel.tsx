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
      <div className="section-header section-header-mascot">
        <img
          src="/icons/mascot-detective.png"
          alt=""
          width={60}
          height={60}
          className="section-mascot"
        />
        <div className="section-header-text">
          <h2>Local AI Slop Scorer Sandbox</h2>
          <p>Paste any post or comment to inspect the exact signals and exemptions</p>
        </div>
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
              AI Listicle
            </button>
            <button
              type="button"
              className="cf-btn"
              onClick={() => {
                setTesterContext('tweet');
                setTesterText(TESTER_SAMPLES.threadBait);
              }}
            >
              Thread Bait
            </button>
            <button
              type="button"
              className="cf-btn"
              onClick={() => {
                setTesterContext('post');
                setTesterText(TESTER_SAMPLES.humanTech);
              }}
            >
              Human Technical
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
            <span className="cf-stat-label">Verdict</span>
            <span
              className="cf-stat-value"
              data-testid="slop-tester-verdict"
              style={{
                color: testerResult.verdict === 'slop' ? 'var(--warn)' : 'var(--accent)',
              }}
            >
              {testerResult.verdict === 'slop' ? 'SLOP' : 'CLEAN'}
            </span>
          </div>
          <StatTile label="Score" value={`${testerResult.score} / 100`} />
          <StatTile label={`Threshold (${sensitivity})`} value={String(testerResult.threshold)} />
        </div>

        {testerResult.matches.length > 0 || testerResult.exemptions.length > 0 ? (
          <table className="signal-table">
            <caption className="visually-hidden">Matched AI slop signals and exemptions</caption>
            <thead>
              <tr>
                <th scope="col">Signal</th>
                <th scope="col">Category</th>
                <th scope="col">Weight</th>
              </tr>
            </thead>
            <tbody>
              {testerResult.matches.map((m) => (
                <tr key={m.id}>
                  <td>{m.label}</td>
                  <td>{m.category}</td>
                  <td className="weight-pos">+{m.weight}</td>
                </tr>
              ))}
              {testerResult.exemptions.map((m) => (
                <tr key={m.id}>
                  <td>{m.label}</td>
                  <td>exemption</td>
                  <td className="weight-neg">{m.weight}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </>
  );
}
