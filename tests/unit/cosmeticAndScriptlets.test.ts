import { describe, expect, it } from 'vitest';
import {
  buildCssForHostname,
  resolveDomainCosmeticSelectors,
} from '@/core/cosmeticInjector';
import { resolveScriptletsForHost } from '@/core/scriptletRunner';
import { DOMAIN_SCRIPTLETS } from '@/generated/domainScriptlets';

describe('cosmeticInjector & scriptletRunner', () => {
  it('resolves per-domain cosmetic CSS walking subdomains up to apex without leaking unrelated domains', () => {
    const map = {
      'example.com': ['.example-ad', '#promo-slot'],
      'news.example.com': ['.news-banner'],
      'other.org': ['.unrelated-ad'],
    };

    const selectors = resolveDomainCosmeticSelectors('www.news.example.com', map);
    expect(selectors).toEqual(['.news-banner', '.example-ad', '#promo-slot']);
    expect(selectors).not.toContain('.unrelated-ad');

    const css = buildCssForHostname('news.example.com', map);
    expect(css).toContain('.news-banner');
    expect(css).toContain('.example-ad');
    expect(css).not.toContain('.unrelated-ad');
    expect(css).not.toContain('data-webbroom');
  });

  it('resolves compiled @adguard/scriptlets rules only for matching domains and returns empty for clean sites', () => {
    expect(Object.keys(DOMAIN_SCRIPTLETS).length).toBeGreaterThan(200);

    // Clean banking/checkout/code domains should have zero scriptlet patches
    expect(resolveScriptletsForHost('github.com')).toEqual([]);
    expect(resolveScriptletsForHost('checkout.stripe.dev')).toEqual([]);
    expect(resolveScriptletsForHost('secure.chase.com')).toEqual([]);

    const customMap = {
      'stream.example': [['set-constant', 'canRunAds', 'true'] as const],
    };
    expect(resolveScriptletsForHost('www.stream.example', customMap)).toEqual([
      ['set-constant', 'canRunAds', 'true'],
    ]);
    expect(resolveScriptletsForHost('clean.example', customMap)).toEqual([]);
  });
});
