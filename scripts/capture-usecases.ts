import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = resolve(process.cwd());
const EXT_PATH = resolve(ROOT, '.output', 'chrome-mv3');
const OUT_DIR = resolve(ROOT, 'website', 'public', 'images', 'usecases');

const STREAM_PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>StreamKite — Episode 4 (Demo Page)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0c0d10; color: #f4f4f5; font-family: system-ui, -apple-system, sans-serif; padding: 24px; }
  .bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px solid #22242c; }
  .brand { font-weight: 700; font-size: 16px; }
  .badge { font-size: 12px; color: #a1a1aa; background: #181a20; padding: 4px 10px; border-radius: 6px; }
  .stage { position: relative; max-width: 960px; margin: 0 auto; }
  .player { position: relative; height: 420px; border-radius: 12px; background: linear-gradient(160deg, #161b24, #0d1016); border: 1px solid #262936; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; overflow: hidden; }
  .play-btn { background: #22c55e; color: #052e16; border: 0; border-radius: 999px; padding: 14px 28px; font-weight: 700; font-size: 16px; cursor: pointer; }
  .status { font-size: 14px; color: #a1a1aa; }
  .status.playing { color: #4ade80; font-weight: 600; }
  .invisible-trap { position: fixed; inset: 0; z-index: 9999; background: transparent; opacity: 0; cursor: pointer; }
  .popup-warning { position: absolute; right: 16px; top: 16px; width: 290px; background: #261215; border: 1px solid #ef4444; border-radius: 10px; padding: 14px; color: #fecaca; font-size: 13px; display: none; z-index: 20; box-shadow: 0 18px 40px rgba(0,0,0,0.65); }
  .popup-warning strong { display: block; color: #f87171; margin-bottom: 4px; font-size: 14px; }
  .ad-banner { margin-top: 16px; height: 90px; border-radius: 10px; background: #291616; border: 1px dashed #ef4444; display: flex; align-items: center; justify-content: center; color: #fca5a5; font-weight: 600; }
</style>
</head>
<body>
  <div class="bar">
    <div class="brand">StreamKite Demo Player</div>
    <div class="badge" id="tab-counter">New ad tabs opened: 0</div>
  </div>
  <div class="stage">
    <div class="player">
      <video muted playsinline style="position:absolute; inset:0; width:100%; height:100%; opacity:0.08; pointer-events:none;"></video>
      <div style="font-size: 20px; font-weight: 600; position:relative; z-index:2;">Documentary: Ocean Floor Mapping (42:18)</div>
      <button class="play-btn" id="play-btn" type="button" style="position:relative; z-index:2;">Play video</button>
      <div class="status" id="player-status" style="position:relative; z-index:2;">Click Play to start</div>
      <div class="popup-warning" id="popup-alert">
        <strong>Popunder tab opened!</strong>
        Your click was hijacked by an invisible overlay to <code>betwin-offer.popads.net</code>. Video stayed paused.
      </div>
    </div>
    <div id="div-gpt-ad-stream-1" class="ad-banner">SPONSORED AD BANNER — WIN PRIZES NOW</div>
  </div>
  <div id="click-trap-overlay" class="invisible-trap"></div>
  <script>
    let opened = 0;
    const counter = document.getElementById('tab-counter');
    const status = document.getElementById('player-status');
    const alertBox = document.getElementById('popup-alert');
    document.getElementById('click-trap-overlay').addEventListener('click', () => {
      const w = window.open('https://popads.net/clickunder?slot=player', '_blank');
      if (w) {
        opened++;
        counter.textContent = 'New ad tabs opened: ' + opened;
        alertBox.style.display = 'block';
        status.textContent = 'Hijacked — video did not start';
        try { w.close(); } catch {}
      }
    });
    document.getElementById('play-btn').addEventListener('click', () => {
      status.textContent = 'Playing cleanly (00:04 / 42:18) — 0 surprise tabs';
      status.classList.add('playing');
    });
  </script>
</body>
</html>`;

const FEED_PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Feed Cleanup Demo — Shorts & Optional AI Slop</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0c0d10; color: #f4f4f5; font-family: system-ui, -apple-system, sans-serif; padding: 24px; }
  .wrap { max-width: 820px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  h1 { font-size: 18px; color: #a1a1aa; font-weight: 600; }
  .card, ytd-rich-item-renderer, ytd-reel-shelf-renderer { background: #14161c; border: 1px solid #242834; border-radius: 12px; padding: 16px; display: block; }
  .tag { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 4px; margin-bottom: 8px; text-transform: uppercase; }
  .tag-red { background: rgba(239,68,68,0.16); color: #f87171; }
  .tag-green { background: rgba(34,197,94,0.16); color: #4ade80; }
  .shorts-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; }
  .short-tile { height: 110px; border-radius: 8px; background: #1f1b24; border: 1px solid #352c40; display: flex; align-items: flex-end; padding: 8px; font-size: 12px; color: #d4d4d8; }
  h2, a#video-title { font-size: 16px; font-weight: 700; color: #f4f4f5; text-decoration: none; display: block; margin-bottom: 6px; }
  p { font-size: 14px; line-height: 1.5; color: #d4d4d8; white-space: pre-line; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>Home Feed Demo (Shorts + Optional AI Slop Filter)</h1>

    <ytd-reel-shelf-renderer is-shorts="" id="shorts-shelf">
      <span class="tag tag-red">Shorts Shelf</span>
      <h2>Shorts</h2>
      <div class="shorts-row">
        <div class="short-tile">WAIT FOR THE END 😱 #shorts</div>
        <div class="short-tile">3 Hacks Nobody Tells You #shorts</div>
        <div class="short-tile">POV: You Clicked Again #shorts</div>
      </div>
    </ytd-reel-shelf-renderer>

    <ytd-rich-item-renderer id="slop-post">
      <span class="tag tag-red">Clickbait / AI Hype</span>
      <a id="video-title" href="/watch?v=slop1">YOU WON'T BELIEVE THIS INSANE AI TRICK THAT WILL 10X YOUR LIFE OVERNIGHT!!! 😱🔥</a>
      <ytd-channel-name><a href="/@aihustle" style="color:#a1a1aa;font-size:13px;text-decoration:none;">AI Hustle Daily</a></ytd-channel-name>
    </ytd-rich-item-renderer>

    <ytd-rich-item-renderer id="human-post">
      <span class="tag tag-green">Real Video</span>
      <a id="video-title" href="/watch?v=real1">How we cut Postgres p99 query latency from 920 ms to 14 ms</a>
      <ytd-channel-name><a href="/@systemscraft" style="color:#a1a1aa;font-size:13px;text-decoration:none;">Systems Craft</a></ytd-channel-name>
    </ytd-rich-item-renderer>
  </div>
</body>
</html>`;

const DOWNLOAD_PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>FileMirror Demo — Fake Download Buttons vs Real File</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0c0d10; color: #f4f4f5; font-family: system-ui, -apple-system, sans-serif; padding: 24px; }
  .wrap { max-width: 820px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
  .fake-dl { background: #1c1917; border: 2px solid #22c55e; border-radius: 12px; padding: 18px; display: flex; align-items: center; justify-content: space-between; }
  .fake-btn { background: #16a34a; color: #fff; font-weight: 800; font-size: 18px; padding: 12px 24px; border-radius: 8px; text-decoration: none; }
  .ad-label { font-size: 11px; color: #f87171; text-transform: uppercase; letter-spacing: 0.08em; }
  .real-card { background: #14161c; border: 1px solid #272b36; border-radius: 12px; padding: 20px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .real-btn { background: #22c55e; color: #052e16; font-weight: 700; font-size: 15px; padding: 11px 20px; border-radius: 8px; border: 0; cursor: pointer; }
  .meta { font-size: 13px; color: #a1a1aa; margin-top: 4px; }
  .result { font-size: 13px; color: #4ade80; margin-top: 8px; font-weight: 600; }
</style>
</head>
<body>
  <div class="wrap">
    <h1 style="font-size: 18px; color: #a1a1aa;">Free Software Mirror (Demo Page)</h1>

    <!-- Fake ad-network download unit 1 -->
    <div id="div-gpt-ad-fake-dl-top" class="fake-dl">
      <div>
        <div class="ad-label">Ad · Sponsored Download Manager</div>
        <div style="font-size: 16px; font-weight: 700; margin-top: 4px;">FAST HIGH-SPEED DOWNLOAD READY</div>
        <div class="meta">Requires FastDownloader_Setup.exe</div>
      </div>
      <a class="fake-btn" href="https://doubleclick.net/fake-setup" target="_blank">DOWNLOAD NOW ⬇</a>
    </div>

    <!-- Real file card -->
    <div class="real-card">
      <div>
        <div style="font-size: 17px; font-weight: 700;">open-pdf-reader-2.4.1-win64.zip</div>
        <div class="meta">Size: 18.4 MB · SHA-256 verified · Direct mirror</div>
        <div class="result" id="dl-result"></div>
      </div>
      <button type="button" class="real-btn" id="real-dl-btn">Download ZIP (18.4 MB)</button>
    </div>

    <!-- Fake ad-network download unit 2 -->
    <ins class="adsbygoogle fake-dl" style="display:flex;">
      <div>
        <div class="ad-label">Ad · Driver Updater Bundle</div>
        <div style="font-size: 15px; font-weight: 700; margin-top: 4px;">START DOWNLOAD IMMEDIATELY</div>
      </div>
      <a class="fake-btn" href="https://googlesyndication.com/fake-dl" target="_blank">GET FILE FREE ⬇</a>
    </ins>
  </div>
  <script>
    document.getElementById('real-dl-btn').addEventListener('click', () => {
      document.getElementById('dl-result').textContent = 'Real file download started — 0 fake ads, 0 popups.';
    });
  </script>
</body>
</html>`;

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });

  const server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url?.startsWith('/stream')) res.end(STREAM_PAGE_HTML);
    else if (req.url?.startsWith('/feed')) res.end(FEED_PAGE_HTML);
    else res.end(DOWNLOAD_PAGE_HTML);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind server');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  // 1. BEFORE screenshots (NO extension)
  {
    const browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: { width: 1080, height: 680 } });

    // Use Case 1 Before
    const p1 = await ctx.newPage();
    await p1.goto(`${baseUrl}/stream`, { waitUntil: 'domcontentloaded' });
    await p1.mouse.click(540, 300); // hits invisible overlay -> opens popunder
    await p1.waitForTimeout(400);
    await p1.screenshot({ path: join(OUT_DIR, 'usecase-1-before.png') });
    await p1.close();

    // Use Case 2 Before
    const p2 = await ctx.newPage();
    await p2.goto(`${baseUrl}/feed`, { waitUntil: 'domcontentloaded' });
    await p2.waitForTimeout(300);
    await p2.screenshot({ path: join(OUT_DIR, 'usecase-2-before.png') });
    await p2.close();

    // Use Case 3 Before
    const p3 = await ctx.newPage();
    await p3.goto(`${baseUrl}/download`, { waitUntil: 'domcontentloaded' });
    await p3.waitForTimeout(300);
    await p3.screenshot({ path: join(OUT_DIR, 'usecase-3-before.png') });
    await p3.close();

    await browser.close();
  }

  // 2. AFTER screenshots (WITH AdShinobi v2.0.0 loaded)
  const dir = mkdtempSync(join(tmpdir(), 'adshinobi-uc-'));
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: false,
    viewport: { width: 1080, height: 680 },
    args: [
      '--headless=new',
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
      '--no-sandbox',
    ],
  });

  // Route realistic demo hostnames so YouTube/Reddit adapters & universal shield engage naturally
  await ctx.route('**/*', async (route) => {
    const u = route.request().url();
    if (u === 'https://streamkite.example/watch') {
      await route.fulfill({ status: 200, contentType: 'text/html', body: STREAM_PAGE_HTML });
    } else if (u === 'https://www.youtube.com/feed-demo') {
      await route.fulfill({ status: 200, contentType: 'text/html', body: FEED_PAGE_HTML });
    } else if (u === 'https://filemirror.example/get') {
      await route.fulfill({ status: 200, contentType: 'text/html', body: DOWNLOAD_PAGE_HTML });
    } else {
      await route.continue();
    }
  });

  try {
    let [sw] = ctx.serviceWorkers();
    if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
    await new Promise((r) => setTimeout(r, 1500));

    // Use Case 1 After (default install)
    const p1 = await ctx.newPage();
    await p1.goto('https://streamkite.example/watch', { waitUntil: 'domcontentloaded' });
    await p1.waitForTimeout(800);
    await p1.click('#play-btn');
    await p1.waitForTimeout(500);
    const uc1 = await p1.evaluate(() => ({
      status: document.getElementById('player-status')?.textContent,
      adBannerHidden: getComputedStyle(document.getElementById('div-gpt-ad-stream-1')!).display === 'none',
      tabCounter: document.getElementById('tab-counter')?.textContent,
    }));
    await p1.screenshot({ path: join(OUT_DIR, 'usecase-1-after.png') });
    await p1.close();

    // Use Case 2 After (turn opt-in AI Slop ON to demonstrate feed + AI slop collapse)
    await sw.evaluate(async () => {
      const { adshinobi_settings: s } = await chrome.storage.local.get('adshinobi_settings');
      s.aiSlop.enabled = true;
      await chrome.storage.local.set({ adshinobi_settings: s });
    });
    await new Promise((r) => setTimeout(r, 500));
    const p2 = await ctx.newPage();
    await p2.goto('https://www.youtube.com/feed-demo', { waitUntil: 'domcontentloaded' });
    await p2.waitForTimeout(900);
    const uc2 = await p2.evaluate(() => ({
      shortsHidden: getComputedStyle(document.getElementById('shorts-shelf')!).display === 'none',
      slopHidden: getComputedStyle(document.getElementById('slop-post')!).display === 'none',
      humanVisible: getComputedStyle(document.getElementById('human-post')!).display !== 'none',
      hasStub: Boolean(document.querySelector('[data-adshinobi-ui="stub"]')),
    }));
    await p2.screenshot({ path: join(OUT_DIR, 'usecase-2-after.png') });
    await p2.close();

    // Restore AI Slop OFF (default)
    await sw.evaluate(async () => {
      const { adshinobi_settings: s } = await chrome.storage.local.get('adshinobi_settings');
      s.aiSlop.enabled = false;
      await chrome.storage.local.set({ adshinobi_settings: s });
    });

    // Use Case 3 After (fake download ad slots hidden, real download button works on 1st click)
    const p3 = await ctx.newPage();
    await p3.goto('https://filemirror.example/get', { waitUntil: 'domcontentloaded' });
    await p3.waitForTimeout(800);
    await p3.click('#real-dl-btn');
    await p3.waitForTimeout(400);
    const uc3 = await p3.evaluate(() => ({
      fake1Hidden: getComputedStyle(document.getElementById('div-gpt-ad-fake-dl-top')!).display === 'none',
      fake2Hidden: getComputedStyle(document.querySelector('ins.adsbygoogle')!).display === 'none',
      realDlResult: document.getElementById('dl-result')?.textContent,
    }));
    await p3.screenshot({ path: join(OUT_DIR, 'usecase-3-after.png') });
    await p3.close();

    console.log(JSON.stringify({ uc1, uc2, uc3 }, null, 2));
  } finally {
    await ctx.close();
    rmSync(dir, { recursive: true, force: true });
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
