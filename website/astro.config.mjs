import { defineConfig } from 'astro/config';

const siteUrl = process.env.SITE_URL || 'https://hashirsajid58200p.github.io';
const basePath = process.env.SITE_BASE || '/';

export default defineConfig({
  site: siteUrl,
  base: basePath,
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    inlineStylesheets: 'auto',
  },
});
