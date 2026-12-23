# Fast Rules-Only Release Path (Chrome Web Store Skip Review)

Verified against Chrome Web Store documentation (`developer.chrome.com/docs/webstore/skip-review`) on **2026-12-23**.

## Chrome Skip-Review Eligibility Rules

Chrome Web Store can expedite / skip manual review when an update meets **all** of these criteria:

1. `declarativeNetRequest` is a required permission in `manifest.json`.
2. **Only files listed in `declarative_net_request.rule_resources` change** (plus `manifest.json`'s `version` bump).
3. Modified ruleset files contain **strictly ASCII characters** and **zero `<` characters**.
4. Added, updated, or removed rules use **only Chrome safe actions**: `block`, `allow`, `allowAllRequests`, `upgradeScheme`.
5. **No rulesets are added or removed** in `manifest.json`'s `rule_resources`.
6. Every other file in the extension zip (JS bundles, HTML, CSS, icons, cosmetic CSS maps, scriptlets, and `/noop/` redirect stand-ins) is **byte-identical** to the published release zip.

## What Uses Skip Review vs Normal Review

| Change Type | Rulesets / Files | Store Review Path |
| :--- | :--- | :--- |
| Weekly network filter list refresh | `easylist`, `easyprivacy`, `ublock_core`, `badware_urlhaus`, `popunder_redirects`, `annoyances_streaming` | **Rules-only fast path (Skip Review)** |
| Script redirect updates (`$redirect=`) | `ad_redirects` (`rules/ad-redirects.json`) + `public/noop/*` | **Normal store review** |
| Cosmetic CSS, scriptlets, popup/options UI, JS code | `public/cosmetics/*`, `src/*` | **Normal store review** |

## Commands

Build a rules-only zip from a published baseline zip and verify byte-identity:

```bash
npm run filters:refresh
npm run filters:validate
npm run release:rules-only -- --baseline .output/adshinobi-2.0.0-chrome.zip --version 2.0.1 --out .output/adshinobi-2.0.1-chrome-rules-only.zip
```

Verify any two release zips independently (also runs in `.github/workflows/rules-only-release.yml`):

```bash
npm run verify:rules-only -- <baseline.zip> <candidate.zip>
```
