# AdShinobi Website & Store Listing Copy Draft (Part C2 — For Owner Approval)

> **Status:** Draft for owner approval BEFORE any visual design or website code changes.  
> **Rules verified:** Passes the Round 2 brief's banned-word list, avoids forced triads, keeps technical extension terms off the homepage, avoids unverified YouTube video ad blocking claims, uses zero fake testimonials or counts, and traces every number to `docs/benchmarks/latest.json` and `docs/benchmarks/ai-slop-holdout.json`.

---

## 1. Headline Options (Owner to Choose One)

| Option | Headline | Subheadline (1 sentence) | Why it works |
| :--- | :--- | :--- | :--- |
| **A (Recommended)** | **Click play. Get the video, not five new tabs.** | AdShinobi stops popup traps, ad banners, and feed clutter in Chrome, Edge, and Firefox without breaking your logins or tracking you. | Names the exact pain users describe on Reddit and Chrome Web Store, and sets up the live streaming demo right below it. |
| **B** | **Stop ads before they open a new tab.** | Free, open-source ad and popup blocker for Chrome, Edge, and Firefox that keeps real tabs, logins, and checkouts working. | Direct functional promise focused on surprise new tabs; clear in 3 seconds. |
| **C** | **Your page. Without the popups.** | Block ad banners, invisible click traps, and Shorts clutter locally in Chrome, Edge, and Firefox with zero accounts or tracking. | Shortest, calmest framing; works across streaming, downloads, and everyday browsing. |

---

## 2. Homepage Copy (Exact C3 Section Order)

### Section 1 — Hero
- **Headline:** `[Selected option A / B / C above]`
- **Subheadline:** AdShinobi stops popup traps, ad banners, and feed clutter in Chrome, Edge, and Firefox without breaking your logins or tracking you.
- **Primary Button:** `Download for Chrome` *(opens `/install`, 4-step screenshot guide — under 2 minutes)*
- **Secondary micro-line beside button:** `Also packaged for Edge and Firefox · Free, open source (GPL-3.0) · Store reviews pending`

### Section 2 — Interactive Live Demo (Centrepiece)
- **Label (clearly marked as a demo):** `Interactive demo — simulated streaming page`
- **Demo Controls:** `AdShinobi: On / Off` switch + `Play video` button + blocked counter (`0 blocked` / `5 popups stopped`)
- **Off state text (inside demo box):** Clicking Play drops 5 fake popup cards inside the demo window (`Win a prize`, `Download manager ready`, `Spin to claim`, `Browser update required`, `Redirect to popads.net`) — never opening real browser tabs — while the video stays paused.
- **On state text (inside demo box):** One emerald slash sweeps the popup traps clear, the video plays (`00:04 / 42:18`), and the counter updates (`5 popups stopped · 0 new tabs opened`).
- **One-line caption under demo:** `Try switching AdShinobi off, clicking Play, then switching it back on.`

### Section 3 — Three Real Use Cases (Each With Before & After Screenshot)
- **Section Heading:** `Where it saves you a headache`

1. **Streaming and download pages that hijack every click**
   - *Copy:* You click Play, Pause, or Fullscreen and an invisible layer over the player opens a gambling tab instead. AdShinobi disables those invisible click traps and stops ad redirects so your first click actually hits the button you aimed at.
   - *Proof:* Real Chromium before/after capture on our streaming trap demo (`usecase-1-before.png` / `usecase-1-after.png`): 1 hijacked popunder tab + banner ad reduced to 0 new tabs and clean playback on first click.

2. **Feeds stuffed with Shorts, Reels, and repetitive AI posts**
   - *Copy:* Hide YouTube Shorts shelves and redirect `/shorts/` links to the normal player. Turn on the optional AI slop filter in Settings to collapse clickbait and engagement-bait posts with the exact trigger reason and a `Show anyway` button.
   - *Proof:* Real Chromium before/after capture (`usecase-2-before.png` / `usecase-2-after.png`). On 120 unseen labelled posts, the opt-in AI filter caught 31.7% of slop at Balanced (45.0% at Strict) with 0.0% false positives on real human writing (`0/60`).

3. **Setting up a parent's or sibling's computer**
   - *Copy:* Software mirror pages hide the real file between bright green fake "DOWNLOAD NOW" ads. AdShinobi removes those ad banners so only the actual download button stays on screen, and one toolbar switch turns protection off if a site ever acts up.
   - *Proof:* Real Chromium before/after capture on our download mirror demo (`usecase-3-before.png` / `usecase-3-after.png`: both fake ad buttons removed, real ZIP button intact), plus 0 broken logins or checkouts across Chase Login, GitHub Login, Stripe Checkout, Walmart, and Best Buy in our 30-site test. *(Note: tested on our demo mirror and 30-site list; no blocker catches every scam site on the web.)*

### Section 4 — How It Works (3 Steps)
- **Section Heading:** `Install in under two minutes`
  1. **Download the release zip:** Grab the signed-off v2.0.0 Chrome/Edge package from our install page (no account or signup).
  2. **Load and pin in Chrome:** Open `chrome://extensions`, turn on Developer mode, pick the unzipped folder, and pin AdShinobi to your toolbar.
  3. **Browse normally:** Protection starts immediately. Click the icon on any site to pause for 15 minutes or turn protection off for that site permanently.

### Section 5 — Price and Privacy
- **Section Heading:** `Free, open source, and kept on your device`
- **Body:** Every feature in AdShinobi is free under the GPL-3.0 license. You never need an account, nothing expires into an upgrade nag, and zero analytics leave your browser. Private window counts stay in temporary memory and clear when you close the window.
- **Why it asks for access to all websites:** Removing leftover ad boxes, disabling invisible click overlays, and hiding Shorts or sponsored posts requires reading and editing the page inside your browser. AdShinobi does all of that locally and never sends your browsing history or page content to any server.
- **Link:** `Read the Privacy Policy` → `/privacy`

### Section 6 — Measured Results (With Misses)
- **Section Heading:** `Measured on 30 real sites and 4 public tests`
- **Subline:** Every number comes straight from `docs/benchmarks/latest.json` (Chromium `159.0.8154.6`, 2026-12-23, v2.0.0, with zero special-casing for test sites).
- **Summary Table (reads from JSON):**
  - Visible ad slots left on reachable sites: AdShinobi **0** (0 sites) vs uBlock Origin Lite Basic **30** (3 sites) vs uBOL Complete **0** (0 sites)
  - Broken logins, video, or checkout: **0** on all three
  - Broken pages (excluding 4 headless bot-WAF sites): AdShinobi **1** (TechCrunch 15s page-load timeout) vs uBOL Basic **0** vs uBOL Complete **0**
  - Turtlecute Ad Blocker Test: AdShinobi **69%** (90/130) vs uBOL Basic **63%** (82/130) vs uBOL Complete **65%** (84/130)
  - AdBlock Tester: AdShinobi **78/100** vs uBOL Basic **88/100** vs uBOL Complete **96/100**
- **Honest misses paragraph:** Where we fall short today: uBlock Origin Lite Complete scores higher on `adblock-tester.com` (96 vs 78) and hides 6 extra test images on Can You Block It. Our YouTube headed Chrome test failed on 1 of 5 signed-out videos and on mid-roll seeking, and signed-in YouTube is still untested, so we do not claim YouTube video ad blocking yet.
- **Link:** `Read the full 30-site benchmark` → `/compare`

### Section 7 — FAQ
- **Section Heading:** `Common questions`
  1. **Does AdShinobi block YouTube video ads?**
     Not reliably yet. In our December 23, 2026 headed Chrome test, 4 of 5 signed-out videos played without ads, 1 music video stalled before starting, mid-roll seeking reset to 0, and signed-in YouTube has not been tested. Until both signed-out and signed-in tests pass, we only claim YouTube Shorts hiding/redirect and watched-video filtering.
  2. **Can websites detect AdShinobi?**
     Yes. Any ad blocker can be detected by a determined site. AdShinobi avoids public extension events and page-writable flags, runs anti-adblock scripts only on domains listed in public filter lists, and never special-cases test sites.
  3. **Does it work on Firefox?**
     Yes, a Firefox zip is included in the v2.0.0 release. Until Mozilla Add-ons approves the listing, Firefox requires loading it as a temporary add-on in `about:debugging`. If you already use full uBlock Origin on Firefox, its older Firefox extension engine can still filter more deeply there.
  4. **Does it work on phones?**
     Not yet. AdShinobi is built and tested for desktop Chrome, Edge, and Firefox.
  5. **Why does it need permission to access all websites?**
     Browser network rules alone leave behind empty ad boxes, invisible click-trap layers, and cluttered social feeds. Host access lets AdShinobi collapse those elements locally in your browser without sending any data off your device.

### Section 8 — Final Install Band
- **Heading:** `Ready to stop surprise tabs?`
- **Body:** Download v2.0.0 for Chrome or Edge and load it in under two minutes, or inspect the full GPL-3.0 source code on GitHub.
- **Primary Button:** `Download for Chrome` → `/install`
- **Secondary Button:** `Inspect source on GitHub` → `https://github.com/hashirsajid58200p/adShinobi`

---

## 3. Features Page Copy (`/features` — Technical Details Belong Here)

- **Title:** `Features — AdShinobi`
- **H1:** `How AdShinobi blocks ads, popups, and feed clutter`
- **Intro:** AdShinobi bundles all filter rules, cosmetic styles, and targeted scriptlets at build time so nothing is downloaded or executed from remote servers at runtime.

### Technical Layers (4 clean blocks)
1. **97,193 build-time MV3 network rules (`declarativeNetRequest`)**
   Compiled from EasyList (44,988), EasyPrivacy (44,918), uBlock core (7,025), popunder/redirect lists (179), and streaming annoyances (83). Every build validates schema integrity, unique IDs, and Chrome's regex budget (8 of 1,000 used). Lists refresh weekly via reviewed GitHub pull requests.
2. **Per-domain `USER`-origin cosmetic CSS (`chrome.scripting.insertCSS`)**
   Cosmetic hiding rules for 6,537 domains are injected only on matching domains using `origin: USER`, instead of appending one massive stylesheet tag into every webpage.
3. **Domain-scoped bundled scriptlets (`@adguard/scriptlets`)**
   Reviewed scriptlets register via `chrome.scripting.registerContentScripts` strictly on the 1,039 filter-list domains that need anti-adblock handling, with `excludeMatches` for allowlisted sites. Zero special-casing for ad blocker test pages.
4. **Hardened popup & redirect shield**
   Neutralizes invisible full-viewport click overlays, intercepts unsolicited `window.open`, detached anchor, blank-iframe, and hidden-form popunders, and unwraps tracking jump links (`l.facebook.com`, `google.com/url`, `out.reddit.com`). Normal `Ctrl+T` tabs, middle-clicks, OAuth popups, and async checkouts stay untouched. Blocked-redirect toasts live inside a closed ShadowRoot, verify `event.isTrusted`, derive displayed hostnames directly from the URL, and check a single-use background allowlist.

### 17-Site Feed Controls
Toggle feed cleanup independently on YouTube (Shorts shelves/redirect, watched videos — video ad blocking not claimed yet), Google Search (AI Overviews, sponsored results, uBlacklist domain rules), Bing (Copilot, sponsored), DuckDuckGo (AI Assist), Reddit, X, Instagram, Facebook, LinkedIn, TikTok, Threads, Twitch, Pinterest, Bluesky, Quora, Medium, and Tumblr.

### Optional AI Slop Filter (Off by Default)
Stays off until you enable it in Settings. Runs a deterministic local scorer (`< 0.1 ms/post`) with zero external API calls. On our 120-post unseen holdout set (never used for tuning), Balanced mode recorded **0.0% false positives** (`0/60`) and **31.7% recall** (`19/60`); Strict mode recorded **0.0% false positives** (`0/60`) and **45.0% recall** (`27/60`). It catches repetitive broetry, DM-farming hooks, and stacked LLM clichés, while missing fluent AI prose without clichés. Every collapsed item shows the exact trigger reason and a `Show anyway` button.

---

## 4. Full FAQ Page Copy (`/faq`)

- **H1:** `Plain answers about AdShinobi`
- Includes all 5 homepage FAQ items (YouTube, Detection, Firefox, Phones, All-sites permissions) PLUS 3 extra questions:
  6. **Why is the AI Slop filter off by default?**
     Deciding whether a post is "AI slop" is a judgment call, not an ad. Keeping it opt-in ensures nothing in your feed gets collapsed unexpectedly. When turned on, it defaults to Collapse mode with the exact trigger reason and a `Show anyway` button.
  7. **What happens when I turn AdShinobi off for a site?**
     One toggle in the toolbar popup disables network blocking, cosmetic hiding, popup guards, scriptlets, and URL cleanup for that domain permanently until you switch it back on. It never resets itself behind your back.
  8. **Will upgrading from WebBroom v1.0.x keep my settings?**
     Yes. AdShinobi v2.0.0 automatically migrates saved WebBroom v1.0.x allowlists, custom blocklists, site toggles, and counters into the new storage keys and preserves the Firefox add-on ID.

---

## 5. Store Listing Copy (Chrome Web Store, Edge Add-ons, Firefox AMO)

- **Name (39 / 45 chars):** `AdShinobi: Stealth Ad & Popup Blocker`
- **Short Name:** `AdShinobi`
- **Short Summary (121 / 132 chars):**
  `Block ads, popunders, click traps & trackers locally with 97,193 MV3 rules and an optional AI slop filter. Zero tracking.`
- **Description:**
```text
AdShinobi is a free, open-source (GPL-3.0) ad, popup, and redirect blocker for Chrome, Edge, and Firefox. Everything runs locally on your device. It requires no account, sells no paid upgrades, and sends zero analytics.

STOP POPUNDERS AND SURPRISE NEW TABS
- Disables invisible click-trap overlays placed over video players and download pages
- Stops unsolicited popunder windows, blank-iframe escapes, detached anchors, and hidden-form redirects
- Unwraps tracking jump links (such as l.facebook.com, google.com/url, and out.reddit.com)
- Keeps normal Ctrl+T tabs, middle-clicks, OAuth sign-ins, and checkout popups working

BLOCK ADS AND TRACKERS LOCALLY
- Bundles 97,193 build-time validated Manifest V3 network rules from EasyList, EasyPrivacy, uBlock core, and popunder lists
- Injects per-domain cosmetic CSS on 6,537 domains to remove leftover ad boxes and fake "Download" ad banners
- Runs bundled, reviewed scriptlets only on the 1,039 filter-list domains that need them
- No runtime filter or code downloads

CLEAN CLUTTERED FEEDS (17 SITES)
- Hide YouTube Shorts shelves and redirect /shorts/ links to the regular watch page
- Hide Google AI Overviews, Bing Copilot, DuckDuckGo AI Assist, and sponsored search results (with uBlacklist domain rules)
- Clean Reels, promoted posts, and login nags across Reddit, X, Instagram, Facebook, LinkedIn, TikTok, Threads, Twitch, Pinterest, Bluesky, Quora, Medium, and Tumblr
- Optional local AI Slop filter (off by default): collapses repetitive clickbait and engagement-bait posts with the exact reason and a "Show anyway" button

SIMPLE POPUP CONTROLS
- Main on/off switch, live blocked count for the current page, permanent per-site toggle, and 15-minute pause
- Works in Private / Incognito windows without saving private activity to disk

HONEST LIMITS
- No blocker removes every ad on every site or guarantees zero detection
- YouTube video ad blocking is not claimed yet while headed signed-out/signed-in checks are still being fixed
- Upgrading from WebBroom v1.0.x migrates your saved settings automatically
```
