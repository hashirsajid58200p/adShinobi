import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = path.resolve('docs/design-concepts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const iconB64 = fs
  .readFileSync(path.resolve('website/public/images/icon-128.png'))
  .toString('base64');
const iconDataUri = `data:image/png;base64,${iconB64}`;

const BASE_HEAD = `
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap" />
<style>
  :root {
    --bg: #09090b;
    --surface: #111114;
    --elevated: #18181c;
    --border: rgba(244, 244, 245, 0.09);
    --border-strong: rgba(244, 244, 245, 0.17);
    --text: #f4f4f5;
    --secondary: #a8a8b3;
    --muted: #8e8e99;
    --accent: #22c55e;
    --accent-ink: #4ade80;
    --accent-on: #052e16;
    --accent-soft: rgba(34, 197, 94, 0.12);
    --accent-border: rgba(34, 197, 94, 0.34);
    --danger: #ef4444;
    --danger-ink: #f87171;
    --danger-soft: rgba(239, 68, 68, 0.13);
    --danger-border: rgba(239, 68, 68, 0.35);
    --font-display: "Bricolage Grotesque", sans-serif;
    --font-sans: "IBM Plex Sans", sans-serif;
    --font-mono: "JetBrains Mono", monospace;
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
  }
  a { color: inherit; text-decoration: none; }
  .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }

  /* Shared clean header */
  .nav {
    border-bottom: 1px solid var(--border);
    background: rgba(9, 9, 11, 0.92);
  }
  .nav-inner {
    max-width: 1160px;
    margin: 0 auto;
    padding: 0 20px;
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 17px;
    letter-spacing: -0.02em;
  }
  .brand img { width: 26px; height: 26px; border-radius: 6px; display: block; }
  .nav-links { display: flex; align-items: center; gap: 24px; font-size: 14px; color: var(--secondary); }
  .nav-gh {
    padding: 6px 12px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-size: 13px;
    font-weight: 500;
  }
  .nav-menu-mobile {
    display: none;
    padding: 6px 12px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-size: 13.5px;
    font-weight: 500;
  }
  @media (max-width: 767px) {
    .nav-links, .nav-gh { display: none; }
    .nav-menu-mobile { display: inline-flex; }
  }

  .btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 46px;
    padding: 0 22px;
    border-radius: 8px;
    background: var(--accent);
    color: var(--accent-on);
    font-weight: 600;
    font-size: 15px;
    border: 0;
  }
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 46px;
    padding: 0 18px;
    border-radius: 8px;
    background: var(--surface);
    color: var(--text);
    font-weight: 500;
    font-size: 14.5px;
    border: 1px solid var(--border-strong);
  }

  /* Simulated streaming player + blade slash */
  .player-canvas {
    position: relative;
    background: #0c0d10;
    overflow: hidden;
    min-height: 310px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .video-scene {
    position: relative;
    flex: 1;
    padding: 18px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background:
      linear-gradient(180deg, rgba(24,24,28,0.5) 0%, rgba(9,9,11,0.92) 100%);
  }
  .video-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12.5px;
    color: var(--secondary);
  }
  .demo-tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: rgba(17, 17, 20, 0.9);
    color: var(--secondary);
    font-size: 11.5px;
  }
  .video-center {
    position: relative;
    margin: 22px 0;
    min-height: 170px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .play-status {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 12px 18px;
    border-radius: 12px;
    background: rgba(9, 9, 11, 0.86);
    border: 1px solid rgba(244, 244, 245, 0.08);
    z-index: 5;
  }
  .play-ring {
    width: 58px;
    height: 58px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-on);
    display: grid;
    place-items: center;
  }
  .play-label {
    font-size: 13.5px;
    font-weight: 500;
    color: var(--text);
  }
  .play-time {
    font-size: 12px;
    color: var(--accent-ink);
  }

  /* Slashed fake popup cards (frozen mid-clear for visual clarity) */
  .trap-card {
    position: absolute;
    width: 170px;
    padding: 8px 10px;
    border-radius: 7px;
    border: 1px solid var(--danger-border);
    background: rgba(24, 14, 16, 0.9);
    font-size: 11px;
    color: #fecaca;
    z-index: 2;
    opacity: 0.45;
  }
  .trap-card strong { display: block; font-size: 11px; color: var(--danger-ink); margin-bottom: 2px; }
  .trap-card .trap-host { font-size: 10px; color: var(--muted); }
  .trap-badge {
    display: inline-block;
    margin-top: 4px;
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    color: var(--accent-ink);
    font-size: 9.5px;
    font-weight: 600;
  }
  .trap-1 { top: 2px; left: 4px; transform: rotate(-5deg); }
  .trap-2 { top: 6px; right: 4px; transform: rotate(4deg); }
  .trap-3 { bottom: 2px; left: 10px; transform: rotate(3deg); }
  .trap-4 { bottom: 2px; right: 8px; transform: rotate(-4deg); }

  /* Signature emerald blade slash line */
  .blade-slash {
    position: absolute;
    left: -8%;
    right: -8%;
    top: 52%;
    height: 2px;
    background: linear-gradient(90deg, transparent 0%, #4ade80 28%, #22c55e 65%, transparent 100%);
    transform: rotate(-16deg);
    z-index: 3;
    pointer-events: none;
  }
  .blade-slash::after {
    content: "";
    position: absolute;
    inset: -5px 12%;
    background: linear-gradient(90deg, transparent, rgba(34, 197, 94, 0.28), transparent);
    filter: blur(4px);
  }

  .player-scrub {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    border-top: 1px solid var(--border);
    background: #111114;
    font-size: 12px;
    color: var(--secondary);
  }
  .scrub-track {
    flex: 1;
    height: 4px;
    border-radius: 999px;
    background: #27272c;
    overflow: hidden;
  }
  .scrub-fill { width: 24%; height: 100%; background: var(--accent); border-radius: 999px; }
  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    color: var(--accent-ink);
    font-size: 11.5px;
    font-weight: 600;
  }
  .dot-on { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }

  /* Browser chrome bar */
  .browser-chrome {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px;
    background: #141418;
    border-bottom: 1px solid var(--border);
  }
  .traffic { display: flex; gap: 6px; }
  .traffic i { width: 9px; height: 9px; border-radius: 50%; background: #2c2c34; display: block; }
  .url-pill {
    flex: 1;
    max-width: 340px;
    padding: 5px 12px;
    border-radius: 6px;
    background: #0c0c0f;
    border: 1px solid var(--border);
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ext-badge-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid var(--accent-border);
    background: var(--accent-soft);
    color: var(--text);
    font-size: 12px;
    font-weight: 600;
  }
  .ext-badge-btn img { width: 16px; height: 16px; border-radius: 3px; }
  .ext-count {
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--accent);
    color: var(--accent-on);
    font-size: 11px;
    font-weight: 700;
  }
</style>
`;

const NAV_HTML = `
<header class="nav">
  <div class="nav-inner">
    <a href="#" class="brand"><img src="${iconDataUri}" alt="" /><span>AdShinobi</span></a>
    <div style="display:flex;align-items:center;gap:24px;">
      <nav class="nav-links">
        <a href="#">Features</a>
        <a href="#">Compare</a>
        <a href="#">Privacy</a>
        <a href="#">FAQ</a>
        <a href="#">Blog</a>
      </nav>
      <a href="#" class="nav-gh">GitHub</a>
      <span class="nav-menu-mobile">Menu</span>
    </div>
  </div>
</header>
`;

const PLAY_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>`;
const POWER_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></svg>`;

const STREAM_PLAYER_INNER = `
<div class="player-canvas">
  <div class="video-scene">
    <div class="video-topbar">
      <span class="demo-tag">Interactive demo — simulated streaming page</span>
      <span class="status-pill"><span class="dot-on"></span><span class="mono">5 popups stopped</span></span>
    </div>
    <div class="video-center">
      <div class="trap-card trap-1"><strong>Win a prize now</strong><div class="trap-host mono">popads.example</div><span class="trap-badge">Blocked</span></div>
      <div class="trap-card trap-2"><strong>Browser update ready</strong><div class="trap-host mono">dl-trap.example</div><span class="trap-badge">Blocked</span></div>
      <div class="trap-card trap-3"><strong>Spin to claim bonus</strong><div class="trap-host mono">bet-click.example</div><span class="trap-badge">Blocked</span></div>
      <div class="trap-card trap-4"><strong>New tab redirect</strong><div class="trap-host mono">jump.adnet.example</div><span class="trap-badge">Blocked</span></div>
      <div class="blade-slash" aria-hidden="true"></div>
      <div class="play-status">
        <div class="play-ring">${PLAY_SVG}</div>
        <div class="play-label">Playing episode 04 cleanly</div>
        <div class="play-time mono">00:04 / 42:18 &middot; 0 new tabs opened</div>
      </div>
    </div>
  </div>
  <div class="player-scrub">
    <span class="mono" style="color:var(--text);">00:04</span>
    <div class="scrub-track"><div class="scrub-fill"></div></div>
    <span class="mono">42:18</span>
  </div>
</div>
`;

// CONCEPT 1: Viewport Split (Asymmetric 5fr / 7fr)
const concept1 = `<!doctype html><html lang="en"><head>${BASE_HEAD}<style>
  .hero { max-width: 1160px; margin: 0 auto; padding: 64px 20px 56px; }
  .split { display: grid; grid-template-columns: 5fr 7fr; gap: 48px; align-items: center; }
  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2.3rem, 4.4vw, 3.65rem);
    font-weight: 700;
    line-height: 1.03;
    letter-spacing: -0.03em;
  }
  .sub { margin: 18px 0 0; font-size: 17px; line-height: 1.58; color: var(--secondary); max-width: 44ch; }
  .cta-row { margin-top: 28px; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
  .meta { margin-top: 16px; font-size: 13px; color: var(--muted); }
  .stage {
    border-radius: 12px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    overflow: hidden;
  }
  .demo-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 11px 16px; background: var(--elevated); border-top: 1px solid var(--border);
    font-size: 13px;
  }
  .seg {
    display: inline-flex; border-radius: 7px; padding: 3px;
    background: #0c0c0f; border: 1px solid var(--border);
  }
  .seg span { padding: 5px 12px; border-radius: 5px; font-size: 12.5px; font-weight: 600; color: var(--muted); }
  .seg span.active { background: var(--accent); color: var(--accent-on); }
  @media (max-width: 900px) {
    .hero { padding: 32px 16px 40px; }
    .split { grid-template-columns: 1fr; gap: 28px; }
    h1 { font-size: 2.25rem; }
    .sub { font-size: 15.5px; }
    .btn-primary { width: 100%; }
    .trap-card { width: 145px; font-size: 10.5px; }
    .trap-3, .trap-4 { display: none; }
  }
</style></head><body>
${NAV_HTML}
<main class="hero">
  <div class="split">
    <div>
      <h1>Stop ads before they open a new tab.</h1>
      <p class="sub">Free, open-source ad and popup blocker for Chrome, Edge, and Firefox that keeps real tabs, logins, and checkouts working.</p>
      <div class="cta-row">
        <a href="#" class="btn-primary">Download for Chrome</a>
        <a href="#" class="btn-secondary">Read 30-site test</a>
      </div>
      <p class="meta">Also packaged for Edge and Firefox. GPL-3.0 open source. Zero accounts or analytics.</p>
    </div>
    <div class="stage">
      <div class="browser-chrome">
        <div class="traffic"><i></i><i></i><i></i></div>
        <div class="url-pill mono">https://streamhub.example/watch/ep-04</div>
        <div class="ext-badge-btn"><img src="${iconDataUri}" alt="" /><span class="ext-count mono">5</span></div>
      </div>
      ${STREAM_PLAYER_INNER}
      <div class="demo-bar">
        <span style="color:var(--secondary);">Try switching AdShinobi off, clicking Play, then back on.</span>
        <div class="seg"><span>Off</span><span class="active">AdShinobi On</span></div>
      </div>
    </div>
  </div>
</main>
</body></html>`;

// CONCEPT 2: Stage First + Docked Faithful AdShinobi Popup UI
const concept2 = `<!doctype html><html lang="en"><head>${BASE_HEAD}<style>
  .hero { max-width: 1120px; margin: 0 auto; padding: 48px 20px 56px; }
  .head-center { max-width: 680px; margin: 0 auto; text-align: center; }
  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2.25rem, 4.6vw, 3.6rem);
    font-weight: 700;
    line-height: 1.04;
    letter-spacing: -0.03em;
  }
  .sub { margin: 14px auto 0; font-size: 16.5px; line-height: 1.55; color: var(--secondary); max-width: 54ch; }
  .cta-center { margin-top: 22px; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 14px; }
  .meta { margin-top: 12px; font-size: 13px; color: var(--muted); }

  .stage-wrap {
    margin-top: 36px;
    border-radius: 12px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    overflow: hidden;
  }
  .stage-body {
    display: grid;
    grid-template-columns: 1fr 292px;
  }
  .popup-dock {
    border-left: 1px solid var(--border);
    background: #0d0d10;
    padding: 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 14px;
  }
  .pop-top { display: flex; align-items: center; justify-content: space-between; }
  .pop-brand { display: flex; align-items: center; gap: 8px; font-family: var(--font-display); font-weight: 700; font-size: 14.5px; }
  .pop-brand img { width: 20px; height: 20px; border-radius: 4px; }
  .pop-pause {
    padding: 4px 9px; border-radius: 6px; border: 1px solid var(--border-strong);
    background: var(--elevated); color: var(--secondary); font-size: 11.5px;
  }
  .pop-power-box {
    padding: 18px 14px;
    border-radius: 10px;
    border: 1px solid var(--accent-border);
    background: rgba(34, 197, 94, 0.06);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }
  .power-circle {
    width: 56px; height: 56px; border-radius: 50%;
    background: var(--accent); color: var(--accent-on);
    display: grid; place-items: center;
  }
  .pop-status { font-size: 12px; font-weight: 600; color: var(--accent-ink); }
  .pop-counts {
    width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
    padding-top: 10px; border-top: 1px solid var(--border); text-align: center;
  }
  .pop-num { font-size: 20px; font-weight: 700; color: var(--text); display: block; }
  .pop-lbl { font-size: 11px; color: var(--muted); }
  .pop-site {
    padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); display: flex; align-items: center; justify-content: space-between;
    font-size: 12.5px;
  }
  .switch-on {
    width: 34px; height: 20px; border-radius: 999px; background: var(--accent);
    position: relative;
  }
  .switch-on::after {
    content: ""; position: absolute; right: 2px; top: 2px;
    width: 16px; height: 16px; border-radius: 50%; background: var(--accent-on);
  }
  @media (max-width: 900px) {
    .hero { padding: 28px 16px 40px; }
    .head-center { text-align: left; }
    .cta-center { justify-content: flex-start; }
    .btn-primary { width: 100%; }
    h1 { font-size: 2.2rem; }
    .sub { font-size: 15.5px; margin-left: 0; }
    .stage-body { grid-template-columns: 1fr; }
    .popup-dock { border-left: 0; border-top: 1px solid var(--border); }
    .trap-card { width: 145px; font-size: 10.5px; }
    .trap-3, .trap-4 { display: none; }
  }
</style></head><body>
${NAV_HTML}
<main class="hero">
  <div class="head-center">
    <h1>Stop ads before they open a new tab.</h1>
    <p class="sub">Free, open-source ad and popup blocker for Chrome, Edge, and Firefox that keeps real tabs, logins, and checkouts working.</p>
    <div class="cta-center">
      <a href="#" class="btn-primary">Download for Chrome</a>
      <a href="#" class="btn-secondary">Also for Edge and Firefox</a>
    </div>
    <p class="meta">GPL-3.0 open source. No account. No analytics.</p>
  </div>

  <div class="stage-wrap">
    <div class="browser-chrome">
      <div class="traffic"><i></i><i></i><i></i></div>
      <div class="url-pill mono">https://streamhub.example/watch/ep-04</div>
      <div class="ext-badge-btn"><img src="${iconDataUri}" alt="" /><span>AdShinobi</span><span class="ext-count mono">5</span></div>
    </div>
    <div class="stage-body">
      ${STREAM_PLAYER_INNER}
      <aside class="popup-dock" aria-label="Interactive AdShinobi popup preview">
        <div class="pop-top">
          <span class="pop-brand"><img src="${iconDataUri}" alt="" />AdShinobi</span>
          <span class="pop-pause">Pause 15m</span>
        </div>
        <div class="pop-power-box">
          <div class="power-circle">${POWER_SVG}</div>
          <div class="pop-status">Protection On — click to test Off</div>
          <div class="pop-counts">
            <div><span class="pop-num mono">5</span><span class="pop-lbl">Blocked here</span></div>
            <div><span class="pop-num mono">142</span><span class="pop-lbl">Blocked in 7d</span></div>
          </div>
        </div>
        <div class="pop-site">
          <div>
            <div style="font-weight:600;">streamhub.example</div>
            <div style="font-size:11px;color:var(--muted);">Protected on this site</div>
          </div>
          <div class="switch-on" aria-hidden="true"></div>
        </div>
      </aside>
    </div>
  </div>
</main>
</body></html>`;

// CONCEPT 3: Architectural Command Rail (Zed/Linear hairline discipline)
const concept3 = `<!doctype html><html lang="en"><head>${BASE_HEAD}<style>
  .frame {
    max-width: 1160px;
    margin: 0 auto;
    border-left: 1px solid var(--border);
    border-right: 1px solid var(--border);
  }
  .top-band {
    display: grid;
    grid-template-columns: 7fr 5fr;
    gap: 40px;
    align-items: end;
    padding: 56px 36px 40px;
    border-bottom: 1px solid var(--border);
  }
  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2.35rem, 4.9vw, 4.1rem);
    font-weight: 700;
    line-height: 1.0;
    letter-spacing: -0.032em;
  }
  .pitch-col { display: flex; flex-direction: column; gap: 18px; }
  .sub { margin: 0; font-size: 16.5px; line-height: 1.56; color: var(--secondary); }
  .cta-line { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
  .meta { font-size: 13px; color: var(--muted); }

  .rail-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 14px 36px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
  }
  .rail-left { display: flex; align-items: center; gap: 14px; font-size: 13.5px; color: var(--secondary); }
  .rail-controls { display: flex; align-items: center; gap: 14px; }
  .seg {
    display: inline-flex; border-radius: 7px; padding: 3px;
    background: #09090b; border: 1px solid var(--border-strong);
  }
  .seg span { padding: 5px 13px; border-radius: 5px; font-size: 12.5px; font-weight: 600; color: var(--muted); }
  .seg span.active { background: var(--accent); color: var(--accent-on); }
  .stat-readout {
    display: inline-flex; align-items: center; gap: 14px;
    font-size: 12.5px; color: var(--text);
  }
  .demo-stage {
    padding: 24px 36px 36px;
    background: #0c0c0f;
  }
  .demo-box {
    border-radius: 10px;
    border: 1px solid var(--border-strong);
    overflow: hidden;
  }
  @media (max-width: 900px) {
    .frame { border-left: 0; border-right: 0; }
    .top-band { grid-template-columns: 1fr; gap: 20px; padding: 28px 16px 26px; }
    h1 { font-size: 2.25rem; }
    .btn-primary { width: 100%; }
    .rail-bar { padding: 12px 16px; }
    .demo-stage { padding: 16px; }
    .trap-card { width: 145px; font-size: 10.5px; }
    .trap-3, .trap-4 { display: none; }
  }
</style></head><body>
${NAV_HTML}
<main class="frame">
  <section class="top-band">
    <h1>Stop ads before they open a new tab.</h1>
    <div class="pitch-col">
      <p class="sub">Free, open-source ad and popup blocker for Chrome, Edge, and Firefox that keeps real tabs, logins, and checkouts working.</p>
      <div class="cta-line">
        <a href="#" class="btn-primary">Download for Chrome</a>
        <a href="#" class="btn-secondary">Compare vs uBOL</a>
      </div>
      <div class="meta">Packaged for Chrome, Edge, and Firefox. Free under GPL-3.0.</div>
    </div>
  </section>

  <section class="rail-bar">
    <div class="rail-left">
      <strong style="color:var(--text);">Interactive demo</strong>
      <span>Simulated streaming page — toggle protection and click Play</span>
    </div>
    <div class="rail-controls">
      <div class="stat-readout mono">
        <span style="color:var(--accent-ink);">5 popups stopped</span>
        <span style="color:var(--muted);">0 new tabs</span>
      </div>
      <div class="seg"><span>Off</span><span class="active">On</span></div>
    </div>
  </section>

  <section class="demo-stage">
    <div class="demo-box">
      <div class="browser-chrome">
        <div class="traffic"><i></i><i></i><i></i></div>
        <div class="url-pill mono">https://streamhub.example/watch/ep-04</div>
        <div class="ext-badge-btn"><img src="${iconDataUri}" alt="" /><span class="ext-count mono">5</span></div>
      </div>
      ${STREAM_PLAYER_INNER.replace('<div class="video-topbar">\n      <span class="demo-tag">Interactive demo — simulated streaming page</span>\n      <span class="status-pill"><span class="dot-on"></span><span class="mono">5 popups stopped</span></span>\n    </div>', '')}
    </div>
  </section>
</main>
</body></html>`;

const concepts = [
  { id: 'concept-1-split', html: concept1 },
  { id: 'concept-2-stage', html: concept2 },
  { id: 'concept-3-rail', html: concept3 },
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const c of concepts) {
      const htmlPath = path.join(OUT_DIR, `${c.id}.html`);
      fs.writeFileSync(htmlPath, c.html, 'utf8');

      for (const vp of [
        { name: 'desktop', width: 1440, height: 900 },
        { name: 'mobile', width: 390, height: 844 },
      ]) {
        const page = await browser.newPage({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 2,
        });
        await page.setContent(c.html, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(250);
        const outPath = path.join(OUT_DIR, `${c.id}-${vp.name}.png`);
        await page.screenshot({ path: outPath, fullPage: false });
        await page.close();
        console.log(`Captured ${outPath}`);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
