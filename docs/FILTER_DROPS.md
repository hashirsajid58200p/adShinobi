# Filter Conversion & Drop Report

Generated on **2026-12-27** by `scripts/build-filters.ts` (machine-readable data in [filter-drops.json](benchmarks/filter-drops.json)).

## Compiled MV3 Output Summary

| Static Ruleset | Rules | Regex Rules | Chrome Skip-Review Safe? |
| :--- | ---: | ---: | :--- |
| `easylist` | 55,654 | 0 | Yes (safe actions only, ASCII, no `<`) |
| `easyprivacy` | 56,970 | 0 | Yes (safe actions only, ASCII, no `<`) |
| `ublock_core` (+ Unbreak + Peter Lowe) | 6,745 | 0 | Yes (safe actions only, ASCII, no `<`) |
| `badware_urlhaus` (Badware + URLhaus) | 6,848 | 0 | Yes (safe actions only, ASCII, no `<`) |
| `popunder_redirects` | 179 | 3 | Yes (safe actions only, ASCII, no `<`) |
| `annoyances_streaming` | 37 | 0 | Yes (safe actions only, ASCII, no `<`) |
| `ad_redirects` (harmless stand-ins) | 518 | 5 | No (normal store review) |
| **Total** | **126,951** | **8 / 1,000** | 6 safe + 1 redirect ruleset |

- Per-domain USER cosmetic maps: **6,570** domains
- Reviewed per-domain scriptlet maps: **1,521** domains
- Recovered pure-domain `$popup` rules (runtime popup guard): **2,520** domains
- Rewritten `$redirect-rule=` directives recovered: **0** lines

## Biggest Drop Groups Fixed in Part D

1. **Artificial 45,000-rule cap on EasyList & EasyPrivacy (~23,300 rules previously dropped silently):** Raised to 65,000 per ruleset (well within Chrome's 330,000 global static pool).
2. **Badware `main_frame` blocks dropped (~4,400 rules) + URLhaus added (~2,400 rules):** Moved Badware + URLhaus to dedicated `badware_urlhaus` safe ruleset with `main_frame` blocking enabled (still protecting CMP/auth/checkout domains).
3. **Missing redirect stand-ins (~213 rules dropped) + `$redirect-rule=` (~78 lines dropped):** Bundled 20 harmless stand-in resources in `public/noop/`, rewrote `$redirect-rule=` to `$redirect=`, and isolated all redirect rules in `ad-redirects.json`.
4. **EasyList/uBlock `$popup` rules (~2,797 lines unsupported by DNR):** Extracted 2,520 pure-domain `$popup` rules into `src/generated/popupDomains.ts` for runtime popup blocking without touching normal navigation.
5. **`allowAllRequests` / `upgradeScheme` dropped + uBlock Unbreak missing:** Enabled both Chrome-safe actions and added `uBlock filters – Unbreak` (GPL-3.0).

## Remaining Dropped Lines (With Exact Reasons)

### 1. DNR Converter Errors (Unsupported by MV3 `declarativeNetRequest`)

| Reason | Count |
| :--- | ---: |
| `dnr_unsupported_popup_modifier` | 2,817 |
| `dnr_other_conversion_error` | 430 |
| `dnr_unsupported_regex_syntax` | 247 |
| `dnr_unsupported_redirect_rule_modifier` | 127 |
| `dnr_unsupported_redirect_allowlist` | 52 |
| `dnr_unsupported_option` | 36 |
| `dnr_unsupported_header_regex` | 4 |
| `dnr_unsupported_csp_modifier` | 3 |

### 2. Post-Conversion Sanitizer Drops

| Reason | Count |
| :--- | ---: |
| `main_frame_only_on_ad_list` | 557 |
| `redirect_query_transform_handled_by_url_cleaner` | 199 |
| `protected_cmp_or_auth_domain` | 111 |
| `unsupported_action_modifyHeaders` | 32 |
| `redirect_undefined_resource` | 14 |
| `overbroad_media_redirect` | 5 |

### 3. Cosmetic Extraction Drops

| Reason | Count |
| :--- | ---: |
| `generic_cosmetic_skipped` | 13,690 |
| `extended_or_procedural_css` | 1,298 |
| `negated_only_or_invalid_domain` | 465 |
| `too_many_domains_gt_12` | 101 |
| `css_injection_chars` | 43 |
| `selector_empty_or_too_long` | 22 |
| `protected_domain_cosmetic` | 5 |

### 4. Scriptlet Extraction Drops (Top 20)

| Reason | Count |
| :--- | ---: |
| `scriptlet_domain_count_invalid` | 561 |
| `unreviewed_scriptlet:trusted-suppress-native-method` | 56 |
| `unreviewed_scriptlet:trusted-prevent-dom-bypass` | 49 |
| `unreviewed_scriptlet:no-xhr-if` | 43 |
| `unreviewed_scriptlet:nowebrtc` | 42 |
| `unreviewed_scriptlet:no-fetch-if` | 39 |
| `unreviewed_scriptlet:rmnt` | 39 |
| `unreviewed_scriptlet:ra` | 33 |
| `unreviewed_scriptlet:aost` | 27 |
| `unreviewed_scriptlet:rpnt` | 26 |
| `unreviewed_scriptlet:trusted-replace-argument` | 13 |
| `unreviewed_scriptlet:trusted-replace-xhr-response` | 10 |
| `unreviewed_scriptlet:trusted-edit-inbound-object` | 8 |
| `unreviewed_scriptlet:set-cookie` | 7 |
| `unreviewed_scriptlet:trusted-create-html` | 7 |
| `unreviewed_scriptlet:trusted-rpfr` | 6 |
| `unreviewed_scriptlet:trusted-rpnt` | 6 |
| `unreviewed_scriptlet:trusted-override-element-method` | 6 |
| `unreviewed_scriptlet:json-prune-fetch-response` | 4 |
| `unreviewed_scriptlet:json-edit` | 4 |
