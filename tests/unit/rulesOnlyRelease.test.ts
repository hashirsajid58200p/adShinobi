import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { afterEach, describe, expect, it } from 'vitest';
import { verifyRulesOnlyUpdate } from '../../scripts/verify-rules-only-release';

const tempDirs: string[] = [];

function makeZip(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'adshinobi-rules-only-'));
  tempDirs.push(dir);
  const zipPath = join(dir, 'pkg.zip');
  const zip = new AdmZip();
  for (const [name, content] of Object.entries(files)) {
    zip.addFile(name, Buffer.from(content, 'utf-8'));
  }
  zip.writeZip(zipPath);
  return zipPath;
}

const BASE_MANIFEST = {
  manifest_version: 3,
  name: 'AdShinobi',
  version: '2.0.0',
  permissions: ['storage', 'declarativeNetRequest'],
  declarative_net_request: {
    rule_resources: [
      { id: 'easylist', enabled: true, path: 'rules/easylist.json' },
      { id: 'ad_redirects', enabled: true, path: 'rules/ad-redirects.json' },
    ],
  },
};

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('verifyRulesOnlyUpdate (Chrome Web Store Skip Review)', () => {
  it('passes when only safe rule_resources change and all other files stay byte-identical', () => {
    const baseZip = makeZip({
      'manifest.json': JSON.stringify(BASE_MANIFEST),
      'background.js': 'console.log("unchanged");',
      'rules/easylist.json': JSON.stringify([{ id: 1, action: { type: 'block' }, condition: { urlFilter: '||ad.example^' } }]),
      'rules/ad-redirects.json': JSON.stringify([{ id: 2, action: { type: 'redirect', redirect: { extensionPath: '/noop/noopjs.js' } }, condition: { urlFilter: '||ads.example/a.js' } }]),
    });

    const candZip = makeZip({
      'manifest.json': JSON.stringify({ ...BASE_MANIFEST, version: '2.0.1' }),
      'background.js': 'console.log("unchanged");',
      'rules/easylist.json': JSON.stringify([
        { id: 1, action: { type: 'block' }, condition: { urlFilter: '||ad.example^' } },
        { id: 2, action: { type: 'allow' }, condition: { urlFilter: '||safe.example^' } },
      ]),
      'rules/ad-redirects.json': JSON.stringify([{ id: 2, action: { type: 'redirect', redirect: { extensionPath: '/noop/noopjs.js' } }, condition: { urlFilter: '||ads.example/a.js' } }]),
    });

    const res = verifyRulesOnlyUpdate(baseZip, candZip);
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.changedRuleResources).toEqual(['rules/easylist.json']);
    expect(res.unchangedFilesChecked).toBe(2);
  });

  it('fails if any non-rule file (JS/cosmetics/HTML) changes by even one byte', () => {
    const baseZip = makeZip({
      'manifest.json': JSON.stringify(BASE_MANIFEST),
      'background.js': 'const a = 1;',
      'rules/easylist.json': '[]',
      'rules/ad-redirects.json': '[]',
    });
    const candZip = makeZip({
      'manifest.json': JSON.stringify({ ...BASE_MANIFEST, version: '2.0.1' }),
      'background.js': 'const a = 2;',
      'rules/easylist.json': '[]',
      'rules/ad-redirects.json': '[]',
    });

    const res = verifyRulesOnlyUpdate(baseZip, candZip);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('background.js'))).toBe(true);
  });

  it('fails if a redirect ruleset is modified, a ruleset is added, or a rule contains "<"', () => {
    const baseZip = makeZip({
      'manifest.json': JSON.stringify(BASE_MANIFEST),
      'rules/easylist.json': JSON.stringify([{ id: 1, action: { type: 'block' }, condition: { urlFilter: '||a.example^' } }]),
      'rules/ad-redirects.json': JSON.stringify([{ id: 2, action: { type: 'redirect', redirect: { extensionPath: '/noop/noopjs.js' } }, condition: { urlFilter: '||ads.example/a.js' } }]),
    });

    const badRedirZip = makeZip({
      'manifest.json': JSON.stringify({ ...BASE_MANIFEST, version: '2.0.1' }),
      'rules/easylist.json': JSON.stringify([{ id: 1, action: { type: 'block' }, condition: { urlFilter: '||a<b.example^' } }]),
      'rules/ad-redirects.json': JSON.stringify([{ id: 2, action: { type: 'redirect', redirect: { extensionPath: '/noop/noopjs.js' } }, condition: { urlFilter: '||ads2.example/a.js' } }]),
    });

    const res = verifyRulesOnlyUpdate(baseZip, badRedirZip);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes("forbidden '<'"))).toBe(true);
    expect(res.errors.some((e) => e.includes('non-safe action "redirect"'))).toBe(true);

    const addedRulesetManifest = {
      ...BASE_MANIFEST,
      version: '2.0.1',
      declarative_net_request: {
        rule_resources: [
          ...BASE_MANIFEST.declarative_net_request.rule_resources,
          { id: 'extra', enabled: true, path: 'rules/extra.json' },
        ],
      },
    };
    const addedZip = makeZip({
      'manifest.json': JSON.stringify(addedRulesetManifest),
      'rules/easylist.json': JSON.stringify([{ id: 1, action: { type: 'block' }, condition: { urlFilter: '||a.example^' } }]),
      'rules/ad-redirects.json': JSON.stringify([{ id: 2, action: { type: 'redirect', redirect: { extensionPath: '/noop/noopjs.js' } }, condition: { urlFilter: '||ads.example/a.js' } }]),
      'rules/extra.json': '[]',
    });
    const resAdded = verifyRulesOnlyUpdate(baseZip, addedZip);
    expect(resAdded.ok).toBe(false);
    expect(resAdded.errors.some((e) => e.includes('manifest.json changed fields other than "version"'))).toBe(true);
  });
});
