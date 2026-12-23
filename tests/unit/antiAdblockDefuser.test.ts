import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  isAdBaitImageUrl,
  isAdBaitUrl,
  isAdTimerCallback,
  isAntiAdblockRedirectUrl,
  isShadowRootAdContent,
  NoopInlineAdBlockDetector,
  TRANSPARENT_2X2_GIF_DATA_URI,
} from '@/core/antiAdblockDefuser';
import { wrapNativeFn } from '@/core/proxyWrapper';
import { isKnownClickunderUrl } from '@/core/redirectGuard';
import { stripYouTubeAdFields } from '@/core/youtubeAdDefuser';

describe('antiAdblockDefuser & youtubeAdDefuser', () => {
  it('detects anti-adblock fetch/XHR bait URLs and /adblock self-redirects cleanly', () => {
    expect(isAdBaitUrl('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')).toBe(true);
    expect(isAdBaitUrl('https://pagead2.googlesyndication.com/pagead/show_ads.js')).toBe(true);
    expect(isAdBaitUrl('https://securepubads.g.doubleclick.net/tag/js/gpt.js')).toBe(true);
    expect(isAdBaitUrl('https://adservice.google.com/adsid/integrator.js')).toBe(true);
    expect(isAdBaitUrl('https://c.amazon-adsystem.com/aax2/apstag.js')).toBe(true);
    expect(isAdBaitUrl('https://adserver.adblockanalytics.com/')).toBe(true);
    expect(isAdBaitUrl('https://cdn.example.com/js/fuckadblock.min.js')).toBe(true);
    expect(isAdBaitUrl('https://site.example/ads.js?v=2')).toBe(true);
    expect(isAdBaitUrl('https://site.example/prebid.js')).toBe(true);
    expect(isAdBaitUrl('https://ads.example.com/vast.xml?zone=1')).toBe(true);
    expect(isAdBaitUrl('https://api.example.com/v1/articles?page=2')).toBe(false);
    expect(isAdBaitUrl('https://www.youtube.com/youtubei/v1/player')).toBe(false);

    expect(isAntiAdblockRedirectUrl('https://downloads.example.test/adblock?utm_source=x')).toBe(true);
    expect(isAntiAdblockRedirectUrl('/disable-adblock')).toBe(true);
    expect(isAntiAdblockRedirectUrl('https://downloads.example.test/files')).toBe(false);

    expect(
      isAdBaitImageUrl('https://googleads.g.doubleclick.net/pagead/imgad?id=CAAQ9aPp6y'),
    ).toBe(true);
    expect(
      isAdBaitImageUrl('https://pagead2.googlesyndication.com/pagead/imgad?id=123'),
    ).toBe(true);
    expect(
      isAdBaitImageUrl('https://www.adblockanalytics.com/ad-choices.png?0.123'),
    ).toBe(true);
    expect(
      isAdBaitImageUrl('https://site.example/logo.png#.adplacement=/deliverads.'),
    ).toBe(true);
    expect(isAdBaitImageUrl('https://cdn.example.com/photos/hero.jpg')).toBe(false);

    // Verify 2x2 transparent GIF surrogate dimensions pass `image.width < 2` checks
    const gifBytes = Buffer.from(TRANSPARENT_2X2_GIF_DATA_URI.split(',')[1]!, 'base64');
    expect(gifBytes.subarray(0, 6).toString('ascii')).toBe('GIF89a');
    expect(gifBytes.readUInt16LE(6)).toBe(2);
    expect(gifBytes.readUInt16LE(8)).toBe(2);
  });

  it('wraps native functions via ES6 Proxy so toString natively returns [native code] without touching Function.prototype', () => {
    const wrapped = wrapNativeFn(Math.max, (target, thisArg, args) => {
      return Reflect.apply(target, thisArg, args) + 1;
    });
    expect(wrapped(3, 9)).toBe(10);
    expect(wrapped.name).toBe('max');
    expect(wrapped.length).toBe(2);
    expect(wrapped.toString()).toContain('[native code]');
    expect(Function.prototype.toString.call(wrapped)).toContain('[native code]');
    expect(Function.prototype.toString.toString()).toBe('function toString() { [native code] }');

    expect(isAdTimerCallback('initializeAdblockDetection()')).toBe(true);
    expect(
      isAdTimerCallback(function () {
        return 'detectAdBlock';
      }),
    ).toBe(true);
    expect(
      isAdTimerCallback(function () {
        return 'normalTimer';
      }),
    ).toBe(false);
  });

  it('stubs inline FuckAdBlock/BlockAdBlock by firing onNotDetected and ignoring onDetected', async () => {
    const detector = new NoopInlineAdBlockDetector();
    const detectedCb = vi.fn();
    const cleanCb = vi.fn();

    detector.onDetected(detectedCb);
    detector.onNotDetected(cleanCb);
    expect(detector.check()).toBe(false);

    await new Promise((r) => setTimeout(r, 15));
    expect(detectedCb).not.toHaveBeenCalled();
    expect(cleanCb).toHaveBeenCalledTimes(1);
  });

  it('strips adPlacements, playerAds, adSlots & adBreakHeartbeatParams from YouTube player responses while preserving videoDetails & streamingData', () => {
    const payload = {
      videoDetails: { videoId: 'abc123', title: 'Systems Engineering Talk' },
      streamingData: { formats: [{ url: 'https://rr1.googlevideo.com/videoplayback' }] },
      playabilityStatus: { status: 'OK' },
      adPlacements: [{ adPlacementRenderer: { config: {} } }],
      playerAds: [{ playerLegacyDesktopWatchAdsRenderer: {} }],
      adSlots: [{ adSlotRenderer: {} }],
      adBreakHeartbeatParams: 'token123',
      playerResponse: {
        adPlacements: [{ nested: true }],
        videoDetails: { videoId: 'abc123' },
      },
    };

    const sanitized = stripYouTubeAdFields(payload);
    expect(sanitized.adPlacements).toEqual([]);
    expect(sanitized.playerAds).toEqual([]);
    expect(sanitized.adSlots).toEqual([]);
    expect('adBreakHeartbeatParams' in sanitized).toBe(false);
    expect(sanitized.playerResponse.adPlacements).toEqual([]);
    expect(sanitized.videoDetails.title).toBe('Systems Engineering Talk');
    expect(sanitized.streamingData.formats).toHaveLength(1);
    expect(sanitized.playabilityStatus.status).toBe('OK');
  });

  it('detects closed Shadow DOM ad tiles while preserving real video cards and AdShinobi UI stubs', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString('<!doctype html><html><body></body></html>', 'text/html');

    const adHost = doc.createElement('div');
    const adShadow = adHost.attachShadow({ mode: 'closed' });
    adShadow.innerHTML =
      '<span>Ad</span><a href="https://ads.doubleclick.net/promo"><img src="blob:https://site.test/abc" /></a>';
    expect(isShadowRootAdContent(adShadow, adHost)).toBe(true);

    const realCardHost = doc.createElement('div');
    const realShadow = realCardHost.attachShadow({ mode: 'closed' });
    realShadow.innerHTML =
      '<a href="/watch?v=42"><img src="https://cdn.site.test/thumb.jpg" /><span>15:11</span></a>';
    expect(isShadowRootAdContent(realShadow, realCardHost)).toBe(false);

    const uiHost = doc.createElement('div');
    uiHost.setAttribute('data-adshinobi-ui', 'stub');
    const uiShadow = uiHost.attachShadow({ mode: 'open' });
    uiShadow.innerHTML = '<span>Ad</span><a href="https://ads.doubleclick.net">test</a>';
    expect(isShadowRootAdContent(uiShadow, uiHost)).toBe(false);
  });

  it('keeps all 7 MV3 DNR rulesets valid with unique IDs and active clickunder patterns', () => {
    expect(isKnownClickunderUrl('https://popads.net/pop?zone=1')).toBe(true);
    expect(isKnownClickunderUrl('https://propellerads.com/click?c=abc')).toBe(true);

    const rulesDir = resolve(__dirname, '..', '..', 'public', 'rules');
    const files = [
      'easylist.json',
      'easyprivacy.json',
      'ublock-core.json',
      'badware-urlhaus.json',
      'popunder-redirects.json',
      'annoyances-streaming.json',
      'ad-redirects.json',
    ];
    let totalRules = 0;

    for (const file of files) {
      const seenInFile = new Set<number>();
      const rules = JSON.parse(readFileSync(resolve(rulesDir, file), 'utf-8')) as Array<{
        id: number;
        condition?: { regexFilter?: string };
      }>;
      expect(Array.isArray(rules)).toBe(true);
      totalRules += rules.length;
      for (const rule of rules) {
        expect(seenInFile.has(rule.id)).toBe(false);
        seenInFile.add(rule.id);
        if (rule.condition?.regexFilter) {
          expect(() => new RegExp(rule.condition!.regexFilter!, 'i')).not.toThrow();
        }
      }
    }

    expect(totalRules).toBeGreaterThanOrEqual(50_000);

    // Consent managers (Didomi, Osano, Termly, OneTrust, Cookiebot) must NOT be blocked globally
    const annText = readFileSync(resolve(rulesDir, 'annoyances-streaming.json'), 'utf-8');
    for (const cmp of ['didomi.io', 'osano.com', 'termly.io', 'onetrust.com', 'cookiebot.com', 'cookielaw.org']) {
      expect(annText).not.toContain(cmp);
    }

    // Link shorteners must NOT block main_frame navigations
    const popRules = JSON.parse(
      readFileSync(resolve(rulesDir, 'popunder-redirects.json'), 'utf-8'),
    ) as Array<{ condition?: { urlFilter?: string; resourceTypes?: string[] } }>;
    for (const shortener of ['ouo.io', 'linkvertise.com', 'adf.ly', 'shorte.st', 'cuty.io']) {
      const rule = popRules.find((r) => r.condition?.urlFilter?.includes(shortener));
      expect(rule?.condition?.resourceTypes).not.toContain('main_frame');
    }
  }, 20_000);

  it('prunes YouTube ytInitialData companion/sidebar ads and adBreakParams cleanly', () => {
    const ytData = {
      adBreakParams: 'secret-token',
      engagementPanels: [
        { engagementPanelSectionListRenderer: { targetId: 'engagement-panel-ads' } },
        { engagementPanelSectionListRenderer: { targetId: 'engagement-panel-comments-section' } },
      ],
      contents: {
        twoColumnWatchNextResults: {
          secondaryResults: {
            secondaryResults: {
              results: [
                { adSlotRenderer: { id: 'sidebar-ad-1' } },
                { actionCompanionAdRenderer: { headline: 'Bring your ideas to life' } },
                { compactVideoRenderer: { videoId: 'real123', title: 'Real video' } },
              ],
            },
          },
        },
      },
    };
    stripYouTubeAdFields(ytData);
    expect('adBreakParams' in ytData).toBe(false);
    expect(ytData.engagementPanels).toHaveLength(1);
    expect(ytData.contents.twoColumnWatchNextResults.secondaryResults.secondaryResults.results).toHaveLength(1);
    expect(isAdBaitUrl('https://ads.example.com/vast.xml?zone=1')).toBe(true);
  });
});
