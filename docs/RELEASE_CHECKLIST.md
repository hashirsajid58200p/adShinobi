# AdShinobi Manual Release Checklist (Chrome, Edge & Firefox)

Run this checklist before submitting a new release to Chrome Web Store, Microsoft Edge Add-ons, or Firefox Add-ons (AMO).

## Build Artifacts

Generate fresh packages from a clean working tree:

```bash
npm run typecheck
npm test
npm run test:e2e
npm run zip
npm run zip:firefox
```

Confirm `.output/` contains:
- `adshinobi-<version>-chrome.zip` (used for Chrome Web Store & Microsoft Edge Add-ons)
- `adshinobi-<version>-firefox.zip` (used for Firefox Add-ons)
- `adshinobi-<version>-sources.zip` (uploaded to AMO for source verification)

---

## 1. Automated Baseline (Chromium)

- [x] `npm run typecheck` passes with 0 errors
- [x] `npm run filters:validate` passes (7 static rulesets, 126,951 rules, 8/1,000 regex rules)
- [x] `npm test` passes (114/114 Vitest unit tests across 16 files, including Google Meet/Maps/SSO safety, atomic MAIN-world updates, per-site allowlist checks, 160-post AI slop corpus & v1.0.1 storage migration)
- [x] `npm run test:e2e` passes in real Chromium (23/23 Playwright E2E specs across 2 consecutive passes: live MV3 DNR surrogate & ad-block stealth, Google Meet avatars, Google Maps safety, per-site CSS gate reset, redirect/popunder shield & Phase 1 regressions)
- [x] `npm audit --omit=dev` reports **0 production vulnerabilities**
- [x] Website `astro check`, production build, and `audit-seo.mjs` pass (395/395 checks)
- [x] Head-to-head 30-site benchmark recorded in [`docs/BENCHMARK_VS_UBOL.md`](./BENCHMARK_VS_UBOL.md)

---

## 2. Browser Matrix Manual Sign-Off

| Check | Chrome | Edge | Firefox | Notes |
| --- | :---: | :---: | :---: | --- |
| Fresh load of unpacked/signed build succeeds with 0 manifest warnings | [ ] | [ ] | [ ] | Verify `chrome://extensions`, `edge://extensions`, `about:debugging` |
| Toolbar icon reads clearly at 16 px on both light and dark browser themes | [ ] | [ ] | [ ] | Hooded-shinobi emerald eyes & shield rim crisp at 16×16 |
| Upgrade from `1.0.1` preserves allowlisted sites, blocked domains/channels & stats | [ ] | [ ] | [ ] | Automated in Chromium E2E; verify once on live browser profile |
| Zero stale branding text in Popup, Options, and redirect toast | [ ] | [ ] | [ ] | Automated in Chromium E2E |
| Popup keyboard navigation (`Tab`, `Space`/`Enter`) & contrast check (light + dark OS mode) | [ ] | [ ] | [ ] | Main switch, per-site switch, Pause 15m, Settings button |
| `Ctrl+T`, `+` button, middle-click, `target="_blank"`, `about:blank`, and `blob:` tabs stay open | [ ] | [ ] | [ ] | Never self-close after 500 ms |
| OAuth sign-in popup (Google/GitHub) & payment checkout (`window.open('')` async) complete normally | [ ] | [ ] | [ ] | Test on at least 1 OAuth login + 1 Stripe/PayPal checkout |
| "Off on this site" disables ad blocking, cosmetic CSS, redirect guard, and URL cleanup | [ ] | [ ] | [ ] | Verify page reloads cleanly with protection off |
| Timed pause (15m) resumes automatically after service worker sleep (`chrome.alarms`) | [ ] | [ ] | [ ] | Verify alarm `adshinobi_pause_resume` fires |
| YouTube manual ad skip & Shorts/watched controls pass ([`docs/YOUTUBE_MANUAL_TEST.md`](./YOUTUBE_MANUAL_TEST.md)) | [ ] | [ ] | [ ] | Playback unaffected when no ad is playing |
| Optional AI Slop filter is OFF by default; when enabled, shows hide reason + "Show anyway" works | [ ] | [ ] | [ ] | Verify on Reddit / X / YouTube |
| Private / Incognito window counts stay in memory and do not write to `storage.local` | [ ] | [ ] | [ ] | Enable "Allow in Incognito / InPrivate / Private Windows" first |
| Adblock detector spot-check (`adblock-tester.com`, `canyoublockit.com`) | [ ] | [ ] | [ ] | No extension DOM fingerprint leaks |

---

## 3. Sign-Off

- **Release version:** `2.0.0`
- **Owner sign-off (Chrome):** _Pending manual verification on desktop Chrome_
- **Owner sign-off (Edge):** _Pending manual verification on desktop Edge_
- **Owner sign-off (Firefox):** _Pending manual verification on desktop Firefox_
