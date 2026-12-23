# AdShinobi Launch Post Drafts

> **Status:** Drafts only — do NOT post publicly until the extension store listings and live website URL are approved and published by Hashir Sajid. Every draft discloses that Hashir Sajid is the maker and follows each platform's self-promotion guidelines.

---

## 1. Product Hunt

- **Name:** AdShinobi
- **Tagline (58 / 60 chars):** Stealth MV3 ad & popup blocker with opt-in AI slop filter
- **Topics:** Privacy, Chrome Extensions, Open Source, Productivity
- **Maker:** Hashir Sajid

**Description:**
AdShinobi is a free, open-source (GPL-3.0) Manifest V3 ad, popup, and redirect blocker for Chrome, Edge, and Firefox. Everything runs locally on your device — zero accounts, zero analytics, and zero remote code downloads.

- **97,193 static MV3 rules** compiled at build time from EasyList, EasyPrivacy, uBlock filters, and popunder lists
- **Per-domain USER-origin cosmetic CSS** (6,537 domains) and bundled `@adguard/scriptlets` scoped only to domains that need them
- **Hardened popunder & click-hijack shield** (closed ShadowRoot toast, `event.isTrusted` clicks, safe tab handling that never closes `Ctrl+T`, OAuth, or checkout tabs)
- **17-platform feed controls** (YouTube Shorts/watched, Google AI Overviews, Bing Copilot, social clutter)
- **Optional AI Slop filter (off by default)** — collapses AI listicles and bot replies with a visible reason and one-click "Show anyway"

**First Maker Comment (by Hashir Sajid):**
Hey Product Hunt! I'm Hashir, the maker of AdShinobi (formerly WebBroom).

I rebuilt the entire blocking engine from scratch after v1.0.0 had too few rules (595 hand-written rules) and a couple of real regressions. Before rebranding, I shipped a v1.0.1 hotfix first, then moved to a build-time MV3 filter compiler (97,193 validated rules), per-domain cosmetic CSS, and automated Playwright tests covering click hijacks alongside legitimate OAuth and checkout popups.

I also published an honest 30-site benchmark against uBlock Origin Lite and a 160-post evaluation of the opt-in AI Slop filter (kept off by default so nobody gets surprised). No extension blocks 100% of ads or is "undetectable," so I tried to document every trade-off openly.

Happy to answer any technical questions about MV3 DNR limits, stealth trade-offs, or filter compilation!

---

## 2. AlternativeTo

- **App Name:** AdShinobi
- **Short Description:** Free, open-source (GPL-3.0) Manifest V3 ad, popup, and redirect blocker for Chrome, Edge, and Firefox with an optional local AI slop filter and zero telemetry.
- **License:** Open Source (GPL-3.0)
- **Platforms:** Google Chrome, Microsoft Edge, Mozilla Firefox
- **Alternative To:** uBlock Origin Lite, AdGuard, Poper Blocker, SponsorBlock (feed clutter), uBlacklist (Google domain blocking)
- **Maker Note (for submission):** Submitted by the creator (Hashir Sajid). 100% local MV3 architecture: 97,193 build-time compiled DNR rules (EasyList/EasyPrivacy/uBlock), per-domain `insertCSS`, hardened popunder/redirect shield, 17-platform feed controls (including Google AI Overview hiding and uBlacklist import), and an opt-in local AI slop filter.

---

## 3. Show HN (Hacker News)

*HN rules check: Title starts with `Show HN:`, concise/factual, no hype, links directly to source/live demo, maker explains technical trade-offs honestly in the top comment.*

- **Title:** `Show HN: AdShinobi – Open-source MV3 ad & popup blocker with opt-in AI slop filter`
- **URL:** `https://github.com/hashirsajid58200p/adShinobi` *(or live website URL once deployed)*

**Maker Comment (by Hashir Sajid):**
Hi HN — I'm the author of AdShinobi (GPL-3.0, WXT + TypeScript + React), an MV3 ad, popup, and redirect blocker for Chrome, Edge, and Firefox.

A few technical details that might be interesting here:

1. **Build-time MV3 compilation (`scripts/build-filters.ts`):** Compiles EasyList, EasyPrivacy, uBlock filters, and popunder lists via `@adguard/dnr-converter` into 5 static DNR rulesets totaling 97,193 rules (8/1,000 regex rules) plus per-domain cosmetic CSS (6,537 domains) injected via `chrome.scripting.insertCSS({ origin: 'USER' })` and bundled `@adguard/scriptlets` registered via `chrome.scripting.registerContentScripts` strictly on the 1,039 domains that need them. Zero runtime filter/code downloads.
2. **Hardened redirect toast:** Early on I noticed a page could spoof custom events to trigger a blocker's own "Trust site" / "Allow once" prompt. The toast now uses a closed ShadowRoot, private `MessageChannel` handshake, `event.isTrusted` checks, URL-derived hostnames, and a single-use background allowlist of recently blocked URLs per tab.
3. **Benchmarks & trade-offs:** Across 30 real sites in headless Chromium, AdShinobi blocked 216 requests vs 165 for uBlock Origin Lite in default Basic mode (197 vs 165 excluding Amazon WAF variance), with 0 broken logins/video/checkout. The honest trade-off: uBOL Basic asks for zero host permissions until opted in, while AdShinobi requests host permissions up front for cosmetic hiding, popup guards, and feed rules.
4. **Opt-in AI slop filter (off by default):** Deterministic local heuristic (< 0.1 ms/post) tuned on a 160-post corpus (including 20 adversarial human posts like changelogs, hardware specs, recipes, and essays). False positives dropped from 12.5% to 0.0% at Balanced (3.8% at Strict), and every collapsed item displays the trigger reason plus "Show anyway."

Would love critique on the MV3 ruleset split, stealth gaps, or edge cases where popup protection breaks legitimate flows.

---

## 4. Reddit Drafts

*Reddit rules check: Follow each subreddit's self-promotion / Saturday-only / flair rules; disclose clearly that you are the developer; never use multiple accounts or ask for upvotes.*

### Option A — `r/browsers` or `r/chrome` (check flair: e.g. `Extension` / `Self-Promotion`)
- **Title:** `I built AdShinobi, an open-source (GPL-3.0) MV3 ad, popunder & redirect blocker with an optional AI slop filter`
- **Body:**
  Hi everyone — I'm Hashir, the developer of **AdShinobi** (formerly WebBroom).

  I built it because I wanted an open-source MV3 blocker that combines real compiled EasyList/EasyPrivacy/uBlock rules (97,193 static DNR rules) with a dedicated popunder/click-hijack shield (invisible overlays, blank-iframe escapes, wrapped tracking links) and optional feed controls (hiding Google AI Overviews, YouTube Shorts, and an opt-in local AI slop filter that stays off by default).

  A few things I made sure to get right before sharing:
  - **Privacy:** Zero accounts, zero analytics, zero remote code downloads. Everything is compiled into the extension bundle and open source under GPL-3.0.
  - **Doesn't break normal tabs/logins:** Tested in Playwright against `Ctrl+T`, middle-click, `target="_blank"`, OAuth sign-ins, and async `window.open('')` checkouts.
  - **Honest numbers:** Full 30-site benchmark vs uBlock Origin Lite (default Basic mode) and 160-post AI slop false-positive evaluation are linked in the repo, including places where uBOL Basic is a better fit (like if you prefer zero host permissions at install).

  Source & docs: [GitHub link] | Site & benchmark: [Live website URL]

  Happy to hear feedback or bug reports if it misses ads or breaks any site you use.

### Option B — `r/firefox` (only if allowed on self-promo day / appropriate flair)
- **Title:** `I made AdShinobi, an open-source (GPL-3.0) MV3 ad & popunder blocker for Firefox with zero telemetry`
- **Body:**
  Sharing a project I've been building — **AdShinobi** (I'm the maker, open source under GPL-3.0).

  It compiles 97,193 static MV3 DNR rules (EasyList, EasyPrivacy, uBlock core, popunder lists), injects per-domain `USER`-origin cosmetic CSS, stops clickunder/overlay traps, hides Google AI Overviews / YouTube Shorts if you want, and includes an optional local AI slop filter (off by default). Firefox build declares `data_collection_permissions: { required: ['none'] }` and includes the full source archive for AMO review.

  Note: If you already use full uBlock Origin on Firefox, uBO's MV2 `webRequestBlocking` capabilities remain unmatched on Firefox — AdShinobi is mainly for people who want cross-browser MV3 parity plus built-in popunder/redirect shielding and feed cleanup.

  Source: [GitHub link]
