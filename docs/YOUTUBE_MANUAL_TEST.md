# YouTube Ad Handling — Manual Test Checklist

YouTube changes its player payloads, ad slot renderers, and anti-adblock enforcement frequently. YouTube ad handling is isolated in:
- MAIN-world payload sanitizer: `src/core/youtubeAdDefuser.ts` (registered via `src/entrypoints/main-youtube-ad.ts` on `youtube.com` only)
- Isolated-world DOM/skipper & feed controls: `src/adapters/youtube.ts`
- Network rules: YouTube-specific ad/stats rules in `public/rules/annoyances-streaming.json`

> **Current status (2026-12-23):** **NOT PASSED.** Do **not** claim YouTube video ad blocking in public copy or store listings until every signed-out and signed-in box below passes.

## Latest Headed Chrome Run (`docs/benchmarks/youtube-headed.json`)

- **Date:** 2026-12-23 · **Build:** `v2.0.0` (`b8c27d1`, `.output/chrome-mv3/`)
- **Command:** `NODE_OPTIONS=--dns-result-order=ipv4first npx tsx scripts/test-youtube-headed.ts` (headed Chromium, `headless: false`)
- **Signed-out tested:** Yes (partial pass — see failures below)
- **Signed-in tested:** **No** (automated environment has no signed-in Google account; requires owner manual verification)

## Pre-flight
1. Build with `npm run build` (Chrome/Edge) and `npm run build:firefox` (Firefox).
2. Load unpacked `.output/chrome-mv3/` in Chrome (or temporary add-on in `about:debugging` for Firefox).
3. [x] Verify `main-youtube-ad.js` is registered via `chrome.scripting.getRegisteredContentScripts()` and excluded when `youtube.com` is turned off. *(Passed 2026-12-23 in headed Chrome: `wb-main-youtube-ad` registered on `youtube.com` and removed when `youtube.com` is allowlisted.)*

## Test Cases (Signed Out — Headed Chrome)
- [ ] **Homepage feed:** Load `https://www.youtube.com/`. No masthead banner ad or sponsored `ytd-ad-slot-renderer` cards; normal videos load thumbnails and hover previews cleanly. *(2026-12-23: 0 masthead ads and 0 ad slots seen, but signed-out YouTube rendered empty "Try searching to get started" page with `videoThumbs: 0`; needs check on a profile with watch history.)*
- [ ] **Pre-roll playback (5 videos):** Open 5 different monetized videos (> 5 minutes long). Videos start playing without hanging on a black screen, infinite spinner, or "Ad blockers violate YouTube's Terms of Service" wall. *(2026-12-23 **FAILED 4/5**: Big Buck Bunny, MKBHD, Veritasium, and 3Blue1Brown played cleanly with `readyState=4`, `adShowing=false`, `enforcementWall=false`; Rick Astley official music video stalled at `readyState=0`, `currentTime=0s`.)*
- [ ] **Mid-roll playback:** Seek across mid-roll markers on a 20+ minute video. Playback resumes smoothly with audio unmuted and `playbackRate === 1`. *(2026-12-23 **FAILED**: programmatic seek to `420s` reset `currentTime` to `0`.)*
- [x] **Watch sidebar & companion ads:** No promoted companion card or sponsored sidebar ad above recommendations. *(Passed 2026-12-23 signed out across all 5 watch pages: `companionAdsVisible=0`.)*
- [x] **SPA navigation:** Search -> Watch navigation without full page reload and 0 JS page errors. *(Passed 2026-12-23 signed out: `url=https://www.youtube.com/watch?v=WhWc3b3KhnY`, `pageErrors=0`.)*
- [x] **Shorts controls:** `/shorts/<id>` redirects to `/watch?v=<id>` when enabled. *(Passed 2026-12-23 signed out: redirected to `/watch?v=aqz-KE-bpKQ`.)*
- [x] **Off for this site:** Allowlisting `youtube.com` unregisters `main-youtube-ad.js` and restores it when re-enabled. *(Passed 2026-12-23 signed out.)*
- [ ] **Incognito / Private Window:** Not tested in headed Chrome yet (unit/E2E storage isolation tested in Chromium fixtures only).

## Test Cases (Signed In — Owner Manual Verification Required)
- [ ] **Homepage feed (signed in):** Untested.
- [ ] **Pre-roll playback (5 monetized videos, signed in):** Untested.
- [ ] **Mid-roll playback (20+ min video, signed in):** Untested.
- [ ] **Watch sidebar & companion ads (signed in):** Untested.
- [ ] **SPA navigation (signed in):** Untested.
- [ ] **Shorts controls (signed in):** Untested.
- [ ] **Off for this site (signed in):** Untested.

## When YouTube Breaks
1. Check DevTools Console & Network tab for `/youtubei/v1/player` status (`playabilityStatus.status`, `adPlacements`, `playerAds`).
2. Update ONLY `src/core/youtubeAdDefuser.ts` and/or `src/adapters/youtube.ts` without touching the universal DNR/cosmetic engine.
3. Re-run `npm test`, `npm run test:e2e`, and this manual checklist (both signed out and signed in).
