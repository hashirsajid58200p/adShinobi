import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { injectEarlyStyle } from '@/core/domEngine';
import { POPUP_BLOCKED_DOMAINS } from '@/generated/popupDomains';
import { parseSafeBlockedUrl } from '@/core/overlayShield';
import {
  isKnownClickunderUrl,
  isSuspiciousOverlay,
  shouldBlockFormSubmit,
  shouldBlockPopupOpen,
  shouldBlockProgrammaticAnchorClick,
  unwrapRedirectUrl,
} from '@/core/redirectGuard';

describe('redirectGuard', () => {
  const now = 1_700_000_000_000;

  it('blocks cross-origin popunder triggered by clicking on video or div content', () => {
    const res = shouldBlockPopupOpen({
      targetUrl: 'https://popads.net/promo?id=99',
      currentUrl: 'https://movies.example/watch/123',
      now,
      lastClick: {
        timestamp: now - 50,
        wasAnchorClick: false,
        anchorHref: null,
        targetTag: 'VIDEO',
        wasTransparentOverlay: false,
      },
    });
    expect(res.block).toBe(true);
    expect(res.targetHost).toBe('popads.net');
  });

  it('blocks detached synthetic anchor click redirects to external domains', () => {
    const res = shouldBlockPopupOpen({
      targetUrl: 'https://clickadu.com/offer',
      currentUrl: 'https://stream.example/ep1',
      now,
      lastClick: {
        timestamp: now - 10,
        wasAnchorClick: true,
        anchorHref: 'https://stream.example/ep1',
        targetTag: 'A',
        wasTransparentOverlay: false,
      },
      isSyntheticDetachedAnchor: true,
    });
    expect(res.block).toBe(true);
    expect(res.reason).toContain('hidden script redirect');
  });

  it('blocks unsolicited popups without a recent user gesture', () => {
    const res = shouldBlockPopupOpen({
      targetUrl: 'https://spam-casino.example/win',
      currentUrl: 'https://article.example/post',
      now,
      lastClick: null,
    });
    expect(res.block).toBe(true);
  });

  it('allows explicit real anchor clicks, same-site navigation, OAuth logins, and trusted sites', () => {
    // Explicit link click to matching external host
    expect(
      shouldBlockPopupOpen({
        targetUrl: 'https://developer.mozilla.org/en-US/',
        currentUrl: 'https://blog.example/post',
        now,
        lastClick: {
          timestamp: now - 30,
          wasAnchorClick: true,
          anchorHref: 'https://developer.mozilla.org/en-US/docs/Web',
          targetTag: 'A',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(false);

    // OAuth login popup
    expect(
      shouldBlockPopupOpen({
        targetUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        currentUrl: 'https://app.example/login',
        now,
        lastClick: {
          timestamp: now - 20,
          wasAnchorClick: false,
          anchorHref: null,
          targetTag: 'BUTTON',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(false);

    // Same-site navigation
    expect(
      shouldBlockPopupOpen({
        targetUrl: 'https://docs.example.com/help',
        currentUrl: 'https://www.example.com/app',
        now,
        lastClick: {
          timestamp: now - 20,
          wasAnchorClick: false,
          anchorHref: null,
          targetTag: 'BUTTON',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(false);

    // Trusted site
    expect(
      shouldBlockPopupOpen({
        targetUrl: 'https://external.example/open',
        currentUrl: 'https://trusted-app.example/page',
        now,
        lastClick: null,
        trustedSites: ['trusted-app.example'],
      }).block,
    ).toBe(false);
  });

  it('identifies invisible full-screen click-jack overlays without flagging real modals', () => {
    expect(
      isSuspiciousOverlay({
        position: 'fixed',
        zIndex: 999999,
        opacity: 0,
        backgroundColor: 'rgba(0, 0, 0, 0)',
        width: 1280,
        height: 720,
        viewportWidth: 1280,
        viewportHeight: 720,
        textLength: 0,
        hasMediaOrControls: false,
        coversMediaElement: true,
      }),
    ).toBe(true);

    // Real visible modal dialog must NOT be flagged
    expect(
      isSuspiciousOverlay({
        position: 'fixed',
        zIndex: 1000,
        opacity: 1,
        backgroundColor: 'rgb(20, 20, 24)',
        width: 500,
        height: 400,
        viewportWidth: 1280,
        viewportHeight: 720,
        textLength: 120,
        hasMediaOrControls: true,
        coversMediaElement: false,
      }),
    ).toBe(false);
  });

  it('unwraps known redirect wrapper URLs cleanly', () => {
    expect(
      unwrapRedirectUrl(
        'https://l.facebook.com/l.php?u=https%3A%2F%2Fexample.com%2Farticle%3Fid%3D7&h=abc',
      ),
    ).toBe('https://example.com/article?id=7');

    expect(
      unwrapRedirectUrl('https://www.google.com/url?q=https%3A%2F%2Fmdn.io%2Fdom&sa=t'),
    ).toBe('https://mdn.io/dom');

    expect(
      unwrapRedirectUrl('https://spam.example/out?url=https%3A%2F%2Freal-dest.org%2Fpage'),
    ).toBe('https://real-dest.org/page');

    expect(
      unwrapRedirectUrl('https://out.reddit.com/t3_xyz?url=https%3A%2F%2Fnews.ycombinator.com%2F'),
    ).toBe('https://news.ycombinator.com/');

    expect(
      unwrapRedirectUrl('https://l.instagram.com/?u=https%3A%2F%2Fdocs.example.org%2Fguide'),
    ).toBe('https://docs.example.org/guide');

    // Never unwrap dangerous non-HTTP schemes
    expect(unwrapRedirectUrl('https://spam.example/out?url=javascript%3Aalert(1)')).toBeNull();
    expect(unwrapRedirectUrl('https://spam.example/out?url=data%3Atext%2Fhtml%2C%3Cscript%3E')).toBeNull();

    expect(unwrapRedirectUrl('https://developer.mozilla.org/en-US/')).toBeNull();
  });

  it('blocks connected programmatic anchor clicks, hidden form submits, about:blank shells, and rotating clickunder URLs', () => {
    expect(
      isKnownClickunderUrl(
        'https://1xlite-368592.top/en?tag=d_34142m_16303c_registration_clickunder',
      ),
    ).toBe(true);
    expect(isKnownClickunderUrl('https://cads.adsboosters.xyz/loader.js')).toBe(true);
    expect(isKnownClickunderUrl('https://catalog.example.test/?genre=action')).toBe(false);

    // Connected temporary anchor appended to body during a click on catalog.example.test
    const connectedRes = shouldBlockProgrammaticAnchorClick({
      targetUrl: 'https://1xlite-368592.top/en?tag=d_34142m_clickunder',
      targetAttr: '_blank',
      isConnected: true,
      currentUrl: 'https://movies.example.test/',
      now,
      lastClick: {
        timestamp: now - 15,
        wasAnchorClick: true,
        anchorHref: 'https://catalog.example.test/?genre=action',
        targetTag: 'A',
        wasTransparentOverlay: false,
      },
    });
    expect(connectedRes.block).toBe(true);

    // Connected programmatic anchor to random external domain that doesn't match clicked anchor
    const mismatchRes = shouldBlockProgrammaticAnchorClick({
      targetUrl: 'https://random-promo-redirect.example/offer',
      targetAttr: '_blank',
      isConnected: true,
      currentUrl: 'https://movies.example.test/',
      now,
      lastClick: {
        timestamp: now - 15,
        wasAnchorClick: true,
        anchorHref: 'https://catalog.example.test/?genre=action',
        targetTag: 'A',
        wasTransparentOverlay: false,
      },
    });
    expect(mismatchRes.block).toBe(true);

    // about:blank popunder shell blocked even during an anchor click
    const blankRes = shouldBlockPopupOpen({
      targetUrl: '',
      currentUrl: 'https://movies.example.test/',
      now,
      lastClick: {
        timestamp: now - 10,
        wasAnchorClick: true,
        anchorHref: 'https://catalog.example.test/?genre=action',
        targetTag: 'A',
        wasTransparentOverlay: false,
      },
    });
    expect(blankRes.block).toBe(true);

    // Hidden <form target="_blank">.submit() popunder blocked
    const formRes = shouldBlockFormSubmit({
      actionUrl: 'https://1xlite-368592.top/en?tag=clickunder',
      targetAttr: '_blank',
      currentUrl: 'https://movies.example.test/',
      now,
      lastClick: null,
      wasSubmitControlInForm: false,
    });
    expect(formRes.block).toBe(true);

    // First-party `/adclick` & `/www/delivery/` ad-redirect popups blocked BEFORE same-site exemption
    const adClickPopup = shouldBlockPopupOpen({
      targetUrl: 'https://video.example.test/adclick?zone=42',
      currentUrl: 'https://video.example.test/watch?v=abc',
      now,
      lastClick: {
        timestamp: now - 10,
        wasAnchorClick: true,
        anchorHref: 'https://video.example.test/watch?v=abc',
        targetTag: 'A',
        wasTransparentOverlay: false,
      },
    });
    expect(adClickPopup.block).toBe(true);

    const deliveryPopup = shouldBlockPopupOpen({
      targetUrl: 'https://video.example.test/www/delivery/ck.php?id=987',
      currentUrl: 'https://video.example.test/',
      now,
      lastClick: null,
    });
    expect(deliveryPopup.block).toBe(true);

    // Same-site video-player click-hijack interstitial blocked
    const videoInterstitial = shouldBlockPopupOpen({
      targetUrl: 'https://video.example.test/interstitial',
      currentUrl: 'https://video.example.test/watch?v=abc',
      now,
      lastClick: {
        timestamp: now - 20,
        wasAnchorClick: false,
        anchorHref: null,
        targetTag: 'VIDEO',
        wasTransparentOverlay: false,
      },
    });
    expect(videoInterstitial.block).toBe(true);
  });

  it('validates all 7 compiled static DNR JSON rulesets (6 Chrome-safe + 1 redirect)', () => {
    const rulesDir = resolve(__dirname, '..', '..', 'public', 'rules');
    const publicDir = resolve(__dirname, '..', '..', 'public');
    type DnrRule = {
      id: number;
      action: { type: string; redirect?: { extensionPath?: string } };
      condition: { urlFilter?: string; regexFilter?: string; resourceTypes?: string[] };
    };
    const safeFiles = [
      'easylist-1.json',
      'easylist-2.json',
      'easyprivacy-1.json',
      'easyprivacy-2.json',
      'ublock-core.json',
      'badware-urlhaus.json',
      'popunder-redirects.json',
      'annoyances-streaming.json',
    ];
    const safeActions = new Set(['block', 'allow', 'allowAllRequests', 'upgradeScheme']);
    let totalSafe = 0;

    for (const file of safeFiles) {
      const raw = readFileSync(resolve(rulesDir, file), 'utf-8');
      // Chrome skip-review safe rulesets must be strictly ASCII and contain zero '<'
      expect(/[^\x09\x0A\x0D\x20-\x7E]/.test(raw)).toBe(false);
      expect(raw.includes('<')).toBe(false);

      const ruleset = JSON.parse(raw) as DnrRule[];
      totalSafe += ruleset.length;
      const seenIds = new Set<number>();
      let invalidCount = 0;
      for (const rule of ruleset) {
        const validId = Number.isInteger(rule.id) && rule.id > 0 && !seenIds.has(rule.id);
        seenIds.add(rule.id);
        if (!validId || !safeActions.has(rule.action.type)) {
          invalidCount++;
        }
      }
      expect(invalidCount).toBe(0);
    }
    expect(totalSafe).toBeGreaterThanOrEqual(100_000);

    const redirects = JSON.parse(
      readFileSync(resolve(rulesDir, 'ad-redirects.json'), 'utf-8'),
    ) as DnrRule[];
    expect(redirects.length).toBeGreaterThanOrEqual(100);
    const seenRedirIds = new Set<number>();
    let invalidRedir = 0;
    for (const rule of redirects) {
      const validId = Number.isInteger(rule.id) && rule.id > 0 && !seenRedirIds.has(rule.id);
      seenRedirIds.add(rule.id);
      const extPath = rule.action.redirect?.extensionPath;
      const fileOk = !extPath || existsSync(resolve(publicDir, extPath.replace(/^\/+/, '')));
      if (!validId || rule.action.type !== 'redirect' || !fileOk) {
        invalidRedir++;
      }
      if (rule.condition.regexFilter) {
        // Prevent large bounded quantifiers like {32} that exceed Chrome RE2's 2KB memory limit
        const largeQuant = rule.condition.regexFilter.match(/\{(\d+)(?:,(\d*))?\}/);
        const lo = largeQuant ? Number(largeQuant[1]) : 0;
        const hi = largeQuant && largeQuant[2] ? Number(largeQuant[2]) : lo;
        expect(Math.max(lo, hi)).toBeLessThan(10);
      }
    }
    expect(invalidRedir).toBe(0);
  }, 20_000);

  it('allows button-triggered OAuth/SSO popups and async window.open(\"\") checkouts while still blocking clickunder/video hijacks', () => {
    // Button click opening custom SSO / IdP popup
    expect(
      shouldBlockPopupOpen({
        targetUrl: 'https://sso.enterprise-idp.example/oauth/authorize',
        currentUrl: 'https://app.example/login',
        now,
        lastClick: {
          timestamp: now - 40,
          wasAnchorClick: false,
          wasInteractiveControl: true,
          anchorHref: null,
          targetTag: 'BUTTON',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(false);

    // Button click opening empty window.open('', '_blank') before async redirect (checkout/bank/PDF)
    expect(
      shouldBlockPopupOpen({
        targetUrl: '',
        currentUrl: 'https://shop.example/cart',
        now,
        lastClick: {
          timestamp: now - 30,
          wasAnchorClick: false,
          wasInteractiveControl: true,
          anchorHref: null,
          targetTag: 'BUTTON',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(false);

    // Known clickunder URL is STILL blocked even from a button click
    expect(
      shouldBlockPopupOpen({
        targetUrl: 'https://popads.net/pop?zone=9',
        currentUrl: 'https://movies.example/watch',
        now,
        lastClick: {
          timestamp: now - 20,
          wasAnchorClick: false,
          wasInteractiveControl: true,
          anchorHref: null,
          targetTag: 'BUTTON',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(true);

    // Same-origin blob: preview (PDF / invoice) is ALWAYS allowed
    expect(
      shouldBlockPopupOpen({
        targetUrl: 'blob:https://app.example/1234-5678',
        currentUrl: 'https://app.example/invoices',
        now,
        lastClick: null,
      }).block,
    ).toBe(false);

    // Button-triggered programmatic <a target="_blank">.click() to clean external docs is allowed
    expect(
      shouldBlockProgrammaticAnchorClick({
        targetUrl: 'https://docs.external-tool.example/guide',
        targetAttr: '_blank',
        isConnected: false,
        currentUrl: 'https://app.example/dashboard',
        now,
        lastClick: {
          timestamp: now - 35,
          wasAnchorClick: false,
          wasInteractiveControl: true,
          anchorHref: null,
          targetTag: 'BUTTON',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(false);

    // Button-triggered programmatic <a target="_blank">.click() to known clickunder is STILL blocked
    expect(
      shouldBlockProgrammaticAnchorClick({
        targetUrl: 'https://popads.net/promo',
        targetAttr: '_blank',
        isConnected: false,
        currentUrl: 'https://app.example/dashboard',
        now,
        lastClick: {
          timestamp: now - 35,
          wasAnchorClick: false,
          wasInteractiveControl: true,
          anchorHref: null,
          targetTag: 'BUTTON',
          wasTransparentOverlay: false,
        },
      }).block,
    ).toBe(true);
  });

  it('derives toast hostname strictly from valid HTTP(S) URLs and rejects non-HTTP schemes', () => {
    expect(parseSafeBlockedUrl('https://Evil.Example/phish?x=1')).toEqual({
      url: 'https://evil.example/phish?x=1',
      host: 'evil.example',
    });
    expect(parseSafeBlockedUrl('javascript:alert(1)')).toBeNull();
    expect(parseSafeBlockedUrl('chrome://settings')).toBeNull();
    expect(parseSafeBlockedUrl('about:blank')).toBeNull();
    expect(parseSafeBlockedUrl('')).toBeNull();
  });

  it('never leaks user allowlists or trusted sites into webpage DOM attributes', () => {
    const coreDir = resolve(__dirname, '..', '..', 'src', 'core');
    const overlaySrc = readFileSync(resolve(coreDir, 'overlayShield.ts'), 'utf-8');
    const mainGuardSrc = readFileSync(resolve(coreDir, 'mainWorldGuard.ts'), 'utf-8');
    expect(overlaySrc).not.toContain('data-adshinobi-trusted-sites');
    expect(mainGuardSrc).not.toContain('data-adshinobi-trusted-sites');
  });

  it('keeps injected early styles free of extension-identifying IDs or attributes and loads $popup domains', () => {
    const doc = new DOMParser().parseFromString('<!doctype html><html><head></head><body></body></html>', 'text/html');
    const first = injectEarlyStyle(doc, 'adshinobi-prepaint-test', 'body { color: inherit; }');
    const second = injectEarlyStyle(doc, 'adshinobi-prepaint-test', 'body { color: red; }');
    expect(second).toBe(first);
    expect(first.id).toBe('');
    expect(first.getAttribute('data-adshinobi-ui')).toBeNull();
    expect(first.textContent).toBe('body { color: red; }');

    expect(POPUP_BLOCKED_DOMAINS.size).toBeGreaterThan(1000);
    const sampleDomain = Array.from(POPUP_BLOCKED_DOMAINS)[0]!;
    expect(isKnownClickunderUrl(`https://sub.${sampleDomain}/click`)).toBe(true);
  });
});
