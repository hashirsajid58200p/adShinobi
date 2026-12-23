import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium, type BrowserContext } from '@playwright/test';

const ROOT = resolve(process.cwd());
const ADSHINOBI_PATH = resolve(ROOT, '.output', 'chrome-mv3');
const DEFAULT_UBOL_CANDIDATES = [
  process.env.UBOL_PATH ?? '',
  resolve(ROOT, '.cache', 'ubol'),
  '/home/hashirsajid58200p/.apps/antigravity-beta-profile/.gemini/antigravitybeta/brain/1278ce5f-501d-4fec-a425-fba3b1edbcb8/scratch/ubol',
].filter(Boolean);

const BENCHMARK_JSON_PATH = resolve(ROOT, 'docs', 'benchmarks', 'latest.json');
const BENCHMARK_MD_PATH = resolve(ROOT, 'docs', 'BENCHMARK_VS_UBOL.md');
const TURTLECUTE_AFTER_PNG = resolve(ROOT, 'website', 'public', 'images', 'real', 'turtlecute-after.png');

export interface SiteDefinition {
  n: number;
  category: string;
  name: string;
  url: string;
}

export interface SiteMeasurement {
  n: number;
  category: string;
  name: string;
  url: string;
  httpStatus: number;
  wafBlocked: boolean;
  broken: boolean;
  brokenReason: string | null;
  visibleAdSlots: number;
  requestsBlocked: number;
  requestsTotal: number;
  domContentLoadedMs: number;
  pageErrors: number;
}

export interface DetectorResults {
  turtlecute: {
    url: string;
    uiPercent: number | null;
    uiBlocked: number | null;
    uiTotal: number | null;
    requestsBlocked: number;
    requestsTotal: number;
    error: string | null;
  };
  adblockTester: {
    url: string;
    uiScore: number | null;
    uiMax: number;
    requestsBlocked: number;
    requestsTotal: number;
    error: string | null;
  };
  canYouBlockIt: {
    url: string;
    visibleAdSlots: number;
    visibleLargeImgs: number;
    requestsBlocked: number;
    requestsTotal: number;
    error: string | null;
  };
  fiveFilters: {
    url: string;
    detectedAsBlocking: boolean | null;
    excerpt: string;
    error: string | null;
  };
}

export interface SuiteSummary {
  sitesTested: number;
  sitesReachableNoWaf: number;
  wafSites: number;
  brokenSites: number;
  brokenCriticalFlows: number;
  sitesWithVisibleAds: number;
  totalVisibleAdSlots: number;
  totalRequestsBlocked: number;
  totalRequests: number;
  medianDomContentLoadedMs: number;
}

export interface SuiteResult {
  id: 'adshinobi' | 'ubolBasic' | 'ubolComplete';
  label: string;
  modeNote: string;
  enabledRulesets: string[];
  registeredContentScripts: number;
  filteringMode: number | null;
  summary: SuiteSummary;
  detectors: DetectorResults;
  sites: SiteMeasurement[];
}

export interface BenchmarkReport {
  schemaVersion: 2;
  date: string;
  generatedAt: string;
  extensionVersion: string;
  commitSha: string;
  adshinobiStaticRules: number;
  adshinobiRegexRules: number;
  ubolVersion: string;
  browser: string;
  methodology: string[];
  suites: {
    adshinobi: SuiteResult;
    ubolBasic: SuiteResult;
    ubolComplete: SuiteResult;
  };
}

const SITES: SiteDefinition[] = [
  { n: 1, category: 'News', name: 'The Guardian', url: 'https://www.theguardian.com/international' },
  { n: 2, category: 'News', name: 'CNN', url: 'https://www.cnn.com/' },
  { n: 3, category: 'News', name: 'BBC News', url: 'https://www.bbc.com/news' },
  { n: 4, category: 'News', name: 'Forbes', url: 'https://www.forbes.com/' },
  { n: 5, category: 'News', name: 'The Verge', url: 'https://www.theverge.com/' },
  { n: 6, category: 'News', name: 'TechCrunch', url: 'https://techcrunch.com/' },
  { n: 7, category: 'Video', name: 'YouTube', url: 'https://www.youtube.com/' },
  { n: 8, category: 'Video', name: 'Twitch', url: 'https://www.twitch.tv/' },
  { n: 9, category: 'Video', name: 'Vimeo', url: 'https://vimeo.com/' },
  { n: 10, category: 'Video', name: 'Dailymotion', url: 'https://www.dailymotion.com/' },
  { n: 11, category: 'Video', name: 'IMDb', url: 'https://www.imdb.com/' },
  { n: 12, category: 'Search', name: 'Google Search', url: 'https://www.google.com/search?q=weather' },
  { n: 13, category: 'Search', name: 'Bing', url: 'https://www.bing.com/search?q=weather' },
  { n: 14, category: 'Search', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=weather' },
  { n: 15, category: 'Social', name: 'Reddit', url: 'https://www.reddit.com/r/programming/' },
  { n: 16, category: 'Social', name: 'X', url: 'https://x.com/' },
  { n: 17, category: 'Social', name: 'Instagram', url: 'https://www.instagram.com/' },
  { n: 18, category: 'Social', name: 'LinkedIn', url: 'https://www.linkedin.com/' },
  { n: 19, category: 'Social', name: 'Bluesky', url: 'https://bsky.app/' },
  { n: 20, category: 'Social', name: 'Pinterest', url: 'https://www.pinterest.com/' },
  { n: 21, category: 'Shopping', name: 'Amazon', url: 'https://www.amazon.com/' },
  { n: 22, category: 'Shopping', name: 'eBay', url: 'https://www.ebay.com/' },
  { n: 23, category: 'Shopping', name: 'Walmart', url: 'https://www.walmart.com/' },
  { n: 24, category: 'Shopping', name: 'Best Buy', url: 'https://www.bestbuy.com/' },
  { n: 25, category: 'Utility', name: 'Speedtest', url: 'https://www.speedtest.net/' },
  { n: 26, category: 'Utility', name: 'Weather.com', url: 'https://weather.com/' },
  { n: 27, category: 'Utility', name: 'Fandom', url: 'https://minecraft.fandom.com/wiki/Minecraft_Wiki' },
  { n: 28, category: 'Bank', name: 'Chase Login', url: 'https://secure.chase.com/web/auth/dashboard' },
  { n: 29, category: 'OAuth', name: 'GitHub Login', url: 'https://github.com/login' },
  { n: 30, category: 'Checkout', name: 'Stripe Checkout', url: 'https://checkout.stripe.dev/' },
];

const CRITICAL_FLOW_CATEGORIES = new Set(['Bank', 'OAuth', 'Checkout', 'Video']);

function resolveUbolPath(): string {
  for (const candidate of DEFAULT_UBOL_CANDIDATES) {
    if (existsSync(join(candidate, 'manifest.json'))) {
      return candidate;
    }
  }
  throw new Error(
    'uBlock Origin Lite unpacked directory not found. Set UBOL_PATH=/path/to/ubol (extracted Chromium zip).',
  );
}

function readRuleCounts(): { staticRules: number; regexRules: number } {
  const manifest = JSON.parse(readFileSync(join(ADSHINOBI_PATH, 'manifest.json'), 'utf-8'));
  const resources: Array<{ path: string; enabled: boolean }> =
    manifest.declarative_net_request?.rule_resources ?? [];
  let staticRules = 0;
  let regexRules = 0;
  for (const res of resources) {
    if (!res.enabled) continue;
    const rules = JSON.parse(readFileSync(join(ADSHINOBI_PATH, res.path), 'utf-8')) as Array<{
      condition?: { regexFilter?: string };
    }>;
    staticRules += rules.length;
    regexRules += rules.filter((r) => Boolean(r.condition?.regexFilter)).length;
  }
  return { staticRules, regexRules };
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : Math.round(sorted[mid]);
}

async function configureUbolMode(ctx: BrowserContext, extensionId: string, level: 1 | 3): Promise<number> {
  const dash = await ctx.newPage();
  await dash.goto(`chrome-extension://${extensionId}/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await dash.waitForTimeout(800);
  const actualLevel = await dash.evaluate(async (targetLevel: number) => {
    const after = await chrome.runtime.sendMessage({
      what: 'setDefaultFilteringMode',
      level: targetLevel,
    });
    const verified = await chrome.runtime.sendMessage({
      what: 'getDefaultFilteringMode',
    });
    return typeof verified === 'number' ? verified : after;
  }, level);
  await dash.waitForTimeout(1200);
  await dash.close();
  return Number(actualLevel);
}

async function runSuite(
  id: SuiteResult['id'],
  label: string,
  modeNote: string,
  extPath: string,
  ubolTargetLevel?: 1 | 3,
): Promise<{ result: SuiteResult; browserVersion: string }> {
  const dir = mkdtempSync(join(tmpdir(), `adshinobi-bench-${id}-`));
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: false,
    viewport: { width: 1280, height: 720 },
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
    args: [
      '--headless=new',
      `--disable-extensions-except=${extPath}`,
      `--load-extension=${extPath}`,
      '--no-sandbox',
      '--disable-blink-features=AutomationControlled',
    ],
  });

  const browserVersion = ctx.browser()?.version() ?? 'Chromium';

  let [sw] = ctx.serviceWorkers();
  if (!sw) {
    sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
  }
  const extensionId = new URL(sw.url()).host;
  await new Promise((r) => setTimeout(r, 1500));

  let filteringMode: number | null = null;
  if (ubolTargetLevel !== undefined) {
    filteringMode = await configureUbolMode(ctx, extensionId, ubolTargetLevel);
    if (filteringMode !== ubolTargetLevel) {
      throw new Error(`Expected uBOL mode ${ubolTargetLevel}, got ${filteringMode}`);
    }
  }

  const initInfo = await sw
    .evaluate(async () => {
      const enabledRulesets = await chrome.declarativeNetRequest.getEnabledRulesets();
      const scripts = chrome.scripting
        ? await chrome.scripting.getRegisteredContentScripts()
        : [];
      return {
        enabledRulesets,
        registeredContentScripts: scripts.length,
      };
    })
    .catch(() => ({ enabledRulesets: [] as string[], registeredContentScripts: 0 }));

  console.log(
    `\n=== ${label} === rulesets=${initInfo.enabledRulesets.length} scripts=${initInfo.registeredContentScripts} mode=${filteringMode ?? 'default'}`,
  );

  // 1. Run all 30 fixed sites
  const sites: SiteMeasurement[] = [];
  for (const site of SITES) {
    const page = await ctx.newPage();
    let requestsTotal = 0;
    let requestsBlocked = 0;
    const errors: string[] = [];

    page.on('request', () => {
      requestsTotal++;
    });
    page.on('requestfailed', (req) => {
      if (req.failure()?.errorText === 'net::ERR_BLOCKED_BY_CLIENT') {
        requestsBlocked++;
      }
    });
    page.on('pageerror', (err) => {
      errors.push(err.message.slice(0, 100));
    });

    const t0 = Date.now();
    let httpStatus = 0;
    let domContentLoadedMs = 0;
    let visibleAdSlots = 0;
    let bodyTextLen = 0;
    let wafBlocked = false;
    let broken = false;
    let brokenReason: string | null = null;

    try {
      const resp = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      domContentLoadedMs = Date.now() - t0;
      httpStatus = resp?.status() ?? 0;
      await page.waitForTimeout(1800);

      const metrics = await page
        .evaluate(() => {
          const adSelectors = [
            'ins.adsbygoogle',
            '[id^="div-gpt-ad"]',
            '[id^="google_ads_iframe"]',
            'iframe[src*="doubleclick"]',
            'iframe[src*="googlesyndication"]',
            'iframe[src*="taboola"]',
            'iframe[src*="outbrain"]',
            'iframe[src*="amazon-adsystem"]',
            '.OUTBRAIN',
            '[data-ad-slot]',
            '[aria-label="Advertisement"]',
          ].join(', ');
          let vis = 0;
          for (const el of document.querySelectorAll(adSelectors)) {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (
              cs.display !== 'none' &&
              cs.visibility !== 'hidden' &&
              parseFloat(cs.opacity || '1') > 0 &&
              r.width >= 50 &&
              r.height >= 40
            ) {
              vis++;
            }
          }
          return {
            vis,
            bodyTextLen: (document.body?.innerText ?? '').trim().length,
            htmlLen: document.documentElement?.innerHTML?.length ?? 0,
          };
        })
        .catch(() => ({ vis: 0, bodyTextLen: 0, htmlLen: 0 }));

      visibleAdSlots = metrics.vis;
      bodyTextLen = metrics.bodyTextLen;

      if (
        httpStatus === 403 ||
        httpStatus === 202 ||
        httpStatus === 429 ||
        (metrics.htmlLen < 200 && bodyTextLen === 0)
      ) {
        wafBlocked = true;
      } else if (httpStatus >= 400 || httpStatus === 0) {
        broken = true;
        brokenReason = `HTTP ${httpStatus}`;
      } else if (metrics.htmlLen < 1000 && bodyTextLen < 40) {
        broken = true;
        brokenReason = 'Empty/unrendered document';
      }
    } catch (err) {
      domContentLoadedMs = Date.now() - t0;
      broken = true;
      brokenReason = String(err).split('\n')[0].slice(0, 80);
    }

    const row: SiteMeasurement = {
      n: site.n,
      category: site.category,
      name: site.name,
      url: site.url,
      httpStatus,
      wafBlocked,
      broken,
      brokenReason,
      visibleAdSlots,
      requestsBlocked,
      requestsTotal,
      domContentLoadedMs,
      pageErrors: errors.length,
    };
    sites.push(row);

    const statusTag = wafBlocked ? `WAF ${httpStatus}` : broken ? `BROKEN (${brokenReason})` : 'OK';
    console.log(
      `[${id}] ${String(site.n).padStart(2)}. ${site.name.padEnd(16)} | visAds=${visibleAdSlots} | ${statusTag.padEnd(10)} | blk=${String(requestsBlocked).padStart(3)}/${String(requestsTotal).padEnd(3)} | ${domContentLoadedMs}ms`,
    );
    await page.close().catch(() => {});
  }

  // 2. Run all 4 public detector test sites (zero special-casing!)
  const detectors: DetectorResults = {
    turtlecute: {
      url: 'https://adblock.turtlecute.org/',
      uiPercent: null,
      uiBlocked: null,
      uiTotal: null,
      requestsBlocked: 0,
      requestsTotal: 0,
      error: null,
    },
    adblockTester: {
      url: 'https://adblock-tester.com/',
      uiScore: null,
      uiMax: 100,
      requestsBlocked: 0,
      requestsTotal: 0,
      error: null,
    },
    canYouBlockIt: {
      url: 'https://canyoublockit.com/extreme-test/',
      visibleAdSlots: 0,
      visibleLargeImgs: 0,
      requestsBlocked: 0,
      requestsTotal: 0,
      error: null,
    },
    fiveFilters: {
      url: 'https://blockads.fivefilters.org/',
      detectedAsBlocking: null,
      excerpt: '',
      error: null,
    },
  };

  // 2a. Turtlecute Ad Blocker Test
  {
    const p = await ctx.newPage();
    p.on('request', () => {
      detectors.turtlecute.requestsTotal++;
    });
    p.on('requestfailed', (r) => {
      if (r.failure()?.errorText === 'net::ERR_BLOCKED_BY_CLIENT') {
        detectors.turtlecute.requestsBlocked++;
      }
    });
    try {
      await p.goto(detectors.turtlecute.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await p
        .waitForFunction(
          () => {
            const b = document.getElementById('share_result');
            return Boolean(b && !b.hasAttribute('disabled'));
          },
          { timeout: 25000 },
        )
        .catch(() => {});
      await p.waitForTimeout(400);
      const parsed = await p.evaluate(() => {
        const text = (document.querySelector('main')?.innerText ?? document.body.innerText)
          .replace(/\s+/g, ' ')
          .trim();
        const totalMatch = text.match(/Total:\s*(\d+)/i);
        const blockedMatch = text.match(/(\d+)\s+blocked/i);
        const uiTotal = totalMatch ? Number(totalMatch[1]) : null;
        const uiBlocked = blockedMatch ? Number(blockedMatch[1]) : null;
        const uiPercent =
          uiBlocked !== null && uiTotal !== null && uiTotal > 0
            ? Math.round((uiBlocked / uiTotal) * 100)
            : null;
        return { uiPercent, uiBlocked, uiTotal };
      });
      detectors.turtlecute.uiPercent = parsed.uiPercent;
      detectors.turtlecute.uiBlocked = parsed.uiBlocked;
      detectors.turtlecute.uiTotal = parsed.uiTotal;
      if (id === 'adshinobi') {
        mkdirSync(dirname(TURTLECUTE_AFTER_PNG), { recursive: true });
        await p.screenshot({ path: TURTLECUTE_AFTER_PNG });
      }
    } catch (e) {
      detectors.turtlecute.error = String(e).split('\n')[0].slice(0, 100);
    }
    await p.close().catch(() => {});
  }

  // 2b. AdBlock Tester
  {
    const p = await ctx.newPage();
    p.on('request', () => {
      detectors.adblockTester.requestsTotal++;
    });
    p.on('requestfailed', (r) => {
      if (r.failure()?.errorText === 'net::ERR_BLOCKED_BY_CLIENT') {
        detectors.adblockTester.requestsBlocked++;
      }
    });
    try {
      await p.goto(detectors.adblockTester.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await p.waitForTimeout(6000);
      const rawScore = await p.evaluate(() => {
        const el = document.querySelector('#final-score-value, .final-score-value, .score');
        const m = el?.textContent?.match(/(\d{1,3})/);
        return m ? Number(m[1]) : null;
      });
      detectors.adblockTester.uiScore = rawScore;
    } catch (e) {
      detectors.adblockTester.error = String(e).split('\n')[0].slice(0, 100);
    }
    await p.close().catch(() => {});
  }

  // 2c. Can You Block It (eXtreme)
  {
    const p = await ctx.newPage();
    p.on('request', () => {
      detectors.canYouBlockIt.requestsTotal++;
    });
    p.on('requestfailed', (r) => {
      if (r.failure()?.errorText === 'net::ERR_BLOCKED_BY_CLIENT') {
        detectors.canYouBlockIt.requestsBlocked++;
      }
    });
    try {
      await p.goto(detectors.canYouBlockIt.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await p.waitForTimeout(4500);
      const info = await p.evaluate(() => {
        const adSel =
          'ins.adsbygoogle, [id^="div-gpt-ad"], iframe[src*="doubleclick"], iframe[src*="googlesyndication"], .banner_ad, .ad-box';
        let visibleAdSlots = 0;
        for (const el of document.querySelectorAll(adSel)) {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width >= 50 && r.height >= 40) {
            visibleAdSlots++;
          }
        }
        const visibleLargeImgs = Array.from(document.querySelectorAll('img')).filter(
          (img) => img.offsetWidth > 50 && img.offsetHeight > 50,
        ).length;
        return { visibleAdSlots, visibleLargeImgs };
      });
      detectors.canYouBlockIt.visibleAdSlots = info.visibleAdSlots;
      detectors.canYouBlockIt.visibleLargeImgs = info.visibleLargeImgs;
    } catch (e) {
      detectors.canYouBlockIt.error = String(e).split('\n')[0].slice(0, 100);
    }
    await p.close().catch(() => {});
  }

  // 2d. FiveFilters Adblock Check
  {
    const p = await ctx.newPage();
    try {
      await p.goto(detectors.fiveFilters.url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await p.waitForTimeout(2500);
      const excerpt = await p.evaluate(() =>
        document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 220),
      );
      detectors.fiveFilters.excerpt = excerpt;
      if (/ad\s*blocking\s*(is\s*)?enabled/i.test(excerpt)) {
        detectors.fiveFilters.detectedAsBlocking = true;
      } else if (/not\s*blocking|disabled|no\s*ad\s*blocker/i.test(excerpt)) {
        detectors.fiveFilters.detectedAsBlocking = false;
      }
    } catch (e) {
      detectors.fiveFilters.error = String(e).split('\n')[0].slice(0, 100);
    }
    await p.close().catch(() => {});
  }

  console.log(`[${id} DETECTORS]`, JSON.stringify(detectors));

  await ctx.close();
  rmSync(dir, { recursive: true, force: true });

  const reachable = sites.filter((s) => !s.wafBlocked);
  const summary: SuiteSummary = {
    sitesTested: sites.length,
    sitesReachableNoWaf: reachable.length,
    wafSites: sites.filter((s) => s.wafBlocked).length,
    brokenSites: reachable.filter((s) => s.broken).length,
    brokenCriticalFlows: reachable.filter(
      (s) => s.broken && CRITICAL_FLOW_CATEGORIES.has(s.category),
    ).length,
    sitesWithVisibleAds: reachable.filter((s) => s.visibleAdSlots > 0).length,
    totalVisibleAdSlots: reachable.reduce((acc, s) => acc + s.visibleAdSlots, 0),
    totalRequestsBlocked: sites.reduce((acc, s) => acc + s.requestsBlocked, 0),
    totalRequests: sites.reduce((acc, s) => acc + s.requestsTotal, 0),
    medianDomContentLoadedMs: median(
      reachable.filter((s) => !s.broken && s.domContentLoadedMs > 0).map((s) => s.domContentLoadedMs),
    ),
  };

  return {
    browserVersion,
    result: {
      id,
      label,
      modeNote,
      enabledRulesets: initInfo.enabledRulesets,
      registeredContentScripts: initInfo.registeredContentScripts,
      filteringMode,
      summary,
      detectors,
      sites,
    },
  };
}

export function renderBenchmarkMarkdown(report: BenchmarkReport): string {
  const { adshinobi, ubolBasic, ubolComplete } = report.suites;
  const fmtTc = (d: DetectorResults['turtlecute']) => {
    if (d.error) return `Error (${d.error})`;
    const ui =
      d.uiPercent !== null && d.uiBlocked !== null && d.uiTotal !== null
        ? `**${d.uiPercent}%** (${d.uiBlocked}/${d.uiTotal} items)`
        : d.uiPercent !== null
          ? `**${d.uiPercent}%**`
          : 'N/A';
    return `${ui} · ${d.requestsBlocked}/${d.requestsTotal} reqs`;
  };
  const fmtAt = (d: DetectorResults['adblockTester']) => {
    if (d.error) return `Error (${d.error})`;
    const sc = d.uiScore !== null ? `**${d.uiScore} / ${d.uiMax}**` : 'N/A';
    return `${sc} · ${d.requestsBlocked}/${d.requestsTotal} reqs`;
  };
  const fmtCybi = (d: DetectorResults['canYouBlockIt']) => {
    if (d.error) return `Error (${d.error})`;
    return `${d.visibleAdSlots} ad slots (${d.visibleLargeImgs} large imgs) · ${d.requestsBlocked}/${d.requestsTotal} reqs`;
  };
  const fmtFf = (d: DetectorResults['fiveFilters']) => {
    if (d.error) return `Error (${d.error})`;
    if (d.detectedAsBlocking === true) return 'Detected as blocking (bait blocked)';
    if (d.detectedAsBlocking === false) return 'Not detected';
    return d.excerpt || 'Unknown';
  };

  const rows = adshinobi.sites.map((asSite, idx) => {
    const bSite = ubolBasic.sites[idx];
    const cSite = ubolComplete.sites[idx];
    const statusOf = (s: SiteMeasurement) =>
      s.wafBlocked ? `WAF ${s.httpStatus}` : s.broken ? `Broken (${s.brokenReason})` : 'OK';
    const notes = new Set([statusOf(asSite), statusOf(bSite), statusOf(cSite)]);
    const statusSummary =
      notes.size === 1
        ? statusOf(asSite)
        : `AS: ${statusOf(asSite)} · uBOL-B: ${statusOf(bSite)} · uBOL-C: ${statusOf(cSite)}`;
    return `| ${asSite.n} | ${asSite.category} | ${asSite.name} | ${asSite.visibleAdSlots} | ${bSite.visibleAdSlots} | ${cSite.visibleAdSlots} | ${asSite.requestsBlocked}/${asSite.requestsTotal} | ${bSite.requestsBlocked}/${bSite.requestsTotal} | ${cSite.requestsBlocked}/${cSite.requestsTotal} | ${statusSummary} |`;
  });

  return `# AdShinobi Benchmark vs uBlock Origin Lite (Basic & Complete)

> **Single source of truth:** Generated directly from [\`docs/benchmarks/latest.json\`](./benchmarks/latest.json). Do not edit numbers by hand.

- **Measured on:** ${report.date} (\`${report.generatedAt}\`)
- **AdShinobi:** v${report.extensionVersion} (commit \`${report.commitSha}\`) — ${report.adshinobiStaticRules.toLocaleString('en-US')} enabled static MV3 rules (${report.adshinobiRegexRules} regex), per-domain cosmetic CSS, and filter-list-driven \`@adguard/scriptlets\`. **Zero special-casing for ad blocker test or benchmark sites.**
- **uBlock Origin Lite:** v${report.ubolVersion}, measured in both **Basic** (mode \`1\`, DNR network blocking only) and **Complete** (mode \`3\`, full generic/specific cosmetics + scriptlets).
- **Browser:** Chromium \`${report.browser}\` (\`--headless=new\`, desktop Linux UA) across the fixed 30-site matrix ([TEST_SITES.md](../TEST_SITES.md)) and 4 public detector pages.

## Summary (Leading With Visible Ads & Breakage)

| Metric | AdShinobi v${report.extensionVersion} | uBOL Basic (mode 1) | uBOL Complete (mode 3) |
| :--- | :---: | :---: | :---: |
| **Visible ad slots remaining (reachable sites)** | **${adshinobi.summary.totalVisibleAdSlots}** (${adshinobi.summary.sitesWithVisibleAds} sites) | **${ubolBasic.summary.totalVisibleAdSlots}** (${ubolBasic.summary.sitesWithVisibleAds} sites) | **${ubolComplete.summary.totalVisibleAdSlots}** (${ubolComplete.summary.sitesWithVisibleAds} sites) |
| **Broken pages (excluding bot-WAF 403/202)** | **${adshinobi.summary.brokenSites}** | **${ubolBasic.summary.brokenSites}** | **${ubolComplete.summary.brokenSites}** |
| **Broken logins / video / checkout** | **${adshinobi.summary.brokenCriticalFlows}** | **${ubolBasic.summary.brokenCriticalFlows}** | **${ubolComplete.summary.brokenCriticalFlows}** |
| **Bot-WAF blocked in headless Chrome** | ${adshinobi.summary.wafSites} | ${ubolBasic.summary.wafSites} | ${ubolComplete.summary.wafSites} |
| **Raw requests blocked (all 30 sites)** | ${adshinobi.summary.totalRequestsBlocked} / ${adshinobi.summary.totalRequests} | ${ubolBasic.summary.totalRequestsBlocked} / ${ubolBasic.summary.totalRequests} | ${ubolComplete.summary.totalRequestsBlocked} / ${ubolComplete.summary.totalRequests} |
| **Median \`domcontentloaded\` (reachable OK sites)** | ${adshinobi.summary.medianDomContentLoadedMs} ms | ${ubolBasic.summary.medianDomContentLoadedMs} ms | ${ubolComplete.summary.medianDomContentLoadedMs} ms |

> Raw request counts vary per page load (ad auctions, A/B scripts, and bot-WAF responses) and do not by themselves prove better blocking. Visible ads remaining and broken pages are the primary quality metrics.

## Public Detector Suites (No Test-Site Special-Casing)

| Test Suite | AdShinobi v${report.extensionVersion} | uBOL Basic (mode 1) | uBOL Complete (mode 3) |
| :--- | :--- | :--- | :--- |
| **Turtlecute Ad Blocker Test** ([link](https://adblock.turtlecute.org/)) | ${fmtTc(adshinobi.detectors.turtlecute)} | ${fmtTc(ubolBasic.detectors.turtlecute)} | ${fmtTc(ubolComplete.detectors.turtlecute)} |
| **AdBlock Tester** ([link](https://adblock-tester.com/)) | ${fmtAt(adshinobi.detectors.adblockTester)} | ${fmtAt(ubolBasic.detectors.adblockTester)} | ${fmtAt(ubolComplete.detectors.adblockTester)} |
| **Can You Block It (eXtreme)** ([link](https://canyoublockit.com/extreme-test/)) | ${fmtCybi(adshinobi.detectors.canYouBlockIt)} | ${fmtCybi(ubolBasic.detectors.canYouBlockIt)} | ${fmtCybi(ubolComplete.detectors.canYouBlockIt)} |
| **FiveFilters Check** ([link](https://blockads.fivefilters.org/)) | ${fmtFf(adshinobi.detectors.fiveFilters)} | ${fmtFf(ubolBasic.detectors.fiveFilters)} | ${fmtFf(ubolComplete.detectors.fiveFilters)} |

## 30-Site Results

| # | Category | Site | AS Vis. Ads | uBOL-B Vis. Ads | uBOL-C Vis. Ads | AS Reqs Blk | uBOL-B Reqs Blk | uBOL-C Reqs Blk | Status |
| :-: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
${rows.join('\n')}

## Methodology & Untested Limitations

${report.methodology.map((line) => `- ${line}`).join('\n')}
`;
}

async function main(): Promise<void> {
  if (process.argv.includes('--render-only')) {
    const existing = JSON.parse(readFileSync(BENCHMARK_JSON_PATH, 'utf-8')) as BenchmarkReport;
    writeFileSync(BENCHMARK_MD_PATH, renderBenchmarkMarkdown(existing));
    console.log(`Rendered ${BENCHMARK_MD_PATH} from ${BENCHMARK_JSON_PATH}`);
    return;
  }

  if (!existsSync(join(ADSHINOBI_PATH, 'manifest.json'))) {
    throw new Error(`AdShinobi Chrome build missing at ${ADSHINOBI_PATH}. Run npm run build first.`);
  }
  const ubolPath = resolveUbolPath();
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
  const ubolManifest = JSON.parse(readFileSync(join(ubolPath, 'manifest.json'), 'utf-8'));
  const commitSha = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf-8' }).trim();
  const { staticRules, regexRules } = readRuleCounts();

  const asRun = await runSuite(
    'adshinobi',
    `AdShinobi v${pkg.version}`,
    'Default install (5 static MV3 rulesets, per-domain cosmetic CSS, filter-list scriptlets; no test-site special-casing)',
    ADSHINOBI_PATH,
  );
  const basicRun = await runSuite(
    'ubolBasic',
    `uBlock Origin Lite v${ubolManifest.version} (Basic)`,
    'Filtering mode 1 (Basic: static DNR network rules only, no cosmetics or scriptlets)',
    ubolPath,
    1,
  );
  const completeRun = await runSuite(
    'ubolComplete',
    `uBlock Origin Lite v${ubolManifest.version} (Complete)`,
    'Filtering mode 3 (Complete: static DNR + generic/specific cosmetics + scriptlets)',
    ubolPath,
    3,
  );

  const now = new Date();
  const report: BenchmarkReport = {
    schemaVersion: 2,
    date: now.toISOString().slice(0, 10),
    generatedAt: now.toISOString(),
    extensionVersion: pkg.version,
    commitSha,
    adshinobiStaticRules: staticRules,
    adshinobiRegexRules: regexRules,
    ubolVersion: ubolManifest.version,
    browser: asRun.browserVersion,
    methodology: [
      'All three configurations (AdShinobi, uBOL Basic mode 1, uBOL Complete mode 3) ran sequentially in fresh Chromium profiles with identical viewport (1280×720) and desktop Linux user-agent.',
      'AdShinobi has zero special-casing for ad blocker test or benchmark sites (`ANTI_ADBLOCK_DEFUSER_MATCHES` was removed).',
      'Visible ad slots count rendered DOM elements >= 50×40px matching standard ad container/iframe selectors (`ins.adsbygoogle`, `div-gpt-ad*`, `google_ads_iframe*`, doubleclick/googlesyndication/taboola/outbrain/amazon-adsystem iframes, `[data-ad-slot]`, `[aria-label="Advertisement"]`). Custom first-party native/sponsored tiles without ad markers may still appear and are not caught by this automated DOM check.',
      'Sites returning headless bot-WAF HTTP 403/202/429 responses are counted separately as WAF-blocked rather than extension breakage.',
      'Interactive login submission, real payment checkout submission, and live YouTube pre-roll/mid-roll playback require manual headed testing (see `docs/YOUTUBE_MANUAL_TEST.md`).',
    ],
    suites: {
      adshinobi: asRun.result,
      ubolBasic: basicRun.result,
      ubolComplete: completeRun.result,
    },
  };

  mkdirSync(dirname(BENCHMARK_JSON_PATH), { recursive: true });
  writeFileSync(BENCHMARK_JSON_PATH, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(BENCHMARK_MD_PATH, renderBenchmarkMarkdown(report));

  console.log(`\nWrote ${BENCHMARK_JSON_PATH}`);
  console.log(`Wrote ${BENCHMARK_MD_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
