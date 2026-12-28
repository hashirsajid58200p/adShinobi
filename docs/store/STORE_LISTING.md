# AdShinobi Store Listing & Search Console Guide

> Primary Chrome Web Store submission sheet: [`../../CHROMEWEBSTORE.md`](../../CHROMEWEBSTORE.md).

## Store Metadata (Chrome Web Store, Edge Add-ons, Firefox Add-ons)

- **Title (37 / 75 chars):** `AdShinobi: Stealth Ad & Popup Blocker`
- **Short name (9 / 12 chars):** `AdShinobi`
- **Short Summary (117 / 132 chars):**
  `Block ads, popups, redirects & trackers across every site with optional AI slop filtering. 100% local, zero tracking.`
- **Category:** Privacy & Security
- **License:** GNU General Public License v3.0 (GPL-3.0)
- **Privacy Policy URL:** `https://adshinobi.xyz/privacy`
- **Homepage URL:** `https://adshinobi.xyz`
- **Support URL:** `https://github.com/hashirsajid58200p/adShinobi/issues`
- **Support Email:** `support@adshinobi.xyz`

---

## 1280×800 Store Screenshots & Promo Tiles

All assets in `docs/store/screenshots/` are captured directly from the live AdShinobi v2.0.0 build:

1. `docs/store/screenshots/01-overview-1280x800.png` — Main zero-scroll popup alongside local Analytics
2. `docs/store/screenshots/02-before-after-1280x800.png` — Real Chrome Before / After ad-blocking proof (Speedtest.net)
3. `docs/store/screenshots/03-popups-shield-1280x800.png` — Ads & Popups Settings and allowlist controls
4. `docs/store/screenshots/04-platforms-1280x800.png` — 17-platform feed cleaner grid
5. `docs/store/screenshots/05-ai-slop-1280x800.png` — Optional AI Post Filter (off by default) & Filter Test tool
6. `docs/store/screenshots/promo-small-440x280.png` — Chrome Web Store small promotional tile (`440×280`)
7. `docs/store/screenshots/promo-marquee-1400x560.png` — Chrome Web Store marquee promotional tile (`1400×560`)

---

## Search Engine Indexing Checklist (Owner Sign-In Required)

Run these steps for `https://adshinobi.xyz`:

### Google Search Console
1. Sign in at `https://search.google.com/search-console`
2. Add property: Domain `adshinobi.xyz` (or URL prefix `https://adshinobi.xyz/`)
3. Verify ownership via DNS TXT record in Cloudflare
4. Submit sitemap: `https://adshinobi.xyz/sitemap.xml`
5. Request indexing for `/`, `/download`, `/features`, `/privacy`, `/faq`, and the guides under `/blog/`

### Bing Webmaster Tools
1. Sign in at `https://www.bing.com/webmasters`
2. Import verified site from Google Search Console
3. Submit sitemap: `https://adshinobi.xyz/sitemap.xml`
4. Confirm `https://adshinobi.xyz/robots.txt` returns HTTP 200
