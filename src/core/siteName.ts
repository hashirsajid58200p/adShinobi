import { PLATFORM_MAP } from './platformRegistry';
import type { SiteId } from './types';

const JUNK_SITE_NAMES =
  /^(?:home|homepage|index|welcome|login|log\s*in|sign\s*in|register|404|403|500|error|not\s+found|loading\.{0,3}|untitled|new\s+tab|just\s+a\s+moment.*|attention\s+required.*|checking\s+your\s+browser.*|ddos-guard|cloudflare|document|logo|site\s*logo|brand\s*logo|icon|menu|search|watch\s+online|download|free\s+movies?.*|official\s+site|page\s+\d+|episode\s+\d+|season\s+\d+)$/i;

const GENERIC_LOGO_SUFFIX = /\s+(?:logo|icon|brand|home|homepage|official)$/i;
const TITLE_SPLIT_RE = /\s+(?:\||-|—|–|•|·|::|:)\s+/;

const MULTI_PART_TLDS = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'com.au',
  'net.au',
  'org.au',
  'com.pk',
  'net.pk',
  'org.pk',
  'co.in',
  'net.in',
  'org.in',
  'com.br',
  'com.mx',
  'co.jp',
  'co.kr',
  'co.nz',
  'co.za',
  'com.sg',
  'com.tr',
  'com.cn',
  'com.tw',
  'com.hk',
]);

function normalizeAlphaNum(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function sanitizeSiteName(raw: string | null | undefined): string {
  if (!raw) return '';
  let cleaned = raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s\-–—|:•·"'`@]+|[\s\-–—|:•·"'`]+$/g, '')
    .trim();

  if (!cleaned) return '';

  // If metadata packs a tagline ("BrandName - Watch Free Online 2026"), keep the clean brand part
  if (TITLE_SPLIT_RE.test(cleaned)) {
    const firstPart = cleaned.split(TITLE_SPLIT_RE)[0]?.trim() ?? '';
    if (firstPart.length >= 2 && firstPart.length <= 32) {
      cleaned = firstPart;
    }
  }

  cleaned = cleaned.replace(GENERIC_LOGO_SUFFIX, '').trim();

  if (!cleaned || cleaned.length < 2 || cleaned.length > 32) return '';
  if (/^https?:\/\//i.test(cleaned)) return '';
  if (/^[a-z0-9-]+\.[a-z]{2,}$/i.test(cleaned)) return '';
  if (JUNK_SITE_NAMES.test(cleaned)) return '';
  return cleaned;
}

/**
 * Extracts the registrable domain stem (e.g. `news.example.com` -> `example`,
 * `www.bbc.co.uk` -> `bbc`, `m1.streamhub.org` -> `streamhub`, `www2.portal.to` -> `portal`).
 */
export function extractRegistrableStem(hostname: string): string {
  const clean = hostname.trim().toLowerCase().replace(/^www\d*\./, '').replace(/\.$/, '');
  if (!clean) return '';
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(clean) || clean === 'localhost') {
    return clean;
  }

  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? '';

  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (parts.length >= 3 && MULTI_PART_TLDS.has(lastTwo)) {
    return parts[parts.length - 3] ?? '';
  }

  return parts[parts.length - 2] ?? '';
}

function readJsonLdWebSiteName(doc: Document): string {
  const scripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
  let checked = 0;
  for (const script of scripts) {
    if (++checked > 6) break;
    const raw = script.textContent?.trim();
    if (!raw || raw.length > 50_000) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;
        const rec = node as Record<string, unknown>;
        if (Array.isArray(rec['@graph'])) {
          queue.push(...rec['@graph']);
        }
        const typeVal = rec['@type'];
        const isSiteNode =
          typeVal === 'WebSite' ||
          typeVal === 'Organization' ||
          (Array.isArray(typeVal) &&
            (typeVal.includes('WebSite') || typeVal.includes('Organization')));
        if (isSiteNode && typeof rec.name === 'string') {
          const valid = sanitizeSiteName(rec.name);
          if (valid) return valid;
        }
      }
    } catch {
      // Ignore invalid JSON-LD blocks
    }
  }
  return '';
}

function readHeaderLogoBrand(doc: Document): string {
  const imgSelectors = [
    'header a[href="/"] img[alt]',
    'nav a[href="/"] img[alt]',
    'header img[class*="logo" i][alt]',
    'img[class*="logo" i][alt]',
    'img[id*="logo" i][alt]',
  ];
  for (const selector of imgSelectors) {
    const alt = doc.querySelector<HTMLImageElement>(selector)?.getAttribute('alt');
    const valid = sanitizeSiteName(alt);
    if (valid && valid.split(/\s+/).length <= 3) return valid;
  }

  const textSelectors = [
    'header .site-title',
    'header [class*="brand" i]',
    'header a[class*="logo" i]',
    'nav a[class*="logo" i]',
  ];
  for (const selector of textSelectors) {
    const el = doc.querySelector<HTMLElement>(selector);
    const text = el?.textContent?.trim() || el?.getAttribute('aria-label') || el?.getAttribute('title');
    const valid = sanitizeSiteName(text);
    if (valid && valid.split(/\s+/).length <= 3) return valid;
  }

  return '';
}

/**
 * Extracts a clean brand/site name directly from the loaded page's local metadata
 * (`og:site_name`, `application-name`, `apple-mobile-web-app-title`, JSON-LD `WebSite`,
 * `twitter:site`, and header logo alt/brand text for unofficial/mirror sites).
 */
export function extractDocumentSiteName(doc: Document): string {
  const selectors = [
    'meta[property="og:site_name"]',
    'meta[name="og:site_name"]',
    'meta[name="application-name"]',
    'meta[name="apple-mobile-web-app-title"]',
    'meta[property="al:ios:app_name"]',
    'meta[name="twitter:site"]',
  ];

  for (const selector of selectors) {
    const content = doc.querySelector<HTMLMetaElement>(selector)?.getAttribute('content');
    const valid = sanitizeSiteName(content);
    if (valid) return valid;
  }

  const jsonLdName = readJsonLdWebSiteName(doc);
  if (jsonLdName) return jsonLdName;

  return readHeaderLogoBrand(doc);
}

function extractBrandFromTitle(tabTitle: string | undefined, stem: string): string {
  if (!tabTitle || !stem) return '';
  const stemNorm = normalizeAlphaNum(stem);
  const stemAlpha = stemNorm.replace(/\d+$/g, '');
  if (stemNorm.length < 2) return '';

  const segments = tabTitle
    .split(TITLE_SPLIT_RE)
    .map((s) => sanitizeSiteName(s))
    .filter(Boolean);

  if (segments.length === 0) return '';

  // Prefer last segment (most common: "Article Title - Brand") then first ("Brand - Tagline")
  const ordered =
    segments.length === 1 ? [segments[0]!] : [segments[segments.length - 1]!, segments[0]!];

  for (const seg of ordered) {
    if (seg.length > 28) continue;
    const segNorm = normalizeAlphaNum(seg);
    if (!segNorm) continue;

    const candidates = stemAlpha.length >= 3 && stemAlpha !== stemNorm ? [stemNorm, stemAlpha] : [stemNorm];
    for (const target of candidates) {
      if (segNorm === target) {
        return seg;
      }

      const shorter = Math.min(segNorm.length, target.length);
      const longer = Math.max(segNorm.length, target.length);
      if (
        shorter >= 3 &&
        shorter / longer >= 0.65 &&
        (segNorm.includes(target) || target.includes(segNorm))
      ) {
        return seg;
      }
    }
  }

  // Fallback for rotating mirror domains where the domain changed completely,
  // e.g. "Episode 4 - BrandName" on "xyz88.cc"
  if (segments.length >= 2) {
    for (const seg of ordered) {
      const words = seg.split(/\s+/).filter(Boolean);
      if (seg.length >= 3 && seg.length <= 20 && words.length <= 2) {
        return seg;
      }
    }
  }

  return '';
}

function formatStemLabel(stem: string): string {
  if (!stem) return '';
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(stem) || stem === 'localhost') {
    return stem;
  }
  // Strip noisy trailing mirror digits when a clear brand word precedes them (e.g. "mediahub24" -> "mediahub")
  const cleanStem = /^[a-z]{4,}\d{1,4}$/i.test(stem) ? stem.replace(/\d+$/, '') : stem;
  return cleanStem
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export interface ResolveDisplaySiteNameInput {
  site: SiteId | null;
  hostname: string;
  metaSiteName?: string;
  tabTitle?: string;
}

/**
 * Resolves the cleanest human-readable website name using a 4-tier local priority:
 * 1. Canonical platform label (YouTube, Reddit, X, etc.)
 * 2. Page metadata (`og:site_name` / `application-name` / JSON-LD `WebSite`)
 * 3. `tab.title` brand segment matching the hostname's registrable stem
 * 4. Formatted registrable domain stem (stripping mirror subdomains like `new3.` / `m1.`)
 */
export function resolveDisplaySiteName(input: ResolveDisplaySiteNameInput): string {
  const { site, hostname, metaSiteName, tabTitle } = input;

  if (site && PLATFORM_MAP[site]) {
    return PLATFORM_MAP[site].label;
  }

  const cleanMeta = sanitizeSiteName(metaSiteName);
  if (cleanMeta) {
    return cleanMeta;
  }

  const stem = extractRegistrableStem(hostname);
  const titleBrand = extractBrandFromTitle(tabTitle, stem);
  if (titleBrand) {
    return titleBrand;
  }

  const fallback = formatStemLabel(stem);
  return fallback || hostname || 'All Websites';
}
