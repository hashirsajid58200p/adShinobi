# Chrome Web Store Listing — AdShinobi: Stealth Ad & Popup Blocker

> Last Updated: 2026-12-25

## Store Listing

**Extension Name** [REQUIRED]
AdShinobi: Stealth Ad & Popup Blocker

**Short Description** [REQUIRED]
Block ads, popups, redirects & trackers across every site with optional AI slop filtering. 100% local, zero tracking.

**Detailed Description** [REQUIRED]
AdShinobi blocks banner ads, surprise popups, redirect traps, and tracking scripts across the web while keeping everything 100% local on your device.

FEATURES
• Ad and tracker blocking — removes display banners, video ad overlays, sponsored widgets, and known tracking or badware domains across every website using built-in community filter lists.
• Popup and click-hijack protection — stops sites from opening unwanted background tabs when you click Play, closes invisible click-capture overlays, and unwraps redirect tracking links while keeping normal Ctrl+T tabs, OAuth sign-ins, and checkouts working.
• 17-platform feed controls — independently hide YouTube Shorts and watched videos, Google AI Overviews and sponsored results, Bing Copilot, DuckDuckGo AI Assist, and promoted clutter across Reddit, X, Instagram, Facebook, LinkedIn, TikTok, Threads, Twitch, Pinterest, Bluesky, Quora, Medium, and Tumblr.
• Optional AI slop filter (off by default) — turn it on anytime in Settings to collapse repetitive AI listicles, engagement-bait threads, and bot replies locally. Every collapsed item explains why it was hidden and includes a one-click Show anyway button.
• Clean popup with per-site control — one main power switch, live page and 7-day blocked counts, a per-site toggle, and a 15-minute pause timer.
• Custom blocklists and local backup — block specific domains, YouTube channels, or title keywords, and export or restore your settings as JSON anytime.

HOW TO USE
1. Install AdShinobi and pin the emerald shield icon to your browser toolbar.
2. Browse normally — ad, tracker, and popunder blocking works automatically on every site.
3. Click the toolbar icon to check blocked counts, turn protection off for the current site, or pause for 15 minutes.
4. Open Settings to customize individual platforms, add custom allowlists, or turn on the optional AI slop filter.

PRIVACY
AdShinobi does not collect, store remotely, sell, or transmit any personal data or browsing history. All filtering happens directly inside your browser with zero accounts, zero analytics, and zero external servers. Counts in Private / Incognito windows stay strictly in temporary memory and disappear when you close the tab.

PERMISSIONS
• Read and change all your data on all websites — required to hide ad containers, neutralize invisible click overlays, unwrap redirect traps, and apply your chosen feed filters on the pages you visit.
• Storage — saves your settings, allowlists, and aggregate 7-day numeric counters locally on your device.
• Active tab — shows the current website name and blocked count when you open the popup.
• Alarms — automatically resumes protection when a 15-minute pause ends.

HONEST LIMITATIONS
No browser extension can block every ad on every website or guarantee zero detection on sites with strict paywalls or ad-block walls. If a site breaks or an ad slips through, use "Report broken site or missed ad" in the popup to review and submit an optional issue on GitHub.

SUPPORT
Open-source under GPL-3.0. Website: https://adshinobi.pages.dev
Report a broken site or request help: https://github.com/hashirsajid58200p/adShinobi/issues

Version 2.0.0 — Rebranded from WebBroom to AdShinobi (existing WebBroom settings migrate automatically), upgraded built-in filter lists (126,889 local rules across 7 rulesets), hardened popup and redirect shield, redesigned zero-scroll popup and 6-tab settings, and optional opt-in AI slop filter.

**Category** [REQUIRED]
Privacy & Security

**Single Purpose** [REQUIRED]
Blocks ads, unwanted popups, redirect traps, trackers, and optional feed clutter locally inside the user's browser.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `public/icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `docs/store/screenshots/01-overview-1280x800.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `docs/store/screenshots/02-before-after-1280x800.png` |
| Screenshot 3 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `docs/store/screenshots/03-popups-shield-1280x800.png` |
| Screenshot 4 | 1280×800 PNG | ✅ Ready | `docs/store/screenshots/04-platforms-1280x800.png` |
| Screenshot 5 | 1280×800 PNG | ✅ Ready | `docs/store/screenshots/05-ai-slop-1280x800.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `docs/store/screenshots/promo-small-440x280.png` |
| Marquee Promo Tile | 1400×560 PNG | ⬜ Optional | — |

### Screenshot Notes
1. `01-overview-1280x800.png` — Current AdShinobi v2.0.0 toolbar popup (zero-scroll dark UI) alongside the Ads & Popups Settings panel.
2. `02-before-after-1280x800.png` — Real Chrome Before / After proof on Speedtest.net showing banner and takeover ads removed.
3. `03-popups-shield-1280x800.png` — Universal AdBlocker & Anti-Redirect Shield controls in Settings.
4. `04-platforms-1280x800.png` — 17-platform feed controls (YouTube, Google, Reddit, X, Instagram, Facebook, LinkedIn, TikTok, and more).
5. `05-ai-slop-1280x800.png` — Optional AI Slop filter (off by default) and built-in local Slop Tester sandbox.
6. `promo-small-440x280.png` — Clean dark emerald-shield promotional tile for Chrome Web Store discovery shelves.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `declarativeNetRequest` | permissions | Blocks ad, tracker, popunder, badware, and redirect network requests locally using 7 bundled static rulesets (126,889 rules) and applies per-site user allowlists via dynamic allow rules, without inspecting or transmitting browsing data. |
| `scripting` | permissions | Injects per-domain cosmetic CSS to collapse empty ad slots and registers bundled local popup/redirect guards and site-specific anti-adblock scriptlets strictly on enabled sites (excluding user-allowlisted domains). |
| `storage` | permissions | Stores user preferences, allowlisted/trusted domains, custom blocklists, and aggregate 7-day numeric block counts strictly in local device storage (`storage.local`). Never synced off-device. |
| `activeTab` | permissions | Reads the active tab's hostname, title, and favicon only when the user clicks the extension toolbar icon so the popup can show live page counts and toggle protection for that site without requesting the broad `tabs` permission. |
| `alarms` | permissions | Schedules a one-shot browser alarm to automatically re-enable protection when a user-triggered 15-minute pause expires. |
| `http://*/*`, `https://*/*` | host_permissions | AdShinobi is a general-purpose ad, popup, and redirect blocker that must run on any website the user visits to hide ad elements, neutralize invisible click overlays, unwrap tracking redirects, and apply user-configured feed cleaners locally. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No | No | — | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | — | No |
| User activity | No | No | — | No |
| Website content | No | No | — | No |

### Data Use Certification
- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://adshinobi.pages.dev/privacy

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]
Hashir Sajid

**Contact Email** [REQUIRED]
Use your verified, actively monitored developer email in the Chrome Web Store Developer Console (note: `support@adshinobi.com` is listed as a placeholder until the custom domain & email routing are configured; enter a working monitored email in the Console Account tab).

**Support URL / Email** [RECOMMENDED]
https://github.com/hashirsajid58200p/adShinobi/issues

**Homepage URL** [RECOMMENDED]
https://adshinobi.pages.dev

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 2.0.0 | 2026-12-25 | Rebranded from WebBroom to AdShinobi; 126,889 compiled local DNR rules across 7 rulesets; hardened popunder/redirect shield; 17-platform feed controls; optional opt-in AI slop filter; zero-scroll popup and 6-tab settings; automatic settings migration from v1.0.x. | Ready to Upload |
| 1.0.1 | 2026-12-22 | Hotfix for tab sweeper, toast shadow root, MAIN-world script registration, and site allowlists (WebBroom). | Superseded |
| 1.0.0 | 2026-12-08 | Initial WebBroom release. | Published / Draft |

## Review Notes

### Known Issues / Limitations
- **Upgrading existing item vs. new item:** Manifest version is `2.0.0`, which cleanly supersedes any prior `1.0.0` WebBroom draft/listing on the Chrome Web Store while migrating stored user settings automatically (`webbroom_settings` → `adshinobi_settings`).
- **No remote code:** 100% of JavaScript, cosmetic CSS maps, and 7 DNR rulesets are bundled inside `.output/adshinobi-2.0.0-chrome.zip`. Zero `eval()`, zero `new Function()`, zero external `fetch()` calls, zero `chrome.storage.sync`.
- **Optional external links:** The popup and settings sidebar include voluntary external links to Patreon ("Tip me"), X, Discord, and GitHub. No extension features are gated behind payment.
- **Submission ZIP:** `.output/adshinobi-2.0.0-chrome.zip` (built via `npm run zip`, verified clean of `.git`, `node_modules`, `_metadata`, `.map`, and docs).
