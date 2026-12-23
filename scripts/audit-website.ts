import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.SITE_URL ?? 'http://127.0.0.1:4321';
const OUT_DIR = path.resolve('docs/website-audit');
fs.mkdirSync(OUT_DIR, { recursive: true });

const ROUTES = ['/', '/features', '/compare', '/privacy', '/faq', '/install', '/changelog', '/blog'];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const failures: string[] = [];

  try {
    // 1. Capture 390, 768, 1440 screenshots & check overflow/images/console
    for (const vp of [
      { name: '390', width: 390, height: 844 },
      { name: '768', width: 768, height: 1024 },
      { name: '1440', width: 1440, height: 900 },
    ]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(BASE + '/', { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);

      // Above-the-fold Off state
      await page.screenshot({ path: path.join(OUT_DIR, `home-${vp.name}-off.png`), fullPage: false });

      // Test interactive demo on 1440 & 390
      const pagesBefore = context.pages().length;
      await page.click('.demo-footer [data-play-btn]');
      await page.waitForTimeout(120);
      const pagesAfterOffPlay = context.pages().length;
      if (pagesAfterOffPlay !== pagesBefore) {
        failures.push(`Demo opened a real tab at ${vp.name}px!`);
      }
      const offStatus = await page.textContent('[data-ep-status]');
      if (!offStatus?.includes('6 popups')) {
        failures.push(`Expected 6 popups after Off Play click at ${vp.name}px, got "${offStatus}"`);
      }

      // Click real AdShinobi Power button inside popup
      await page.click('.rp-power-btn');
      await page.waitForTimeout(400);
      const state = await page.getAttribute('[data-adshinobi-demo]', 'data-state');
      const onStatus = await page.textContent('[data-ep-status]');
      if (state !== 'on' || !onStatus?.includes('6 popups stopped')) {
        failures.push(`Demo did not switch cleanly to On at ${vp.name}px: state=${state}, status=${onStatus}`);
      }

      await page.screenshot({ path: path.join(OUT_DIR, `home-${vp.name}-on.png`), fullPage: false });

      // Scroll through page so lazy images & reveal settle
      await page.evaluate(async () => {
        for (let y = 0; y <= document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 80));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(450);

      await page.screenshot({ path: path.join(OUT_DIR, `home-${vp.name}-full.png`), fullPage: true });

      const layoutCheck = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const brokenImgs = Array.from(document.querySelectorAll('img'))
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.getAttribute('src'));
        return {
          overflow,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          brokenImgs,
        };
      });

      if (layoutCheck.overflow) {
        failures.push(`Horizontal overflow at ${vp.name}px: ${layoutCheck.scrollWidth} > ${layoutCheck.innerWidth}`);
      }
      if (layoutCheck.brokenImgs.length > 0) {
        failures.push(`Broken images at ${vp.name}px: ${layoutCheck.brokenImgs.join(', ')}`);
      }
      if (errors.length > 0) {
        failures.push(`Console errors on / at ${vp.name}px: ${errors.join(' | ')}`);
      }

      console.log(`Viewport ${vp.name}px OK: overflow=${layoutCheck.overflow}, brokenImgs=0, errors=${errors.length}, demo=${onStatus}`);
      await context.close();
    }

    // 2. Crawl all routes & internal links
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const checkedLinks = new Set<string>();

    for (const route of ROUTES) {
      const routeErrors: string[] = [];
      page.removeAllListeners('console');
      page.removeAllListeners('pageerror');
      page.on('console', (m) => {
        if (m.type() === 'error') routeErrors.push(m.text());
      });
      page.on('pageerror', (e) => routeErrors.push(String(e)));

      const res = await page.goto(BASE + route, { waitUntil: 'networkidle' });
      if (!res || res.status() !== 200) {
        failures.push(`Route ${route} returned status ${res?.status()}`);
        continue;
      }

      await page.evaluate(async () => {
        for (let y = 0; y <= document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 50));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(200);

      const info = await page.evaluate(() => {
        const links = Array.from(document.querySelectorAll('a[href]'))
          .map((a) => a.getAttribute('href') || '')
          .filter((h) => h.startsWith('/') && !h.startsWith('//'));
        const brokenImgs = Array.from(document.querySelectorAll('img'))
          .filter((i) => !i.complete || i.naturalWidth === 0)
          .map((i) => i.getAttribute('src'));
        return { links, brokenImgs };
      });

      if (routeErrors.length > 0) failures.push(`Errors on ${route}: ${routeErrors.join(' | ')}`);
      if (info.brokenImgs.length > 0) failures.push(`Broken images on ${route}: ${info.brokenImgs.join(', ')}`);

      for (const link of info.links) {
        const clean = link.split('#')[0];
        if (checkedLinks.has(clean)) continue;
        checkedLinks.add(clean);
        const r = await page.request.get(BASE + clean);
        if (r.status() !== 200) {
          failures.push(`Dead internal link "${clean}" linked from ${route}: HTTP ${r.status()}`);
        }
      }
    }

    console.log(`Checked ${ROUTES.length} routes & ${checkedLinks.size} unique internal links.`);
    await page.close();
  } finally {
    await browser.close();
  }

  if (failures.length > 0) {
    console.error('AUDIT FAILURES:\n- ' + failures.join('\n- '));
    process.exit(1);
  }
  console.log('ALL PLAYWRIGHT WEBSITE AUDITS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
