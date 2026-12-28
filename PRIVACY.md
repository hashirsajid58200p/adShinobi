# Privacy Policy — AdShinobi

**Effective Date:** December 28, 2026  
**Extension:** AdShinobi: Stealth Ad & Popup Blocker  
**Developer:** Hashir Sajid  
**Website:** https://adshinobi.xyz  
**Support Email:** support@adshinobi.xyz  
**Source Code:** https://github.com/hashirsajid58200p/adShinobi

---

## Summary

**AdShinobi collects zero user data.** Everything runs 100% locally inside your browser. There are no remote analytics, no telemetry, no remote filter or code downloads, no AdShinobi accounts, and no external AdShinobi servers.

---

## 1. Data We Do Not Collect

AdShinobi does **not** collect, transmit to developer servers, store remotely, sell, or share any of the following:

- Browsing history or visited URLs
- Search queries or webpage content
- Personal information, IP addresses, or device identifiers
- Usage analytics, crash reports, or telemetry events
- Cookies, authentication tokens, or form inputs

---

## 2. Local Storage & Optional Browser Account Sync

AdShinobi stores your preferences and private local blocking statistics on your device using your browser's `storage.local` API:

- Enabled/disabled switches for ad blocking, popup/redirect protection, 17 platform filters, and optional AI post filtering
- Your custom allowlisted sites, trusted popup sites, and blocked domain, channel, or keyword lists
- Local 30-day blocking analytics (daily numeric category counts and local top-cleaned hostnames shown in **Settings → Analytics**, capped at 200 recent domains and never transmitted anywhere)

**Optional Browser Account Sync (off by default):** If you explicitly turn on **Sync Across Devices** in **Settings → Sync & Backup**, AdShinobi saves your preferences (settings only — never blocking history or stats) to your browser's built-in `storage.sync` area so your signed-in Chrome, Edge, or Firefox browser profile can sync them across your own devices. No AdShinobi server is ever involved.

You can export, inspect, reset your local blocking history, or disable sync anytime from **AdShinobi Settings → Sync & Backup**. Uninstalling the extension removes all local storage automatically.

---

## 3. Private / Incognito Browsing

When you grant AdShinobi permission to run in Private / Incognito windows:

- **Off by default:** Private-window stats tracking is disabled by default (`trackIncognitoStats: false`). Ads, trackers, and popups are still blocked normally without recording any counts or hostnames.
- If you explicitly opt in to Private-window stats inside **Settings → Analytics**, per-tab counts stay strictly in temporary memory and are cleared automatically when the private tab closes.

---

## 4. Permissions Explained

AdShinobi requests only the minimum permissions required to block ads, stop click-hijacks, and clean feeds locally:

| Permission | Purpose |
| :--- | :--- |
| `declarativeNetRequest` | Blocks ad, tracker, popunder, badware, and redirect network requests natively using 7 bundled static rulesets (126,951 compiled rules) plus dynamic per-site allowlist rules. |
| `scripting` | Registers bundled MAIN-world popup/scriptlet guards only for enabled sites (`excludeMatches` for allowlisted sites) and injects per-domain `USER`-origin cosmetic CSS. |
| `alarms` | Automatically resumes protection when a timed site or global pause (default 15 minutes) ends. |
| `storage` | Saves your local preferences, allowlists, and private blocking analytics in `storage.local`, plus optional user-enabled preference sync via your browser's `storage.sync`. |
| `activeTab` | Displays the current website's name, icon, URL, and live page blocked count when you click the toolbar icon. |
| `http://*/*` & `https://*/*` | Applies cosmetic ad hiding, invisible overlay removal, redirect protection, and platform feed cleaning locally on visited pages. |

---

## 5. Third-Party Services & Remote Code

- AdShinobi contains **zero third-party SDKs, trackers, or external API calls**.
- 100% of JavaScript, cosmetic CSS maps, and filter rules are compiled and packaged directly inside the extension bundle; no remote code is ever downloaded or executed.
- Optional support and social links inside the extension (adshinobi.xyz, Patreon, X, Discord, GitHub, and "Report Issue") simply open those pages in a new tab when you click them.

---

## 6. Contact

If you have questions about privacy or security, email **support@adshinobi.xyz** or open an issue at:  
https://github.com/hashirsajid58200p/adShinobi/issues
