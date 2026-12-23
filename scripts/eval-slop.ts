import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { scoreText } from '../src/core/slopScorer';
import type { SensitivityLevel } from '../src/core/types';

interface CorpusEntry {
  id: string;
  context: 'post' | 'comment' | 'tweet';
  category: string;
  label: 'clean' | 'slop';
  text: string;
}

interface SensitivityMetrics {
  sensitivity: SensitivityLevel;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  falsePositiveRatePct: number;
  precisionPct: number;
  recallPct: number;
  f1Pct: number;
  accuracyPct: number;
  falsePositives: Array<{ id: string; category: string; score: number; signals: string[] }>;
  falseNegatives: Array<{ id: string; category: string; score: number; signals: string[] }>;
}

const isHoldout = process.argv.includes('--holdout');
const writeJson = process.argv.includes('--write-json');
const corpusRel = isHoldout
  ? 'tests/fixtures/slop-holdout-120.json'
  : 'tests/fixtures/slop-corpus-160.json';
const corpusPath = resolve(process.cwd(), corpusRel);
const corpus = JSON.parse(readFileSync(corpusPath, 'utf-8')) as CorpusEntry[];

const cleanCount = corpus.filter((item) => item.label === 'clean').length;
const slopCount = corpus.filter((item) => item.label === 'slop').length;

console.log(
  `AI Slop Corpus (${corpusRel}): ${corpus.length} items (${cleanCount} clean, ${slopCount} slop)\n`,
);

const levels: SensitivityLevel[] = ['light', 'balanced', 'strict'];
const results: Record<SensitivityLevel, SensitivityMetrics> = {} as Record<
  SensitivityLevel,
  SensitivityMetrics
>;

for (const sensitivity of levels) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const falsePositives: SensitivityMetrics['falsePositives'] = [];
  const falseNegatives: SensitivityMetrics['falseNegatives'] = [];

  for (const entry of corpus) {
    const res = scoreText(entry.text, {
      sensitivity,
      context: entry.context,
      flagBotReplies: true,
      flagEngagementBait: true,
    });
    const predictedSlop = res.verdict === 'slop';
    const actualSlop = entry.label === 'slop';

    if (actualSlop && predictedSlop) tp++;
    else if (!actualSlop && predictedSlop) {
      fp++;
      falsePositives.push({
        id: entry.id,
        category: entry.category,
        score: res.score,
        signals: res.matchedSignals,
      });
    } else if (!actualSlop && !predictedSlop) tn++;
    else {
      fn++;
      falseNegatives.push({
        id: entry.id,
        category: entry.category,
        score: res.score,
        signals: res.matchedSignals,
      });
    }
  }

  const fpr = Number(((fp / cleanCount) * 100).toFixed(1));
  const precision = Number((tp + fp > 0 ? (tp / (tp + fp)) * 100 : 100).toFixed(1));
  const recall = Number((tp + fn > 0 ? (tp / (tp + fn)) * 100 : 0).toFixed(1));
  const f1 = Number((precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0).toFixed(1));
  const accuracy = Number((((tp + tn) / corpus.length) * 100).toFixed(1));

  results[sensitivity] = {
    sensitivity,
    tp,
    fp,
    tn,
    fn,
    falsePositiveRatePct: fpr,
    precisionPct: precision,
    recallPct: recall,
    f1Pct: f1,
    accuracyPct: accuracy,
    falsePositives,
    falseNegatives,
  };

  console.log(
    `=== Sensitivity: ${sensitivity.toUpperCase()} ===` +
      `\n  TP=${tp} FP=${fp} TN=${tn} FN=${fn}` +
      `\n  FPR: ${fpr.toFixed(1)}% (${fp}/${cleanCount}) | Precision: ${precision.toFixed(1)}% | Recall: ${recall.toFixed(1)}% | F1: ${f1.toFixed(1)}% | Accuracy: ${accuracy.toFixed(1)}%`,
  );

  if (falsePositives.length > 0) {
    console.log('  False Positives:');
    for (const item of falsePositives) {
      console.log(`    - ${item.id} (${item.category}, score=${item.score}): [${item.signals.join(', ')}]`);
    }
  }
  if (falseNegatives.length > 0) {
    console.log('  False Negatives:');
    for (const item of falseNegatives) {
      console.log(`    - ${item.id} (${item.category}, score=${item.score}): [${item.signals.join(', ')}]`);
    }
  }
  console.log('');
}

if (isHoldout && writeJson) {
  const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf-8'));
  const commitSha = execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim();
  const outPath = resolve(process.cwd(), 'docs/benchmarks/ai-slop-holdout.json');
  mkdirSync(dirname(outPath), { recursive: true });
  const now = new Date();
  writeFileSync(
    outPath,
    `${JSON.stringify(
      {
        date: now.toISOString().slice(0, 10),
        generatedAt: now.toISOString(),
        extensionVersion: pkg.version,
        commitSha,
        corpus: corpusRel,
        totalItems: corpus.length,
        cleanCount,
        slopCount,
        tunedOnThisCorpus: false,
        results,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`Wrote ${outPath}`);
}
