# WebBroom v1.0.0 — Baseline Bug Report

Recorded on **22 December 2026** against `webbroom` v1.0.0 (`bb3f665`, `.output/chrome-mv3/` loaded in Chromium via Playwright).

Baseline checks:
- `npm run build` (Chrome MV3): **PASS** (1.03 s)
- `npm test`: **74/74 PASS** (10 unit test files)
- `npm run test:e2e`: **9/9 PASS** (local fixture pages only)
- `npm audit --omit=dev`: **0 vulnerabilities**; `npm audit`: **13 dev vulnerabilities** (1 low, 3 moderate, 3 high, 6 critical)

---

## BUG-01 — Legitimate new tabs close themselves after ~500 ms
- **Severity:** Critical
- **Steps to reproduce:**
  1. Load `.output/chrome-mv3` in Chrome/Chromium.
  2. Open any `http(s)` website (e.g. `http://127.0.0.1:<port>/`).
  3. Open a child tab whose URL is not covered by `http://*/*` or `https://*/*` `host_permissions` (e.g. `Ctrl+T` / `+` creating `chrome://newtab/` with `openerTabId`, or clicking `<a target="_blank">` to a generated `blob:` PDF/report or `data:` page).
- **Expected:** The new tab stays open.
- **Actual (reproduced in Chromium):** `chrome.tabs.onCreated` receives `openerTabId: 733366499`, `url: undefined`, `pendingUrl: undefined`, `status: "complete"`. After **509–510 ms**, the extension calls `browser.tabs.remove(tabId)`, closing both the `blob:` tab and the `data:` tab and incrementing `stats.totals.redirects` by 2.
- **Cause:** `src/core/tabSweeper.ts` (`evaluateChildTabForSweep`, lines 59 and 75–82) treats `candidateUrl === ''` as `isBlankGhost`. Without the `tabs` permission, Chrome omits `url` and `pendingUrl` for non-`http(s)` tabs (`chrome://newtab/`, `blob:`, `data:`, `chrome-extension://`, `edge://`). Once `status === 'complete'` and `elapsedMs >= 450`, the 500 ms timer closes the tab.
- **Note on `Ctrl+T`:** In headless Chromium Playwright tests, `Control+t` does not trigger browser chrome tab creation, so `Ctrl+T` / `+` must also be verified manually in headed Chrome after the fix.

---

## BUG-02 — Any website can spoof the blocked-redirect toast and click "Allow once" or "Trust site"
- **Severity:** High (Security)
- **Steps to reproduce:**
  1. Load `.output/chrome-mv3` in Chromium and visit any web page.
  2. From page JS, dispatch `window.dispatchEvent(new CustomEvent('webbroom:redirect-blocked', { detail: { targetUrl: 'http://127.0.0.1:<port>/evil-spoof', targetHost: 'accounts.google.com' } }))`.
  3. Access `document.getElementById('webbroom-redirect-toast').shadowRoot`.
  4. Programmatically call `.click()` on `button[data-action="allow-once"]` and `button[data-action="trust-site"]`.
- **Expected:** Websites cannot forge blocked-redirect toasts, spoof the displayed hostname, inspect the toast DOM, open tabs via the extension, or modify `trustedSites`.
- **Actual (reproduced in Chromium):**
  - The toast rendered with `shadowRoot` (`mode: 'open'`) and displayed the spoofed hostname `"WebBroom blocked redirect to accounts.google.com"` while targeting `/evil-spoof`.
  - Programmatic `allowBtn.click()` caused the background script (`OPEN_ALLOWED_URL`) to open a new active tab to `http://127.0.0.1:<port>/evil-spoof`.
  - Programmatic `trustBtn.click()` persisted `"127.0.0.1"` into `webbroom_settings.antiRedirect.trustedSites`, disabling anti-redirect protection for the attacker's site.
- **Cause:** `src/core/overlayShield.ts` listens to the page-forgeable `window` event `webbroom:redirect-blocked` (line 310), trusts `event.detail.targetHost` (line 314), attaches an `open` ShadowRoot (line 211), and does not check `event.isTrusted` on button click handlers (lines 233, 246). `src/entrypoints/background.ts` handles `OPEN_ALLOWED_URL` (line 390) without verifying that the URL was genuinely blocked.

---

## BUG-03 — Any website can disable MAIN-world protection by setting HTML attributes
- **Severity:** High (Security)
- **Steps to reproduce:**
  1. Load `.output/chrome-mv3` in Chromium and open any page.
  2. Confirm `window.open('https://popads.net/popunder', '_blank')` returns `null`.
  3. Execute `document.documentElement.setAttribute('data-webbroom-antiredirect', '0')` and `document.documentElement.setAttribute('data-webbroom-antiadblock', '0')`.
  4. Set `window.canRunAds = false` and call `window.open('http://127.0.0.1:<port>/bypassed-popunder', '_blank')`.
- **Expected:** Page scripts cannot disable extension guards or detect WebBroom via `data-webbroom-*` attributes.
- **Actual (reproduced in Chromium):** `blockedBefore: true`, then after setting the attributes, `window.canRunAds` became `false` and `window.open(...)` succeeded (`openedAfterAttrMutation: true`, `openedCount: 1`).
- **Cause:** `src/core/mainWorldGuard.ts` (line 266), `src/core/antiAdblockDefuser.ts` (lines 175, 476–477), and `src/core/youtubeAdDefuser.ts` (line 135) read page-writable `data-webbroom-*` attributes on `<html>` to decide whether guards are active.

---

## BUG-04 — Legitimate popups, OAuth flows, checkouts, consent managers, and short links break
- **Severity:** High (Site Breakage)
- **Steps to reproduce:**
  1. On a page with `.output/chrome-mv3` active, click a `<button>` that opens an OAuth popup to a non-hardcoded IdP (`window.open('https://okta-idp.example/oauth/authorize', '_blank')`).
  2. Click a `<button>` that uses the standard async SPA/checkout/bank pattern: `const w = window.open('', '_blank'); w.location.href = 'https://checkout.example/pay';`.
  3. Visit a site relying on OneTrust/Didomi/Osano/Termly CMP scripts (e.g. `https://www.speedtest.net/`).
  4. Visit a URL shortened via `ouo.io`, `linkvertise.com`, `adf.ly`, `shorte.st`, `cuty.io`, etc.
- **Expected:** User-initiated button popups (OAuth, SSO, checkout, PDF/receipt windows), required site CMP scripts, and intentionally navigated link-shortener pages should work without breaking sites.
- **Actual (reproduced in Chromium & rules audit):**
  - `<button>` OAuth popup returned `null` (`oauthButtonPopupBlocked: true`) — blocked as `"Blocked click-hijack on <button>"`.
  - Async `window.open('', '_blank')` checkout returned `null` (`blankShellCheckoutBlocked: true`) — unconditionally blocked as `"Blocked blank popunder shell"`.
  - On `https://www.speedtest.net/`, `cdn.cookielaw.org` (OneTrust) was blocked by DNR and the page logged 1 runtime `pageerror`.
  - `public/rules/annoyances-streaming.json` blocks `didomi.io`, `osano.com`, `cmp.osano.com`, `termly.io`, `app.termly.io`, `onetrust.com`, `cdn.cookielaw.org`, `cookiebot.com`, `trustarc.com`, `quantcast.mgr.consensu.org` globally across all sites (can break CMP-gated pages, checkouts, and video embeds).
  - `public/rules/popunder-redirects.json` blocks 178 domains on `main_frame`, including intentional link-shortener destinations (`shorte.st`, `adf.ly`, `ouo.io`, `ouo.press`, `linkvertise.com`, `exe.io`, `shrinkme.io`, `fc.lc`, `bc.vc`, `za.gl`, `cuty.io`).
- **Cause:**
  - `src/core/redirectGuard.ts`: `shouldBlockPopupOpen` (lines 202–208) unconditionally blocks `about:blank` / empty-URL `window.open`, and lines 249–265 block all cross-origin `window.open` triggered by `<button>` clicks unless the host is in a 10-domain `TRUSTED_AUTH_HOSTS` list.
  - `src/core/antiAdblockDefuser.ts`: globally injects `canRunAds`, `FuckAdBlock`, `googlefc`, and wraps `fetch`, `XMLHttpRequest`, `HTMLImageElement.prototype.src`, `setTimeout`/`setInterval`, `Location.prototype.assign/replace`, and `Element.prototype.attachShadow` on every website even when not needed.
  - Overly broad DNR rules in `public/rules/annoyances-streaming.json` and `public/rules/popunder-redirects.json`.

---

## BUG-05 — "Off for this site" does not disable URL cleanup, and URL cleanup strips functional params globally
- **Severity:** High (Site Breakage)
- **Steps to reproduce:**
  1. Enable `stripTrackingParams: true` and add `127.0.0.1` to `adBlock.allowlistedSites` ("Off for this site").
  2. Navigate to `http://127.0.0.1:<port>/app?si=session123&pp=page2&feature=sso&utm_source=test`.
- **Expected:** Allowlisted sites are completely untouched. On other sites, generic parameters `si`, `pp`, and `feature` are not stripped outside sites where they are known tracking params.
- **Actual (reproduced in Chromium):** Final URL was stripped to `http://127.0.0.1:<port>/app` — `si`, `pp`, `feature`, and `utm_source` were all removed despite `127.0.0.1` being allowlisted.
- **Cause:** `src/core/contentRuntime.ts` (`maybeStripUrlTracking`, lines 36–46) checks `isFilteringPaused` and `stripTrackingParams`, never `isHostAllowlisted`. `src/core/urlCleaner.ts` (lines 14, 15, 18) puts `si`, `pp`, and `feature` in global `TRACKING_PARAMS` stripped on every domain. Additionally, site-specific adapters in `src/adapters/` do not consistently check `isHostAllowlisted` when a site is allowlisted from Options.

---

## BUG-06 — Weak ad blocking due to only 595 hand-written DNR rules
- **Severity:** High (Core Functionality)
- **Steps to reproduce:**
  1. Load `.output/chrome-mv3` in Chromium.
  2. Visit `https://adblock-tester.com/`, `https://canyoublockit.com/extreme-test/`, and `https://www.theguardian.com/international`.
- **Expected:** Strong ad and tracker blocking comparable to maintained filter lists (EasyList / EasyPrivacy).
- **Actual (reproduced in Chromium):**
  - `adblock-tester.com`: scored **61 / 100** (only 7 of 41 requests blocked).
  - `canyoublockit.com/extreme-test/`: only **5 of 84 requests blocked**; 6 large ad images remained visible.
  - `theguardian.com/international`: **0 of 114 requests blocked** at the network layer (full-viewport Sourcepoint consent iframe remained visible; 21 elements touched cosmetically).
- **Cause:** `public/rules/` contains only 595 hand-written rules (`ads-trackers.json`: 312, `popunder-redirects.json`: 179, `annoyances-streaming.json`: 104) instead of compiled EasyList / EasyPrivacy / annoyance lists. (Addressed in Phase 2.)

---

## BUG-07 — Expensive full-DOM `getComputedStyle` scans on every mutation cause main-thread jank
- **Severity:** Medium (Performance)
- **Steps to reproduce:**
  1. Load a page with 2,000 `<div>` nodes with `.output/chrome-mv3` active.
  2. Append a single `<span>` node every 200 ms and measure `requestAnimationFrame` latency.
- **Expected:** Single-node mutations stay well within a 16.6 ms frame budget.
- **Actual (reproduced in Chromium):** Frame latencies spiked to **29.0–54.6 ms** (30–55 ms per single `<span>` insertion).
- **Cause:** `src/core/overlayShield.ts` (`scanAndNeutralizeOverlays`, lines 102–118) queries every `div, a, section, aside, span` in the document and calls `getComputedStyle` on every mutation in every frame. `src/core/universalAdBlocker.ts` (lines 570–595) similarly queries all `div, aside, section, footer, a, ins` and calls `getBoundingClientRect` + `getComputedStyle` on every pass.

---

## BUG-08 — Timed pause relies on `setTimeout` in an MV3 service worker
- **Severity:** Medium (Reliability)
- **Steps to reproduce:**
  1. Click "Pause 15m" in the popup.
  2. Let the MV3 service worker terminate after ~30 seconds of Chrome idle time.
- **Expected:** Protection reliably resumes automatically after 15 minutes even if the service worker sleeps.
- **Actual (code-verified):** `schedulePauseResume` in `src/entrypoints/background.ts` (lines 107–125) uses `setTimeout` (lost on MV3 service worker suspension), so DNR rules remain disabled past the 15-minute mark until a tab activation or extension event wakes the service worker.
- **Cause:** Missing `alarms` permission and `chrome.alarms` scheduling in `background.ts`.
