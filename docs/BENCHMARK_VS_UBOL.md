# AdShinobi Benchmark vs uBlock Origin Lite (Basic & Complete)

> **Single source of truth:** Generated directly from [`docs/benchmarks/latest.json`](./benchmarks/latest.json). Do not edit numbers by hand.

- **Measured on:** 2026-12-23 (`2026-12-23T08:18:17.129Z`)
- **AdShinobi:** v2.0.0 (commit `b8c27d1`) — 97,193 enabled static MV3 rules (8 regex), per-domain cosmetic CSS, and filter-list-driven `@adguard/scriptlets`. **Zero special-casing for ad blocker test or benchmark sites.**
- **uBlock Origin Lite:** v2026.1218.1630, measured in both **Basic** (mode `1`, DNR network blocking only) and **Complete** (mode `3`, full generic/specific cosmetics + scriptlets).
- **Browser:** Chromium `159.0.8154.6` (`--headless=new`, desktop Linux UA) across the fixed 30-site matrix ([TEST_SITES.md](../TEST_SITES.md)) and 4 public detector pages.

## Summary (Leading With Visible Ads & Breakage)

| Metric | AdShinobi v2.0.0 | uBOL Basic (mode 1) | uBOL Complete (mode 3) |
| :--- | :---: | :---: | :---: |
| **Visible ad slots remaining (reachable sites)** | **0** (0 sites) | **30** (3 sites) | **0** (0 sites) |
| **Broken pages (excluding bot-WAF 403/202)** | **1** | **0** | **0** |
| **Broken logins / video / checkout** | **0** | **0** | **0** |
| **Bot-WAF blocked in headless Chrome** | 4 | 4 | 4 |
| **Raw requests blocked (all 30 sites)** | 193 / 2959 | 172 / 3153 | 190 / 3234 |
| **Median `domcontentloaded` (reachable OK sites)** | 2087 ms | 1796 ms | 1876 ms |

> Raw request counts vary per page load (ad auctions, A/B scripts, and bot-WAF responses) and do not by themselves prove better blocking. Visible ads remaining and broken pages are the primary quality metrics.

## Public Detector Suites (No Test-Site Special-Casing)

| Test Suite | AdShinobi v2.0.0 | uBOL Basic (mode 1) | uBOL Complete (mode 3) |
| :--- | :--- | :--- | :--- |
| **Turtlecute Ad Blocker Test** ([link](https://adblock.turtlecute.org/)) | **69%** (90/130 items) · 87/143 reqs | **63%** (82/130 items) · 80/153 reqs | **65%** (84/130 items) · 80/153 reqs |
| **AdBlock Tester** ([link](https://adblock-tester.com/)) | **78 / 100** · 18/50 reqs | **88 / 100** · 22/46 reqs | **96 / 100** · 25/49 reqs |
| **Can You Block It (eXtreme)** ([link](https://canyoublockit.com/extreme-test/)) | 0 ad slots (6 large imgs) · 10/73 reqs | 0 ad slots (6 large imgs) · 9/77 reqs | 0 ad slots (0 large imgs) · 9/106 reqs |
| **FiveFilters Check** ([link](https://blockads.fivefilters.org/)) | Detected as blocking (bait blocked) | Detected as blocking (bait blocked) | Detected as blocking (bait blocked) |

## 30-Site Results

| # | Category | Site | AS Vis. Ads | uBOL-B Vis. Ads | uBOL-C Vis. Ads | AS Reqs Blk | uBOL-B Reqs Blk | uBOL-C Reqs Blk | Status |
| :-: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 1 | News | The Guardian | 0 | 12 | 0 | 12/125 | 9/120 | 12/125 | OK |
| 2 | News | CNN | 0 | 0 | 0 | 17/72 | 14/82 | 14/75 | OK |
| 3 | News | BBC News | 0 | 0 | 0 | 19/109 | 16/122 | 16/131 | OK |
| 4 | News | Forbes | 0 | 0 | 0 | 0/6 | 0/3 | 0/6 | WAF 403 |
| 5 | News | The Verge | 0 | 15 | 0 | 14/188 | 9/181 | 10/196 | OK |
| 6 | News | TechCrunch | 0 | 0 | 0 | 9/69 | 5/78 | 5/83 | AS: Broken (TimeoutError: page.goto: Timeout 15000ms exceeded.) · uBOL-B: OK · uBOL-C: OK |
| 7 | Video | YouTube | 0 | 0 | 0 | 1/20 | 2/26 | 8/57 | OK |
| 8 | Video | Twitch | 0 | 0 | 0 | 1/213 | 3/304 | 3/281 | OK |
| 9 | Video | Vimeo | 0 | 0 | 0 | 0/88 | 0/86 | 0/86 | OK |
| 10 | Video | Dailymotion | 0 | 0 | 0 | 10/47 | 9/49 | 9/49 | OK |
| 11 | Video | IMDb | 0 | 0 | 0 | 0/7 | 0/8 | 0/7 | WAF 202 |
| 12 | Search | Google Search | 0 | 0 | 0 | 0/19 | 0/16 | 0/16 | OK |
| 13 | Search | Bing | 0 | 0 | 0 | 6/735 | 4/704 | 4/725 | OK |
| 14 | Search | DuckDuckGo | 0 | 0 | 0 | 22/89 | 23/112 | 23/111 | OK |
| 15 | Social | Reddit | 0 | 0 | 0 | 0/14 | 0/14 | 0/14 | OK |
| 16 | Social | X | 0 | 0 | 0 | 0/13 | 0/13 | 0/13 | OK |
| 17 | Social | Instagram | 0 | 0 | 0 | 3/42 | 3/41 | 3/41 | OK |
| 18 | Social | LinkedIn | 0 | 0 | 0 | 9/42 | 3/42 | 10/45 | OK |
| 19 | Social | Bluesky | 0 | 0 | 0 | 1/20 | 1/20 | 1/20 | OK |
| 20 | Social | Pinterest | 0 | 0 | 0 | 2/89 | 2/92 | 1/67 | OK |
| 21 | Shopping | Amazon | 0 | 0 | 0 | 0/21 | 0/38 | 1/39 | WAF 202 |
| 22 | Shopping | eBay | 0 | 0 | 0 | 0/2 | 0/2 | 0/2 | WAF 403 |
| 23 | Shopping | Walmart | 0 | 0 | 0 | 2/333 | 3/334 | 3/362 | OK |
| 24 | Shopping | Best Buy | 0 | 0 | 0 | 2/24 | 2/24 | 2/24 | OK |
| 25 | Utility | Speedtest | 0 | 0 | 0 | 8/39 | 6/40 | 6/40 | OK |
| 26 | Utility | Weather.com | 0 | 3 | 0 | 15/110 | 16/116 | 16/122 | OK |
| 27 | Utility | Fandom | 0 | 0 | 0 | 27/140 | 27/204 | 28/214 | OK |
| 28 | Bank | Chase Login | 0 | 0 | 0 | 12/150 | 12/149 | 12/153 | OK |
| 29 | OAuth | GitHub Login | 0 | 0 | 0 | 0/61 | 2/61 | 2/61 | OK |
| 30 | Checkout | Stripe Checkout | 0 | 0 | 0 | 1/72 | 1/72 | 1/69 | OK |

## Methodology & Untested Limitations

- All three configurations (AdShinobi, uBOL Basic mode 1, uBOL Complete mode 3) ran sequentially in fresh Chromium profiles with identical viewport (1280×720) and desktop Linux user-agent.
- AdShinobi has zero special-casing for ad blocker test or benchmark sites (`ANTI_ADBLOCK_DEFUSER_MATCHES` was removed).
- Visible ad slots count rendered DOM elements >= 50×40px matching standard ad container/iframe selectors (`ins.adsbygoogle`, `div-gpt-ad*`, `google_ads_iframe*`, doubleclick/googlesyndication/taboola/outbrain/amazon-adsystem iframes, `[data-ad-slot]`, `[aria-label="Advertisement"]`). Custom first-party native/sponsored tiles without ad markers may still appear and are not caught by this automated DOM check.
- Sites returning headless bot-WAF HTTP 403/202/429 responses are counted separately as WAF-blocked rather than extension breakage.
- Interactive login submission, real payment checkout submission, and live YouTube pre-roll/mid-roll playback require manual headed testing (see `docs/YOUTUBE_MANUAL_TEST.md`).
