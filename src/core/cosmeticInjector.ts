import { isFilteringPaused, isHostAllowlisted, normalizeHostname } from './storage';
import { isTrustedInteractiveAppHost, NON_SEARCH_GOOGLE_SUBDOMAINS } from './trustedApps';
import type { AdShinobiSettings } from './types';

type DomainCosmeticMap = Record<string, string[]>;

/**
 * Compact, bait-safe universal selectors for common third-party ad slots.
 * Injected via `chrome.scripting.insertCSS` (`origin: 'USER'`) — never as a detectable
 * `<style id="adshinobi-...">` element in the webpage DOM.
 */
const UNIVERSAL_USER_CSS = [
  'ins.adsbygoogle:has(iframe, img, a, div, ins)',
  '[id^="div-gpt-ad"]:has(iframe, img, a, div)',
  '[id^="google_ads_iframe"]',
  '[data-ad-slot]:has(iframe, img, a, div)',
  '[data-ad-client]:has(iframe, img, a, div)',
  '[data-ad-unit]:has(iframe, img, a, div)',
  '[id*="taboola-"]',
  '.OUTBRAIN',
  '[data-widget-id*="outbrain"]',
  '[id*="mgid-"]',
  '.ad-banner:has(iframe, img, a, video, canvas, div)',
  '.ad-container:has(iframe, img, a, video, canvas, div)',
  '.adContainer:has(iframe, img, a, video, canvas, div)',
  '.ad-box:has(iframe, img, a, video, canvas, div)',
  '.adBox:has(iframe, img, a, video, canvas, div)',
  '.adsBox:has(iframe, img, a, video, canvas, div)',
  '.ad-slot:has(iframe, img, a, video, canvas, div)',
  '.adSlot:has(iframe, img, a, video, canvas, div)',
  '.ad-unit:has(iframe, img, a, video, canvas, div)',
  '.adUnit:has(iframe, img, a, video, canvas, div)',
  '.ad-zone:has(iframe, img, a, video, canvas, div)',
  '.adZone:has(iframe, img, a, video, canvas, div)',
  '[data-ad-zone]',
  '[data-zone-id]',
  'iframe[src*="doubleclick.net"]',
  'iframe[src*="googlesyndication.com"]',
  'iframe[src*="adsterra"]',
  'iframe[src*="popads.net"]',
  'iframe[src*="popcash.net"]',
  'iframe[src*="propellerads"]',
  'iframe[src*="monetag"]',
  'iframe[src*="hilltopads"]',
  'iframe[src*="taboola.com"]',
  'iframe[src*="outbrain.com"]',
  'iframe[src*="mgid.com"]',
  'iframe[src*="revcontent.com"]',
].join(',\n') + ' { display: none !important; }';

let cachedDomainMap: DomainCosmeticMap | null = null;
let loadPromise: Promise<DomainCosmeticMap> | null = null;

async function loadDomainCosmeticMap(): Promise<DomainCosmeticMap> {
  if (cachedDomainMap) return cachedDomainMap;
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const url = browser.runtime.getURL('/cosmetics/domain-cosmetics.json' as never);
        const resp = await fetch(url);
        if (!resp.ok) {
          loadPromise = null;
          return {};
        }
        const parsed = (await resp.json()) as DomainCosmeticMap;
        cachedDomainMap = parsed && typeof parsed === 'object' ? parsed : {};
        return cachedDomainMap;
      } catch {
        loadPromise = null;
        return {};
      }
    })();
  }
  return loadPromise;
}

/**
 * Resolves all domain-specific cosmetic selectors matching a hostname and its parent domains
 * (e.g. `news.example.co.uk` -> `news.example.co.uk`, `example.co.uk`).
 */
export function resolveDomainCosmeticSelectors(
  hostname: string,
  domainMap: DomainCosmeticMap,
): string[] {
  const clean = normalizeHostname(hostname);
  if (!clean) return [];

  const blockGoogleParentInheritance = NON_SEARCH_GOOGLE_SUBDOMAINS.has(clean);
  const parts = clean.split('.');
  const selectors = new Set<string>();

  for (let i = 0; i <= parts.length - 2; i++) {
    const candidate = parts.slice(i).join('.');
    if (blockGoogleParentInheritance && candidate === 'google.com') {
      continue;
    }
    const list = domainMap[candidate];
    if (list) {
      for (const sel of list) {
        selectors.add(sel);
      }
    }
  }

  return Array.from(selectors);
}

/**
 * Builds the scoped USER-origin stylesheet for a specific hostname:
 * combines per-domain selectors from EasyList/uBlock with compact bait-safe universal slots.
 * Returns empty string on trusted interactive web apps (Meet, Docs, Gmail, Drive, GitHub, etc.).
 */
export function buildCssForHostname(
  hostname: string,
  domainMap: DomainCosmeticMap,
): string {
  if (isTrustedInteractiveAppHost(hostname)) {
    return '';
  }
  const domainSelectors = resolveDomainCosmeticSelectors(hostname, domainMap);
  if (domainSelectors.length === 0) {
    return UNIVERSAL_USER_CSS;
  }
  // Emit domain rules in chunks so one malformed browser-specific selector never invalidates the whole list
  const chunks: string[] = [UNIVERSAL_USER_CSS];
  for (let i = 0; i < domainSelectors.length; i += 25) {
    const slice = domainSelectors.slice(i, i + 25);
    chunks.push(`${slice.join(',\n')} { display: none !important; }`);
  }
  return chunks.join('\n');
}

const injectedCssByTabFrame = new Map<string, string>();

export function clearTrackedCosmeticTab(tabId: number): void {
  const prefix = `${tabId}:`;
  for (const key of injectedCssByTabFrame.keys()) {
    if (key.startsWith(prefix)) {
      injectedCssByTabFrame.delete(key);
    }
  }
}

export async function injectCosmeticCssForFrame(
  tabId: number,
  frameId: number,
  url: string,
  settings: AdShinobiSettings,
): Promise<boolean> {
  if (!browser.scripting?.insertCSS) return false;
  if (
    isFilteringPaused(settings) ||
    !settings.adBlock.enabled ||
    !settings.adBlock.cosmeticFiltering ||
    isHostAllowlisted(url, settings.adBlock.allowlistedSites)
  ) {
    await removeCosmeticCssForFrame(tabId, frameId);
    return false;
  }

  const host = normalizeHostname(url);
  if (!host) return false;

  const domainMap = await loadDomainCosmeticMap();
  const css = buildCssForHostname(host, domainMap);
  if (!css) {
    await removeCosmeticCssForFrame(tabId, frameId);
    return false;
  }
  const key = `${tabId}:${frameId}`;
  const prevCss = injectedCssByTabFrame.get(key);
  if (prevCss === css) return true;

  if (prevCss && browser.scripting.removeCSS) {
    await browser.scripting
      .removeCSS({
        target: { tabId, frameIds: [frameId] },
        css: prevCss,
        origin: 'USER',
      })
      .catch(() => {});
  }

  try {
    await browser.scripting.insertCSS({
      target: { tabId, frameIds: [frameId] },
      css,
      origin: 'USER',
    });
    injectedCssByTabFrame.set(key, css);
    return true;
  } catch {
    return false;
  }
}

export async function removeCosmeticCssForFrame(
  tabId: number,
  frameId: number,
): Promise<void> {
  const key = `${tabId}:${frameId}`;
  const prevCss = injectedCssByTabFrame.get(key);
  if (!prevCss || !browser.scripting?.removeCSS) return;
  injectedCssByTabFrame.delete(key);
  await browser.scripting
    .removeCSS({
      target: { tabId, frameIds: [frameId] },
      css: prevCss,
      origin: 'USER',
    })
    .catch(() => {});
}
