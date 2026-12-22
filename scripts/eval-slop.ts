import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scoreText } from '../src/core/slopScorer';
import type { SensitivityLevel } from '../src/core/types';

interface CorpusEntry {
  id: string;
  context: 'post' | 'comment' | 'tweet';
  category: string;
  label: 'clean' | 'slop';
  text: string;
}

const corpusPath = resolve(process.cwd(), 'tests/fixtures/slop-corpus-160.json');
const corpus = JSON.parse(readFileSync(corpusPath, 'utf-8')) as CorpusEntry[];

const cleanCount = corpus.filter((item) => item.label === 'clean').length;
const slopCount = corpus.filter((item) => item.label === 'slop').length;

console.log(`AI Slop Corpus: ${corpus.length} items (${cleanCount} clean, ${slopCount} slop)\n`);

const levels: SensitivityLevel[] = ['light', 'balanced', 'strict'];

for (const sensitivity of levels) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const falsePositives: Array<{ entry: CorpusEntry; score: number; signals: string[] }> = [];
  const falseNegatives: Array<{ entry: CorpusEntry; score: number; signals: string[] }> = [];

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
      falsePositives.push({ entry, score: res.score, signals: res.matchedSignals });
    } else if (!actualSlop && !predictedSlop) tn++;
    else {
      fn++;
      falseNegatives.push({ entry, score: res.score, signals: res.matchedSignals });
    }
  }

  const fpr = (fp / cleanCount) * 100;
  const precision = tp + fp > 0 ? (tp / (tp + fp)) * 100 : 100;
  const recall = tp + fn > 0 ? (tp / (tp + fn)) * 100 : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = ((tp + tn) / corpus.length) * 100;

  console.log(
    `=== Sensitivity: ${sensitivity.toUpperCase()} ===` +
      `\n  TP=${tp} FP=${fp} TN=${tn} FN=${fn}` +
      `\n  FPR: ${fpr.toFixed(1)}% (${fp}/${cleanCount}) | Precision: ${precision.toFixed(1)}% | Recall: ${recall.toFixed(1)}% | F1: ${f1.toFixed(1)}% | Accuracy: ${accuracy.toFixed(1)}%`,
  );

  if (falsePositives.length > 0) {
    console.log('  False Positives:');
    for (const item of falsePositives) {
      console.log(
        `    - ${item.entry.id} (${item.entry.category}, score=${item.score}): [${item.signals.join(', ')}]`,
      );
    }
  }
  if (falseNegatives.length > 0) {
    console.log('  False Negatives:');
    for (const item of falseNegatives) {
      console.log(
        `    - ${item.entry.id} (${item.entry.category}, score=${item.score}): [${item.signals.join(', ')}]`,
      );
    }
  }
  console.log('');
}
