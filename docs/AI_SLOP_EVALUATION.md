# AI Slop Filter Evaluation Report (Unseen Holdout Corpus)

> **Single source of truth:** [`docs/benchmarks/ai-slop-holdout.json`](./benchmarks/ai-slop-holdout.json)  
> **Important:** The scorer (`src/core/slopScorer.ts` + `src/core/slopLexicon.ts`) was **never tuned** on this holdout corpus. Previous numbers from the 160-item tuning corpus (`tests/fixtures/slop-corpus-160.json`) overstated recall because the heuristic was adjusted against those examples; those tuning-set numbers are no longer published as product claims.

- **Evaluated on:** 2026-12-23 (`v2.0.0`, commit `b8c27d1`)
- **Holdout corpus:** [`tests/fixtures/slop-holdout-120.json`](../tests/fixtures/slop-holdout-120.json) — **120 unseen labelled items** (60 `clean`, 60 `slop`)
- **Command:** `npx tsx scripts/eval-slop.ts --holdout --write-json`
- **Default state:** **OFF by default** (`DEFAULT_SETTINGS.aiSlop.enabled === false`), default action **`collapse`** (shows the matched signal reason, numeric score, and a one-click **"Show anyway"** button).

## Unseen Holdout Results

| Sensitivity | Threshold | TP | FP | TN | FN | False Positive Rate | Precision | Recall | F1 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `light` | 75 | 5 | 0 | 60 | 55 | **0.0%** (0/60) | 100.0% | **8.3%** | 15.3% |
| `balanced` (default) | 55 | 19 | 0 | 60 | 41 | **0.0%** (0/60) | 100.0% | **31.7%** | 48.1% |
| `strict` | 38 | 27 | 0 | 60 | 33 | **0.0%** (0/60) | 100.0% | **45.0%** | 62.1% |

## What the Holdout Corpus Contains

- **60 `clean` human posts/comments/tweets:** DIY repairs, cooking recipes, engineering postmortems, hardware/camera reviews, GitHub changelogs with emoji bullets, travel tips, academic abstracts, Reddit/YouTube/HN comments, and adversarial human posts that intentionally use em-dashes, numbered bold lists, `"Unpopular opinion"`, `"double-edged sword"`, and `"Great breakdown!"` followed by technical substance.
- **60 `slop` items:** LinkedIn broetry and fabricated hustle parables, X/Twitter DM-funnel bait (`Comment "AI" and I'll DM you`), formulaic LLM listicles and corporate filler, short bot replies (`Great post!`, `Facts!`), generic AI praise comments, and **7 subtle AI-written paragraphs** that avoid obvious clichés.

## What Works & What It Misses

- **Conservative on real human posts:** `0/60` false positives across `light`, `balanced`, and `strict` on this unseen holdout set — prioritizing not hiding real posts over aggressive recall.
- **Catches obvious template/engagement-bait slop:** Flags repetitive LinkedIn broetry, DM-farming hooks, emoji listicles, and multi-cliché LLM templates (`31.7%` recall at `balanced`, `45.0%` at `strict`).
- **Misses subtle AI prose and unseen short bot phrases:** Purely lexical heuristics cannot detect fluent AI paragraphs that avoid clichés (`0/7` caught), and short generic bot comments using phrasing outside the lexicon are missed.
- **Always opt-in and reversible:** The filter stays **off by default** and always shows the exact reason plus a one-click **"Show anyway"** button.
