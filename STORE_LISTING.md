# AdShinobi v2.0.0 — Store Publishing & Launch Kit

> For Chrome Web Store copy-paste fields, permissions justifications, and data disclosure answers, see [`CHROMEWEBSTORE.md`](./CHROMEWEBSTORE.md).  
> Detailed multi-store notes live in [`docs/store/STORE_LISTING.md`](./docs/store/STORE_LISTING.md).

---

## 1. Core Metadata (Chrome, Edge, Firefox)

- **Extension Name (matches `manifest.json`):** `AdShinobi: Stealth Ad & Popup Blocker`
- **Short Name:** `AdShinobi`
- **Short Summary (117 / 132 chars):**
  `Block ads, popups, redirects & trackers across every site with optional AI slop filtering. 100% local, zero tracking.`
- **Homepage URL:** `https://adshinobi.xyz`
- **Privacy Policy URL:** `https://adshinobi.xyz/privacy`
- **Support URL:** `https://github.com/hashirsajid58200p/adShinobi/issues`
- **Support Email:** `support@adshinobi.xyz`
- **Contribution / Support URL (AMO optional field):** `https://www.patreon.com/HashirSajid/posts/tip-adshinobi-179518135`
- **License:** `GNU General Public License v3.0 (GPL-3.0)`

---

## 2. Permission Justifications & Data Disclosures

| Permission | Justification for Store Reviewers |
| :--- | :--- |
| `declarativeNetRequest` | Blocks ad, tracker, popunder, badware, and redirect network requests locally using 7 bundled static rulesets (126,951 rules) plus dynamic per-site allowlist rules. |
| `scripting` | Registers bundled MAIN-world popup/redirect guards and domain-specific scriptlets strictly on enabled sites (`excludeMatches` for allowlisted sites) and injects per-domain cosmetic CSS. |
| `alarms` | Automatically resumes protection when a timed pause (default 15 minutes) expires. |
| `storage` | Stores user preferences, allowlists, custom blocklists, and private local blocking analytics in `storage.local` (plus optional user-enabled preference sync via the browser's `storage.sync`). |
| `activeTab` | Reads the active tab's title, hostname, and icon only when the user opens the popup so they can view live counts or toggle protection for the current site. |
| `http://*/*` & `https://*/*` | Applies cosmetic ad hiding, popunder/redirect protection, and user-selected feed rules locally on webpages the user visits. |

- **Collects user data?** **No** (`data_collection_permissions.required: ["none"]` in Firefox manifest)
- **Remote code execution?** **No** — 100% of scripts and filter rules are compiled and bundled at build time.

---

## 3. Build & Packaging Notes

- **Chrome / Edge package:** `npm run zip` → `.output/adshinobi-2.0.0-chrome.zip`
- **Firefox package & source archive:** `npm run zip:firefox` → `.output/adshinobi-2.0.0-firefox.zip` + `.output/adshinobi-2.0.0-sources.zip`
- **Firefox Gecko ID:** `adshinobi@adshinobi.xyz` in `wxt.config.ts`.
