# AdShinobi v2.0.0 — Store Publishing & Launch Kit

> This root summary mirrors [`docs/store/STORE_LISTING.md`](./docs/store/STORE_LISTING.md) for **Chrome Web Store**, **Microsoft Edge Add-ons**, and **Firefox Add-ons (AMO)**.  
> Written around one clear single purpose (*blocking ads, popups, redirects, and web clutter locally*) with zero keyword stuffing and full policy transparency.

---

## 1. Core Metadata (All Stores)

- **Extension Name (matches `manifest.json`):** `AdShinobi: Stealth Ad & Popup Blocker`
- **Short Name:** `AdShinobi`
- **Short Summary (121 / 132 chars):**
  `Block ads, popunders, redirect traps & trackers locally with 97,193 MV3 rules and an optional AI slop filter. Zero data.`
- **Homepage URL:** `https://hashirsajid58200p.github.io/adShinobi/`
- **Support URL:** `https://github.com/hashirsajid58200p/adShinobi/issues`
- **Contribution / Support URL (AMO optional field):** `https://www.patreon.com/c/HashirSajid`
- **Privacy Policy URL:** `https://hashirsajid58200p.github.io/adShinobi/privacy`
- **License:** `GNU General Public License v3.0 (GPL-3.0)`

---

## 2. Permission Justifications & Data Disclosures

| Permission | Justification for Store Reviewers |
| :--- | :--- |
| `declarativeNetRequest` | Blocks ad, tracker, popunder, and annoyance network requests natively using 5 bundled static MV3 rulesets (97,193 rules). |
| `scripting` | Registers MAIN-world popup/scriptlet guards strictly on enabled sites (`excludeMatches` for allowlisted sites) and injects per-domain `USER`-origin cosmetic CSS. |
| `alarms` | Automatically resumes protection when a timed pause expires without fragile service-worker timers. |
| `storage` | Stores user preferences, allowlists, custom blocklists, and aggregate 7-day numeric counters locally on the user's device. |
| `activeTab` | Reads the active tab's title, hostname, and icon when the user opens the popup so they can view live counts or toggle protection for the current site. |
| `http://*/*` & `https://*/*` | Applies cosmetic ad hiding, popunder/redirect protection, and user-selected feed rules locally on webpages the user visits. |

- **Collects user data?** **No** (`data_collection_permissions.required: ["none"]` in Firefox manifest)
- **Remote code execution?** **No** — 100% of scripts and filter rules are compiled and bundled at build time.

---

## 3. Build & Packaging Notes

- **Chrome / Edge package:** `npm run zip` → `.output/adshinobi-2.0.0-chrome.zip`
- **Firefox package & source archive:** `npm run zip:firefox` → `.output/adshinobi-2.0.0-firefox.zip` + `.output/adshinobi-2.0.0-sources.zip`
- **Firefox Gecko ID:** Preserved from v1.0.x (`webbroom@hashirsajid58200p.github.io`) in `wxt.config.ts` so existing AMO users upgrade without losing settings.

See [`docs/store/STORE_LISTING.md`](./docs/store/STORE_LISTING.md) for the full store description, `1280×800` screenshots list, and Search Console / Bing indexing checklist.
