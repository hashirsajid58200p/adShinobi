# AdShinobi Benchmark vs uBlock Origin Lite (Basic & Complete)

> **Single source of truth:** Generated directly from [`docs/benchmarks/latest.json`](./benchmarks/latest.json). Do not edit numbers by hand.

- **Measured on:** 2026-12-23 (`2026-12-23T11:48:51.749Z`)
- **AdShinobi:** v2.0.0 (commit `f2f5624`) — 126,889 enabled static MV3 rules (8 regex), per-domain cosmetic CSS, and filter-list-driven `@adguard/scriptlets`. **Zero special-casing for ad blocker test or benchmark sites.**
- **uBlock Origin Lite:** v2026.1218.1630, measured in both **Basic** (mode `1`, DNR network blocking only) and **Complete** (mode `3`, full generic/specific cosmetics + scriptlets).
- **Browser:** Chromium `159.0.8154.6` (`--headless=new`, desktop Linux UA) across the fixed 30-site matrix ([TEST_SITES.md](../TEST_SITES.md)) and 4 public detector pages.

## Summary (Leading With Visible Ads & Breakage)

| Metric | AdShinobi v2.0.0 | uBOL Basic (mode 1) | uBOL Complete (mode 3) |
| :--- | :---: | :---: | :---: |
| **Visible ad slots remaining (reachable sites)** | **0** (0 sites) | **30** (3 sites) | **0** (0 sites) |
| **Broken pages (excluding bot-WAF 403/202)** | **0** | **1** | **1** |
| **Broken logins / video / checkout** | **0** | **0** | **0** |
| **Bot-WAF blocked in headless Chrome** | 5 | 5 | 4 |
| **Raw requests blocked (all 30 sites)** | 177 / 3039 | 158 / 2637 | 176 / 2931 |
| **Median `domcontentloaded` (reachable OK sites)** | 2078 ms | 2065 ms | 2021 ms |

> Raw request counts vary per page load (ad auctions, A/B scripts, and bot-WAF responses) and do not by themselves prove better blocking. Visible ads remaining and broken pages are the primary quality metrics.

## Public Detector Suites (No Test-Site Special-Casing)

| Test Suite | AdShinobi v2.0.0 | uBOL Basic (mode 1) | uBOL Complete (mode 3) |
| :--- | :--- | :--- | :--- |
| **Turtlecute Ad Blocker Test** ([link](https://adblock.turtlecute.org/)) | **68%** (89/130 items) · 86/143 reqs | **62%** (81/130 items) · 80/153 reqs | **64%** (83/130 items) · 80/153 reqs |
| **AdBlock Tester** ([link](https://adblock-tester.com/)) | **99 / 100** · 28/44 reqs | **88 / 100** · 22/46 reqs | **96 / 100** · 22/46 reqs |
| **Can You Block It (eXtreme)** ([link](https://canyoublockit.com/extreme-test/)) | 0 ad slots (6 large imgs) · 10/74 reqs | 0 ad slots (6 large imgs) · 9/76 reqs | 0 ad slots (6 large imgs) · 9/76 reqs |
| **FiveFilters Check** ([link](https://blockads.fivefilters.org/)) | Detected as blocking (bait blocked) | Detected as blocking (bait blocked) | Detected as blocking (bait blocked) |

## 30-Site Results

| # | Category | Site | AS Vis. Ads | uBOL-B Vis. Ads | uBOL-C Vis. Ads | AS Reqs Blk | uBOL-B Reqs Blk | uBOL-C Reqs Blk | Status |
| :-: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 1 | News | The Guardian | 0 | 12 | 0 | 12/124 | 7/105 | 12/124 | OK |
| 2 | News | CNN | 0 | 0 | 0 | 12/79 | 14/76 | 14/74 | OK |
| 3 | News | BBC News | 0 | 0 | 0 | 18/129 | 16/125 | 16/122 | OK |
| 4 | News | Forbes | 0 | 0 | 0 | 0/6 | 0/4 | 0/5 | WAF 403 |
| 5 | News | The Verge | 0 | 15 | 0 | 12/195 | 9/180 | 10/189 | OK |
| 6 | News | TechCrunch | 0 | 0 | 0 | 17/99 | 4/63 | 4/65 | AS: OK · uBOL-B: Broken (TimeoutError: page.goto: Timeout 15000ms exceeded.) · uBOL-C: Broken (TimeoutError: page.goto: Timeout 15000ms exceeded.) |
| 7 | Video | YouTube | 0 | 0 | 0 | 1/22 | 0/21 | 0/22 | OK |
| 8 | Video | Twitch | 0 | 0 | 0 | 3/307 | 3/250 | 3/278 | OK |
| 9 | Video | Vimeo | 0 | 0 | 0 | 0/86 | 0/86 | 0/86 | OK |
| 10 | Video | Dailymotion | 0 | 0 | 0 | 9/46 | 9/48 | 8/42 | OK |
| 11 | Video | IMDb | 0 | 0 | 0 | 0/7 | 0/7 | 0/8 | WAF 202 |
| 12 | Search | Google Search | 0 | 0 | 0 | 0/15 | 0/5 | 0/12 | WAF 429 |
| 13 | Search | Bing | 0 | 0 | 0 | 6/704 | 2/467 | 2/475 | OK |
| 14 | Search | DuckDuckGo | 0 | 0 | 0 | 22/113 | 23/114 | 22/91 | OK |
| 15 | Social | Reddit | 0 | 0 | 0 | 0/15 | 0/13 | 0/15 | OK |
| 16 | Social | X | 0 | 0 | 0 | 0/12 | 0/13 | 0/12 | OK |
| 17 | Social | Instagram | 0 | 0 | 0 | 3/38 | 2/40 | 1/20 | OK |
| 18 | Social | LinkedIn | 0 | 0 | 0 | 4/34 | 6/36 | 9/40 | OK |
| 19 | Social | Bluesky | 0 | 0 | 0 | 1/20 | 1/20 | 1/20 | OK |
| 20 | Social | Pinterest | 0 | 0 | 0 | 0/64 | 3/93 | 1/77 | OK |
| 21 | Shopping | Amazon | 0 | 0 | 0 | 0/38 | 1/40 | 5/114 | AS: WAF 202 · uBOL-B: WAF 202 · uBOL-C: OK |
| 22 | Shopping | eBay | 0 | 0 | 0 | 0/2 | 0/2 | 0/2 | WAF 403 |
| 23 | Shopping | Walmart | 0 | 0 | 0 | 2/333 | 3/276 | 3/434 | OK |
| 24 | Shopping | Best Buy | 0 | 0 | 0 | 2/24 | 2/24 | 2/24 | OK |
| 25 | Utility | Speedtest | 0 | 0 | 0 | 6/40 | 6/40 | 6/40 | OK |
| 26 | Utility | Weather.com | 0 | 3 | 0 | 6/83 | 5/85 | 14/115 | OK |
| 27 | Utility | Fandom | 0 | 0 | 0 | 28/149 | 27/152 | 27/146 | OK |
| 28 | Bank | Chase Login | 0 | 0 | 0 | 12/124 | 12/150 | 13/151 | OK |
| 29 | OAuth | GitHub Login | 0 | 0 | 0 | 0/61 | 2/61 | 2/61 | OK |
| 30 | Checkout | Stripe Checkout | 0 | 0 | 0 | 1/70 | 1/41 | 1/67 | OK |

## Methodology & Untested Limitations

- All three configurations (AdShinobi, uBOL Basic mode 1, uBOL Complete mode 3) ran sequentially in fresh Chromium profiles with identical viewport (1280×720) and desktop Linux user-agent.
- AdShinobi has zero special-casing for ad blocker test or benchmark sites (`ANTI_ADBLOCK_DEFUSER_MATCHES` was removed).
- Visible ad slots count rendered DOM elements >= 50×40px matching standard ad container/iframe selectors (`ins.adsbygoogle`, `div-gpt-ad*`, `google_ads_iframe*`, doubleclick/googlesyndication/taboola/outbrain/amazon-adsystem iframes, `[data-ad-slot]`, `[aria-label="Advertisement"]`). Custom first-party native/sponsored tiles without ad markers may still appear and are not caught by this automated DOM check.
- Sites returning headless bot-WAF HTTP 403/202/429 responses are counted separately as WAF-blocked rather than extension breakage.
- Interactive login submission, real payment checkout submission, and live YouTube pre-roll/mid-roll playback require manual headed testing (see `docs/YOUTUBE_MANUAL_TEST.md`).
