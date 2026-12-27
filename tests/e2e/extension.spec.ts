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

const TARGET_ROUTES: Record<string, string> = {
  'https://www.youtube.com/': '/youtube.html',
  'https://www.youtube.com/watch?v=trap1': '/redirect-trap.html',
  'https://www.google.com/search?q=mutation+observer': '/google.html',
  'https://www.reddit.com/r/programming/': '/reddit.html',
  'https://x.com/home': '/x.html',
  'https://www.instagram.com/': '/instagram.html',
  'https://www.facebook.com/': '/facebook.html',
  'https://www.linkedin.com/feed/': '/linkedin.html',
  'https://www.tiktok.com/foryou': '/tiktok.html',
  'https://stream-demo.example/watch/12': '/streaming-portal.html',
  'https://movies.example.test/': '/clickunder-portal.html',
  'https://catalog.example.test/?genre=action': '/clickunder-portal.html',
  'https://catalog.example.test/?genre=sci-fi': '/clickunder-portal.html',
  'https://news-portal-demo.example/story/1': '/anti-adblock-site.html',
  'https://app-regression.example/lab': '/hotfix-regression.html',
  'https://app-regression.example/lab?si=keep_me&pp=2&feature=sso&utm_source=email': '/hotfix-regression.html',
};

function attachErrorCollector(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

async function dismissTourIfVisible(page: Page): Promise<void> {
  const skipBtn = page.getByTestId('tour-skip-btn');
  if (await skipBtn.isVisible({ timeout: 800 }).catch(() => false)) {
    await skipBtn.click();
  }
}

async function setAiSlopEnabled(enabled: boolean): Promise<void> {
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`, {
    waitUntil: 'domcontentloaded',
  });
  await dismissTourIfVisible(options);
  await options.getByTestId('tab-sensitivity').click();
  const toggle = options.getByTestId('options-toggle-ai-slop');
  const current = await toggle.getAttribute('aria-checked');
  if ((current === 'true') !== enabled) {
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', enabled ? 'true' : 'false');
  }
  await options.close();
}

test.beforeAll(async () => {
  fixtureServer = createServer((req, res) => {
    const reqPath = (req.url ?? '/').split('?')[0] ?? '/';
    const safeName = reqPath.replace(/^\/+/, '');
    if (!/^[a-z0-9-]+\.html$/.test(safeName)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const html = readFileSync(join(FIXTURES_DIR, safeName), 'utf-8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  await new Promise<void>((resolveListen) => {
    fixtureServer.listen(0, '127.0.0.1', () => resolveListen());
  });
  const addr = fixtureServer.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind local fixture server');
  }
  fixtureBaseUrl = `http://127.0.0.1:${addr.port}`;

  userDataDir = mkdtempSync(join(tmpdir(), 'adshinobi-e2e-'));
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
    const fixturePath = TARGET_ROUTES[url];
    if (fixturePath) {
      const resp = await fetch(`${fixtureBaseUrl}${fixturePath}`);
      const body = await resp.text();
      await route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body,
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
  if (!sw) {
    sw = await context.waitForEvent('serviceworker', { timeout: 10_000 });
  }
  const swUrl = sw.url();
  const idMatch = /^chrome-extension:\/\/([^/]+)\//.exec(swUrl);
  if (!idMatch?.[1]) {
    throw new Error(`Unable to extract extension ID from service worker URL: ${swUrl}`);
  }
  extensionId = idMatch[1];
});

test.afterAll(async () => {
  await context?.close();
  fixtureServer?.close();
  if (userDataDir) {
    rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('YouTube: hides Shorts/watched/Mixes/Playables by default; optional AI Slop collapses clickbait only when toggled ON', async () => {
  await setAiSlopEnabled(false);

  const page = await context.newPage();
  const errors = attachErrorCollector(page);

  await page.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#shorts-shelf')).toBeHidden();
  await expect(page.locator('#nav-shorts')).toBeHidden();
  await expect(page.locator('#playables-shelf')).toBeHidden();
  await expect(page.locator('#mix-card')).toBeHidden();
  await expect(page.locator('#card-watched')).toBeHidden();
  // AI Slop is optional & OFF by default -> clickbait stays untouched
  await expect(page.locator('#card-clickbait')).toBeVisible();
  await expect(page.locator('#card-clean')).toBeVisible();

  // Enable optional AI Slop Remover -> clickbait collapses live!
  await setAiSlopEnabled(true);
  await expect(page.locator('#card-clickbait')).toBeHidden();

  // Click "Show anyway" inside Shadow DOM collapse stub and verify hide reason is shown
  const ytStub = page.locator('[data-adshinobi-ui="stub"]').first();
  await expect(ytStub.locator('.reason')).not.toBeEmpty();
  await expect(ytStub.locator('.score')).toHaveText(/\d+\/100/);
  const showAnywayBtn = ytStub.locator('button[data-action="show"]');
  await expect(showAnywayBtn).toHaveText('Show anyway');
  await expect(showAnywayBtn).toBeVisible();
  await showAnywayBtn.click();
  await expect(page.locator('#card-clickbait')).toBeVisible();

  await setAiSlopEnabled(false);
  expect(errors).toEqual([]);
  await page.close();
});

test('Google Search: hides AI Overview, Sponsored, Short videos, SEO spam farm; keeps MDN with Block site', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);

  await page.goto('https://www.google.com/search?q=mutation+observer', {
    waitUntil: 'domcontentloaded',
  });

  await expect(page.locator('#ai-overview-block')).toBeHidden();
  await expect(page.locator('#tads')).toBeHidden();
  await expect(page.locator('#short-videos-block')).toBeHidden();
  await expect(page.locator('#spam-result')).toBeHidden();
  await expect(page.locator('#clean-result')).toBeVisible();
  await expect(
    page.locator('#clean-result [data-adshinobi-ui="block-site"]'),
  ).toBeVisible();

  expect(errors).toEqual([]);
  await page.close();
});

test('Reddit & X: hide promoted/clutter always; optional AI Slop collapses slop & bot replies when enabled', async () => {
  await setAiSlopEnabled(true);

  const rdPage = await context.newPage();
  const rdErrors = attachErrorCollector(rdPage);
  await rdPage.goto('https://www.reddit.com/r/programming/', { waitUntil: 'domcontentloaded' });

  await expect(rdPage.locator('#sh-ad-1')).toBeHidden();
  await expect(rdPage.locator('#old-ad')).toBeHidden();
  await expect(rdPage.locator('#sh-slop-post')).toBeHidden();
  await expect(rdPage.locator('#sh-bot-comment')).toBeHidden();
  await expect(rdPage.locator('#sh-clean-post')).toBeVisible();

  const firstStub = rdPage.locator('[data-adshinobi-ui="stub"]').first();
  await expect(firstStub.locator('.reason')).toContainText(/AI|cliché|listicle|bait|reply/i);
  await expect(firstStub.locator('.score')).toHaveText(/\d+\/100/);
  const firstStubBtn = firstStub.locator('button[data-action="show"]');
  await expect(firstStubBtn).toHaveText('Show anyway');
  await firstStubBtn.click();
  await expect(rdPage.locator('#sh-slop-post')).toBeVisible();
  expect(rdErrors).toEqual([]);
  await rdPage.close();

  const xPage = await context.newPage();
  const xErrors = attachErrorCollector(xPage);
  await xPage.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });

  await expect(xPage.locator('#sidebar-wtf')).toBeHidden();
  await expect(xPage.locator('#sidebar-trending')).toBeHidden();
  await expect(xPage.locator('#cell-ad')).toBeHidden();
  await expect(xPage.locator('#tweet-slop')).toBeHidden();
  await expect(xPage.locator('#tweet-reply-bot')).toBeHidden();
  await expect(xPage.locator('#tweet-clean')).toBeVisible();
  expect(xErrors).toEqual([]);
  await xPage.close();

  await setAiSlopEnabled(false);
});

test('Instagram, Facebook, LinkedIn & TikTok: clean Reels, Sponsored, Suggested, LIVE & promo nags', async () => {
  const igPage = await context.newPage();
  const igErrors = attachErrorCollector(igPage);
  await igPage.goto('https://www.instagram.com/', { waitUntil: 'domcontentloaded' });
  await expect(igPage.locator('#ig-nav-reels')).toBeHidden();
  await expect(igPage.locator('#ig-sponsored-post')).toBeHidden();
  await expect(igPage.locator('#ig-reel-post')).toBeHidden();
  await expect(igPage.locator('#ig-clean-post')).toBeVisible();
  expect(igErrors).toEqual([]);
  await igPage.close();

  const fbPage = await context.newPage();
  const fbErrors = attachErrorCollector(fbPage);
  await fbPage.goto('https://www.facebook.com/', { waitUntil: 'domcontentloaded' });
  await expect(fbPage.locator('#fb-reels-shelf')).toBeHidden();
  await expect(fbPage.locator('#fb-sponsored-unit')).toBeHidden();
  await expect(fbPage.locator('#fb-pymk-unit')).toBeHidden();
  await expect(fbPage.locator('#fb-clean-unit')).toBeVisible();
  expect(fbErrors).toEqual([]);
  await fbPage.close();

  const liPage = await context.newPage();
  const liErrors = attachErrorCollector(liPage);
  await liPage.goto('https://www.linkedin.com/feed/', { waitUntil: 'domcontentloaded' });
  await expect(liPage.locator('#li-news-module')).toBeHidden();
  await expect(liPage.locator('#li-promoted')).toBeHidden();
  await expect(liPage.locator('#li-suggested')).toBeHidden();
  await expect(liPage.locator('#li-clean')).toBeVisible();
  expect(liErrors).toEqual([]);
  await liPage.close();

  const ttPage = await context.newPage();
  const ttErrors = attachErrorCollector(ttPage);
  await ttPage.goto('https://www.tiktok.com/foryou', { waitUntil: 'domcontentloaded' });
  await expect(ttPage.locator('#tt-promo-nag')).toBeHidden();
  await expect(ttPage.locator('#tt-sponsored')).toBeHidden();
  await expect(ttPage.locator('#tt-live')).toBeHidden();
  await expect(ttPage.locator('#tt-clean')).toBeVisible();
  expect(ttErrors).toEqual([]);
  await ttPage.close();
});

test('Video Streaming Portal: universal AdBlocker & Anti-Redirect Shield work out-of-the-box', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  let unexpectedPopupOpened = false;
  context.on('page', (p) => {
    if (p !== page) unexpectedPopupOpened = true;
  });

  await page.goto('https://stream-demo.example/watch/12', {
    waitUntil: 'domcontentloaded',
  });

  // 1. Cosmetic ads, ad iframe, sticky banner, obfuscated Stake banner & anti-adblock modal all hidden automatically
  await expect(page.locator('#top-adsense')).toBeHidden();
  await expect(page.locator('#adsterra-frame')).toBeHidden();
  await expect(page.locator('#sticky-bottom-ad')).toBeHidden();
  await expect(page.locator('#x9k-bar')).toBeHidden();
  await expect(page.locator('#anti-adblock-wall')).toBeHidden();

  // 2. Body scroll unlocked & video player + title intact
  await expect(page.locator('body')).toHaveCSS('overflow', 'auto');
  await expect(page.locator('#stream-player')).toBeVisible();
  await expect(page.locator('#episode-title')).toBeVisible();

  // 3. Invisible overlay neutralized & click-hijack popunders (including timeline fresh-iframe escape) blocked with zero tabs opened
  await expect(page.locator('#invisible-trap')).toHaveCSS('pointer-events', 'none');
  await page.locator('#stream-player').click({ force: true });
  await expect(page.locator('[role="status"][aria-live="polite"]')).toBeVisible();
  await page.locator('#video-timeline').click();
  await expect(page.locator('[role="status"][aria-live="polite"]')).toBeVisible();
  expect(unexpectedPopupOpened).toBe(false);

  // Stealth check: zero extension brand IDs or `data-*` attributes leaked in normal page DOM
  const leakedFingerprints = await page.evaluate(() => {
    const html = document.documentElement.outerHTML;
    return /webbroom|adshinobi/i.test(html);
  });
  expect(leakedFingerprints).toBe(false);

  expect(errors).toEqual([]);
  await page.close();
});

test('Anti-Redirect Shield on YouTube trap: neutralizes overlay, blocks video/text hijacks & unwraps links', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  let unexpectedPopupOpened = false;
  context.on('page', (p) => {
    if (p !== page) unexpectedPopupOpened = true;
  });

  await page.goto('https://www.youtube.com/watch?v=trap1', {
    waitUntil: 'domcontentloaded',
  });

  await expect(page.locator('#invisible-trap')).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('#wrapped-link')).toHaveAttribute(
    'href',
    'https://developer.mozilla.org/en-US/',
  );

  await page.locator('#main-video').click({ force: true });
  await expect(page.locator('[role="status"][aria-live="polite"]')).toBeVisible();
  expect(unexpectedPopupOpened).toBe(false);

  await page.locator('#article-text').click();
  await expect(page.locator('[role="status"][aria-live="polite"]')).toBeVisible();
  expect(unexpectedPopupOpened).toBe(false);

  expect(errors).toEqual([]);
  await page.close();
});

test('First-click clickunder hijack: blocks popunder & lands directly on target card on 1st click', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  const openedUrls: string[] = [];

  await page.goto('https://movies.example.test/', { waitUntil: 'domcontentloaded' });

  // Hover + click featured card ONCE -> must block clickunder and rescue navigation directly to catalog.example.test/?genre=action
  const popupPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#featured-card').hover();
  await page.locator('#featured-card').click();

  const newTab = await popupPromise;
  await newTab.waitForLoadState('domcontentloaded');
  openedUrls.push(newTab.url());

  expect(openedUrls.some((u) => u.includes('1xlite-368592.top'))).toBe(false);
  expect(newTab.url()).toBe('https://catalog.example.test/?genre=action');
  await expect(page.locator('[role="status"][aria-live="polite"]')).toBeVisible();
  await newTab.close();

  // Test mousedown href-swap card -> must restore original href and land on catalog.example.test/?genre=sci-fi
  const swapPopupPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#swap-card').hover();
  await page.locator('#swap-card').click();
  const swapTab = await swapPopupPromise;
  await swapTab.waitForLoadState('domcontentloaded');
  expect(swapTab.url()).toBe('https://catalog.example.test/?genre=sci-fi');
  await swapTab.close();

  expect(errors).toEqual([]);
  await page.close();
});

test('Anti-Adblock Walls & Stealth: bait immunity, wall neutralization, stealth fingerprints & first-party IAB ad hiding (no test-site special-casing)', async () => {
  const page = await context.newPage();
  const errors = attachErrorCollector(page);

  await page.goto('https://news-portal-demo.example/story/1', {
    waitUntil: 'domcontentloaded',
  });

  await expect(page.locator('#empty-ad-bait')).toBeVisible();
  await expect(page.locator('#stealth-fingerprint')).toHaveText('clean');
  await expect(page.locator('#fc-wall')).toBeHidden();
  await expect(page.locator('#adblocker-popup')).toBeHidden();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.locator('#fp-sidebar-wrap')).toBeHidden();
  await expect(page.locator('#fp-under-wrap')).toBeHidden();
  await expect(page.locator('#article-content')).toHaveCSS('filter', 'none');
  await expect(page.locator('body')).toHaveCSS('overflow', 'auto');

  // Blocked ad-bait network probes legitimately emit Chromium net::ERR_BLOCKED_BY_CLIENT
  const jsErrors = errors.filter((e) => !e.includes('Failed to load resource'));
  expect(jsErrors).toEqual([]);
  await page.close();
});

test('AdShinobi Popup & Modular Options UX: simplified popup, keyboard tabs, zero WebBroom strings, live pause/resume', async () => {
  const ytPage = await context.newPage();
  const ytErrors = attachErrorCollector(ytPage);
  await ytPage.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded' });
  await expect(ytPage.locator('#shorts-shelf')).toBeHidden();

  // 1. Options: verify zero user-visible "WebBroom" text across all 6 modular tabs + arrow-key tab navigation
  const optionsPage = await context.newPage();
  const optErrors = attachErrorCollector(optionsPage);
  await optionsPage.goto(`chrome-extension://${extensionId}/options.html`, {
    waitUntil: 'domcontentloaded',
  });

  await expect(optionsPage.locator('h1')).toHaveText('AdShinobi Settings');
  const skipTourBtn = optionsPage.getByTestId('tour-skip-btn');
  if (await skipTourBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await skipTourBtn.click();
  }

  for (const tabId of [
    'analytics',
    'shield',
    'sites',
    'sensitivity',
    'lists',
    'tester',
    'backup',
  ] as const) {
    await optionsPage.getByTestId(`tab-${tabId}`).click();
    const visibleText = await optionsPage.locator('body').innerText();
    expect(visibleText).not.toMatch(/webbroom/i);
  }

  // Analytics tab shows KPI grid, chart, and default-OFF Incognito stats toggle
  await optionsPage.getByTestId('tab-analytics').click();
  await expect(optionsPage.getByTestId('analytics-kpi-grid')).toBeVisible();
  await expect(optionsPage.getByTestId('analytics-daily-chart')).toBeVisible();
  await expect(optionsPage.getByTestId('toggle-incognito-stats')).toHaveAttribute(
    'aria-checked',
    'false',
  );

  // Keyboard ArrowDown moves between tabs cleanly
  await optionsPage.getByTestId('tab-shield').focus();
  await optionsPage.keyboard.press('ArrowDown');
  await expect(optionsPage.getByTestId('tab-sites')).toHaveAttribute('aria-selected', 'true');

  // Platforms grid -> detail -> back
  await expect(optionsPage.locator('[data-testid^="platform-card-"]')).toHaveCount(17);
  await optionsPage.getByTestId('platform-card-youtube').click();
  await expect(optionsPage.getByTestId('platform-detail-youtube')).toBeVisible();
  await optionsPage.getByTestId('platforms-back-btn').click();
  await expect(optionsPage.locator('[data-testid^="platform-card-"]')).toHaveCount(17);

  // Slop Tester panel
  await optionsPage.getByTestId('tab-tester').click();
  await expect(optionsPage.getByTestId('slop-tester-verdict')).toHaveText('Would be hidden');
  await optionsPage.getByRole('button', { name: 'Sample Human Post' }).click();
  await expect(optionsPage.getByTestId('slop-tester-verdict')).toHaveText('Looks human');

  // AI Slop panel (off by default, sensitivity persists across reload)
  await optionsPage.getByTestId('tab-sensitivity').click();
  await expect(optionsPage.getByTestId('options-toggle-ai-slop')).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await optionsPage.getByRole('radio', { name: /Strict/i }).click();
  await optionsPage.reload({ waitUntil: 'domcontentloaded' });
  await optionsPage.getByTestId('tab-sensitivity').click();
  await expect(optionsPage.getByRole('radio', { name: /Strict/i })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await optionsPage.getByRole('radio', { name: /Balanced/i }).click();

  await expect(optionsPage.getByTestId('link-patreon')).toHaveAttribute(
    'href',
    'https://www.patreon.com/HashirSajid/posts/tip-adshinobi-179518135',
  );
  await expect(optionsPage.getByTestId('link-x')).toHaveAttribute('href', 'https://x.com/hs58200p');
  await expect(optionsPage.getByTestId('link-discord')).toHaveAttribute(
    'href',
    'https://discord.com/users/1348037205976940547',
  );
  await expect(optionsPage.getByTestId('link-github')).toHaveAttribute(
    'href',
    'https://github.com/hashirsajid58200p',
  );

  // 2. Simplified Popup UX: main switch, blocked count, per-site switch, pause — no advanced options, zero WebBroom text
  const popupPage = await context.newPage();
  const popupErrors = attachErrorCollector(popupPage);
  await popupPage.goto(`chrome-extension://${extensionId}/popup.html`, {
    waitUntil: 'domcontentloaded',
  });

  await expect(popupPage.locator('h1')).toHaveText('AdShinobi');
  expect(await popupPage.locator('body').innerText()).not.toMatch(/webbroom/i);
  await expect(popupPage.getByTestId('main-power-switch')).toHaveAttribute('aria-checked', 'true');
  await expect(popupPage.getByTestId('session-count')).toBeVisible();
  await expect(popupPage.getByTestId('active-site-hero')).toBeVisible();
  await expect(popupPage.getByTestId('active-site-power')).toBeVisible();
  await expect(popupPage.getByTestId('popup-ai-slop-toggle')).toBeVisible();
  // Advanced controls must stay out of popup
  await expect(popupPage.getByTestId('toggle-adblock')).toHaveCount(0);
  await expect(popupPage.locator('[data-testid^="site-pill-"]')).toHaveCount(0);

  // Keyboard toggle on main switch + Pause/Resume updates live YouTube tab
  await popupPage.getByTestId('main-power-switch').focus();
  await popupPage.keyboard.press('Space');
  await expect(popupPage.getByTestId('main-power-switch')).toHaveAttribute('aria-checked', 'false');
  await expect(ytPage.locator('#shorts-shelf')).toBeVisible();
  await popupPage.keyboard.press('Space');
  await expect(popupPage.getByTestId('main-power-switch')).toHaveAttribute('aria-checked', 'true');
  await expect(ytPage.locator('#shorts-shelf')).toBeHidden();

  await popupPage.getByTestId('pause-15m-btn').click();
  await expect(popupPage.getByTestId('resume-btn')).toBeVisible();
  await expect(ytPage.locator('#shorts-shelf')).toBeVisible();

  await popupPage.getByTestId('resume-btn').click();
  await expect(popupPage.getByTestId('pause-15m-btn')).toBeVisible();
  await expect(ytPage.locator('#shorts-shelf')).toBeHidden();

  expect(ytErrors).toEqual([]);
  expect(optErrors).toEqual([]);
  expect(popupErrors).toEqual([]);

  await popupPage.close();
  await optionsPage.close();
  await ytPage.close();
});

test('Upgrade migration from WebBroom v1.0.1 preserves saved settings and stats under AdShinobi keys', async () => {
  const [sw] = context.serviceWorkers();
  expect(sw).toBeTruthy();

  // Seed legacy v1.0.1 storage keys and remove new keys to simulate a real extension upgrade
  const prevSnapshot = await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const prev = await ext.storage.local.get(['adshinobi_settings', 'adshinobi_stats']);
    await ext.storage.local.remove(['adshinobi_settings', 'adshinobi_stats']);
    await ext.storage.local.set({
      webbroom_settings: {
        schemaVersion: 4,
        globalEnabled: true,
        stripTrackingParams: true,
        aiSlop: { enabled: false, mode: 'collapse', sensitivity: 'light' },
        adBlock: { enabled: true, allowlistedSites: ['legacy-bank.example'] },
        antiRedirect: { enabled: true, trustedSites: ['legacy-sso.example'] },
        sites: {
          youtube: { enabled: true, blockedChannels: ['LegacyBlockedChannel'] },
        },
      },
      webbroom_stats: {
        totals: { ads: 77, redirects: 11, shorts: 5, watched: 0, aiOverview: 0, aiSlop: 0, domains: 0 },
        daily: {},
      },
    });
    return prev;
  });

  // Opening Options triggers transparent storage migration
  const optionsPage = await context.newPage();
  await optionsPage.goto(`chrome-extension://${extensionId}/options.html`, {
    waitUntil: 'domcontentloaded',
  });
  await dismissTourIfVisible(optionsPage);
  await optionsPage.getByTestId('tab-shield').click();
  await expect(optionsPage.locator('body')).toContainText('legacy-bank.example');
  await expect(optionsPage.locator('body')).toContainText('legacy-sso.example');
  await optionsPage.close();

  // Verify storage migrated cleanly to adshinobi_* keys and removed legacy webbroom_* keys
  const migratedState = await sw!.evaluate(async (snapshot) => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const raw = await ext.storage.local.get([
      'adshinobi_settings',
      'adshinobi_stats',
      'webbroom_settings',
      'webbroom_stats',
    ]);
    const settings = raw.adshinobi_settings as {
      stripTrackingParams?: boolean;
      adBlock?: { allowlistedSites?: string[] };
      antiRedirect?: { trustedSites?: string[] };
      sites?: { youtube?: { blockedChannels?: string[] } };
    };
    const stats = raw.adshinobi_stats as { totals?: { ads?: number; redirects?: number } };
    await ext.storage.local.set(snapshot as Record<string, unknown>);
    return {
      stripTrackingParams: settings?.stripTrackingParams,
      allowlistedSites: settings?.adBlock?.allowlistedSites,
      trustedSites: settings?.antiRedirect?.trustedSites,
      blockedChannels: settings?.sites?.youtube?.blockedChannels,
      adsTotal: stats?.totals?.ads,
      redirectsTotal: stats?.totals?.redirects,
      legacySettingsRemoved: raw.webbroom_settings === undefined,
      legacyStatsRemoved: raw.webbroom_stats === undefined,
    };
  }, prevSnapshot);

  expect(migratedState.stripTrackingParams).toBe(true);
  expect(migratedState.allowlistedSites).toEqual(['legacy-bank.example']);
  expect(migratedState.trustedSites).toEqual(['legacy-sso.example']);
  expect(migratedState.blockedChannels).toEqual(['LegacyBlockedChannel']);
  expect(migratedState.adsTotal).toBe(77);
  expect(migratedState.redirectsTotal).toBe(11);
  expect(migratedState.legacySettingsRemoved).toBe(true);
  expect(migratedState.legacyStatsRemoved).toBe(true);
});

test('Hotfix 1.0.1 regressions: child tabs stay open, toast/guards resist tampering, OAuth/checkout work, alarms & URL cleanup behave safely', async () => {
  const [sw] = context.serviceWorkers();
  expect(sw).toBeTruthy();

  const page = await context.newPage();
  const errors = attachErrorCollector(page);
  await page.goto('https://app-regression.example/lab', { waitUntil: 'domcontentloaded' });

  // 1.4 Legitimate modal backdrop stays clickable (not wrongly neutralized), then dismiss it to click controls below
  await expect(page.locator('#modal-backdrop')).not.toHaveCSS('pointer-events', 'none');
  await page.evaluate(() => document.getElementById('modal-backdrop')?.remove());

  // 1.1 Legitimate blob:, data:, and target=_blank child tabs must NOT be closed after 500ms
  const blobTabPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#blob-link').click();
  const blobTab = await blobTabPromise;
  await page.waitForTimeout(900);
  expect(blobTab.isClosed()).toBe(false);
  await blobTab.close();

  const aboutBlankTabPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#blank-tab-link').click();
  const aboutBlankTab = await aboutBlankTabPromise;
  await page.waitForTimeout(900);
  expect(aboutBlankTab.isClosed()).toBe(false);
  await aboutBlankTab.close();

  const blankLinkPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#target-blank-link').click();
  const blankLinkTab = await blankLinkPromise;
  await page.waitForTimeout(900);
  expect(blankLinkTab.isClosed()).toBe(false);
  await blankLinkTab.close();

  // 1.2 Page cannot forge webbroom:redirect-blocked toast, inspect closed shadow root, or mutate trustedSites
  const spoofCheck = await page.evaluate(async () => {
    window.dispatchEvent(
      new CustomEvent('webbroom:redirect-blocked', {
        detail: {
          targetUrl: 'https://evil.example/phish',
          targetHost: 'accounts.google.com',
        },
      }),
    );
    await new Promise((r) => setTimeout(r, 150));
    return { toastInjectedBySpoof: Boolean(document.querySelector('[role="status"][aria-live="polite"]')) };
  });
  expect(spoofCheck.toastInjectedBySpoof).toBe(false);

  // Trigger a genuine popunder block and confirm shadowRoot is CLOSED (null from page JS) and no fixed extension ID exists
  const realBlockCheck = await page.evaluate(async () => {
    const blocked = window.open('https://popads.net/pop?zone=1', '_blank') === null;
    await new Promise((r) => setTimeout(r, 150));
    const host = document.querySelector('[role="status"][aria-live="polite"]');
    return {
      blocked,
      toastPresent: Boolean(host),
      hasFixedId: Boolean(host?.id),
      shadowRootExposed: host ? host.shadowRoot !== null : false,
    };
  });
  expect(realBlockCheck.blocked).toBe(true);
  expect(realBlockCheck.toastPresent).toBe(true);
  expect(realBlockCheck.hasFixedId).toBe(false);
  expect(realBlockCheck.shadowRootExposed).toBe(false);

  // 1.3 Page cannot disable MAIN-world guards by setting data-webbroom-* attributes on <html>
  const attrTamperBlocked = await page.evaluate(() => {
    document.documentElement.setAttribute('data-webbroom-antiredirect', '0');
    document.documentElement.setAttribute('data-webbroom-antiadblock', '0');
    return window.open('https://popads.net/pop?zone=2', '_blank') === null;
  });
  expect(attrTamperBlocked).toBe(true);

  // 1.4 Legitimate <button> OAuth popup & async window.open('') checkout both succeed
  const oauthTabPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#oauth-btn').click();
  const oauthTab = await oauthTabPromise;
  await oauthTab.waitForLoadState('domcontentloaded');
  expect(oauthTab.url()).toBe('https://catalog.example.test/?genre=action');
  await oauthTab.close();

  const checkoutTabPromise = context.waitForEvent('page', { timeout: 5000 });
  await page.locator('#checkout-btn').click();
  const checkoutTab = await checkoutTabPromise;
  await expect(checkoutTab).toHaveURL('https://catalog.example.test/?genre=sci-fi');
  await checkoutTab.close();

  // 1.5 URL cleanup preserves si, pp, feature on non-YouTube sites and respects allowlist ("Off for this site")
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as
      | { stripTrackingParams: boolean; adBlock: { allowlistedSites: string[] }; pause: { pausedUntil: number | null } }
      | undefined;
    if (settings) {
      settings.stripTrackingParams = true;
      settings.adBlock.allowlistedSites = [];
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });
  await page.goto(
    'https://app-regression.example/lab?si=keep_me&pp=2&feature=sso&utm_source=email',
    { waitUntil: 'domcontentloaded' },
  );
  await page.waitForTimeout(300);
  expect(page.url()).toBe('https://app-regression.example/lab?si=keep_me&pp=2&feature=sso');

  // Allowlist host -> even utm_source must stay untouched
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as
      | { adBlock: { allowlistedSites: string[] } }
      | undefined;
    if (settings) {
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

  // 1.5 Timed pause schedules chrome.alarms alarm
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as
      | { stripTrackingParams: boolean; adBlock: { allowlistedSites: string[] }; pause: { pausedUntil: number | null } }
      | undefined;
    if (settings) {
      settings.stripTrackingParams = false;
      settings.adBlock.allowlistedSites = [];
      settings.pause.pausedUntil = Date.now() + 15 * 60_000;
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });
  await page.waitForTimeout(200);
  const pauseAlarm = await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    return (await ext.alarms.get('adshinobi_pause_resume')) ?? null;
  });
  expect(pauseAlarm).not.toBeNull();

  // Resume cleanly
  await sw!.evaluate(async () => {
    const ext = (globalThis as unknown as { chrome: typeof browser }).chrome;
    const data = await ext.storage.local.get('adshinobi_settings');
    const settings = data.adshinobi_settings as
      | { pause: { pausedUntil: number | null } }
      | undefined;
    if (settings) {
      settings.pause.pausedUntil = null;
      await ext.storage.local.set({ adshinobi_settings: settings });
    }
  });

  expect(errors).toEqual([]);
  await page.close();
});
