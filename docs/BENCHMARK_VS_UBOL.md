# Phase 2 Engine Benchmark: AdShinobi Engine vs uBlock Origin Lite

Measured on **22 December 2026** in real Chromium (`--headless=new` with standard desktop Linux Chrome UA) across the fixed 30-site matrix ([TEST_SITES.md](../TEST_SITES.md)) and 4 public adblock/detector suites.

## Extensions Compared
- **AdShinobi (Phase 2 engine, branch `feat/phase2-blocking-engine`):** 5 compiled MV3 static DNR rulesets (**97,193** rules, **8** regex rules: `easylist`, `easyprivacy`, `ublock_core`, `popunder_redirects`, `annoyances_streaming`), per-domain `USER`-origin `chrome.scripting.insertCSS` (6,537 domains), and domain-scoped `@adguard/scriptlets` (1,039 domains).
- **uBlock Origin Lite (`uBOLite_2026.1218.1630.chromium.zip`, default install):** 6 enabled static DNR rulesets (`ublock-filters`, `easylist`, `easyprivacy`, `pgl`, `ublock-badware`, `urlhaus-full`). *Fairness note:* uBOL ships in Basic mode by default (DNR network blocking only until the user raises the slider to Optimal/Complete to grant broad host permissions for cosmetic/scriptlet injection).

## Summary

| Metric | AdShinobi (Phase 2) | uBlock Origin Lite (Default) | Notes |
| :--- | :---: | :---: | :--- |
| **Total requests blocked (all 30 sites)** | **216** | **165** | **130.9%** of uBOL (excl. Amazon where uBOL hit 202 WAF: **197 vs 165 = 119.4%**) |
| **Visible standard ad slots remaining** | **0** | **12** | All 12 on uBOL were on The Verge (Basic mode has no cosmetics) |
| **Broken logins / video / checkout** | **0** | **0** | Chase Login, GitHub Login, Stripe Checkout, YouTube, Twitch, Vimeo all HTTP 200 & 0 errors |
| **Median `domcontentloaded` (HTTP 200 sites)** | **1,815 ms** | **2,063 ms** | Comparable load time |
| **Baseline v1.0.0 comparison (`adblock-tester.com`)** | **78 / 100** (was 61) | **65 / 100** | +17 points over v1.0.0 |

## 30-Site Head-to-Head Table

| # | Category | Site | AdShinobi Blocked / Total | uBOL Blocked / Total | AdShinobi Vis. Ads | uBOL Vis. Ads | AdShinobi Load (ms) | uBOL Load (ms) | Breakage / Status |
| :-: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 1 | News | The Guardian | 12 / 113 | 12 / 113 | 0 | 0 | 1815 | 637 | OK (11 site JS errors on both) |
| 2 | News | CNN | 17 / 88 | 14 / 82 | 0 | 0 | 3111 | 1808 | OK (0 errors both) |
| 3 | News | BBC News | 19 / 106 | 17 / 127 | 0 | 0 | 3316 | 3711 | OK (0 errors both) |
| 4 | News | Forbes | 0 / 3 | 0 / 6 | 0 | 0 | 741 | 720 | Headless WAF 403 on both |
| 5 | News | The Verge | 14 / 183 | 10 / 187 | 0 | 12 | 4667 | 4491 | OK (1 site JS error on both) |
| 6 | News | TechCrunch | 10 / 87 | 5 / 84 | 0 | 0 | 1667 | 8764 | OK (re-measured after 1st-pass 15s timeout) |
| 7 | Video | YouTube | 1 / 30 | 3 / 55 | 0 | 0 | 1891 | 2559 | OK (0 errors both) |
| 8 | Video | Twitch | 1 / 278 | 3 / 304 | 0 | 0 | 2243 | 2455 | OK (0 errors both) |
| 9 | Video | Vimeo | 0 / 87 | 0 / 89 | 0 | 0 | 1361 | 1129 | OK (0 errors both) |
| 10 | Video | Dailymotion | 10 / 48 | 9 / 49 | 0 | 0 | 1522 | 1807 | OK (0 errors both) |
| 11 | Video | IMDb | 0 / 8 | 0 / 8 | 0 | 0 | 1296 | 3381 | Headless WAF 202 on both |
| 12 | Search | Google Search | 0 / 16 | 0 / 15 | 0 | 0 | 1750 | 2351 | OK (1 error AdShinobi, 0 uBOL) |
| 13 | Search | Bing | 4 / 601 | 3 / 656 | 0 | 0 | 1850 | 2280 | OK (0 errors both) |
| 14 | Search | DuckDuckGo | 23 / 111 | 23 / 111 | 0 | 0 | 1797 | 1856 | OK (0 errors both) |
| 15 | Social | Reddit | 0 / 14 | 0 / 14 | 0 | 0 | 827 | 773 | OK (0 errors both) |
| 16 | Social | X | 0 / 8 | 0 / 12 | 0 | 0 | 1572 | 798 | OK (0 errors both) |
| 17 | Social | Instagram | 2 / 22 | 1 / 20 | 0 | 0 | 2179 | 2590 | OK (0 errors both) |
| 18 | Social | LinkedIn | 9 / 42 | 2 / 43 | 0 | 0 | 791 | 3362 | OK (0 errors both) |
| 19 | Social | Bluesky | 1 / 20 | 1 / 18 | 0 | 0 | 5051 | 7367 | OK (0 errors both) |
| 20 | Social | Pinterest | 2 / 90 | 2 / 89 | 0 | 0 | 1359 | 1309 | OK (0 errors both) |
| 21 | Shopping | Amazon | 19 / 115 | 0 / 39 | 0 | 0 | 2899 | 1158 | OK AdShinobi; uBOL hit WAF 202 |
| 22 | Shopping | eBay | 0 / 2 | 0 / 2 | 0 | 0 | 691 | 876 | Headless WAF 403 on both |
| 23 | Shopping | Walmart | 2 / 316 | 3 / 313 | 0 | 0 | 2569 | 3201 | OK (0 errors both) |
| 24 | Shopping | Best Buy | 2 / 24 | 2 / 24 | 0 | 0 | 1921 | 1992 | OK (0 errors both) |
| 25 | Utility | Speedtest | 8 / 39 | 6 / 40 | 0 | 0 | 4285 | 3071 | OK (0 errors both; fixed from v1.0.0) |
| 26 | Utility | Weather.com | 19 / 125 | 6 / 109 | 0 | 0 | 1750 | 1656 | OK (0 errors both) |
| 27 | Utility | Fandom | 27 / 142 | 28 / 156 | 0 | 0 | 1437 | 2126 | OK (0 errors both) |
| 28 | Bank | Chase Login | 13 / 130 | 12 / 152 | 0 | 0 | 2285 | 2063 | OK (HTTP 200, 0 errors both) |
| 29 | OAuth | GitHub Login | 0 / 60 | 2 / 60 | 0 | 0 | 1466 | 2162 | OK (HTTP 200, 0 errors both) |
| 30 | Checkout | Stripe Checkout | 1 / 70 | 1 / 72 | 0 | 0 | 1163 | 703 | OK (HTTP 200, 0 errors both) |

## Public Adblock & Detector Page Results

| Test Suite | URL | AdShinobi (Phase 2) | uBOL (Default) | v1.0.0 Baseline |
| :--- | :--- | :--- | :--- | :--- |
| **AdBlock Tester** | https://adblock-tester.com/ | **78 / 100** (16/49 blocked) | **65 / 100** (15/30 blocked) | 61 / 100 (7/41 blocked) |
| **Can You Block It (eXtreme)** | https://canyoublockit.com/extreme-test/ | **10 / 72 blocked**, 0 ad slots (6 UI imgs) | **9 / 76 blocked** (6 UI imgs) | 5 / 84 blocked |
| **Turtlecute Ad Blocker Test** | https://adblock.turtlecute.org/ | **84 / 140** requests blocked | **80 / 151** requests blocked | Not measured |
| **FiveFilters Adblock Check** | https://blockads.fivefilters.org/ | Ad blocking enabled (bait blocked) | Ad blocking enabled (bait blocked) | Not measured |

## Caveats & Untested Items
- Three retail/news sites (`Forbes`, `IMDb`, `eBay`) returned headless bot-WAF responses (`403`/`202`) identically for both extensions; those require manual spot-checking in regular headed Chrome.
- Interactive video playback & real account sign-in/payment submission (YouTube pre-roll, Chase credentials, Stripe test card submission) were not executed automatically; see [YOUTUBE_MANUAL_TEST.md](./YOUTUBE_MANUAL_TEST.md) for the YouTube manual test checklist.
