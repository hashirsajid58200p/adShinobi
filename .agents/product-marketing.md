# Product Marketing Context — AdShinobi

**Document version:** v1  
**Last updated:** 2026-12-23

## Product Overview
**One-liner:** Open-source browser extension that stops popup tabs, ad redirects, and feed clutter on Chrome, Edge, and Firefox.  
**What it does:** AdShinobi blocks display ads, trackers, invisible click-trap overlays, and surprise new tabs while keeping logins, checkouts, and intentional new tabs working. It also hides Shorts, Reels, AI Overviews, and (if you opt in) repetitive AI slop posts locally on your device.  
**Product category:** Browser ad, popup, and redirect blocker (Chrome, Edge, Firefox)  
**Product type:** Free, open-source browser extension (GPL-3.0)  
**Business model:** 100% free and open source under GPL-3.0, with an optional Patreon tip link in the extension footer. No paid tiers, no trials, no accounts, no acceptable-ads fees.

## Target Audience
**Primary users:** Everyday Chrome, Edge, and Firefox desktop users frustrated by streaming/download popunders, deceptive download ads, cluttered social feeds, and ad blockers that either nag for subscriptions or break shopping/login sites.  
**Jobs to be done:**
1. Click play or download on messy sites without getting thrown into gambling or scam tabs.
2. Clean Shorts, Reels, sponsored posts, and opt-in AI slop out of daily feeds without writing custom CSS filters.
3. Install one set-and-forget blocker on a parent's or sibling's computer that removes fake "Download" ad banners without breaking their shopping or bank logins.

**Three verified use cases (each proved in Chromium via `scripts/capture-usecases.ts`):**
1. **Streaming and download pages where every click opens a new tab:** Neutralizes invisible player overlays, blocks popunder `window.open` traps, and removes ad banners so clicking Play starts the video instead of opening a new tab (`usecase-1-{before,after}.png`).
2. **Feeds crowded with Shorts, Reels, and low-effort AI posts (opt-in):** Hides Shorts shelves and collapses flagged AI clickbait/broetry with the matched trigger reason and a `"Show anyway"` button while leaving normal videos/posts visible (`usecase-2-{before,after}.png`).
3. **Setting up a parent's or sibling's computer against fake "Download" buttons:** Removes deceptive ad-network `"DOWNLOAD NOW"` banners and popup traps on a demo mirror page so only the real file download button stays clickable, alongside 0 broken logins/checkouts across our 30-site test matrix (`usecase-3-{before,after}.png`, `docs/benchmarks/latest.json`). *Claim scope: tested on demo mirror page + 30-site matrix; never claim it catches every scam site on the internet.*

## Problems & Pain Points (Grounded in Live Research)
**Core problem:** Standard ad blockers often miss invisible click-hijack overlays on streaming and download pages, lock features behind paid upgrades or data-sharing consent, or break everyday tasks like online grocery checkouts and family shopping sites.

### Verified User Complaints (Chrome Web Store & Reddit — Research Only, Never Testimonials)
Collected via live browser inspection on 2026-12-23 (`chromewebstore.google.com`, `old.reddit.com`, `www.reddit.com`):

1. **Invisible click-traps & surprise tabs on streaming sites** — Reddit `r/chrome_extensions` ([thread](https://www.reddit.com/r/chrome_extensions/comments/1uliten/i_made_a_free_chrome_extension_because_i_hate/)):
   > *"Every click, whether it's play, pause, fullscreen, or just clicking anywhere on the page, opens a popup, a popunder, or redirects you to some gambling or porn site. ... I tried all the usual ad blockers, but they didn't really stop it because this isn't a normal ad."*
2. **Popup blockers breaking real new-tab clicks** — Reddit `r/uBlockOrigin` ([thread](https://www.reddit.com/r/uBlockOrigin/comments/1g8tlg2/blocking_popups_without_blocking_new_tabs/)):
   > *"Is there a way to block a pop-up ad that opens in a new tab every time I click somewhere on a website? When I block pop-ups using uBO, I can no longer open something on a new tab by clicking on that website."*
3. **Fake download buttons & redirect loops** — Reddit `r/IMadeThis` ([thread](https://www.reddit.com/r/IMadeThis/comments/1wwv988/i_got_tired_of_online_video_downloaders_with_5/)):
   > *"You click download → random redirect → close the tab → click again → another ad → somehow end up on a completely different website. Sometimes there are multiple fake download buttons..."*
4. **Breaking everyday checkouts** — Chrome Web Store, Adblock Plus 2-star review ([reviews](https://chromewebstore.google.com/detail/adblock-plus-free-ad-bloc/cfhdojbkjhnklbpkdaibdccddilifddb/reviews)):
   > *"It's blocking my online grocery order. I've been working at this for a hour."*
5. **Per-site allowlist not sticking** — Chrome Web Store, Adblock Plus 2-star review ([reviews](https://chromewebstore.google.com/detail/adblock-plus-free-ad-bloc/cfhdojbkjhnklbpkdaibdccddilifddb/reviews)):
   > *"Keeps turning itself back on, randomly; makes reading the news a PITA, I allow a site, but a few articles later, it's magically back on"*
6. **Site breakage & stuck toggle** — Chrome Web Store, AdGuard 1-star reviews ([reviews](https://chromewebstore.google.com/detail/adguard-adblocker/bgnkhhnnamicmpeenaelnjfhikgbkllg/reviews)):
   > *"can't turn off blocking, clicking on the green checkmark just refreshes the website"* / *"I CAN'T CONNECT ON FACEBOOK WITH THIS APP ON"*
7. **Paywalls & trial upsells** — Chrome Web Store, AdBlock 1-star review ([reviews](https://chromewebstore.google.com/detail/adblock-%E2%80%94-block-ads-acros/gighmmpiobklfepjocnamgkkbiglidom/reviews)):
   > *"It's not blocking unless you pay. After the 'trial' period of the enhanced version, activated by them without my consent, ended, all websites got full of popups and redirects."*
8. **Data-sharing consent walls** — Chrome Web Store, Poper Blocker 1-star review ([reviews](https://chromewebstore.google.com/detail/pop-up-blocker-for-chrome/bkkbcggnhapdmkeljlodobbkopceiche/reviews)):
   > *"Requires unrestricted access to share your personal data to get anything beyond basic pop-up blocking."*
9. **Opaque technical block pages confusing normal users** — Chrome Web Store, uBlock Origin Lite 1-star review ([reviews](https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh/reviews)):
   > *"Why do I keep on getting 'page blocked' by someone called Peter Lowe and his blocking list or something like that? Who is Peter Lowe and why is he blocking non problem sites and why is that effecting me?"*
10. **Family setup backlash when sites break** — Reddit `r/uBlockOrigin` ([thread](https://www.reddit.com/r/uBlockOrigin/comments/f3kel2/family_members_dont_want_to_install_ublock_origin/)):
    > *"When I disabled third-party cookies on my family computer's web browser I got almost yelled at when some shopping site didn't work... and feel that I won't be allowed to touch any of their device ever again."*
11. **Removing Shorts & AI clutter on YouTube** — Reddit `r/youtube` ([thread 1](https://www.reddit.com/r/youtube/comments/1uk1lcd/how_to_permanently_remove_youtube_shorts/), [thread 2](https://www.reddit.com/r/youtube/comments/1yfbyqe/block_ai_slop_videosshorts/)):
    > *"disable every way to access youtube shorts on youtube"* / *"block the ai generated videos"*

## Competitive Landscape
- **uBlock Origin Lite (Direct):** Gold-standard MV3 baseline. Stronger when users want zero host permissions at install (Basic mode) and currently scores higher on `adblock-tester.com` (`96/100` in Complete mode vs our `78/100`). Falls short on dedicated click-hijack/overlay shielding, simple family-friendly UI, and built-in feed cleanup (Shorts/AI Overviews/opt-in AI slop).
- **AdBlock / Adblock Plus (Direct):** Familiar mainstream names, but criticized in CWS reviews for paid upsell nags, Acceptable Ads defaults, allowlists resetting, and breaking checkouts.
- **Poper Blocker (Secondary):** Dedicated popup blocker, but CWS reviewers flag mandatory personal data-sharing consent to unlock features.
- **Full uBlock Origin on Firefox (Direct on Firefox):** Unmatched on Firefox MV2 (`webRequestBlocking`). AdShinobi is for users who want cross-browser MV3 blocking plus click-trap shielding and feed cleanup.

## Differentiation
- Combines full compiled ad/tracker blocking (`97,193` static rules) with a hardened invisible-overlay and popunder shield that still lets intentional `Ctrl+T`, middle-click, OAuth login, and async checkout tabs open normally.
- Includes 17-platform feed controls (YouTube Shorts, Google AI Overviews, Reels, promoted clutter) and an opt-in local AI slop filter that always explains why an item was collapsed and offers `"Show anyway"`.
- Zero accounts, zero analytics, zero paid upgrades, zero data-sharing prompts, and zero special-casing on test/benchmark sites.

## Objections & Anti-Personas
| Objection | Honest Response |
| :--- | :--- |
| "Why does it ask to read and change data on all websites?" | Needed to remove leftover ad boxes, neutralize invisible click overlays, and run optional feed controls locally. Nothing is ever sent off your computer. |
| "Will it break my bank, login, or shopping checkout?" | Tested on Chase Login, GitHub Login, Stripe Checkout, Walmart, and Best Buy with 0 broken logins or checkouts. If any site misbehaves, one switch turns AdShinobi off for that site permanently (including URL cleanup). |
| "Does it block YouTube video ads?" | We do not claim YouTube video ad blocking right now. Our latest headed Chrome test failed on 1 of 5 signed-out videos and on mid-roll seeking, and signed-in YouTube is still untested. Shorts hiding and redirect work and are verified. |
| "Can websites detect it?" | Any blocker can be detected by determined sites. We avoid extension-specific events/switches and publish real detector scores (including where uBOL Complete beats us). |
| "Does it work on phones?" | Desktop Chrome, Edge, and Firefox are supported now. Mobile browsers are not supported yet (Firefox Android manifest minimum is set, but mobile is untested). |

**Anti-persona:** Users who strictly refuse granting host permissions at install (uBlock Origin Lite Basic fits better), or Firefox power users already running full MV2 uBlock Origin with custom dynamic filtering rules.

## Brand Values
1. **Show the misses, not just the wins.** We publish our exact benchmark JSON, including where uBOL Complete scores higher and where our YouTube test failed.
   *Costs us:* We lose easy marketing headlines like "blocks YouTube ads" or "98.8% AI accuracy."
   *Enforced in:* `docs/benchmarks/latest.json`, `docs/benchmarks/ai-slop-holdout.json`, `docs/YOUTUBE_MANUAL_TEST.md`, and `tests/unit/mainWorldManager.test.ts` (forbidding test-site special-casing).
2. **Never break a normal click.** Stopping a popunder is worthless if it closes `Ctrl+T` tabs, kills OAuth sign-ins, or breaks a parent's grocery checkout.
   *Costs us:* More conservative click/tab heuristics that require positive evidence before closing a tab.
   *Enforced in:* `src/core/tabSweeper.ts`, `tests/e2e/phase1-regressions.spec.ts`, `tests/e2e/redirects.spec.ts`.
3. **Zero data, zero nags.** No accounts, no telemetry, no trials that expire into popup floods, no personal data consent walls.
   *Costs us:* No analytics funnel, no subscription revenue; funding is purely voluntary Patreon tips.
   *Enforced in:* `PRIVACY.md`, `wxt.config.ts` (`data_collection_permissions.required: ['none']`), and zero network calls in extension source.
4. **Opt-in for judgment calls.** Hiding ads is clear; judging whether a post is "AI slop" is subjective, so it stays off until the user turns it on and always offers `"Show anyway"`.
   *Costs us:* Lower feature discovery on first install.
   *Enforced in:* `DEFAULT_SETTINGS.aiSlop.enabled === false` in `src/core/storage.ts`.

## Brand Voice
| Attribute | Means | Doesn't mean | Example line |
| :--- | :--- | :--- | :--- |
| Plain | Everyday words people use when frustrated with ads | Technical jargon on the homepage (no MV3/DNR/scriptlets on `/`) | "Click play. Get the video, not five new tabs." |
| Honest | State exact test results and what failed or wasn't tested | Hype, superlatives, hiding caveats in footnotes | "uBOL Complete still beats us on adblock-tester.com (96 vs 78)." |
| Calm | Short sentences, direct instructions, one fact per block | Exclamation marks, sales urgency, dramatic one-line closers | "Download the zip, load it in Chrome, and pin the icon." |

**Never use:** "Quiet the web", "seamless", "effortless", "powerful", "elevate", "built for", "undetectable", "best", "blocks all ads", forced groups of three, "it's not X, it's Y" reveals, "no X, no Y, no Z" lists.

## Proof Points (Single Source of Truth)
- **30-site Chromium benchmark (`docs/benchmarks/latest.json`, 2026-12-23, v2.0.0, commit `b8c27d1`):**
  - Visible ad slots remaining on reachable sites: AdShinobi **0** (0 sites) · uBOL Basic **30** (3 sites) · uBOL Complete **0** (0 sites)
  - Broken pages (excl. 4 headless bot-WAF sites): AdShinobi **1** (TechCrunch 15s load timeout) · uBOL Basic **0** · uBOL Complete **0**
  - Broken logins, video, or checkout: **0** on all three
  - Turtlecute Ad Blocker Test: AdShinobi **69%** (`90/130`) · uBOL Basic **63%** (`82/130`) · uBOL Complete **65%** (`84/130`)
  - AdBlock Tester: AdShinobi **78/100** · uBOL Basic **88/100** · uBOL Complete **96/100**
- **Unseen 120-post AI Slop holdout (`docs/benchmarks/ai-slop-holdout.json`, 2026-12-23):**
  - Balanced: **0.0%** false positives (`0/60`), **31.7%** recall (`19/60`)
  - Strict: **0.0%** false positives (`0/60`), **45.0%** recall (`27/60`)
- **Automated browser tests:** 88/88 unit tests, 19/19 real Chromium E2E tests (including `Ctrl+T`, OAuth, async checkout, popunders, and overlay neutralization).
- **YouTube manual test (`docs/benchmarks/youtube-headed.json`, 2026-12-23):** Signed-out partial (4/5 played, 1 stalled, mid-roll seek failed); signed-in untested. **No YouTube video ad blocking claimed.**

## Goals
**Primary goal:** Give desktop Chrome/Edge/Firefox users a clear, verifiable reason to download and install AdShinobi v2.0.0 in under two minutes (and prepare honest store listings for CWS/Edge/AMO).  
**Primary conversion action:** Click **"Download for Chrome"** → opens `/install` with 4-step screenshot guide and direct `v2.0.0` zip download.

## Learnings
| Date | Learning | Evidence | Applies to | Status |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-23 | AI-generated hero art and vague headlines ("Quiet the web") make the site look like a generic AI template. | Owner feedback & Round 2 brief | Homepage, Design | active |
| 2026-12-23 | Publishing tuning-set AI slop numbers (98.8%) destroys credibility; unseen holdout recall is 31.7% (Balanced) / 45.0% (Strict) with 0.0% FPR. | `docs/benchmarks/ai-slop-holdout.json` | Copy, Features, Blog | active |
| 2026-12-23 | Never claim YouTube video ad blocking until headed Chrome passes 5/5 signed-out + mid-roll seek + signed-in tests. | `docs/benchmarks/youtube-headed.json` | Homepage, FAQ, Store | active |

## Changelog
- v1 (2026-12-23) — Initial product marketing context grounded in live Chrome Web Store/Reddit research, single-source JSON benchmarks, unseen AI slop holdout, and 3 verified Chromium use-case captures.
