import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test, type BrowserContext } from '@playwright/test';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const EXTENSION_PATH = resolve(CURRENT_DIR, '..', '..', '.output', 'chrome-mv3');
const FIXTURES_DIR = resolve(CURRENT_DIR, 'fixtures');

let fixtureServer: Server;
let fixtureBaseUrl: string;
let userDataDir: string;
let context: BrowserContext;

const ROUTES: Record<string, string> = {
  'https://redirect-lab.example/': '/redirects-suite.html',
  'https://redirect-lab.example/receipt': '/redirects-suite.html',
  'https://dest.example.test/page': '/redirects-suite.html',
  'https://dest.example.test/checkout': '/redirects-suite.html',
  'https://dest.example.test/form-result': '/redirects-suite.html',
  'https://idp.enterprise.test/oauth/authorize': '/redirects-suite.html',
};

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

  userDataDir = mkdtempSync(join(tmpdir(), 'adshinobi-redirects-e2e-'));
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
    const base = url.split('?')[0] ?? url;
    const fixture = ROUTES[url] ?? ROUTES[base];
    if (fixture) {
      const resp = await fetch(`${fixtureBaseUrl}${fixture}`);
      await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: await resp.text() });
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
  await new Promise((r) => setTimeout(r, 400));
});

test.afterAll(async () => {
  await context?.close();
  fixtureServer?.close();
  if (userDataDir) rmSync(userDataDir, { recursive: true, force: true });
});

test('blocks popunders, click hijacks, blank-iframe escapes, detached anchors, hidden forms, and neutralizes invisible overlays', async () => {
  const page = await context.newPage();
  let unwantedPopups = 0;
  context.on('page', (p) => {
    if (p !== page) unwantedPopups++;
  });

  await page.goto('https://redirect-lab.example/', { waitUntil: 'domcontentloaded' });

  // Invisible full-screen overlay neutralized; legitimate modal backdrop preserved
  await expect(page.locator('#evil-overlay')).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('#legit-backdrop')).not.toHaveCSS('pointer-events', 'none');

  // Unsolicited window.open popunder blocked
  const unsolicitedBlocked = await page.evaluate(
    () => window.open('https://popads.net/unsolicited', '_blank') === null,
  );
  expect(unsolicitedBlocked).toBe(true);

  // Video click hijack blocked
  await page.locator('#demo-video').click({ force: true });
  expect(await page.evaluate(() => (window as unknown as { __videoHijackWin: unknown }).__videoHijackWin)).toBeNull();

  // Paragraph text click hijack blocked
  await page.locator('#article-para').click();
  expect(await page.evaluate(() => (window as unknown as { __textHijackWin: unknown }).__textHijackWin)).toBeNull();

  // Fresh blank-iframe contentWindow.open escape blocked
  await page.locator('#iframe-escape-trigger').click();
  expect(
    await page.evaluate(() => (window as unknown as { __iframeEscapeWin: unknown }).__iframeEscapeWin),
  ).toBeNull();

  // Detached programmatic anchor click & hidden form submit blocked
  await page.locator('#detached-anchor-trigger').click();
  await page.locator('#hidden-form-trigger').click();

  await page.waitForTimeout(300);
  expect(unwantedPopups).toBe(0);
  await page.close();
});

test('unwraps tracking redirect links safely while rejecting javascript: payloads', async () => {
  const page = await context.newPage();
  await page.goto('https://redirect-lab.example/', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#wrap-fb')).toHaveAttribute('href', 'https://example.org/fb-dest');
  await expect(page.locator('#wrap-google')).toHaveAttribute('href', 'https://example.org/google-dest');
  await expect(page.locator('#wrap-reddit')).toHaveAttribute('href', 'https://example.org/reddit-dest');
  await expect(page.locator('#wrap-generic')).toHaveAttribute('href', 'https://example.org/out-dest');
  // Must NOT unwrap into javascript: scheme
  await expect(page.locator('#wrap-xss')).toHaveAttribute(
    'href',
    'https://tracker.example/out?url=javascript%3Aalert(1)',
  );

  await page.close();
});

test('preserves legitimate popups: external target=_blank links, button OAuth, async blank-shell checkout, same-site window.open, and form submit', async () => {
  const page = await context.newPage();
  await page.goto('https://redirect-lab.example/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#evil-overlay')).toHaveCSS('pointer-events', 'none');

  // 1. External target=_blank link
  const extPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#legit-external-link').click();
  const extTab = await extPromise;
  await expect(extTab).toHaveURL('https://dest.example.test/page');
  await extTab.close();

  // 2. Button-triggered enterprise OAuth SSO popup
  const oauthPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#legit-oauth-btn').click();
  const oauthTab = await oauthPromise;
  await expect(oauthTab).toHaveURL('https://idp.enterprise.test/oauth/authorize');
  await oauthTab.close();

  // 3. Button-triggered async window.open('', '_blank') checkout
  const checkoutPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#legit-checkout-btn').click();
  const checkoutTab = await checkoutPromise;
  await expect(checkoutTab).toHaveURL('https://dest.example.test/checkout');
  await checkoutTab.close();

  // 4. Same-site window.open('/receipt', '_blank')
  const sameSitePromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#legit-samesite-btn').click();
  const sameSiteTab = await sameSitePromise;
  await expect(sameSiteTab).toHaveURL('https://redirect-lab.example/receipt');
  await sameSiteTab.close();

  // 5. Legitimate <form target="_blank"> submit via submit button
  const formPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#legit-form-submit').click();
  const formTab = await formPromise;
  await expect(formTab).toHaveURL(/https:\/\/dest\.example\.test\/form-result/);
  await formTab.close();

  await page.close();
});
