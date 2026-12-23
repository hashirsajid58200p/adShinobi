# Third-Party Filter Lists & Library Licenses

This extension is licensed under **GPL-3.0-only** ([LICENSE](./LICENSE)). Every bundled filter list and blocking library has been reviewed for GPL-3.0 compatibility and is compiled at build time — zero remote filter lists or executable code are downloaded at runtime.

| Component | Source / Maintainer | License | Usage | GPL-3.0 Compatible |
| :--- | :--- | :--- | :--- | :---: |
| **EasyList** | EasyList Authors (https://easylist.to/) | Dual-licensed **GPL-3.0+** / CC BY-SA 3.0 | Compiled at build time into MV3 DNR network rules and per-domain cosmetic CSS | Yes |
| **EasyPrivacy** | EasyList Authors (https://easylist.to/) | Dual-licensed **GPL-3.0+** / CC BY-SA 3.0 | Compiled at build time into MV3 DNR tracker rules | Yes |
| **uBlock Filters (`uAssets`)** | uBlock Origin Contributors (https://github.com/uBlockOrigin/uAssets) | **GPL-3.0-only** | Compiled at build time into MV3 DNR rules (`filters.txt`, `privacy.txt`, `unbreak.txt`, `badware.txt`, `quick-fixes.txt`), per-domain cosmetic CSS, and reviewed site-specific scriptlets | Yes |
| **Peter Lowe's Ad and Tracking Server List** | Peter Lowe (https://pgl.yoyo.org/adservers/) | Free to use & redistribute with attribution | Compiled at build time into MV3 DNR network rules | Yes |
| **URLhaus Online Malicious URL Blocklist** | abuse.ch / Curben malware-filter (https://gitlab.com/malware-filter/urlhaus-filter) | **CC0 1.0 Public Domain / MIT** | Compiled at build time into `badware-urlhaus.json` MV3 DNR rules | Yes |
| **`@adguard/tsurlfilter` & `@adguard/dnr-converter`** | AdGuard Software Ltd (https://github.com/AdguardTeam/tsurlfilter) | **GPL-3.0-only** | Build-time devDependencies (`DeclarativeFilterConverter`) compiling filter syntax to MV3 DNR JSON | Yes |
| **`@adguard/scriptlets`** | AdGuard Software Ltd (https://github.com/AdguardTeam/Scriptlets) | **GPL-3.0** | Bundled, reviewed anti-adblock scriptlet library invoked only on sites with matching rules | Yes |

## Attribution Notice

- EasyList & EasyPrivacy: Copyright © The EasyList Authors — https://easylist.to/
- uBlock Filters (`filters.txt`, `privacy.txt`, `unbreak.txt`, `badware.txt`, `quick-fixes.txt`): Copyright © Raymond Hill and uBlock Origin contributors — https://github.com/uBlockOrigin/uAssets
- Peter Lowe's Ad and Tracking Server List: Copyright © Peter Lowe — https://pgl.yoyo.org/adservers/
- URLhaus Online Malicious URL Blocklist: abuse.ch (CC0 1.0) & Curben / malware-filter contributors (MIT) — https://gitlab.com/malware-filter/urlhaus-filter
- AdGuard tsurlfilter & Scriptlets: Copyright © AdGuard Software Ltd — https://github.com/AdguardTeam/
