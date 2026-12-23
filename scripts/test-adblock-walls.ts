import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const EXT_PATH = path.resolve('.output/chrome-mv3');

const WALL_SITES = [
  { name: 'Forbes', url: 'https://www.forbes.com/' },
  { name: 'Business Insider', url: 'https://www.businessinsider.com/' },
  { name: 'Newsweek', url: 'https://www.newsweek.com/' },
  { name: 'Wired', url: 'https://www.wired.com/' },
  { name: 'Der Spiegel', url: 'https://www.spiegel.de/' },
  { name: 'W3Schools', url: 'https://www.w3schools.com/html/default.asp' },
];

const WALL_PATTERNS = [
  /disable\s+(?:your\s+)?ad\s*-?\s*block/i,
  /ad\s*-?\s*block(?:er)?\s+detected/i,
  /turn\s+off\s+(?:your\s+)?ad\s*-?\s*block/i,
  /please\s+whitelist/i,
  /ad\s*-?\s*blockers?\s+are\s+not\s+allowed/i,
  /continue\s+without\s+supporting/i,
];

async function main() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adshinobi-walls-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
      '--headless=new',
      '--no-sandbox',
    ],
    viewport: { width: 1280, height: 800 },
  });

  const rows: Array<{
    site: string;
    url: string;
    status: string;
    wallDetected: boolean;
    visibleAdSlots: number;
    extensionAttrsFound: number;
    notes: string;
  }> = [];

  try {
    await new Promise((r) => setTimeout(r, 1200));
    for (const site of WALL_SITES) {
      const page = await context.newPage();
      let status = 'OK';
      let wallDetected = false;
      let visibleAdSlots = 0;
      let extensionAttrsFound = 0;
      let notes = '';

      try {
        const resp = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 18_000 });
        const code = resp?.status() ?? 0;
        if (code >= 400 || code === 202) {
          status = `HTTP ${code}`;
          notes = 'Headless bot-WAF or access restriction';
        } else {
          status = `HTTP ${code}`;
        }
        await page.waitForTimeout(3500);

        const evalRes = await page.evaluate((patterns) => {
          const text = (document.body?.innerText || '').slice(0, 15000);
          const matchedPattern = patterns.find((p) => new RegExp(p, 'i').test(text)) || null;

          // Check for any visible modal/overlay mentioning adblock
          const overlays = Array.from(document.querySelectorAll<HTMLElement>('div, section, aside, dialog'));
          let modalWall = false;
          for (const el of overlays) {
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;
            if (st.position === 'fixed' || st.position === 'sticky' || el.tagName === 'DIALOG') {
              const t = (el.innerText || '').slice(0, 1000);
              if (patterns.some((p) => new RegExp(p, 'i').test(t))) {
                modalWall = true;
                break;
              }
            }
          }

          // Check extension fingerprint attributes on <html> or <style>
          let extAttrs = 0;
          for (const attr of Array.from(document.documentElement.attributes)) {
            if (/adshinobi|webbroom/i.test(attr.name)) extAttrs++;
          }
          for (const stEl of Array.from(document.querySelectorAll('style'))) {
            if (/adshinobi|webbroom/i.test(stEl.id || '')) extAttrs++;
            for (const attr of Array.from(stEl.attributes)) {
              if (/adshinobi|webbroom/i.test(attr.name)) extAttrs++;
            }
          }

          // Count visible standard ad slots
          const adEls = document.querySelectorAll<HTMLElement>(
            'ins.adsbygoogle, [id^="div-gpt-ad"], iframe[src*="doubleclick.net"], iframe[src*="googlesyndication.com"]',
          );
          let visAds = 0;
          for (const a of adEls) {
            const r = a.getBoundingClientRect();
            const cs = getComputedStyle(a);
            if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width >= 50 && r.height >= 40) {
              visAds++;
            }
          }

          return {
            modalWall,
            matchedPattern,
            extAttrs,
            visAds,
            scrollLocked: getComputedStyle(document.body).overflow === 'hidden',
          };
        }, WALL_PATTERNS.map((r) => r.source));

        wallDetected = evalRes.modalWall;
        visibleAdSlots = evalRes.visAds;
        extensionAttrsFound = evalRes.extAttrs;
        if (!notes) {
          notes = evalRes.modalWall
            ? `Adblock wall modal detected (${evalRes.matchedPattern})`
            : evalRes.scrollLocked
              ? 'No adblock wall (body overflow:hidden — likely cookie/CMP dialog)'
              : 'Loaded cleanly without adblock wall';
        }
      } catch (err) {
        status = 'Timeout/Error';
        notes = String((err as Error).message).slice(0, 90);
      }

      rows.push({
        site: site.name,
        url: site.url,
        status,
        wallDetected,
        visibleAdSlots,
        extensionAttrsFound,
        notes,
      });
      console.log(`${site.name}: ${status} | wall=${wallDetected} | ads=${visibleAdSlots} | extAttrs=${extensionAttrsFound} | ${notes}`);
      await page.close();
    }
  } finally {
    await context.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }

  const md = `# Real-Site Adblock Wall & DOM Fingerprint Check

Tested on **${new Date().toISOString().slice(0, 10)}** in Chromium with AdShinobi \`.output/chrome-mv3\` loaded (no test-site special-casing).

| Site | Status | Adblock Wall Modal? | Visible Ad Slots | Extension DOM IDs/Attrs | Notes |
| :--- | :--- | :---: | ---: | ---: | :--- |
${rows
  .map(
    (r) =>
      `| ${r.site} | \`${r.status}\` | ${r.wallDetected ? 'Yes' : 'No'} | ${r.visibleAdSlots} | ${r.extensionAttrsFound} | ${r.notes} |`,
  )
  .join('\n')}
`;
  fs.writeFileSync(path.resolve('docs/ADBLOCK_WALL_TEST.md'), md, 'utf-8');
  console.log('Saved docs/ADBLOCK_WALL_TEST.md');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
