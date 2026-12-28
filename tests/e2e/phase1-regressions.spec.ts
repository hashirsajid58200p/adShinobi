import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const EXTENSION_PATH = resolve(CURRENT_DIR, '..', '..', '.output', 'chrome-mv3');
const FIXTURES_DIR = resolve(CURRENT_DIR, 'fixtures');

let fixtureServer: Server;
let fixtureBaseUrl: string;
let userDataDir: string;
let context: BrowserContext;
let extensionId: string;

const ROUTES: Record<string, string> = {
  'https://app-regression.example/lab': '/hotfix-regression.html',
  'https://app-regression.example/lab?si=keep_me&pp=2&feature=sso&utm_source=email':
    '/hotfix-regression.html',
  'https://catalog.example.test/?genre=action': '/hotfix-regression.html',
  'https://catalog.example.test/?genre=sci-fi': '/hotfix-regression.html',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=track1&pp=track2&feature=share&t=42':
    '/youtube.html',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42': '/youtube.html',
  'https://meet.google.com/abc-defg-hij': '/google-meet.html',
  'https://www.google.com/search?q=mutation+observer': '/google.html',
  'https://www.google.com/maps/search/coffee': '/google-maps.html',
  'https://stealth-verify.example/page': '/anti-adblock-site.html',
};

const TINY_GREEN_AVATAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="48" fill="#22C55E"/><circle cx="48" cy="36" r="16" fill="#fff"/></svg>`;

function attachErrorCollector(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  return errors;
}

test.beforeAll(async () => {
  fixtureServer = createServer((req, res) => {
    const reqPath = (req.url ?? '/').split('?')[0] ?? '/';
    const safeName = reqPath.replace(/^\/+/, '');
    const html = readFileSync(join(FIXTURES_DIR, safeName), 'utf-8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise<void>((r) => fixtureServer.listen(0, '127.0.0.1', () => r()));
  const addr = fixtureServer.address();
  if (!addr || typeof addr === 'string') throw new Error('Bind failed');
  fixtureBaseUrl = `http://127.0.0.1:${addr.port}`;

  userDataDir = mkdtempSync(join(tmpdir(), 'adshinobi-phase1-e2e-'));
  context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      '--headless=new',
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--no-sandbox',
    ],
  });

  await context.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.startsWith('https://lh3.googleusercontent.com/')) {
      await route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: TINY_GREEN_AVATAR_SVG,
      });
      return;
    }
    const fixture = ROUTES[url];
    if (fixture) {
      const resp = await fetch(`${fixtureBaseUrl}${fixture}`);
      await route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: await resp.text(),
      });
      return;
    }
    if (url.startsWith('chrome-extension://') || url.startsWith('http://127.0.0.1:')) {
      await route.continue();
      return;
    }
    await route.abort();
  });

  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 10_000 });
  const idMatch = /^chrome-extension:\/\/([^/]+)\//.exec(sw.url());
  if (!idMatch?.[1]) throw new Error('Failed to extract extension ID');
  extensionId = idMatch[1];
  await new Promise((r) => setTimeout(r, 350));
});

test.afterAll(async () => {
  await context?.close();
  fixtureServer?.close();
  if (userDataDir) rmSync(userDataDir, { recursive: true, force: true });
});

test('Phase 1.1: New tabs (new tab, middle click, target=_blank, about:blank, blob:) never close themselves', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://app-regression.example/lab', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.getElementById('modal-backdrop')?.remove());

  // 1. Standalone new tab (equivalent to Ctrl+T / + button)
  const freshTab = await context.newPage();
  await page.waitForTimeout(900);
  expect(freshTab.isClosed()).toBe(false);
  await freshTab.close();

  // 2. Middle-click link opens new tab and stays open
  const middleTabPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#target-blank-link').click({ button: 'middle' });
  const middleTab = await middleTabPromise;
  await page.waitForTimeout(900);
  expect(middleTab.isClosed()).toBe(false);
  await middleTab.close();

  // 3. target=_blank, about:blank, and blob: child tabs all remain open past 500ms sweeper window
  for (const selector of ['#target-blank-link', '#blank-tab-link', '#blob-link']) {
    const childPromise = context.waitForEvent('page', { timeout: 5000 });
    await page.locator(selector).click();
    const childTab = await childPromise;
    await page.waitForTimeout(900);
    expect(childTab.isClosed()).toBe(false);
    await childTab.close();
  }

  expect(errors).toEqual([]);
  await page.close();
});

test('Phase 1.2: Webpage cannot forge blocked-redirect toast, inspect closed shadow root, or open arbitrary URLs', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://app-regression.example/lab', { waitUntil: 'domcontentloaded' });

  // Spoofed CustomEvent must not mount a toast
  const forgedToast = await page.evaluate(async () => {
    window.dispatchEvent(
      new CustomEvent('webbroom:redirect-blocked', {
        detail: { targetUrl: 'https://evil.example/phish', targetHost: 'accounts.google.com' },
      }),
    );
    await new Promise((r) => setTimeout(r, 150));
    return Boolean(document.querySelector('[role="status"][aria-live="polite"]'));
  });
  expect(forgedToast).toBe(false);

  // Genuine popunder block mounts a closed-ShadowRoot toast with no fixed ID
  const realToast = await page.evaluate(async () => {
    const blocked = window.open('https://popads.net/pop?zone=99', '_blank') === null;
    await new Promise((r) => setTimeout(r, 150));
    const host = document.querySelector('[role="status"][aria-live="polite"]');
    return {
      blocked,
      present: Boolean(host),
      hasFixedId: Boolean(host?.id),
      shadowOpen: host ? host.shadowRoot !== null : false,
    };
  });
  expect(realToast).toEqual({
    blocked: true,
    present: true,
    hasFixedId: false,
    shadowOpen: false,
  });

  expect(errors).toEqual([]);
  await page.close();
});

test('Phase 1.3: Webpage cannot disable MAIN-world guards via data-* attributes on <html>', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://app-regression.example/lab', { waitUntil: 'domcontentloaded' });

  const stillBlocked = await page.evaluate(() => {
    document.documentElement.setAttribute('data-webbroom-antiredirect', '0');
    document.documentElement.setAttribute('data-webbroom-antiadblock', '0');
    document.documentElement.setAttribute('data-adshinobi-antiredirect', '0');
    document.documentElement.setAttribute('data-adshinobi-antiadblock', '0');
    return window.open('https://popads.net/tamper-check', '_blank') === null;
  });
  expect(stillBlocked).toBe(true);

  expect(errors).toEqual([]);
  await page.close();
});

test('Phase 1.4: Modal backdrops, OAuth popups, async checkouts work; Off-for-this-site disables URL cleanup too', async () => {
  const [sw] = context.serviceWorkers();
  expect(sw).toBeTruthy();

  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://app-regression.example/lab', { waitUntil: 'domcontentloaded' });

  // Modal backdrop preserved
  await expect(page.locator('#modal-backdrop')).not.toHaveCSS('pointer-events', 'none');
  await page.evaluate(() => document.getElementById('modal-backdrop')?.remove());

  // OAuth popup + async blank-shell checkout succeed
  const oauthPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#oauth-btn').click();
  const oauthTab = await oauthPromise;
  await expect(oauthTab).toHaveURL('https://catalog.example.test/?genre=action');
  await oauthTab.close();

  const checkoutPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#checkout-btn').click();
  const checkoutTab = await checkoutPromise;
  await expect(checkoutTab).toHaveURL('https://catalog.example.test/?genre=sci-fi');
  await checkoutTab.close();

  // Enable URL cleanup + allowlist site -> URL cleanup must stay completely off on allowlisted host
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as {
      stripTrackingParams: boolean;
      adBlock: { allowlistedSites: string[] };
    };
    if (settings) {
      settings.stripTrackingParams = true;
      settings.adBlock.allowlistedSites = ['app-regression.example'];
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });

  await page.goto(
    'https://app-regression.example/lab?si=keep_me&pp=2&feature=sso&utm_source=email',
    { waitUntil: 'domcontentloaded' },
  );
  await page.waitForTimeout(300);
  expect(page.url()).toBe(
    'https://app-regression.example/lab?si=keep_me&pp=2&feature=sso&utm_source=email',
  );

  // Clean up allowlist
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as {
      stripTrackingParams: boolean;
      adBlock: { allowlistedSites: string[] };
    };
    if (settings) {
      settings.stripTrackingParams = false;
      settings.adBlock.allowlistedSites = [];
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });

  expect(errors).toEqual([]);
  await page.close();
});

test('Phase 1.5: Incremental overlay scan stays fast, timed pause uses chrome.alarms, URL cleanup scopes si/pp/feature to YouTube', async () => {
  const [sw] = context.serviceWorkers();
  expect(sw).toBeTruthy();

  // 1. Enable URL cleanup -> non-YouTube preserves si/pp/feature; YouTube strips them
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as {
      stripTrackingParams: boolean;
      adBlock: { allowlistedSites: string[] };
    };
    if (settings) {
      settings.stripTrackingParams = true;
      settings.adBlock.allowlistedSites = [];
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });

  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto(
    'https://app-regression.example/lab?si=keep_me&pp=2&feature=sso&utm_source=email',
    { waitUntil: 'domcontentloaded' },
  );
  await page.waitForTimeout(300);
  expect(page.url()).toBe('https://app-regression.example/lab?si=keep_me&pp=2&feature=sso');

  // 2. Rapid 500-node DOM mutation under incremental idle overlay scanner stays responsive
  const mutationElapsedMs = await page.evaluate(async () => {
    const start = performance.now();
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 500; i++) {
      const div = document.createElement('div');
      div.textContent = `item-${i}`;
      frag.appendChild(div);
    }
    document.body.appendChild(frag);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return performance.now() - start;
  });
  expect(mutationElapsedMs).toBeLessThan(1000);

  await page.goto(
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=track1&pp=track2&feature=share&t=42',
    { waitUntil: 'domcontentloaded' },
  );
  await page.waitForTimeout(300);
  expect(page.url()).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42');

  // 3. Timed pause via Popup schedules chrome.alarms (`adshinobi_pause_resume`)
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`, {
    waitUntil: 'domcontentloaded',
  });
  await popup.getByTestId('pause-15m-btn').click();
  await expect(popup.getByTestId('resume-btn')).toBeVisible();

  const alarm = await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    return (await ext.alarms.get('adshinobi_pause_resume')) ?? null;
  });
  expect(alarm).not.toBeNull();

  await popup.getByTestId('resume-btn').click();
  await expect(popup.getByTestId('pause-15m-btn')).toBeVisible();
  await popup.close();

  // Reset stripTrackingParams
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as { stripTrackingParams: boolean };
    if (settings) {
      settings.stripTrackingParams = false;
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });

  expect(errors).toEqual([]);
  await page.close();
});

test('Phase 1.6: Google Meet participant avatars, video tiles, and call controls remain 100% intact', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://meet.google.com/abc-defg-hij', { waitUntil: 'load' });
  await page.waitForTimeout(450);

  const meetCheck = await page.evaluate(() => {
    const alice = document.getElementById('avatar-alice') as HTMLImageElement | null;
    const bob = document.getElementById('avatar-bob') as HTMLImageElement | null;
    const tileOverlay = document.getElementById('tile-alice-overlay');
    const htmlAttrs = Array.from(document.documentElement.attributes).map((a) => a.name);
    return {
      aliceVisible: alice ? getComputedStyle(alice).display !== 'none' : false,
      aliceLoaded: Boolean(alice && alice.complete && alice.naturalWidth > 0),
      aliceFilter: alice ? getComputedStyle(alice).filter : 'missing',
      bobVisible: bob ? getComputedStyle(bob).display !== 'none' : false,
      bobLoaded: Boolean(bob && bob.complete && bob.naturalWidth > 0),
      overlayPointerEvents: tileOverlay ? getComputedStyle(tileOverlay).pointerEvents : 'missing',
      leakedAttrs: htmlAttrs.filter((n) => /adshinobi|webbroom/i.test(n)),
    };
  });

  expect(meetCheck.aliceVisible).toBe(true);
  expect(meetCheck.aliceLoaded).toBe(true);
  expect(meetCheck.aliceFilter).toBe('none');
  expect(meetCheck.bobVisible).toBe(true);
  expect(meetCheck.bobLoaded).toBe(true);
  expect(meetCheck.overlayPointerEvents).not.toBe('none');
  expect(meetCheck.leakedAttrs).toEqual([]);

  await page.locator('#mic-toggle').click();
  await expect(page.locator('#mic-toggle')).toHaveAttribute('data-toggled', 'true');

  expect(errors).toEqual([]);
  await page.close();
});

test('Phase 1.7: Disabling protection for a platform site clears pre-paint CSS gates and restores hidden blocks', async () => {
  const [sw] = context.serviceWorkers();
  expect(sw).toBeTruthy();

  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://www.google.com/search?q=mutation+observer', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.locator('#ai-overview-block')).toBeHidden();
  await expect(page.locator('#tads')).toBeHidden();

  // Disable protection on google.com (same action as per-site toggle / 15m site pause in Popup)
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as { adBlock: { allowlistedSites: string[] } };
    if (settings) {
      settings.adBlock.allowlistedSites = ['google.com'];
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });

  await expect(page.locator('#ai-overview-block')).toBeVisible();
  await expect(page.locator('#tads')).toBeVisible();
  const gateAttrs = await page.evaluate(() => ({
    aio: document.documentElement.getAttribute('data-adshinobi-google-aio'),
    ads: document.documentElement.getAttribute('data-adshinobi-google-ads'),
  }));
  expect(gateAttrs).toEqual({ aio: null, ads: null });

  // Restore clean allowlist
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as { adBlock: { allowlistedSites: string[] } };
    if (settings) {
      settings.adBlock.allowlistedSites = [];
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });

  await expect(page.locator('#ai-overview-block')).toBeHidden();
  expect(errors).toEqual([]);
  await page.close();
});

test('Phase 1.8: Live MV3 DNR engine blocks/surrogates ad networks stealthily with zero DOM/window fingerprints', async () => {
  const [sw] = context.serviceWorkers();
  expect(sw).toBeTruthy();

  // Verify all 7 bundled DNR rulesets are enabled in Chromium right now
  const enabledRulesets = await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    return ext.declarativeNetRequest.getEnabledRulesets();
  });
  expect(enabledRulesets.sort()).toEqual([
    'ad_redirects',
    'annoyances_streaming',
    'badware_urlhaus',
    'easylist_1',
    'easylist_2',
    'easyprivacy_1',
    'easyprivacy_2',
    'popunder_redirects',
    'ublock_core',
  ]);

  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://stealth-verify.example/page', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);

  // 1. Live DNR script surrogate redirects: real <script> loads for AdSense & GPT succeed locally via /noop/*
  const surrogateCheck = await page.evaluate(async () => {
    const loadScript = (src: string) =>
      new Promise<'loaded' | 'error'>((resolveLoad) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => resolveLoad('loaded');
        s.onerror = () => resolveLoad('error');
        document.head.appendChild(s);
      });

    const adsbygoogleStatus = await loadScript(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
    );
    const gptStatus = await loadScript('https://securepubads.g.doubleclick.net/tag/js/gpt.js');

    let popadsBlocked = false;
    try {
      await fetch('https://popads.net/pop.js');
    } catch {
      popadsBlocked = true;
    }

    const w = window as unknown as {
      adsbygoogle?: { loaded?: boolean; push?: unknown };
      googletag?: { apiReady?: boolean; pubads?: unknown };
    };
    return {
      adsbygoogleStatus,
      adsbygoogleLoaded: Boolean(w.adsbygoogle?.loaded && typeof w.adsbygoogle?.push === 'function'),
      gptStatus,
      gptReady: Boolean(w.googletag?.apiReady && typeof w.googletag?.pubads === 'function'),
      popadsBlocked,
    };
  });

  expect(surrogateCheck).toEqual({
    adsbygoogleStatus: 'loaded',
    adsbygoogleLoaded: true,
    gptStatus: 'loaded',
    gptReady: true,
    popadsBlocked: true,
  });

  // 2. Stealth & undetectable Proxy wrapping + zero DOM/window fingerprints + bait immunity
  const stealthResult = await page.evaluate(() => {
    const openNative = Function.prototype.toString.call(window.open).includes('[native code]');
    const anchorClickNative = Function.prototype.toString
      .call(HTMLAnchorElement.prototype.click)
      .includes('[native code]');
    const formSubmitNative = Function.prototype.toString
      .call(HTMLFormElement.prototype.submit)
      .includes('[native code]');
    const hasExtensionGlobals = Object.getOwnPropertyNames(window).some((k) =>
      /adshinobi|webbroom/i.test(k),
    );
    const hasExtensionHtmlAttrs = Array.from(document.documentElement.attributes).some((a) =>
      /adshinobi|webbroom/i.test(a.name),
    );
    const bait = document.getElementById('empty-ad-bait');
    const baitRect = bait ? bait.getBoundingClientRect() : null;
    return {
      openNative,
      anchorClickNative,
      formSubmitNative,
      hasExtensionGlobals,
      hasExtensionHtmlAttrs,
      baitVisible: Boolean(bait && getComputedStyle(bait).display !== 'none' && (baitRect?.height ?? 0) >= 10),
      stealthEl: document.getElementById('stealth-fingerprint')?.textContent,
    };
  });

  expect(stealthResult.openNative).toBe(true);
  expect(stealthResult.anchorClickNative).toBe(true);
  expect(stealthResult.formSubmitNative).toBe(true);
  expect(stealthResult.hasExtensionGlobals).toBe(false);
  expect(stealthResult.hasExtensionHtmlAttrs).toBe(false);
  expect(stealthResult.baitVisible).toBe(true);
  expect(stealthResult.stealthEl).toBe('clean');

  // Anti-adblock walls hidden, blur stripped, scroll unlocked, IAB ad iframes hidden
  await expect(page.locator('#fc-wall')).toBeHidden();
  await expect(page.locator('#adblocker-popup')).toBeHidden();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.locator('#fp-sidebar-wrap')).toBeHidden();
  await expect(page.locator('#article-content')).toHaveCSS('filter', 'none');
  await expect(page.locator('body')).toHaveCSS('overflow', 'auto');

  const jsErrors = errors.filter((e) => !e.includes('Failed to load resource'));
  expect(jsErrors).toEqual([]);
  await page.close();
});

test('Phase 1.9: Google Maps on www.google.com/maps stays 100% visible even with Sponsored labels', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://www.google.com/maps/search/coffee', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(300);

  await expect(page.locator('#app-container')).toBeVisible();
  await expect(page.locator('#map-canvas')).toBeVisible();
  await expect(page.locator('#organic-pin')).toBeVisible();
  const attrs = await page.evaluate(() =>
    Array.from(document.documentElement.attributes)
      .map((a) => a.name)
      .filter((n) => /adshinobi|webbroom/i.test(n)),
  );
  expect(attrs).toEqual([]);
  expect(errors).toEqual([]);
  await page.close();
});
