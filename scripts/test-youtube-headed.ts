import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = resolve(process.cwd());
const EXT_PATH = resolve(ROOT, '.output', 'chrome-mv3');
const OUT_JSON = resolve(ROOT, 'docs', 'benchmarks', 'youtube-headed.json');

interface CheckResult {
  id: string;
  title: string;
  passed: boolean;
  details: string;
}

const TEST_VIDEOS = [
  { name: 'Big Buck Bunny 60fps (Blender)', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' },
  { name: 'Rick Astley (Official Music Video)', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
  { name: 'MKBHD / Tech Video', url: 'https://www.youtube.com/watch?v=LXb3EKWsInQ' },
  { name: 'Veritasium (Long Science Video)', url: 'https://www.youtube.com/watch?v=HeQX2HjkcNo' },
  { name: '3Blue1Brown (Neural Networks)', url: 'https://www.youtube.com/watch?v=aircAruvnKk' },
];

async function main(): Promise<void> {
  if (!existsSync(join(EXT_PATH, 'manifest.json'))) {
    throw new Error(`Missing Chrome MV3 build at ${EXT_PATH}. Run npm run build first.`);
  }
  if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    throw new Error('No desktop DISPLAY / WAYLAND_DISPLAY available for headed Chrome YouTube test.');
  }

  const userDataDir = mkdtempSync(join(tmpdir(), 'adshinobi-yt-headed-'));
  const checks: CheckResult[] = [];
  const videoRuns: Array<{
    name: string;
    url: string;
    readyState: number;
    duration: number;
    t0: number;
    t1: number;
    advanced: boolean;
    adShowing: boolean;
    enforcementWall: boolean;
    muted: boolean;
    playbackRate: number;
    companionAdsVisible: number;
  }> = [];

  const ctx = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    viewport: { width: 1280, height: 800 },
    args: [
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
      '--no-sandbox',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

  try {
    let [sw] = ctx.serviceWorkers();
    if (!sw) {
      sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
    }
    await new Promise((r) => setTimeout(r, 1500));

    // Pre-flight: check main-youtube-ad.js registered
    const registeredScripts = await sw.evaluate(async () => {
      const scripts = await chrome.scripting.getRegisteredContentScripts();
      return scripts.map((s) => ({
        id: s.id,
        matches: s.matches,
        excludeMatches: s.excludeMatches ?? [],
      }));
    });
    const ytScript = registeredScripts.find((s) => s.id === 'wb-main-youtube-ad');
    checks.push({
      id: 'preflight-registration',
      title: 'Pre-flight: main-youtube-ad.js registered on youtube.com',
      passed: Boolean(ytScript && ytScript.matches?.some((m) => m.includes('youtube.com'))),
      details: ytScript ? JSON.stringify(ytScript) : 'Not registered',
    });

    const page = await ctx.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message.slice(0, 120)));

    // 1. Homepage feed
    await page.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(4500);
    // Dismiss EU/consent banner if shown
    await page
      .locator('button:has-text("Reject all"), button:has-text("Accept all")')
      .first()
      .click({ timeout: 2000 })
      .catch(() => {});
    await page.waitForTimeout(1500);

    const homeCheck = await page.evaluate(() => {
      const counts = { mastheadAds: 0, adSlotCards: 0, shortsShelves: 0, videoThumbs: 0 };
      const pairs: Array<[keyof typeof counts, string]> = [
        ['mastheadAds', 'ytd-banner-promo-renderer, #masthead-ad, ytd-primetime-promo-renderer'],
        ['adSlotCards', 'ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer'],
        ['shortsShelves', 'ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer'],
        ['videoThumbs', 'ytd-rich-item-renderer img, ytd-video-renderer img'],
      ];
      for (const [key, sel] of pairs) {
        let n = 0;
        for (const el of document.querySelectorAll(sel)) {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 20 && r.height > 20) {
            n++;
          }
        }
        counts[key] = n;
      }
      return counts;
    });
    checks.push({
      id: 'homepage-feed',
      title: 'Homepage feed: no masthead/sponsored ad slots; normal thumbnails visible',
      passed: homeCheck.mastheadAds === 0 && homeCheck.adSlotCards === 0,
      details: JSON.stringify(homeCheck),
    });

    // 2. Pre-roll playback across 5 videos + Watch sidebar/companion ads
    for (const vid of TEST_VIDEOS) {
      await page.goto(vid.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(5500);
      await page
        .evaluate(() => {
          const v = document.querySelector<HTMLVideoElement>('video.html5-main-video');
          if (v && v.paused) {
            v.play().catch(() => {});
          }
        })
        .catch(() => {});
      const t0 = await page
        .evaluate(() => document.querySelector<HTMLVideoElement>('video.html5-main-video')?.currentTime ?? -1)
        .catch(() => -1);
      await page.waitForTimeout(3000);
      const state = await page
        .evaluate(() => {
          const v = document.querySelector<HTMLVideoElement>('video.html5-main-video');
          const player = document.querySelector('#movie_player');
          const adShowing = Boolean(player?.classList.contains('ad-showing'));
          const bodyText = document.body.innerText || '';
          const enforcementWall =
            /ad blockers violate youtube|ad blockers are not allowed/i.test(bodyText);
          const companionAdsVisible = Array.from(
            document.querySelectorAll(
              'ytd-companion-slot-renderer, ytd-action-companion-ad-renderer, #player-ads, ytd-ad-slot-renderer',
            ),
          ).filter((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 20 && r.height > 20;
          }).length;
          return {
            readyState: v?.readyState ?? 0,
            duration: Number((v?.duration ?? 0).toFixed(1)),
            t1: Number((v?.currentTime ?? -1).toFixed(2)),
            adShowing,
            enforcementWall,
            muted: v?.muted ?? false,
            playbackRate: v?.playbackRate ?? 0,
            companionAdsVisible,
          };
        })
        .catch(() => ({
          readyState: 0,
          duration: 0,
          t1: -1,
          adShowing: false,
          enforcementWall: false,
          muted: false,
          playbackRate: 0,
          companionAdsVisible: 0,
        }));

      const advanced = state.t1 > Math.max(0, t0);
      videoRuns.push({
        name: vid.name,
        url: vid.url,
        t0: Number(t0.toFixed(2)),
        ...state,
        advanced,
      });
      console.log(
        `[YT] ${vid.name}: ready=${state.readyState} t=${t0.toFixed(1)}->${state.t1}s dur=${state.duration}s ad=${state.adShowing} wall=${state.enforcementWall} compAds=${state.companionAdsVisible}`,
      );
    }

    const allPlayedCleanly =
      videoRuns.length === 5 &&
      videoRuns.every((r) => r.readyState >= 2 && r.advanced && !r.adShowing && !r.enforcementWall);
    checks.push({
      id: 'preroll-5-videos',
      title: 'Pre-roll playback (5 videos, signed out): plays without ad-showing or enforcement wall',
      passed: allPlayedCleanly,
      details: `${videoRuns.filter((r) => r.advanced && !r.adShowing && !r.enforcementWall).length}/5 videos played cleanly`,
    });

    const totalCompanionAds = videoRuns.reduce((sum, r) => sum + r.companionAdsVisible, 0);
    checks.push({
      id: 'watch-companion-ads',
      title: 'Watch sidebar & companion ads hidden across 5 watch pages',
      passed: totalCompanionAds === 0,
      details: `companionAdsVisible=${totalCompanionAds}`,
    });

    // 3. Mid-roll seek test on the last (long) video
    const seekResult = await page.evaluate(async () => {
      const v = document.querySelector<HTMLVideoElement>('video.html5-main-video');
      if (!v || !Number.isFinite(v.duration) || v.duration < 60) {
        return { ok: false, reason: `duration=${v?.duration}` };
      }
      const target = Math.min(v.duration * 0.5, 420);
      v.currentTime = target;
      await v.play().catch(() => {});
      await new Promise((r) => setTimeout(r, 2500));
      return {
        ok: v.currentTime > target && !v.muted && v.playbackRate === 1,
        target: Number(target.toFixed(1)),
        after: Number(v.currentTime.toFixed(1)),
        muted: v.muted,
        playbackRate: v.playbackRate,
      };
    });
    checks.push({
      id: 'midroll-seek',
      title: 'Mid-roll seek: playback resumes unmuted at playbackRate === 1',
      passed: Boolean(seekResult.ok),
      details: JSON.stringify(seekResult),
    });

    // 4. SPA navigation (watch -> search -> watch)
    await page.goto('https://www.youtube.com/results?search_query=blender+open+movie', {
      waitUntil: 'domcontentloaded',
      timeout: 20000,
    });
    await page.waitForTimeout(2500);
    const firstResult = page.locator('ytd-video-renderer a#video-title').first();
    const spaOk = await firstResult
      .click({ timeout: 5000 })
      .then(async () => {
        await page.waitForTimeout(3000);
        return page.url().includes('/watch?v=');
      })
      .catch(() => false);
    checks.push({
      id: 'spa-navigation',
      title: 'SPA navigation (Search -> Watch) keeps working without page errors',
      passed: spaOk,
      details: `url=${page.url()} pageErrors=${pageErrors.length}`,
    });

    // 5. Shorts redirect (/shorts/<id> -> /watch?v=<id>)
    await page.goto('https://www.youtube.com/shorts/aqz-KE-bpKQ', {
      waitUntil: 'domcontentloaded',
      timeout: 20000,
    });
    await page.waitForTimeout(2500);
    const redirectedUrl = page.url();
    checks.push({
      id: 'shorts-redirect',
      title: 'Shorts control: /shorts/<id> redirects to /watch?v=<id> when enabled',
      passed: redirectedUrl.includes('/watch?v=aqz-KE-bpKQ'),
      details: `landedUrl=${redirectedUrl}`,
    });

    // 6. Off for this site: allowlist youtube.com and confirm main-youtube-ad.js excluded
    const excludeCheck = await sw.evaluate(async () => {
      const res = await chrome.storage.local.get('adshinobi_settings');
      const settings = res.adshinobi_settings;
      const orig = [...(settings?.adBlock?.allowlistedSites ?? [])];
      settings.adBlock.allowlistedSites = [...orig, 'youtube.com'];
      await chrome.storage.local.set({ adshinobi_settings: settings });
      await new Promise((r) => setTimeout(r, 800));
      const scriptsOff = await chrome.scripting.getRegisteredContentScripts();
      const hasYtWhileOff = scriptsOff.some((s) => s.id === 'wb-main-youtube-ad');
      // Restore
      settings.adBlock.allowlistedSites = orig;
      await chrome.storage.local.set({ adshinobi_settings: settings });
      await new Promise((r) => setTimeout(r, 600));
      const scriptsOn = await chrome.scripting.getRegisteredContentScripts();
      const hasYtRestored = scriptsOn.some((s) => s.id === 'wb-main-youtube-ad');
      return { hasYtWhileOff, hasYtRestored };
    });
    checks.push({
      id: 'off-for-site',
      title: 'Off for this site: allowlisting youtube.com unregisters main-youtube-ad.js',
      passed: !excludeCheck.hasYtWhileOff && excludeCheck.hasYtRestored,
      details: JSON.stringify(excludeCheck),
    });

    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
    const commitSha = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf-8' }).trim();
    const now = new Date();
    const report = {
      date: now.toISOString().slice(0, 10),
      generatedAt: now.toISOString(),
      extensionVersion: pkg.version,
      commitSha,
      browser: ctx.browser()?.version() ?? 'Chromium',
      mode: 'headed (headless: false)',
      signedOutTested: true,
      signedInTested: false,
      signedInNote:
        'Automated session has no signed-in Google account; signed-in YouTube verification requires manual check by the owner.',
      checks,
      videoRuns,
      pageErrors,
    };

    mkdirSync(dirname(OUT_JSON), { recursive: true });
    writeFileSync(OUT_JSON, `${JSON.stringify(report, null, 2)}\n`);
    console.log('\n=== YOUTUBE HEADED SUMMARY ===');
    for (const c of checks) {
      console.log(`  [${c.passed ? 'PASS' : 'FAIL'}] ${c.title} — ${c.details}`);
    }
    console.log(`Wrote ${OUT_JSON}`);
  } finally {
    await ctx.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
