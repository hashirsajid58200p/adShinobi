import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { wrapNativeFn } from '@/core/proxyWrapper';
import { isKnownClickunderUrl } from '@/core/redirectGuard';
import { stripYouTubeAdFields } from '@/core/youtubeAdDefuser';

describe('proxyWrapper, youtubeAdDefuser & DNR rulesets', () => {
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

  it('keeps all 7 MV3 DNR rulesets valid with unique IDs and active clickunder patterns', () => {
    expect(isKnownClickunderUrl('https://popads.net/pop?zone=1')).toBe(true);
    expect(isKnownClickunderUrl('https://propellerads.com/click?c=abc')).toBe(true);

    const rulesDir = resolve(__dirname, '..', '..', 'public', 'rules');
    const files = [
      'easylist-1.json',
      'easylist-2.json',
      'easyprivacy-1.json',
      'easyprivacy-2.json',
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
  });
});
