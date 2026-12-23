import type { APIRoute } from 'astro';
import { withBase } from '../utils/url';

const ROUTES: ReadonlyArray<{ path: string; lastmod: string; priority: string }> = [
  { path: '/', lastmod: '2026-12-23', priority: '1.0' },
  { path: '/install', lastmod: '2026-12-23', priority: '0.95' },
  { path: '/features', lastmod: '2026-12-23', priority: '0.9' },
  { path: '/compare', lastmod: '2026-12-23', priority: '0.9' },
  { path: '/privacy', lastmod: '2026-12-22', priority: '0.7' },
  { path: '/faq', lastmod: '2026-12-22', priority: '0.8' },
  { path: '/changelog', lastmod: '2026-12-22', priority: '0.6' },
  { path: '/blog', lastmod: '2026-12-22', priority: '0.8' },
  { path: '/blog/introducing-adshinobi', lastmod: '2026-12-22', priority: '0.8' },
  { path: '/blog/popup-blocker-for-chrome', lastmod: '2026-12-22', priority: '0.8' },
  { path: '/blog/stop-sites-opening-new-tabs', lastmod: '2026-12-22', priority: '0.8' },
  { path: '/blog/redirect-blocker-extension', lastmod: '2026-12-22', priority: '0.8' },
  { path: '/blog/block-ai-slop', lastmod: '2026-12-22', priority: '0.8' },
  { path: '/blog/hide-ai-overviews', lastmod: '2026-12-22', priority: '0.8' },
];

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL('https://hashirsajid58200p.github.io');
  const urls = ROUTES.map((r) => {
    const loc = new URL(withBase(r.path), origin).toString();
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${r.lastmod}</lastmod>\n    <priority>${r.priority}</priority>\n  </url>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
