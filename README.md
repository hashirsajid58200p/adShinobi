<p align="center">
  <img src="./public/icons/icon-128.png" width="96" height="96" alt="AdShinobi logo" />
</p>

<h1 align="center">AdShinobi</h1>

<p align="center">
  <strong>Stealth Manifest V3 ad, popup &amp; redirect blocker with an optional AI slop filter for Chrome, Edge, and Firefox.</strong><br />
  100% local, open source (GPL-3.0), zero accounts, zero analytics, zero remote code.
</p>

<p align="center">
  <a href="https://adshinobi.xyz"><img src="https://img.shields.io/badge/Website-adshinobi.xyz-16A34A?style=flat-square" alt="Website adshinobi.xyz" /></a>
  <img src="https://img.shields.io/badge/version-v2.0.1-16A34A?style=flat-square" alt="Version v2.0.1" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-3B82F6?style=flat-square" alt="GPL-3.0 License" /></a>
  <img src="https://img.shields.io/badge/Manifest-V3-111112?style=flat-square" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/Privacy-100%25%20Local-16A34A?style=flat-square" alt="100% Local" />
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/adshinobi-stealth-ad-popu/hmhcgeiomcbpbojefhpgombokiolbhbf"><img src="https://img.shields.io/badge/Chrome-Add%20to%20Chrome-16A34A?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Get AdShinobi on Chrome Web Store" /></a>
  <img src="https://img.shields.io/badge/Edge-Coming%20Soon-141e24?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Microsoft Edge Add-ons" />
  <a href="https://addons.mozilla.org/en-US/firefox/addon/adshinobi/"><img src="https://img.shields.io/badge/Firefox-Add%20to%20Firefox-FF7139?style=for-the-badge&logo=firefox-browser&logoColor=white" alt="Get AdShinobi on Firefox Add-ons" /></a>
</p>

> **AdShinobi is free and open source under GPL-3.0.** Every protection feature runs locally in your browser with zero accounts and zero telemetry.

---

## Preview

| Quick Control Popup | Platform Controls |
| :---: | :---: |
| <img src="./docs/previews/popup-overview.webp" width="320" alt="AdShinobi popup with main on/off switch, live blocked count, 5 quick filter toggles, and per-site switch" /> | <img src="./docs/previews/options-sites-rules.webp" alt="AdShinobi Settings showing clean toggle cards for major websites" /> |
| *Main switch, live blocked count, 5 quick filter toggles, and per-site pause* | *Fine-grained feed controls across major websites* |

| Private Blocking Analytics | Optional Local AI Post Filter |
| :---: | :---: |
| <img src="./docs/previews/options-analytics.webp" alt="AdShinobi local blocking analytics showing 7-day blocked ads, popups, and top sites" /> | <img src="./docs/previews/options-ai-slop.webp" alt="AdShinobi AI Post Filter settings showing Minimize mode, Balanced sensitivity, and per-site toggles" /> |
| *Private local stats with zero telemetry* | *100% local AI post filter with one-click reveal* |

---

## What AdShinobi Does

- **Full MV3 blocking engine:** Compiles EasyList, EasyPrivacy, uBlock filters, URLHaus/badware, and popunder/streaming lists at build time into **126,951 validated `declarativeNetRequest` rules** across 9 static rulesets plus per-domain `USER`-origin cosmetic CSS (`chrome.scripting.insertCSS`) and bundled targeted `@adguard/scriptlets` for anti-adblock resistance — with zero runtime code downloads.
- **Stops popups, popunders &amp; redirect traps:** Blocks clickunder tabs, invisible click overlays, blank-iframe escapes, and detached anchor/form hijacks, and unwraps tracking jump links while keeping legitimate OAuth, checkout, and `Ctrl+T` tabs working.
- **Stealth-minded design:** Avoids detectable DOM attributes, fixed element IDs, or custom page events, uses `use_dynamic_url` for web-accessible surrogates on Chromium, and injects scriptlets only on domains that need them. See our real 30-site benchmark against uBlock Origin Lite in [docs/BENCHMARK_VS_UBOL.md](./docs/BENCHMARK_VS_UBOL.md).
- **Multi-platform feed cleaner:** Optional controls for YouTube (Shorts hiding/redirect and watched videos — note: YouTube video ad blocking is not claimed until both signed-out and signed-in checks in [docs/YOUTUBE_MANUAL_TEST.md](./docs/YOUTUBE_MANUAL_TEST.md) pass), search engines (AI Overviews/Copilot, sponsored results, uBlacklist domain rules), and major social feeds.
- **Optional AI Slop filter (off by default):** Runs 100% locally (< 0.1 ms/post) to collapse AI listicles, engagement-bait threads, and low-signal bot replies with an explicit reason and a one-click **"Show anyway"** button. See unseen 120-post holdout evaluation results in [docs/AI_SLOP_EVALUATION.md](./docs/AI_SLOP_EVALUATION.md).
- **Private by design:** Zero accounts, zero analytics, zero telemetry, zero remote servers. Private/Incognito tab counts stay strictly in memory.

---

## Permissions Explained

AdShinobi requests only the permissions required to block ads, popups, and clutter locally:

| Permission | Why It Is Needed |
| :--- | :--- |
| `declarativeNetRequest` | Blocks ad, tracker, and popunder network requests natively using bundled static JSON rulesets. |
| `scripting` | Registers MAIN-world popup/scriptlet guards only where enabled and injects per-domain cosmetic CSS. |
| `alarms` | Automatically resumes filtering when a timed pause expires without relying on fragile service-worker timers. |
| `storage` | Saves your settings, allowlists, custom rules, and private local blocking analytics in `storage.local` (plus optional user-enabled preference sync via your browser's `storage.sync`). |
| `activeTab` | Displays the current website's name, icon, and live block count when you open the popup. |
| `http://*/*` &amp; `https://*/*` | Applies cosmetic ad hiding, popup/redirect protection, and platform filters directly on pages you visit. |

Full policies: [Privacy Policy](./PRIVACY.md) · [Security Policy](./SECURITY.md) · [Third-Party Licenses](./THIRD_PARTY_LICENSES.md)

---

## Build From Source

Requires **Node.js 20+** and **npm 10+**:

```bash
git clone https://github.com/hashirsajid58200p/adShinobi.git
cd adShinobi
npm ci
npm run build           # Chrome / Edge MV3 -> .output/chrome-mv3/
npm run build:firefox   # Firefox MV3       -> .output/firefox-mv3/
```

Run checks &amp; store packages:

```bash
npm run typecheck
npm test                # Vitest unit tests
npm run test:e2e        # Playwright end-to-end tests in Chromium
npm run zip             # Chrome / Edge zip
npm run zip:firefox     # Firefox zip + sources archive
```

---

## Support &amp; Follow

<p align="center">
  <a href="https://adshinobi.xyz"><img src="https://img.shields.io/badge/Website-adshinobi.xyz-16A34A?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Visit adshinobi.xyz" /></a>
  <a href="https://www.patreon.com/HashirSajid/posts/tip-adshinobi-179518135"><img src="https://img.shields.io/badge/Buy%20Me%20Time-Patreon-FF424D?style=for-the-badge&logo=patreon&logoColor=white" alt="Buy me time on Patreon" /></a>
  <a href="https://x.com/hs58200p"><img src="https://img.shields.io/badge/Follow%20on%20X-%40hs58200p-000000?style=for-the-badge&logo=x&logoColor=white" alt="Follow on X" /></a>
  <a href="https://discord.gg/Ftd7yJQHs"><img src="https://img.shields.io/badge/Discord-Primentic%20Community-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Join Primentic on Discord" /></a>
  <a href="https://github.com/hashirsajid58200p"><img src="https://img.shields.io/badge/GitHub-hashirsajid58200p-181717?style=for-the-badge&logo=github&logoColor=white" alt="Follow on GitHub" /></a>
</p>

---

## License

Released under the **[GNU General Public License v3.0](./LICENSE)** — Copyright (c) 2026 Hashir Sajid.
