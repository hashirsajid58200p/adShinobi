import {
  applyRootGates,
  hideElementCleanly,
  restoreElement,
} from '@/core/domEngine';
import {
  compileEffectiveGoogleRules,
  extractHostname,
  matchDomainRules,
} from '@/core/domainFilter';
import { createEmptyCounts, isFilteringPaused, isHostAllowlisted } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';
import type { AdapterCallbacks, AdapterScanResult, SiteAdapter } from './types';

export const GOOGLE_PREPAINT_CSS = `
html[data-adshinobi-google-aio="1"] [data-attrid*="ai_overview"],
html[data-adshinobi-google-aio="1"] [data-mcpr],
html[data-adshinobi-google-aio="1"] .M8OgIe:has([data-attrid*="ai_overview"]) {
  display: none !important;
}

html[data-adshinobi-google-ads="1"] #tads,
html[data-adshinobi-google-ads="1"] #bottomads,
html[data-adshinobi-google-ads="1"] [data-text-ad] {
  display: none !important;
}

.adshinobi-google-block-btn {
  appearance: none;
  border: 1px solid rgba(128, 128, 140, 0.28);
  background: transparent;
  color: inherit;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 11px;
  font-weight: 500;
  padding: 1px 7px;
  margin-left: 8px;
  border-radius: 4px;
  cursor: pointer;
  opacity: 0.68;
  vertical-align: middle;
  transition: opacity 120ms ease, border-color 120ms ease, color 120ms ease;
}
.adshinobi-google-block-btn:hover,
.adshinobi-google-block-btn:focus-visible {
  opacity: 1;
  border-color: #22C55E;
  outline: none;
}
`;

const ROOT_CONTAINERS = new Set(['rso', 'rcnt', 'center_col', 'search', 'main', 'cnt']);

/**
 * Ensures the Google Search adapter only runs on Google Search pages (`/`, `/search`, `/webhp`)
 * and local test fixtures — never on Google Maps (`/maps`), Travel/Flights, Finance, or Earth.
 */
function isGoogleSearchPage(doc: Document): boolean {
  const loc = doc.defaultView?.location;
  if (!loc) return true;
  const host = (loc.hostname ?? '').toLowerCase();
  if (!host || !/(?:^|\.)google\./.test(host)) return true;
  const pathname = (loc.pathname ?? '/').toLowerCase();
  return (
    pathname === '/' ||
    pathname === '/search' ||
    pathname.startsWith('/search/') ||
    pathname === '/webhp'
  );
}

/**
 * Walks up to the outermost individual SERP block inside `#rso`/`#center_col`/`#search`
 * so hiding it leaves zero empty vertical whitespace gaps, while refusing to ever return
 * a top-level page/app wrapper that holds main navigation or search results.
 */
function findOuterSerpBlock(node: HTMLElement): HTMLElement | null {
  let current: HTMLElement = node;
  let reachedSerpRoot = false;
  while (current.parentElement) {
    const parent = current.parentElement;
    if (ROOT_CONTAINERS.has(parent.id) || parent.getAttribute('role') === 'main' || parent.tagName === 'MAIN') {
      reachedSerpRoot = true;
      break;
    }
    if (parent.tagName === 'BODY') {
      break;
    }
    if (current.hasAttribute('data-adshinobi-serp-block') || current.classList.contains('MjjYud')) {
      return current;
    }
    current = parent;
  }
  if (
    !reachedSerpRoot &&
    current.parentElement?.tagName === 'BODY' &&
    current.querySelector('main, [role="main"], #rso, #search, #center_col, nav, header') !== null
  ) {
    return null;
  }
  return current;
}

function findBlockByHeading(doc: Document, matcher: RegExp): HTMLElement[] {
  const results = new Set<HTMLElement>();
  const headings = doc.querySelectorAll<HTMLElement>(
    'h1, h2, h3, [role="heading"], [aria-level], [data-attrid*="ai_overview"]',
  );
  for (const el of headings) {
    const isAttrMatch = (el.getAttribute('data-attrid') ?? '').toLowerCase().includes('ai_overview');
    const text = (el.textContent ?? '').trim();
    if (isAttrMatch || matcher.test(text)) {
      const block = findOuterSerpBlock(el);
      if (!block || (block.id && ROOT_CONTAINERS.has(block.id))) continue;
      results.add(block);
    }
  }
  return Array.from(results);
}

export function createGoogleAdapter(callbacks: AdapterCallbacks = {}): SiteAdapter {
  const hiddenElements = new Set<HTMLElement>();

  const trackHide = (el: HTMLElement, reason: string, category: string) => {
    hideElementCleanly(el, reason, category);
    hiddenElements.add(el);
  };

  const reset = (doc: Document) => {
    for (const el of hiddenElements) {
      restoreElement(el);
    }
    hiddenElements.clear();
    doc.querySelectorAll('[data-adshinobi-ui="block-site"]').forEach((n) => n.remove());
  };

  const syncGates = (doc: Document, settings: AdShinobiSettings) => {
    const href = doc.defaultView?.location?.href ?? '';
    const siteAllowlisted = Boolean(href && isHostAllowlisted(href, settings.adBlock.allowlistedSites));
    const active =
      !isFilteringPaused(settings) &&
      !siteAllowlisted &&
      settings.sites.google.enabled &&
      isGoogleSearchPage(doc);
    applyRootGates(doc, {
      'data-adshinobi-google-aio': active && settings.sites.google.hideAiOverview,
      'data-adshinobi-google-ads': active && settings.sites.google.hideSponsored,
    });
  };

  const scan = (doc: Document, settings: AdShinobiSettings): AdapterScanResult => {
    syncGates(doc, settings);
    const counts = createEmptyCounts();
    const g = settings.sites.google;
    const href = doc.defaultView?.location?.href ?? '';
    const siteAllowlisted = Boolean(href && isHostAllowlisted(href, settings.adBlock.allowlistedSites));

    if (isFilteringPaused(settings) || siteAllowlisted || !g.enabled || !isGoogleSearchPage(doc)) {
      reset(doc);
      return { counts, total: 0 };
    }

    const handledInPass = new Set<HTMLElement>();

    // 1. AI Overview blocks
    const aiBlocks = findBlockByHeading(
      doc,
      /^(?:ai overview|ai-generated overview|generative ai)$/i,
    );
    for (const block of aiBlocks) {
      if (g.hideAiOverview) {
        trackHide(block, 'Google AI Overview', 'aiOverview');
        handledInPass.add(block);
        counts.aiOverview++;
      } else if (hiddenElements.has(block)) {
        restoreElement(block);
        hiddenElements.delete(block);
      }
    }

    // 2. Sponsored blocks
    const sponsoredNodes = new Set<HTMLElement>(
      Array.from(doc.querySelectorAll<HTMLElement>('#tads, #bottomads, [data-text-ad]')),
    );
    for (const label of doc.querySelectorAll<HTMLElement>('span, div')) {
      if (label.children.length === 0 && /^sponsored$/i.test((label.textContent ?? '').trim())) {
        const outer = findOuterSerpBlock(label);
        if (outer && !ROOT_CONTAINERS.has(outer.id)) {
          sponsoredNodes.add(outer);
        }
      }
    }
    for (const ad of sponsoredNodes) {
      if (handledInPass.has(ad)) continue;
      if (g.hideSponsored) {
        trackHide(ad, 'Sponsored result', 'ads');
        handledInPass.add(ad);
        counts.ads++;
      } else if (hiddenElements.has(ad)) {
        restoreElement(ad);
        hiddenElements.delete(ad);
      }
    }

    // 3. SERP Clutter shelves: People also ask, Discussions and forums, Short videos
    const clutterSpecs: Array<{
      enabled: boolean;
      matcher: RegExp;
      reason: string;
      category: 'ads' | 'shorts';
    }> = [
      {
        enabled: g.hidePeopleAlsoAsk,
        matcher: /^people also ask$/i,
        reason: 'People also ask',
        category: 'ads',
      },
      {
        enabled: g.hideDiscussions,
        matcher: /^discussions and forums$/i,
        reason: 'Discussions and forums',
        category: 'ads',
      },
      {
        enabled: g.hideShortVideos,
        matcher: /^short videos$/i,
        reason: 'Short videos',
        category: 'shorts',
      },
    ];

    for (const spec of clutterSpecs) {
      const blocks = findBlockByHeading(doc, spec.matcher);
      for (const block of blocks) {
        if (handledInPass.has(block)) continue;
        if (spec.enabled) {
          trackHide(block, spec.reason, spec.category);
          handledInPass.add(block);
          counts[spec.category]++;
        } else if (hiddenElements.has(block)) {
          restoreElement(block);
          hiddenElements.delete(block);
        }
      }
    }

    // 4. Organic search results: uBlacklist / starter spam filter + inline "Block site"
    const rules = compileEffectiveGoogleRules(g.blockedDomains, g.useStarterSpamList);
    const resultCards = new Set<HTMLElement>();

    for (const h3 of doc.querySelectorAll<HTMLElement>('#rso h3, [data-adshinobi-result] h3, .g h3')) {
      const link = h3.closest<HTMLAnchorElement>('a[href]');
      if (!link) continue;
      const card =
        link.closest<HTMLElement>('[data-adshinobi-result], .MjjYud') ??
        findOuterSerpBlock(link);
      if (card && !ROOT_CONTAINERS.has(card.id)) {
        resultCards.add(card);
      }
    }

    for (const card of resultCards) {
      if (handledInPass.has(card)) continue;
      const link = card.querySelector<HTMLAnchorElement>('a[href^="http"]');
      if (!link) continue;

      const href = link.href;
      const matched = matchDomainRules(href, rules, settings.allowlist.domains);
      if (matched) {
        trackHide(card, `Blocked domain (${matched.raw})`, 'domains');
        handledInPass.add(card);
        counts.domains++;
        continue;
      }

      if (hiddenElements.has(card)) {
        restoreElement(card);
        hiddenElements.delete(card);
      }

      // Inline "Block site" button
      const existingBtn = card.querySelector('[data-adshinobi-ui="block-site"]');
      if (!g.showInlineBlockButton) {
        existingBtn?.remove();
      } else if (!existingBtn) {
        const hostname = extractHostname(href);
        if (hostname) {
          const anchorTarget = card.querySelector('cite') ?? link;
          const btn = doc.createElement('button');
          btn.type = 'button';
          btn.className = 'adshinobi-google-block-btn';
          btn.setAttribute('data-adshinobi-ui', 'block-site');
          btn.setAttribute('aria-label', `Block site ${hostname}`);
          btn.textContent = 'Block site';
          btn.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            callbacks.onBlockDomain?.(hostname);
            callbacks.onRequestRescan?.();
          });
          anchorTarget.insertAdjacentElement('afterend', btn);
        }
      }
    }

    const total =
      counts.shorts +
      counts.watched +
      counts.aiOverview +
      counts.aiSlop +
      counts.ads +
      counts.domains;

    return { counts, total };
  };

  return {
    site: 'google',
    prepaintCss: GOOGLE_PREPAINT_CSS,
    styleId: 'adshinobi-prepaint-google',
    spaEvents: [],
    syncGates,
    scan,
    reset,
  };
}
