# YouTube Ad Handling — Manual Test Checklist

YouTube changes its player payloads, ad slot renderers, and anti-adblock enforcement frequently. YouTube ad handling is isolated in:
- MAIN-world payload sanitizer: `src/core/youtubeAdDefuser.ts` (registered via `src/entrypoints/main-youtube-ad.ts` on `youtube.com` only)
- Isolated-world DOM/skipper & feed controls: `src/adapters/youtube.ts`
- Network rules: YouTube-specific ad/stats rules in `public/rules/annoyances-streaming.json`

Run this checklist in a real signed-out AND signed-in Chrome/Firefox profile after every YouTube or engine change.

## Pre-flight
1. Build with `npm run build` (Chrome/Edge) and `npm run build:firefox` (Firefox).
2. Load unpacked `.output/chrome-mv3/` in Chrome (or temporary add-on in `about:debugging` for Firefox).
3. Verify `main-youtube-ad.js` is registered via `chrome.scripting.getRegisteredContentScripts()` and excluded when `youtube.com` is turned off.

## Test Cases
- [ ] **Homepage feed:** Load `https://www.youtube.com/`. No masthead banner ad or sponsored `ytd-ad-slot-renderer` cards; normal videos load thumbnails and hover previews cleanly.
- [ ] **Pre-roll playback:** Open 5 different monetized videos (> 5 minutes long). Videos start playing without hanging on a black screen, infinite spinner, or "Ad blockers violate YouTube's Terms of Service" wall.
- [ ] **Mid-roll playback:** Seek across mid-roll markers on a 20+ minute video. Playback resumes smoothly with audio unmuted and `playbackRate === 1`.
- [ ] **Watch sidebar & companion ads:** No promoted companion card or sponsored sidebar ad above recommendations; comments and description expand normally.
- [ ] **SPA navigation:** Click from Home -> Watch -> Suggested Video -> Channel -> Search -> Watch (no full page reload). Ads stay blocked across soft navigations and no duplicate listeners or console errors appear.
- [ ] **Shorts controls:** Verify "Hide Shorts" hides Shorts shelves and redirects `/shorts/<id>` to `/watch?v=<id>` when enabled, and restores them when toggled off.
- [ ] **Off for this site:** Toggle protection OFF on `youtube.com`, reload. Confirm `main-youtube-ad.js` is excluded (`excludeMatches`), normal YouTube behavior is untouched, and playback works cleanly.
- [ ] **Incognito / Private Window:** Open a YouTube video in Incognito. Confirm playback works and zero session/tab stats are written to disk (`chrome.storage.local`).

## When YouTube Breaks
1. Check DevTools Console & Network tab for `/youtubei/v1/player` status (`playabilityStatus.status`, `adPlacements`, `playerAds`).
2. Update ONLY `src/core/youtubeAdDefuser.ts` and/or `src/adapters/youtube.ts` without touching the universal DNR/cosmetic engine.
3. Re-run `npm test`, `npm run test:e2e`, and this manual checklist.
