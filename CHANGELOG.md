# Changelog

All notable changes to AdShinobi (formerly WebBroom) are documented in this file.
This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-12-22

### Changed (Rebrand to AdShinobi)
- Rebranded the extension to **AdShinobi: Stealth Ad & Popup Blocker** (`short_name: AdShinobi`) with original hooded-shinobi icons (`16`, `32`, `48`, `96`, `128`, `256`, `512` px) and mascots.
- Preserved Firefox `gecko.id` (`webbroom@hashirsajid58200p.github.io`) and added automatic one-time migration from `webbroom_settings`/`webbroom_stats` into `adshinobi_settings`/`adshinobi_stats` so upgrading from `1.0.1` loses no settings, allowlists, rules, or counters.
- Redesigned the popup into a focused, keyboard-accessible control panel (main on/off switch, page + 7-day blocked counts, per-site switch, and 15-minute pause), moving advanced controls exclusively into Settings.
- Split the 1,450-line Options page into modular panels (`ShieldPanel`, `PlatformsPanel`, `AiSlopPanel`, `BlocklistsPanel`, `SlopTesterPanel`, `BackupPanel`) with WCAG AA contrast, forced-colors support, skip links, and arrow-key tab navigation.

### Added (Blocking Engine, Stealth, Redirects & AI Slop)
- Replaced the 595-rule hand-written list with a build-time MV3 DNR compiler (`scripts/build-filters.ts`) and strict validator (`scripts/validate-dnr.ts`) compiling EasyList, EasyPrivacy, uBlock filters, and popunder/streaming lists into **97,193 validated static rules** across 5 rulesets (8/1,000 regex rules) with zero runtime code downloads.
- Added per-domain `USER`-origin cosmetic CSS injection via `chrome.scripting.insertCSS` (6,537 domains) and bundled reviewed `@adguard/scriptlets` scoped strictly to the 1,039 domains that need them.
- Enabled `use_dynamic_url: true` for web-accessible surrogate resources on Chromium and removed detectable DOM attributes, fixed element IDs, custom page events, and production console logs.
- Added automated weekly filter-list refresh workflow (`.github/workflows/refresh-filter-lists.yml`) and CI workflow (`.github/workflows/ci.yml`) running typecheck, unit tests, real Chromium Playwright E2E tests, Chrome/Firefox builds, and release zip packaging.
- Added dedicated Playwright E2E suites for redirect attacks + legitimate popups (`tests/e2e/redirects.spec.ts`) and Phase 1 bug regressions (`tests/e2e/phase1-regressions.spec.ts`).
- Published single-source JSON benchmark vs. uBlock Origin Lite Basic & Complete (`docs/benchmarks/latest.json` → `docs/BENCHMARK_VS_UBOL.md`), 120-post unseen holdout AI Slop evaluation (`docs/benchmarks/ai-slop-holdout.json` → `docs/AI_SLOP_EVALUATION.md`), headed Chrome YouTube test results (`docs/YOUTUBE_MANUAL_TEST.md`), third-party license attributions (`THIRD_PARTY_LICENSES.md`), and cross-browser release checklist (`docs/RELEASE_CHECKLIST.md`).
- Evaluated the optional AI Slop filter (still **OFF by default**, defaulting to `collapse` with reason + `"Show anyway"`) on 120 unseen holdout posts (0.0% false positives, 31.7% recall at `balanced`; 45.0% recall at `strict`).
- Removed test-site special-casing (`ANTI_ADBLOCK_DEFUSER_MATCHES`) so AdShinobi never behaves differently on ad blocker test or benchmark sites.

### Security
- Resolved safe non-breaking dev dependency audit advisories (`adm-zip`, `shell-quote`, `tmp`, `esbuild`); production dependency audit remains at **0 vulnerabilities** (`npm audit --omit=dev`).

---

## [1.0.1] - 2026-12-22 (WebBroom Hotfix)

### Fixed
- **New tabs closing themselves (`src/core/tabSweeper.ts`):** Stopped closing tabs with unknown/empty/`about:blank` URLs; tabs are now closed only on positive popunder/clickunder URL match.
- **Redirect toast spoofing (`src/core/overlayShield.ts`, `src/entrypoints/background.ts`):** Moved toast into a closed ShadowRoot, enforced `event.isTrusted` on action buttons, derived displayed hostname strictly from the target URL, replaced the public `webbroom:redirect-blocked` page event with a private `MessageChannel` handshake, and validated `OPEN_ALLOWED_URL` against recently blocked URLs per tab.
- **Page-writable MAIN-world switches (`src/core/mainWorldManager.ts`):** Removed `data-webbroom-*` MAIN-world toggle attributes and switched to `chrome.scripting.registerContentScripts` with `excludeMatches` for allowlisted sites.
- **Site breakage fixes:** Preserved legitimate `<button>` OAuth popups, async `window.open('')` checkouts, and modal backdrops; removed overly broad global patches (`setTimeout`/`setInterval`/`attachShadow`/`Location`/`img.setAttribute`), 21 CMP blocks (Didomi/Osano/Termly/OneTrust/Cookiebot), and 21 link-shortener main-frame blocks; ensured `"Off for this site"` disables all features including URL cleanup.
- **Performance, alarms & URL cleanup:** Switched overlay scanning to incremental `MutationObserver` + `requestIdleCallback`, replaced service-worker `setTimeout` pause timers with `chrome.alarms`, and scoped `si`/`pp`/`feature` URL stripping strictly to YouTube.

---

## [1.0.0] - 2026-12-08

### Added
- Initial GPL-3.0 Manifest V3 release of WebBroom for Chrome, Edge, and Firefox with universal ad/redirect protection, 17 platform feed cleaners, and an opt-in local AI slop filter.
