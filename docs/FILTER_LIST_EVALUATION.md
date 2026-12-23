# Filter List Evaluation: Licenses & Chrome MV3 Rule Budget

Evaluated for AdShinobi (GPL-3.0) on **2026-12-23** before adding or changing static rulesets.

## 1. License & Compatibility Matrix (vs GPL-3.0)

| List | Upstream Source | Upstream License | GPL-3.0 Compatible? | Decision |
| :--- | :--- | :--- | :--- | :--- |
| **uBlock filters – Unbreak** | `uBlockOrigin/uAssets/filters/unbreak.txt` | **GPL-3.0** (`uAssets/LICENSE`) | Yes (exact match) | **Added** into `ublock_core` (plus its cosmetic/scriptlet fixes) to reduce breakage from EasyList/EasyPrivacy. |
| **uBlock filters – Badware risks** | `uBlockOrigin/uAssets/filters/badware.txt` | **GPL-3.0** (`uAssets/LICENSE`) | Yes (exact match) | **Promoted** to dedicated `badware_urlhaus` safe ruleset with `main_frame` enabled (previously dropped silently by ad-list `main_frame` filter). |
| **Peter Lowe's Ad and tracking server list** | `pgl.yoyo.org/adservers/` | **Permissive / free-to-use with attribution** (redistributed in GPL-3.0 blockers including uBlock Origin & AdGuard) | Yes (with attribution) | **Kept** in `ublock_core` (3,580 compact domain rules, 0 regex). Attribution recorded in `FILTER_LICENSES.md`. |
| **URLhaus Online Malicious URL Blocklist** | `malware-filter/urlhaus-filter` (uAssets mirror of `abuse.ch/urlhaus`) | **CC0 1.0 Public Domain / MIT** | Yes (public domain / MIT) | **Added** into `badware_urlhaus` (~2,441 active malware host rules, 0 regex). |

## 2. Chrome Manifest V3 Static Rule Budget Check

Verified against Chrome's `declarativeNetRequest` documentation:

- **Guaranteed enabled static rules per extension:** `30,000`
- **Global shared static rule pool (all extensions):** `330,000` (`GUARANTEED_MINIMUM_STATIC_RULES` + `MAX_NUMBER_OF_UNSAFE_DYNAMIC_RULES` / global pool)
- **Max static rulesets in manifest:** `100` (AdShinobi uses **7**)
- **Max enabled static rulesets at once:** `50` (AdShinobi enables **7**)
- **Max static regex rules across enabled rulesets:** `1,000` (AdShinobi uses **8**)
- **Safe dynamic rules limit:** `30,000` (AdShinobi uses up to `999` per-site allowlist `allowAllRequests` rules)

### Why Rulesets Are Split Into 6 Safe + 1 Redirect

Chrome Web Store's **Skip Review** fast-update path applies ONLY when an update changes files listed in `rule_resources` containing strictly safe actions (`block`, `allow`, `allowAllRequests`, `upgradeScheme`), strictly ASCII with no `<` characters, and adds/removes zero rulesets. Separating all `$redirect=` harmless script stand-ins into `ad_redirects` (`rules/ad-redirects.json`) allows weekly list refreshes on the 6 safe rulesets to qualify for fast rules-only releases while keeping script redirects under standard review.
