# Real-Site Adblock Wall & DOM Fingerprint Check

Tested on **2026-12-27** in Chromium with AdShinobi `.output/chrome-mv3` loaded (no test-site special-casing).

| Site | Status | Adblock Wall Modal? | Visible Ad Slots | Extension DOM IDs/Attrs | Notes |
| :--- | :--- | :---: | ---: | ---: | :--- |
| Forbes | `HTTP 403` | No | 0 | 0 | Headless bot-WAF or access restriction |
| Business Insider | `HTTP 200` | No | 0 | 0 | Loaded cleanly without adblock wall |
| Newsweek | `HTTP 200` | No | 0 | 0 | Loaded cleanly without adblock wall |
| Wired | `HTTP 200` | No | 0 | 0 | Loaded cleanly without adblock wall |
| Der Spiegel | `HTTP 200` | No | 0 | 0 | No adblock wall (body overflow:hidden — likely cookie/CMP dialog) |
| W3Schools | `HTTP 200` | No | 0 | 0 | Loaded cleanly without adblock wall |
