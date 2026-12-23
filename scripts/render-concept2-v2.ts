import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = path.resolve('docs/design-concepts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const iconB64 = fs
  .readFileSync(path.resolve('website/public/images/icon-128.png'))
  .toString('base64');
const iconDataUri = `data:image/png;base64,${iconB64}`;

function buildPage(state: 'on' | 'off') {
  const isOn = state === 'on';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap" />
<style>
  :root {
    --bg: #09090b;
    --surface: #111114;
    --elevated: #18181c;
    --border: rgba(244, 244, 245, 0.09);
    --border-strong: rgba(244, 244, 245, 0.16);
    --text: #f4f4f5;
    --secondary: #a1a1aa;
    --muted: #7c7c86;
    --accent: #22c55e;
    --accent-ink: #4ade80;
    --accent-on: #052e16;
    --accent-soft: rgba(34, 197, 94, 0.12);
    --accent-border: rgba(34, 197, 94, 0.34);
    --danger: #ef4444;
    --font-display: "Space Grotesk", sans-serif;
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

  /* Quiet hairline header */
  .nav {
    border-bottom: 1px solid var(--border);
    background: var(--bg);
  }
  .nav-inner {
    max-width: 1140px;
    margin: 0 auto;
    padding: 0 20px;
    height: 58px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 16px;
    letter-spacing: -0.02em;
  }
  .brand img { width: 24px; height: 24px; border-radius: 5px; display: block; }
  .nav-right { display: flex; align-items: center; gap: 24px; }
  .nav-links { display: flex; align-items: center; gap: 22px; font-size: 13.5px; color: var(--secondary); }
  .nav-gh {
    padding: 5px 11px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-size: 13px;
    font-weight: 500;
  }
  .nav-mobile { display: none; padding: 5px 11px; border-radius: 6px; border: 1px solid var(--border-strong); background: var(--surface); font-size: 13px; }
  @media (max-width: 767px) {
    .nav-links, .nav-gh { display: none; }
    .nav-mobile { display: inline-flex; }
  }

  /* Editorial Asymmetric Opening — Zero Centered 2-Button SaaS Pyramid */
  .hero {
    max-width: 1140px;
    margin: 0 auto;
    padding: 36px 20px 44px;
  }
  .hero-head {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    gap: 32px;
    align-items: end;
    padding-bottom: 28px;
  }
  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2.2rem, 4.3vw, 3.5rem);
    font-weight: 600;
    line-height: 1.02;
    letter-spacing: -0.035em;
    color: var(--text);
  }
  .hero-action-col {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }
  .sub {
    margin: 0;
    font-size: 15.5px;
    line-height: 1.55;
    color: var(--secondary);
  }
  .cta-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px;
  }
  .btn-install {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 20px;
    border-radius: 7px;
    background: var(--accent);
    color: var(--accent-on);
    font-weight: 600;
    font-size: 14.5px;
  }
  .cta-note {
    font-size: 13px;
    color: var(--muted);
    line-height: 1.4;
  }
  .cta-note strong { color: var(--secondary); font-weight: 500; }

  /* Authentic Chrome Browser Window */
  .browser-shell {
    border-radius: 11px;
    border: 1px solid var(--border-strong);
    background: #141418;
    overflow: hidden;
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65);
  }

  /* Real Chrome Tab Strip */
  .tab-strip {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    padding: 8px 10px 0;
    background: #0d0d10;
    border-bottom: 1px solid rgba(255,255,255,0.06);
    overflow: hidden;
  }
  .win-dots {
    display: inline-flex;
    gap: 6px;
    padding: 0 10px 10px 4px;
    flex-shrink: 0;
  }
  .win-dots span { width: 10px; height: 10px; border-radius: 50%; background: #292930; display: block; }
  .tab {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 12px;
    border-radius: 8px 8px 0 0;
    font-size: 12px;
    white-space: nowrap;
    max-width: 195px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tab-active {
    background: #1b1b20;
    color: var(--text);
    font-weight: 500;
  }
  .tab-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); flex-shrink: 0; }
  .tab-spam {
    background: #231315;
    border: 1px solid rgba(239, 68, 68, 0.35);
    border-bottom: 0;
    color: #fca5a5;
    max-width: 138px;
  }
  .tab-spam-dot { width: 6px; height: 6px; border-radius: 50%; background: #ef4444; flex-shrink: 0; }
  .tab-plus {
    padding: 0 9px 7px;
    color: var(--muted);
    font-size: 16px;
    line-height: 1;
  }
  .tab-counter {
    margin-left: auto;
    padding: 0 8px 8px;
    font-size: 11.5px;
    color: ${isOn ? 'var(--accent-ink)' : '#f87171'};
    white-space: nowrap;
  }

  /* Real Chrome Omnibox Toolbar */
  .omnibox-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    background: #1b1b20;
    border-bottom: 1px solid rgba(255,255,255,0.07);
  }
  .nav-glyphs {
    display: inline-flex;
    gap: 10px;
    color: var(--muted);
    font-size: 13px;
    flex-shrink: 0;
  }
  .address-field {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    background: #101014;
    border: 1px solid rgba(255,255,255,0.07);
    font-size: 12px;
    color: var(--secondary);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .ext-pin {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 7px;
    background: ${isOn ? 'rgba(34, 197, 94, 0.16)' : 'rgba(255,255,255,0.06)'};
    border: 1px solid ${isOn ? 'rgba(34, 197, 94, 0.45)' : 'rgba(255,255,255,0.12)'};
    flex-shrink: 0;
  }
  .ext-pin img { width: 18px; height: 18px; border-radius: 3px; }
  .ext-badge {
    position: absolute;
    right: -4px;
    bottom: -3px;
    padding: 0 4px;
    min-width: 15px;
    height: 14px;
    border-radius: 4px;
    background: ${isOn ? 'var(--accent)' : '#ef4444'};
    color: ${isOn ? 'var(--accent-on)' : '#fff'};
    font-size: 9.5px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }

  /* Viewport: Real Streaming Page + Anchored Chrome Extension Popup */
  .viewport {
    position: relative;
    background: #0b0c0f;
    min-height: 446px;
    padding: 16px 20px 18px;
  }
  .stream-site-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 12px;
    margin-bottom: 14px;
    border-bottom: 1px solid rgba(255,255,255,0.07);
    font-size: 12.5px;
  }
  .stream-logo { font-family: var(--font-display); font-weight: 700; font-size: 14px; color: #e4e4e7; letter-spacing: -0.02em; }
  .stream-links { display: flex; gap: 16px; color: var(--muted); }

  .stream-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 286px;
    gap: 18px;
    align-items: start;
  }

  /* Real 16:9 Documentary Player (NOT an empty dark box!) */
  .video-frame {
    position: relative;
    aspect-ratio: 16 / 9;
    border-radius: 8px;
    overflow: hidden;
    background: #06090e;
    border: 1px solid rgba(255,255,255,0.08);
  }
  .scene-art {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse 70% 55% at 38% 36%, rgba(14, 116, 144, 0.34), transparent 68%),
      radial-gradient(ellipse 50% 45% at 72% 64%, rgba(6, 78, 59, 0.28), transparent 65%),
      linear-gradient(180deg, #07131d 0%, #050a10 62%, #040608 100%);
  }
  /* Crisp ocean bathymetry contour lines */
  .scene-svg { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.45; }
  .video-hud-top {
    position: absolute;
    top: 12px;
    left: 14px;
    right: 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11.5px;
    color: rgba(244,244,245,0.82);
    z-index: 2;
  }
  .live-chip {
    padding: 3px 8px;
    border-radius: 4px;
    background: rgba(9, 9, 11, 0.72);
    border: 1px solid rgba(255,255,255,0.12);
  }
  .subtitle-bar {
    position: absolute;
    bottom: 52px;
    left: 50%;
    transform: translateX(-50%);
    padding: 5px 12px;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.78);
    color: #f4f4f5;
    font-size: 13px;
    white-space: nowrap;
    z-index: 2;
  }
  .player-controls {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 10px 14px 11px;
    background: linear-gradient(180deg, transparent, rgba(0,0,0,0.88) 40%);
    z-index: 2;
  }
  .scrub {
    height: 3px;
    background: rgba(255,255,255,0.22);
    border-radius: 99px;
    margin-bottom: 9px;
    overflow: hidden;
  }
  .scrub-bar { width: ${isOn ? '28%' : '0%'}; height: 100%; background: var(--accent); }
  .ctrl-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11.5px;
    color: #d4d4d8;
  }
  .ctrl-left { display: flex; align-items: center; gap: 12px; }

  /* Realistic Jarring Scam Popups when OFF (Opaque, ugly real-world spam — NOT dark red wireframes!) */
  .scam-layer {
    position: absolute;
    inset: 0;
    z-index: 5;
    background: rgba(0,0,0,0.42);
  }
  .scam-win {
    position: absolute;
    border-radius: 6px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.55);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .scam-update {
    top: 22px;
    left: 24px;
    width: 268px;
    background: #ffffff;
    color: #111827;
    border: 1px solid #d1d5db;
    overflow: hidden;
  }
  .scam-update-head {
    background: #dc2626;
    color: #fff;
    padding: 7px 11px;
    font-size: 11.5px;
    font-weight: 700;
    display: flex;
    justify-content: space-between;
  }
  .scam-update-body { padding: 11px; font-size: 11.5px; line-height: 1.4; }
  .scam-btn-blue {
    display: inline-block;
    margin-top: 8px;
    padding: 5px 11px;
    border-radius: 4px;
    background: #2563eb;
    color: #fff;
    font-weight: 600;
    font-size: 11px;
  }
  .scam-prize {
    bottom: 42px;
    right: 22px;
    width: 256px;
    background: #fef08a;
    color: #1c1917;
    border: 2px solid #eab308;
    padding: 11px 12px;
  }
  .scam-prize strong { display: block; font-size: 12.5px; color: #991b1b; }
  .scam-prize p { margin: 4px 0 8px; font-size: 11px; }
  .scam-btn-green {
    display: inline-block;
    padding: 5px 12px;
    border-radius: 4px;
    background: #16a34a;
    color: #fff;
    font-weight: 700;
    font-size: 11px;
  }
  .scam-dl {
    top: 118px;
    left: 190px;
    width: 218px;
    background: #18181b;
    color: #fff;
    border: 2px solid #22c55e;
    padding: 9px 11px;
    text-align: center;
  }
  .scam-dl span { display: block; font-size: 10px; color: #a1a1aa; margin-bottom: 5px; }
  .scam-dl strong {
    display: block;
    padding: 6px;
    border-radius: 4px;
    background: #22c55e;
    color: #052e16;
    font-size: 12px;
  }

  .ep-meta {
    margin-top: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .ep-title { font-weight: 600; font-size: 14.5px; color: var(--text); }
  .ep-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .ep-status {
    font-size: 12px;
    padding: 4px 10px;
    border-radius: 5px;
    border: 1px solid ${isOn ? 'var(--accent-border)' : 'rgba(239,68,68,0.35)'};
    background: ${isOn ? 'var(--accent-soft)' : 'rgba(239,68,68,0.12)'};
    color: ${isOn ? 'var(--accent-ink)' : '#fca5a5'};
  }

  /* Faithful Real AdShinobi Extension Popup (matching popup-overview.png pixel-for-pixel!) */
  .real-popup {
    border-radius: 10px;
    border: 1px solid rgba(244, 244, 245, 0.14);
    background: #0d0d10;
    padding: 14px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .rp-head { display: flex; align-items: center; justify-content: space-between; }
  .rp-brand { display: flex; align-items: center; gap: 7px; font-weight: 600; font-size: 13.5px; }
  .rp-brand img { width: 19px; height: 19px; border-radius: 4px; }
  .rp-pause {
    padding: 4px 9px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    background: #141418;
    color: var(--secondary);
    font-size: 11.5px;
  }
  .rp-power-card {
    border-radius: 9px;
    border: 1px solid ${isOn ? 'rgba(34, 197, 94, 0.25)' : 'rgba(244, 244, 245, 0.1)'};
    background: #121216;
    padding: 16px 12px 13px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 9px;
  }
  .rp-power-btn {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: ${isOn ? 'var(--accent)' : '#27272c'};
    color: ${isOn ? 'var(--accent-on)' : '#a1a1aa'};
    display: grid;
    place-items: center;
  }
  .rp-pill {
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid ${isOn ? 'rgba(34, 197, 94, 0.42)' : 'rgba(239, 68, 68, 0.4)'};
    background: ${isOn ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.12)'};
    color: ${isOn ? 'var(--accent-ink)' : '#fca5a5'};
    font-size: 11.5px;
    font-weight: 600;
  }
  .rp-counts {
    width: 100%;
    margin-top: 4px;
    padding-top: 10px;
    border-top: 1px solid var(--border);
    display: grid;
    grid-template-columns: 1fr 1fr;
    text-align: center;
  }
  .rp-counts > div:first-child { border-right: 1px solid var(--border); }
  .rp-num { font-size: 19px; font-weight: 700; display: block; color: var(--text); }
  .rp-lbl { font-size: 10.5px; color: var(--muted); }
  .rp-site {
    border-radius: 9px;
    border: 1px solid var(--border);
    background: #121216;
    padding: 10px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .rp-site-name { font-size: 12.5px; font-weight: 600; }
  .rp-site-sub { font-size: 10.5px; color: var(--muted); margin-top: 1px; }
  .rp-toggle {
    width: 34px;
    height: 19px;
    border-radius: 999px;
    background: ${isOn ? 'var(--accent)' : '#2e2e36'};
    position: relative;
    flex-shrink: 0;
  }
  .rp-toggle::after {
    content: "";
    position: absolute;
    top: 2px;
    ${isOn ? 'right: 2px; background: #052e16;' : 'left: 2px; background: #a1a1aa;'}
    width: 15px;
    height: 15px;
    border-radius: 50%;
  }
  .rp-settings {
    padding: 8px;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: #121216;
    text-align: center;
    font-size: 11.5px;
    color: var(--secondary);
  }

  /* Bottom interactive demo control strip */
  .demo-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 16px;
    background: #121216;
    border-top: 1px solid var(--border);
    font-size: 12.5px;
    color: var(--secondary);
  }
  .demo-controls { display: flex; align-items: center; gap: 10px; }
  .demo-play-btn {
    padding: 6px 12px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    background: var(--elevated);
    color: var(--text);
    font-size: 12.5px;
    font-weight: 500;
  }
  .demo-seg {
    display: inline-flex;
    padding: 2px;
    border-radius: 6px;
    background: #09090b;
    border: 1px solid var(--border-strong);
  }
  .demo-seg span {
    padding: 4px 11px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
  }
  .demo-seg span.active-on { background: var(--accent); color: var(--accent-on); }
  .demo-seg span.active-off { background: #ef4444; color: #fff; }

  @media (max-width: 900px) {
    .hero { padding: 24px 16px 36px; }
    .hero-head { grid-template-columns: 1fr; gap: 16px; padding-bottom: 20px; }
    h1 { font-size: 2.15rem; }
    .btn-install { width: 100%; }
    .stream-grid { grid-template-columns: 1fr; }
    .tab-spam:nth-child(n+5) { display: none; }
    .scam-dl { left: 20px; top: 96px; width: 185px; }
    .scam-update { width: 220px; top: 10px; left: 10px; }
    .scam-prize { display: none; }
    .subtitle-bar { font-size: 11px; bottom: 44px; }
  }
</style>
</head>
<body>
<header class="nav">
  <div class="nav-inner">
    <a href="#" class="brand"><img src="${iconDataUri}" alt="" /><span>AdShinobi</span></a>
    <div class="nav-right">
      <nav class="nav-links">
        <a href="#">Features</a>
        <a href="#">Compare</a>
        <a href="#">Privacy</a>
        <a href="#">FAQ</a>
        <a href="#">Blog</a>
      </nav>
      <a href="#" class="nav-gh">GitHub</a>
      <span class="nav-mobile">Menu</span>
    </div>
  </div>
</header>

<main class="hero">
  <section class="hero-head">
    <h1>Stop ads before they open a new tab.</h1>
    <div class="hero-action-col">
      <p class="sub">Free, open-source ad and popup blocker for Chrome, Edge, and Firefox that keeps real tabs, logins, and checkouts working.</p>
      <div class="cta-line">
        <a href="#" class="btn-install">Download for Chrome</a>
        <div class="cta-note">Also for <strong>Edge</strong> and <strong>Firefox</strong><br/>GPL-3.0 · No account or tracking</div>
      </div>
    </div>
  </section>

  <section class="browser-shell" aria-label="Interactive streaming demo">
    <div class="tab-strip">
      <div class="win-dots"><span></span><span></span><span></span></div>
      <div class="tab tab-active"><span class="tab-dot"></span>StreamKite — Ep 04</div>
      ${
        isOn
          ? ''
          : `
      <div class="tab tab-spam"><span class="tab-spam-dot"></span>Win $500 Now!</div>
      <div class="tab tab-spam"><span class="tab-spam-dot"></span>Update Chrome</div>
      <div class="tab tab-spam"><span class="tab-spam-dot"></span>Spin to Claim</div>
      <div class="tab tab-spam"><span class="tab-spam-dot"></span>popads.net</div>
      <div class="tab tab-spam"><span class="tab-spam-dot"></span>Fast Download</div>
      `
      }
      <div class="tab-plus">+</div>
      <div class="tab-counter mono">${isOn ? '1 tab open · 0 ad tabs' : '5 surprise ad tabs opened'}</div>
    </div>

    <div class="omnibox-bar">
      <div class="nav-glyphs" aria-hidden="true"><span>&larr;</span><span>&rarr;</span><span>&#8635;</span></div>
      <div class="address-field mono">https://streamkite.example/watch/ocean-floor-ep04</div>
      <div class="ext-pin" title="AdShinobi">
        <img src="${iconDataUri}" alt="" />
        <span class="ext-badge mono">${isOn ? '5' : '!'}</span>
      </div>
    </div>

    <div class="viewport">
      <div class="stream-site-nav">
        <span class="stream-logo">StreamKite</span>
        <div class="stream-links"><span>Documentaries</span><span>Series</span><span>Saved</span></div>
      </div>

      <div class="stream-grid">
        <div>
          <div class="video-frame">
            <div class="scene-art"></div>
            <svg class="scene-svg" viewBox="0 0 800 450" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 320 Q180 260 360 310 T800 280" fill="none" stroke="#38bdf8" stroke-width="1.2" opacity="0.5"/>
              <path d="M0 355 Q220 295 410 340 T800 315" fill="none" stroke="#22c55e" stroke-width="1.2" opacity="0.55"/>
              <path d="M0 390 Q260 335 460 375 T800 355" fill="none" stroke="#38bdf8" stroke-width="1" opacity="0.35"/>
              <circle cx="315" cy="195" r="78" fill="none" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4 6" opacity="0.4"/>
              <circle cx="315" cy="195" r="126" fill="none" stroke="#22c55e" stroke-width="1" opacity="0.22"/>
            </svg>
            <div class="video-hud-top">
              <span class="live-chip">S01 E04 &middot; Ocean Floor Mapping</span>
              <span class="live-chip mono">1080p</span>
            </div>
            ${
              isOn
                ? `<div class="subtitle-bar">At 4,200 meters, sonar picks up the first volcanic ridge.</div>`
                : `
            <div class="scam-layer">
              <div class="scam-win scam-update">
                <div class="scam-update-head"><span>Browser Update Required</span><span>&times;</span></div>
                <div class="scam-update-body">
                  Your media codec is out of date. Install <strong>UpdateSetup.exe</strong> to continue watching.
                  <br/><span class="scam-btn-blue">Download Update</span>
                </div>
              </div>
              <div class="scam-win scam-dl">
                <span>Sponsored &middot; dl-mirror.example</span>
                <strong>FAST DOWNLOAD NOW</strong>
              </div>
              <div class="scam-win scam-prize">
                <strong>CONGRATULATIONS!</strong>
                <p>You were selected for a free gift card. Claim before timer expires.</p>
                <span class="scam-btn-green">Claim Prize</span>
              </div>
            </div>
            `
            }
            <div class="player-controls">
              <div class="scrub"><div class="scrub-bar"></div></div>
              <div class="ctrl-row">
                <div class="ctrl-left mono">
                  <span>${isOn ? '&#10074;&#10074; Playing' : '&#9654; Paused (click hijacked)'}</span>
                  <span>${isOn ? '00:04 / 42:18' : '00:00 / 42:18'}</span>
                </div>
                <span class="mono">CC &nbsp; HD &nbsp; &#x26F6;</span>
              </div>
            </div>
          </div>

          <div class="ep-meta">
            <div>
              <div class="ep-title">Ocean Floor Mapping — Episode 04</div>
              <div class="ep-sub">Simulated streaming site for testing click-trap popups</div>
            </div>
            <div class="ep-status mono">${isOn ? '5 popups stopped · 0 new tabs' : '3 overlays · 5 tabs spawned'}</div>
          </div>
        </div>

        <aside class="real-popup" aria-label="AdShinobi extension popup">
          <div class="rp-head">
            <span class="rp-brand"><img src="${iconDataUri}" alt="" />AdShinobi</span>
            <span class="rp-pause">Pause 15m</span>
          </div>
          <div class="rp-power-card">
            <div class="rp-power-btn">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></svg>
            </div>
            <span class="rp-pill">${isOn ? 'Protection On' : 'Protection Off'}</span>
            <div class="rp-counts">
              <div><span class="rp-num mono">${isOn ? '5' : '0'}</span><span class="rp-lbl">Blocked on this page</span></div>
              <div><span class="rp-num mono">${isOn ? '142' : '137'}</span><span class="rp-lbl">Blocked in 7 days</span></div>
            </div>
          </div>
          <div class="rp-site">
            <div>
              <div class="rp-site-name">streamkite.example</div>
              <div class="rp-site-sub">${isOn ? 'Protection enabled on this site' : 'Off on this site'}</div>
            </div>
            <div class="rp-toggle"></div>
          </div>
          <div class="rp-settings">Settings, sites &amp; AI Slop</div>
        </aside>
      </div>
    </div>

    <div class="demo-footer">
      <span><strong style="color:var(--text);">Interactive demo</strong> — simulated streaming page. Never opens real browser tabs.</span>
      <div class="demo-controls">
        <span class="demo-play-btn">Click Play</span>
        <div class="demo-seg">
          <span class="${!isOn ? 'active-off' : ''}">Off</span>
          <span class="${isOn ? 'active-on' : ''}">AdShinobi On</span>
        </div>
      </div>
    </div>
  </section>
</main>
</body>
</html>`;
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const state of ['off', 'on'] as const) {
      const html = buildPage(state);
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      await page.setContent(html, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUT_DIR, `concept-2-v2-desktop-${state}.png`) });
      await page.close();
    }
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await mobile.setContent(buildPage('off'), { waitUntil: 'networkidle' });
    await mobile.evaluate(() => document.fonts.ready);
    await mobile.waitForTimeout(200);
    await mobile.screenshot({ path: path.join(OUT_DIR, `concept-2-v2-mobile-off.png`) });
    await mobile.close();
    console.log('Rendered Concept 2 v2 previews');
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
