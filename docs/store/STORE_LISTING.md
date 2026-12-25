# AdShinobi Store Listing & Search Console Guide

> Primary Chrome Web Store submission sheet: [`../../CHROMEWEBSTORE.md`](../../CHROMEWEBSTORE.md).

## Store Metadata (Chrome Web Store, Edge Add-ons, Firefox Add-ons)

- **Title (37 / 75 chars):** `AdShinobi: Stealth Ad & Popup Blocker`
- **Short name (9 / 12 chars):** `AdShinobi`
- **Short Summary (117 / 132 chars):**
  `Block ads, popups, redirects & trackers across every site with optional AI slop filtering. 100% local, zero tracking.`
- **Category:** Privacy & Security
- **License:** GNU General Public License v3.0 (GPL-3.0)
- **Privacy Policy URL:** `https://adshinobi.pages.dev/privacy`
- **Homepage URL:** `https://adshinobi.pages.dev`
- **Support URL:** `https://github.com/hashirsajid58200p/adShinobi/issues`

---

## 1280×800 Store Screenshots & Promo Tile

All assets in `docs/store/screenshots/` are captured from the live AdShinobi v2.0.0 build:

1. `docs/store/screenshots/01-overview-1280x800.png` — Main zero-scroll popup & Ads/Popups Settings
2. `docs/store/screenshots/02-before-after-1280x800.png` — Real Chrome Before / After ad-blocking proof (Speedtest.net)
3. `docs/store/screenshots/03-popups-shield-1280x800.png` — Universal AdBlocker & Anti-Redirect Shield controls
4. `docs/store/screenshots/04-platforms-1280x800.png` — 17-platform feed cleaner grid
5. `docs/store/screenshots/05-ai-slop-1280x800.png` — Optional AI Slop filter (off by default) & Slop Tester sandbox
6. `docs/store/screenshots/promo-small-440x280.png` — Chrome Web Store small promotional tile (`440×280`)

---

## Search Engine Indexing Checklist (Owner Sign-In Required)

Run these steps for `https://adshinobi.pages.dev` (or after connecting a custom domain):

### Google Search Console
1. Sign in at `https://search.google.com/search-console`
2. Add property: URL prefix `https://adshinobi.pages.dev/`
3. Verify ownership via HTML meta tag (or DNS TXT record if using a custom domain)
4. Submit sitemap: `https://adshinobi.pages.dev/sitemap.xml`
5. Request indexing for `/`, `/download`, `/features`, `/privacy`, `/faq`, and the guides under `/blog/`

### Bing Webmaster Tools
1. Sign in at `https://www.bing.com/webmasters`
2. Import verified site from Google Search Console or verify via `BingSiteAuth.xml`
3. Submit sitemap: `https://adshinobi.pages.dev/sitemap.xml`
4. Confirm `https://adshinobi.pages.dev/robots.txt` returns HTTP 200
