import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createFacebookAdapter } from '@/adapters/facebook';
import { createGoogleAdapter } from '@/adapters/google';
import { createInstagramAdapter } from '@/adapters/instagram';
import { createYouTubeAdapter } from '@/adapters/youtube';
import {
  buildCssForHostname,
  resolveDomainCosmeticSelectors,
} from '@/core/cosmeticInjector';
import { ALLOWLIST_RULE_PRIORITY } from '@/core/dnrManager';
import { installMainWorldRedirectGuard } from '@/core/mainWorldGuard';
import { scanAndNeutralizeOverlays } from '@/core/overlayShield';
import { DEFAULT_SETTINGS } from '@/core/storage';
import { isTrustedInteractiveAppHost } from '@/core/trustedApps';
import { createUniversalAdBlocker } from '@/core/universalAdBlocker';

const RULES_DIR = resolve(__dirname, '..', '..', 'public', 'rules');
const COSMETICS_PATH = resolve(
  __dirname,
  '..',
  '..',
  'public',
  'cosmetics',
  'domain-cosmetics.json',
);
const NOOP_DIR = resolve(__dirname, '..', '..', 'public', 'noop');

interface CompiledRule {
  id: number;
  priority?: number;
  action: { type: string; redirect?: { extensionPath?: string } };
  condition: {
    urlFilter?: string;
    regexFilter?: string;
    requestDomains?: string[];
    initiatorDomains?: string[];
  };
}

describe('site compatibility & anti-breakage regressions', () => {
  it('sets per-site DNR allowlist priority strictly above every compiled static rule', () => {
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

    let maxStaticPriority = 0;
    for (const file of files) {
      const rules = JSON.parse(readFileSync(resolve(RULES_DIR, file), 'utf-8')) as CompiledRule[];
      for (const r of rules) {
        const p = r.priority ?? 1;
        if (p > maxStaticPriority) maxStaticPriority = p;
      }
    }

    expect(maxStaticPriority).toBeGreaterThan(0);
    expect(ALLOWLIST_RULE_PRIORITY).toBeGreaterThan(maxStaticPriority);
  });

  it('routes GTM/GPT to proper high-priority surrogates and never redirects broad MP4/video streams', () => {
    const redirects = JSON.parse(
      readFileSync(resolve(RULES_DIR, 'ad-redirects.json'), 'utf-8'),
    ) as CompiledRule[];

    const globalGtmRules = redirects.filter(
      (r) =>
        r.condition.urlFilter?.includes('googletagmanager.com/gtm.js') &&
        (!r.condition.initiatorDomains || r.condition.initiatorDomains.length === 0),
    );
    expect(globalGtmRules.length).toBeGreaterThanOrEqual(1);
    const topGtm = [...globalGtmRules].sort((a, b) => (b.priority ?? 1) - (a.priority ?? 1))[0]!;
    expect(topGtm.action.redirect?.extensionPath).toBe('/noop/googletagmanager-gtm.js');
    expect(topGtm.priority ?? 1).toBeGreaterThanOrEqual(2000);
    // Ensure no rule redirects gtm.js to the wrong google-analytics.js surrogate
    expect(
      redirects.some(
        (r) =>
          r.condition.urlFilter?.includes('googletagmanager.com/gtm.js') &&
          r.action.redirect?.extensionPath === '/noop/google-analytics.js',
      ),
    ).toBe(false);

    const gptRules = redirects.filter((r) => r.condition.urlFilter?.includes('/tag/js/gpt.js'));
    expect(gptRules.length).toBeGreaterThanOrEqual(2);
    expect(gptRules.some((r) => (r.priority ?? 1) >= 2000)).toBe(true);
    for (const r of gptRules) {
      expect(r.priority ?? 1).toBeGreaterThanOrEqual(1000);
    }

    // Ensure no unconditional broad media redirect hijacks real MP4 / YouTube / streaming video streams
    const badMediaRedirects = redirects.filter((r) => {
      const target = r.action.redirect?.extensionPath ?? '';
      const uf = (r.condition.urlFilter ?? '').toLowerCase();
      const rf = (r.condition.regexFilter ?? '').toLowerCase();
      if (target !== '/noop/noopmp4.mp4' && target !== '/noop/noopmp3.mp3') return false;
      const inits = r.condition.initiatorDomains ?? [];
      const isGlobalGooglevideo =
        uf.includes('googlevideo.com') &&
        (inits.length === 0 || inits.some((d) => d.includes('youtube.com')));
      return (
        isGlobalGooglevideo ||
        uf === '*.mp4' ||
        rf.includes('\\.mp4') ||
        inits.some((d) => ['tubitv.com', 'abc.go.com', 'mlb.com'].includes(d))
      );
    });
    expect(badMediaRedirects).toEqual([]);
  });

  it('blocks Google search cosmetic inheritance and USER-origin CSS on Meet & trusted interactive apps', () => {
    const domainMap = {
      'google.com': ['.search-sponsored', '#tads'],
      'meet.google.com': ['.should-never-apply'],
    };

    expect(isTrustedInteractiveAppHost('https://meet.google.com/abc-defg-hij')).toBe(true);
    expect(isTrustedInteractiveAppHost('https://docs.google.com/document/d/1')).toBe(true);
    expect(isTrustedInteractiveAppHost('https://mail.google.com/mail/u/0/')).toBe(true);
    expect(isTrustedInteractiveAppHost('https://www.google.com/search?q=test')).toBe(false);

    expect(resolveDomainCosmeticSelectors('meet.google.com', domainMap)).not.toContain(
      '.search-sponsored',
    );
    expect(resolveDomainCosmeticSelectors('www.google.com', domainMap)).toContain(
      '.search-sponsored',
    );

    expect(buildCssForHostname('meet.google.com', domainMap)).toBe('');
    expect(buildCssForHostname('docs.google.com', domainMap)).toBe('');
    expect(buildCssForHostname('discord.com', domainMap)).toBe('');
    expect(buildCssForHostname('figma.com', domainMap)).toBe('');
    expect(buildCssForHostname('github.com', domainMap)).toBe('');
    expect(buildCssForHostname('zoom.us', domainMap)).toBe('');

    const compiledCosmetics = JSON.parse(readFileSync(COSMETICS_PATH, 'utf-8')) as Record<
      string,
      string[]
    >;
    expect(compiledCosmetics['meet.google.com']).toBeUndefined();
    expect(compiledCosmetics['docs.google.com']).toBeUndefined();
    expect(compiledCosmetics['mail.google.com']).toBeUndefined();
    expect(compiledCosmetics['discord.com']).toBeUndefined();
  });

  it('google-ima3.js surrogate resolves requestAds asynchronously instead of timing out video players', async () => {
    const src = readFileSync(resolve(NOOP_DIR, 'google-ima3.js'), 'utf-8');
    const mockWin: Record<string, unknown> = {
      setTimeout,
      clearTimeout,
      Promise,
    };
    mockWin.window = mockWin;
    mockWin.self = mockWin;

    const run = new Function('window', 'self', src);
    run(mockWin, mockWin);

    const ima = (mockWin.google as Record<string, unknown>).ima as Record<string, unknown>;
    expect(ima).toBeDefined();

    const AdsLoader = ima.AdsLoader as new () => {
      addEventListener: (type: string, fn: (ev: unknown) => void) => void;
      requestAds: (req: unknown) => void;
    };
    const AdsManagerLoadedEvent = ima.AdsManagerLoadedEvent as {
      Type: { ADS_MANAGER_LOADED: string };
    };
    const AdEvent = ima.AdEvent as {
      Type: { CONTENT_RESUME_REQUESTED: string; ALL_ADS_COMPLETED: string };
    };

    const events: string[] = [];
    const loader = new AdsLoader();
    loader.addEventListener(AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED, (ev: unknown) => {
      events.push('ADS_MANAGER_LOADED');
      const mgr = (
        ev as {
          getAdsManager: () => {
            addEventListener: (type: string, fn: () => void) => void;
            init: (w: number, h: number, mode: string) => void;
            start: () => void;
          };
        }
      ).getAdsManager();
      mgr.addEventListener(AdEvent.Type.CONTENT_RESUME_REQUESTED, () =>
        events.push('CONTENT_RESUME_REQUESTED'),
      );
      mgr.addEventListener(AdEvent.Type.ALL_ADS_COMPLETED, () =>
        events.push('ALL_ADS_COMPLETED'),
      );
      mgr.init(640, 360, 'normal');
      mgr.start();
    });

    loader.requestAds({});
    await new Promise((r) => setTimeout(r, 40));

    expect(events).toContain('ADS_MANAGER_LOADED');
    expect(events).toContain('CONTENT_RESUME_REQUESTED');
    expect(events).toContain('ALL_ADS_COMPLETED');
  });

  it('doubleclick-gpt.js and google-analytics.js surrogates execute callbacks cleanly', async () => {
    const gptSrc = readFileSync(resolve(NOOP_DIR, 'doubleclick-gpt.js'), 'utf-8');
    const gptWin: Record<string, unknown> = { setTimeout, clearTimeout };
    gptWin.window = gptWin;
    gptWin.self = gptWin;
    new Function('window', 'self', gptSrc)(gptWin, gptWin);

    const googletag = gptWin.googletag as {
      cmd: { push: (fn: () => void) => void };
      pubads: () => {
        enableLazyLoad: (opts: unknown) => unknown;
        addEventListener: (ev: string, cb: (e: { isEmpty: boolean }) => void) => unknown;
      };
      defineSlot: (p: string, s: number[], id: string) => { addService: (svc: unknown) => unknown };
      display: (id: string) => void;
    };

    let ranCmd = false;
    let renderEmpty: boolean | null = null;
    googletag.cmd.push(() => {
      ranCmd = true;
      const pubads = googletag.pubads();
      expect(typeof pubads.enableLazyLoad).toBe('function');
      pubads.enableLazyLoad({ fetchMarginPercent: 200 });
      pubads.addEventListener('slotRenderEnded', (ev) => {
        renderEmpty = ev.isEmpty;
      });
      googletag.defineSlot('/123/test', [300, 250], 'div-gpt-1').addService(pubads);
      googletag.display('div-gpt-1');
    });
    await new Promise((r) => setTimeout(r, 25));
    expect(ranCmd).toBe(true);
    expect(renderEmpty).toBe(true);

    const gaSrc = readFileSync(resolve(NOOP_DIR, 'google-analytics.js'), 'utf-8');
    const gaWin: Record<string, unknown> = { setTimeout };
    gaWin.window = gaWin;
    gaWin.self = gaWin;
    new Function('window', 'self', gaSrc)(gaWin, gaWin);

    const ga = gaWin.ga as (...args: unknown[]) => void;
    let readyRan = false;
    let hitCbRan = false;
    ga(() => {
      readyRan = true;
    });
    ga('send', 'event', 'cat', 'act', {
      hitCallback: () => {
        hitCbRan = true;
      },
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(readyRan).toBe(true);
    expect(hitCbRan).toBe(true);
  });

  it('preserves user playbackRate (e.g. 2.0x) on YouTube during normal playback and restores custom speed after ads', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<!doctype html><html><body>
        <div id="player" class="html5-video-player">
          <video class="html5-main-video"></video>
        </div>
      </body></html>`,
      'text/html',
    );
    const settings = structuredClone(DEFAULT_SETTINGS);
    const adapter = createYouTubeAdapter();
    const player = doc.getElementById('player')!;
    const video = doc.querySelector<HTMLVideoElement>('video')!;

    // User sets 2x playback speed on normal video
    video.playbackRate = 2;
    adapter.scan(doc, settings);
    video.dispatchEvent(new Event('timeupdate'));
    expect(video.playbackRate).toBe(2);

    // Unseekable ad starts -> speeds up to 16x
    video.playbackRate = 1.5;
    Object.defineProperty(video, 'duration', { configurable: true, value: Number.NaN });
    player.classList.add('ad-showing');
    adapter.scan(doc, settings);
    expect(video.playbackRate).toBe(16);

    // Ad finishes -> restores user's 1.5x speed instead of clobbering to 1.0x
    player.classList.remove('ad-showing');
    adapter.scan(doc, settings);
    expect(video.playbackRate).toBe(1.5);
  });

  it('never hides legitimate non-ad 300x250 third-party embed iframes while keeping blank ad iframes blocked', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<!doctype html><html><body>
        <iframe id="map-embed" width="300" height="250"></iframe>
        <iframe id="blank-ad" width="300" height="250"></iframe>
      </body></html>`,
      'text/html',
    );
    const mapFrame = doc.getElementById('map-embed') as HTMLIFrameElement;
    const origGetAttr = mapFrame.getAttribute.bind(mapFrame);
    mapFrame.getAttribute = (name: string) =>
      name === 'src' ? 'https://maps.example.org/embed?q=london' : origGetAttr(name);

    const settings = structuredClone(DEFAULT_SETTINGS);
    const blocker = createUniversalAdBlocker();
    blocker.scan(doc, settings);

    expect(mapFrame.style.display).not.toBe('none');
    expect(doc.getElementById('blank-ad')?.style.display).toBe('none');
  });

  it('never hides a generic Facebook <section> wrapper that contains real posts plus a nested /reel/ link', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<!doctype html><html><body>
        <section id="main-profile-section">
          <div data-pagelet="FeedUnit_Clean">
            <div role="article"><span>Friend Post</span><p>Real photo update</p></div>
          </div>
          <div data-pagelet="FeedUnit_Reel">
            <div role="article"><a href="/reel/555/">Watch reel</a></div>
          </div>
        </section>
      </body></html>`,
      'text/html',
    );

    const adapter = createFacebookAdapter();
    adapter.scan(doc, structuredClone(DEFAULT_SETTINGS));

    expect(doc.getElementById('main-profile-section')?.style.display).not.toBe('none');
    expect(doc.querySelector<HTMLElement>('[data-pagelet="FeedUnit_Clean"]')?.style.display).not.toBe(
      'none',
    );
    expect(doc.querySelector<HTMLElement>('[data-pagelet="FeedUnit_Reel"]')?.style.display).toBe(
      'none',
    );
  });

  it('skips MAIN-world prototype hooks completely on trusted interactive apps like Google Meet', () => {
    const originalOpen = vi.fn();
    const fakeWin = {
      location: { href: 'https://meet.google.com/abc-defg-hij' },
      open: originalOpen,
      addEventListener: vi.fn(),
    } as unknown as Window;

    installMainWorldRedirectGuard(fakeWin);

    expect(fakeWin.open).toBe(originalOpen);
    expect(fakeWin.addEventListener).not.toHaveBeenCalled();
  });

  it('never blocks Google Meet participant avatars (lh3.googleusercontent.com / gstatic) in compiled DNR rules or overlay shield', () => {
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

    const avatarUrls = [
      'https://lh3.googleusercontent.com/a/ACg8ocK123456=s192-c-mo',
      'https://lh3.googleusercontent.com/a-/ALV-UjXabcdef=s128-c',
      'https://lh3.google.com/u/0/ogw/AF2bZy12345=s64-c-mo',
      'https://www.gstatic.com/images/branding/product/2x/avatar_circle_blue_120dp.png',
    ];

    for (const file of files) {
      const rules = JSON.parse(readFileSync(resolve(RULES_DIR, file), 'utf-8')) as CompiledRule[];
      for (const r of rules) {
        if (r.action.type === 'allow' || r.action.type === 'allowAllRequests') continue;
        const uf = (r.condition.urlFilter ?? '').toLowerCase();
        if (!uf) continue;
        // No rule should target Google avatar CDN hosts or Meet image assets
        for (const avatarUrl of avatarUrls) {
          const host = new URL(avatarUrl).hostname;
          if (uf.includes(host) || uf.includes('googleusercontent.com/a/')) {
            throw new Error(`Rule ${r.id} in ${file} threatens Google Meet avatar URL: ${uf}`);
          }
        }
      }
    }

    // Also confirm overlayShield never neutralizes Meet participant avatar/tile overlays
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<!doctype html><html><body>
        <div class="meet-participant-tile" style="position:fixed;z-index:1200;opacity:0;width:320px;height:220px;"></div>
        <div class="avatar-ring" style="position:fixed;z-index:1200;opacity:0;width:200px;height:200px;"></div>
      </body></html>`,
      'text/html',
    );
    expect(scanAndNeutralizeOverlays(doc)).toBe(0);
  });

  it('respects per-site allowlist in YouTube and Instagram handleNavigation redirects', () => {
    const ytRedirect = vi.fn();
    const ytAdapter = createYouTubeAdapter({ onRedirect: ytRedirect });
    const ytSettings = structuredClone(DEFAULT_SETTINGS);
    ytSettings.adBlock.allowlistedSites = ['youtube.com'];

    const fakeYtDoc = {
      documentElement: document.createElement('html'),
      defaultView: { location: { href: 'https://www.youtube.com/shorts/dQw4w9WgXcQ' } },
    } as unknown as Document;
    ytAdapter.handleNavigation?.(fakeYtDoc, ytSettings);
    expect(ytRedirect).not.toHaveBeenCalled();

    const igRedirect = vi.fn();
    const igAdapter = createInstagramAdapter({ onRedirect: igRedirect });
    const igSettings = structuredClone(DEFAULT_SETTINGS);
    igSettings.adBlock.allowlistedSites = ['instagram.com'];

    const fakeIgDoc = {
      documentElement: document.createElement('html'),
      defaultView: { location: { href: 'https://www.instagram.com/reel/C8abcDEF12/' } },
    } as unknown as Document;
    igAdapter.handleNavigation?.(fakeIgDoc, igSettings);
    expect(igRedirect).not.toHaveBeenCalled();
  });

  it('never blanks Google Maps, Travel, or Finance on www.google.com/* even when a Sponsored label appears', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<!doctype html><html><body>
        <div id="app-container">
          <div id="sidebar">
            <span>Sponsored</span>
            <div id="map-listing">Blue Bottle Coffee</div>
          </div>
        </div>
      </body></html>`,
      'text/html',
    );
    Object.defineProperty(doc, 'defaultView', {
      configurable: true,
      value: { location: { href: 'https://www.google.com/maps/search/coffee', hostname: 'www.google.com', pathname: '/maps/search/coffee' } },
    });

    const adapter = createGoogleAdapter();
    const res = adapter.scan(doc, structuredClone(DEFAULT_SETTINGS));
    expect(res.total).toBe(0);
    expect(doc.getElementById('app-container')?.style.display).not.toBe('none');
    expect(doc.getElementById('map-listing')?.style.display).not.toBe('none');
    expect(doc.documentElement.getAttribute('data-adshinobi-google-ads')).toBeNull();
  });

  it('protects major SSO auth, payment checkout, and workspace interactive apps from heuristic hooks', () => {
    for (const url of [
      'https://appleid.apple.com/auth/authorize',
      'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      'https://dev.auth0.com/authorize',
      'https://company.okta.com/login',
      'https://billing.stripe.com/p/session/test',
      'https://www.paypal.com/checkoutnow',
      'https://www.canva.com/design/abc',
    ]) {
      expect(isTrustedInteractiveAppHost(url)).toBe(true);
    }
  });
});
