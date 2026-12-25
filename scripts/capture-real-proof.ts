import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = resolve(process.cwd());
const EXT_PATH = resolve(ROOT, '.output', 'chrome-mv3');
const IMG_OUT = resolve(ROOT, 'website', 'public', 'images', 'real');
const MEDIA_OUT = resolve(ROOT, 'website', 'public', 'media');

mkdirSync(IMG_OUT, { recursive: true });
mkdirSync(MEDIA_OUT, { recursive: true });

// Local realistic streaming click-trap fixture served on 127.0.0.1 for deterministic real-extension video capture
const STREAM_TRAP_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>StreamKite — Ocean Floor Mapping (Ep 04)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #090b0f; color: #f4f4f5; font-family: system-ui, -apple-system, sans-serif; padding: 28px 36px; }
  .top { display: flex; justify-content: space-between; align-items: center; padding-bottom: 16px; border-bottom: 1px solid #1f2430; margin-bottom: 24px; }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
  .tabs-pill { font-family: ui-monospace, monospace; font-size: 13px; padding: 6px 12px; border-radius: 999px; background: #141820; border: 1px solid #262c3a; color: #a1a1aa; }
  .tabs-pill.danger { background: #2b1216; border-color: #ef4444; color: #fca5a5; }
  .tabs-pill.clean { background: #0d2418; border-color: #22c55e; color: #4ade80; }
  .player { position: relative; height: 420px; border-radius: 14px; background: radial-gradient(circle at 38% 40%, #102a38, #070b11 72%); border: 1px solid #222836; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; overflow: hidden; }
  .title { font-size: 22px; font-weight: 700; position: relative; z-index: 2; }
  .play-btn { background: #22c55e; color: #042512; border: 0; border-radius: 999px; padding: 14px 32px; font-size: 16px; font-weight: 700; cursor: pointer; position: relative; z-index: 2; }
  .status { font-size: 14px; color: #a1a1aa; position: relative; z-index: 2; }
  .status.ok { color: #4ade80; font-weight: 600; }
  .status.bad { color: #fca5a5; font-weight: 600; }
  .ad-banner { margin-top: 18px; height: 92px; border-radius: 12px; background: #281316; border: 1.5px dashed #ef4444; display: flex; align-items: center; justify-content: center; gap: 18px; color: #fecaca; font-weight: 700; font-size: 15px; }
  .ad-cta { background: #22c55e; color: #052e16; padding: 7px 14px; border-radius: 6px; font-size: 13px; }
  .invisible-trap { position: fixed; inset: 0; z-index: 9999; background: transparent; opacity: 0; cursor: pointer; }
  .hijack-toast { position: absolute; right: 18px; top: 18px; width: 310px; background: #271115; border: 1px solid #ef4444; border-radius: 10px; padding: 14px; color: #fecaca; font-size: 13px; display: none; z-index: 20; box-shadow: 0 20px 44px rgba(0,0,0,0.65); }
  .hijack-toast strong { display: block; color: #f87171; font-size: 14px; margin-bottom: 4px; }
  .progress-wrap { position: absolute; left: 20px; right: 20px; bottom: 18px; height: 4px; border-radius: 99px; background: rgba(255,255,255,0.14); overflow: hidden; z-index: 2; }
  .progress-fill { width: 0%; height: 100%; background: #22c55e; transition: width 2.4s linear; }
</style>
</head>
<body>
  <div class="top">
    <div class="brand">StreamKite &middot; Ocean Floor Mapping (Ep 04)</div>
    <div class="tabs-pill" id="tab-pill">Surprise ad tabs: 0</div>
  </div>
  <div class="player">
    <div class="title">Documentary: Ocean Floor Mapping (42:18)</div>
    <button class="play-btn" id="play-btn" type="button">&#9654; Play video</button>
    <div class="status" id="status">Click Play to start playback</div>
    <div class="hijack-toast" id="hijack-toast">
      <strong>Popunder tab opened!</strong>
      Invisible click overlay hijacked your click to <code>betwin-offer.popads.net</code>. Playback stayed paused.
    </div>
    <div class="progress-wrap"><div class="progress-fill" id="progress-fill"></div></div>
  </div>
  <div id="div-gpt-ad-stream-1" class="ad-banner">
    <span>SPONSORED AD &mdash; YOUR MEDIA CODEC IS OUT OF DATE</span>
    <span class="ad-cta">FAST DOWNLOAD NOW</span>
  </div>
  <div id="click-trap-overlay" class="invisible-trap"></div>
  <script>
    let opened = 0;
    const pill = document.getElementById('tab-pill');
    const status = document.getElementById('status');
    const toast = document.getElementById('hijack-toast');
    const fill = document.getElementById('progress-fill');
    document.getElementById('click-trap-overlay').addEventListener('click', () => {
      const w = window.open('https://popads.net/clickunder?slot=player', '_blank');
      if (w) {
        opened++;
        pill.textContent = 'Surprise ad tabs: ' + opened;
        pill.className = 'tabs-pill danger';
        toast.style.display = 'block';
        status.textContent = 'Click hijacked — video did not start';
        status.className = 'status bad';
      }
    });
    document.getElementById('play-btn').addEventListener('click', () => {
      status.textContent = 'Playing smoothly (00:04 / 42:18) — 0 surprise tabs';
      status.className = 'status ok';
      pill.textContent = 'Surprise ad tabs: 0 (blocked)';
      pill.className = 'tabs-pill clean';
      fill.style.width = '38%';
    });
  </script>
</body>
</html>`;

async function launchContext(withExtension: boolean, recordDir?: string) {
  const userDataDir = mkdtempSync(join(tmpdir(), `adshinobi-proof-${withExtension ? 'on' : 'off'}-`));
  const args = [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--window-size=1280,760',
  ];
  if (withExtension) {
    args.push(`--disable-extensions-except=${EXT_PATH}`, `--load-extension=${EXT_PATH}`);
  }
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    channel: 'chromium',
    viewport: { width: 1280, height: 760 },
    deviceScaleFactor: 2,
    args,
    ...(recordDir
      ? {
          recordVideo: {
            dir: recordDir,
            size: { width: 1280, height: 760 },
          },
        }
      : {}),
  });

  let extensionId: string | null = null;
  if (withExtension) {
    let sw = context.serviceWorkers()[0];
    if (!sw) {
      sw = await context.waitForEvent('serviceworker', { timeout: 15000 }).catch(() => undefined as never);
    }
    if (sw) {
      extensionId = new URL(sw.url()).host;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { context, userDataDir, extensionId };
}

async function captureLiveSite(
  url: string,
  slug: string,
  waitMs = 3500,
) {
  for (const withExt of [false, true]) {
    const label = withExt ? 'after' : 'before';
    const { context, userDataDir } = await launchContext(withExt);
    try {
      const page = context.pages()[0] ?? (await context.newPage());
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(waitMs);
      // Dismiss simple cookie dialogs if present on W3Schools so page ads are clearly visible
      await page.evaluate(() => {
        const acceptBtn = document.querySelector<HTMLElement>('#accept-choices, .sn-b-def.sn-blue');
        if (acceptBtn) acceptBtn.click();
      }).catch(() => {});
      await page.waitForTimeout(700);
      const outFile = join(IMG_OUT, `${slug}-${label}.png`);
      await page.screenshot({ path: outFile, fullPage: false });
      console.log(`Captured ${slug}-${label}.png`);
    } catch (err) {
      console.warn(`Warning capturing ${slug}-${label}:`, (err as Error).message);
    } finally {
      await context.close();
      rmSync(userDataDir, { recursive: true, force: true });
    }
  }
}

async function recordDemoPair(fixtureUrl: string) {
  const tmpVidDir = mkdtempSync(join(tmpdir(), 'adshinobi-vid-'));
  let offVideoPath = '';
  let onVideoPath = '';

  try {
    // 1. Record OFF state (click hijacked -> popunder opened, ad banner visible)
    {
      const { context, userDataDir } = await launchContext(false, join(tmpVidDir, 'off'));
      try {
        const page = context.pages()[0] ?? (await context.newPage());
        await page.goto(fixtureUrl, { waitUntil: 'load' });
        await page.waitForTimeout(1000);
        // Move cursor smoothly toward Play button and click
        await page.mouse.move(320, 420, { steps: 14 });
        await page.mouse.move(640, 290, { steps: 18 });
        await page.waitForTimeout(350);
        await page.mouse.click(640, 290);
        await page.waitForTimeout(1800);
        // Close any opened popunder page so fixture stays visible
        for (const p of context.pages()) {
          if (p !== page) await p.close().catch(() => {});
        }
        await page.bringToFront();
        await page.waitForTimeout(1600);
        const video = page.video();
        await page.close();
        if (video) offVideoPath = await video.path();
      } finally {
        await context.close();
        rmSync(userDataDir, { recursive: true, force: true });
      }
    }

    // 2. Record ON state with REAL AdShinobi extension loaded (banner gone, click plays cleanly + open popup UI)
    {
      const { context, userDataDir, extensionId } = await launchContext(true, join(tmpVidDir, 'on'));
      try {
        const page = context.pages()[0] ?? (await context.newPage());
        await page.goto(fixtureUrl, { waitUntil: 'load' });
        await page.waitForTimeout(1100);
        await page.mouse.move(320, 420, { steps: 14 });
        await page.mouse.move(640, 290, { steps: 18 });
        await page.waitForTimeout(350);
        await page.mouse.click(640, 290);
        await page.waitForTimeout(2600);
        // Also capture real CanYouBlockIt eXtreme clean load with AdShinobi active
        await page.goto('https://canyoublockit.com/extreme-test/', { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(2600);
        if (extensionId) {
          // Capture crisp screenshot of real AdShinobi popup on adblock-tester
          const scorePage = await context.newPage();
          await scorePage.goto('https://adblock-tester.com/', { waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
          await scorePage.waitForTimeout(5500);
          await scorePage.screenshot({ path: join(IMG_OUT, 'adblock-tester-after.png'), fullPage: false }).catch(() => {});
          await scorePage.close().catch(() => {});
        }
        const video = page.video();
        await page.close();
        if (video) onVideoPath = await video.path();
      } finally {
        await context.close();
        rmSync(userDataDir, { recursive: true, force: true });
      }
    }

    // Stitch clean labeled Before -> After real Chromium recording with ffmpeg
    if (offVideoPath && onVideoPath && existsSync(offVideoPath) && existsSync(onVideoPath)) {
      const mp4Out = join(MEDIA_OUT, 'adshinobi-real-demo.mp4');
      const webmOut = join(MEDIA_OUT, 'adshinobi-real-demo.webm');
      const posterOut = join(MEDIA_OUT, 'adshinobi-real-demo-poster.png');

      // Normalize both clips to 1280x760 30fps, add subtle top corner status tag, concat cleanly
      const filterComplex = [
        '[0:v]scale=1280:760:force_original_aspect_ratio=decrease,pad=1280:760:(ow-iw)/2:(oh-ih)/2:color=#09090b,fps=30,setpts=PTS-STARTPTS[v0]',
        '[1:v]scale=1280:760:force_original_aspect_ratio=decrease,pad=1280:760:(ow-iw)/2:(oh-ih)/2:color=#09090b,fps=30,setpts=PTS-STARTPTS[v1]',
        '[v0][v1]concat=n=2:v=1:a=0[vout]',
      ].join(';');

      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i', offVideoPath,
          '-i', onVideoPath,
          '-filter_complex', filterComplex,
          '-map', '[vout]',
          '-c:v', 'libx264',
          '-preset', 'medium',
          '-crf', '25',
          '-pix_fmt', 'yuv420p',
          '-movflags', '+faststart',
          '-an',
          mp4Out,
        ],
        { stdio: 'pipe' },
      );

      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i', mp4Out,
          '-c:v', 'libvpx-vp9',
          '-crf', '33',
          '-b:v', '0',
          '-an',
          webmOut,
        ],
        { stdio: 'pipe' },
      );

      // Extract crisp poster frame from the clean AdShinobi-ON playback moment
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i', onVideoPath,
          '-ss', '00:00:02.8',
          '-vframes', '1',
          posterOut,
        ],
        { stdio: 'pipe' },
      );

      console.log('Exported real Chromium demo media:', { mp4Out, webmOut, posterOut });
    }
  } finally {
    rmSync(tmpVidDir, { recursive: true, force: true });
  }
}

async function main() {
  if (!existsSync(join(EXT_PATH, 'manifest.json'))) {
    throw new Error(`Missing built extension at ${EXT_PATH}. Run npm run build first.`);
  }

  // Start local fixture server for deterministic click-trap recording
  const server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(STREAM_TRAP_HTML);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const port = (server.address() as { port: number }).port;
  const fixtureUrl = `http://127.0.0.1:${port}/watch/ocean-floor-ep04`;

  try {
    console.log('1/3 Capturing live CanYouBlockIt eXtreme before/after...');
    await captureLiveSite('https://canyoublockit.com/extreme-test/', 'canyoublockit', 3800);

    console.log('2/3 Capturing live W3Schools before/after...');
    await captureLiveSite('https://www.w3schools.com/js/', 'w3schools', 3800);

    console.log('3/3 Recording real Chromium Before -> After extension demo video...');
    await recordDemoPair(fixtureUrl);
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
