# AdShinobi Store Listing & Search Console Guide

## Store Metadata (Chrome Web Store, Edge Add-ons, Firefox Add-ons)

- **Title (39 / 45 chars):** `AdShinobi: Stealth Ad & Popup Blocker`
- **Short name:** `AdShinobi`
- **Short Summary (121 / 132 chars):**
  `Block ads, popunders, redirect traps & trackers locally with 97,193 MV3 rules and an optional AI slop filter. Zero data.`
- **Category:** Privacy & Security (Chrome/Edge) · Privacy & Security (Firefox AMO)
- **License:** GNU General Public License v3.0 (GPL-3.0)
- **Privacy Policy URL:** `https://hashirsajid58200p.github.io/adShinobi/privacy` *(update to custom domain if purchased)*
- **Homepage / Support URL:** `https://hashirsajid58200p.github.io/adShinobi/` · `https://github.com/hashirsajid58200p/adShinobi/issues`

---

## Full Store Description (Honest, Zero Hype)

AdShinobi is a free, open-source (GPL-3.0) Manifest V3 ad, popup, and redirect blocker for Chrome, Edge, and Firefox — formerly published as WebBroom. Upgrading from WebBroom v1.0.x migrates your saved settings, allowlists, and counters automatically.

**What AdShinobi does:**
- **Compiled MV3 ad & tracker blocking:** Bundles 97,193 build-time validated `declarativeNetRequest` rules from EasyList, EasyPrivacy, uBlock filters, and popunder/streaming lists. No runtime filter downloads or remote code.
- **Per-domain cosmetic hiding & targeted scriptlets:** Injects `USER`-origin cosmetic CSS for 6,537 domains and runs reviewed `@adguard/scriptlets` only on the 1,039 domains that need anti-adblock resistance, leaving no detectable DOM attributes or fixed page IDs.
- **Hardened popunder & click-hijack shield:** Stops unsolicited popunders, invisible click overlays, blank-iframe escapes, detached anchors, hidden forms, and wrapped tracking links (`l.facebook.com`, `google.com/url`, `out.reddit.com`) while keeping `Ctrl+T` tabs, OAuth logins, and async checkouts working.
- **17-platform feed controls:** Independently hide YouTube Shorts and watched videos, Google AI Overviews and sponsored results (with uBlacklist domain rules), Bing Copilot, DuckDuckGo AI Assist, and promoted clutter across Reddit, X, Instagram, Facebook, LinkedIn, TikTok, Threads, Twitch, Pinterest, Bluesky, Quora, Medium, and Tumblr.
- **Optional AI Slop filter (off by default):** Opt in anytime from Settings to collapse repetitive AI listicles, engagement-bait threads, and low-signal bot replies locally. Every collapsed item shows why it was hidden and includes a one-click "Show anyway" button.
- **Simple popup, full settings:** One main on/off switch, page and 7-day blocked counts, per-site toggle, and 15-minute pause (`chrome.alarms`).

**Privacy promise:**
- Zero accounts, zero analytics, zero telemetry, zero remote servers.
- Private / Incognito tab counts remain strictly in memory and are never written to disk.

**Honest limitations:**
- No Manifest V3 blocker can block every ad on every site or guarantee zero detection. Sites like YouTube change frequently; filter lists are refreshed weekly via reviewed open-source pull requests.

---

## 1280×800 Store Screenshots

All five store screenshots are rendered at exact `1280×800` PNG from real AdShinobi v2.0.0 builds:

1. `docs/store/screenshots/01-overview-1280x800.png` — Main popup & Shield overview
2. `docs/store/screenshots/02-popups-redirects-1280x800.png` — Popunder & redirect shield controls
3. `docs/store/screenshots/03-platforms-1280x800.png` — 17-platform feed cleaner grid
4. `docs/store/screenshots/04-ai-slop-1280x800.png` — Optional AI Slop filter & local scorer sandbox
5. `docs/store/screenshots/05-privacy-benchmark-1280x800.png` — Zero-telemetry & measured 30-site summary

---

## Search Engine Indexing Checklist (Owner Sign-In Required)

Run these steps once the website is live on GitHub Pages (or a custom domain):

### Google Search Console
1. Sign in at `https://search.google.com/search-console`
2. Add property: URL prefix `https://hashirsajid58200p.github.io/adShinobi/` (or custom domain)
3. Verify ownership via HTML meta tag (add `<meta name="google-site-verification" ...>` in `website/src/layouts/BaseLayout.astro`) or DNS TXT record (if using a custom domain)
4. Submit sitemap: `https://hashirsajid58200p.github.io/adShinobi/sitemap.xml`
5. Request indexing for `/`, `/compare`, `/features`, and the 5 guide articles under `/blog/`

### Bing Webmaster Tools
1. Sign in at `https://www.bing.com/webmasters`
2. Import verified site directly from Google Search Console (1-click) or verify via `BingSiteAuth.xml`
3. Submit sitemap: `https://hashirsajid58200p.github.io/adShinobi/sitemap.xml`
4. Verify `robots.txt` (`https://hashirsajid58200p.github.io/adShinobi/robots.txt`) returns HTTP 200

*Realistic expectation:* Ranking for the brand name **AdShinobi** is realistic quickly; generic head terms like "ad blocker" are dominated by decade-old sites and cannot be promised. The five focused guides target specific high-intent queries (`popup blocker for Chrome`, `stop sites opening new tabs`, `redirect blocker extension`, `block AI slop`, `hide AI overviews`).
