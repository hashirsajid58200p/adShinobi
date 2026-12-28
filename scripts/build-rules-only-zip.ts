import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import AdmZip from 'adm-zip';
import { verifyRulesOnlyUpdate } from './verify-rules-only-release';

const SAFE_RULESET_PATHS = [
  'rules/easylist-1.json',
  'rules/easylist-2.json',
  'rules/easyprivacy-1.json',
  'rules/easyprivacy-2.json',
  'rules/ublock-core.json',
  'rules/badware-urlhaus.json',
  'rules/popunder-redirects.json',
  'rules/annoyances-streaming.json',
] as const;

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 ? process.argv[idx + 1] : undefined;
}

/**
 * Produces a Chrome Web Store "Skip Review"-eligible rules-only release zip by taking the
 * published baseline zip and replacing ONLY the 6 safe `rule_resources` JSON files + bumping
 * `manifest.json`'s `version`, leaving every other file byte-identical.
 */
function main(): void {
  const baselinePath = parseArg('--baseline');
  const nextVersion = parseArg('--version');
  const outPath = parseArg('--out');

  if (!baselinePath || !nextVersion || !outPath) {
    console.error(
      'Usage: tsx scripts/build-rules-only-zip.ts --baseline <published.zip> --version <x.y.z> --out <out.zip>',
    );
    process.exit(2);
  }

  if (!existsSync(baselinePath)) {
    console.error(`Baseline zip not found: ${baselinePath}`);
    process.exit(1);
  }

  const zip = new AdmZip(baselinePath);
  const manifestEntry = zip.getEntry('manifest.json');
  if (!manifestEntry) {
    console.error('Baseline zip is missing manifest.json');
    process.exit(1);
  }

  const manifest = JSON.parse(manifestEntry.getData().toString('utf-8')) as Record<string, unknown>;
  manifest.version = nextVersion;
  zip.updateFile('manifest.json', Buffer.from(JSON.stringify(manifest), 'utf-8'));

  const publicDir = resolve(process.cwd(), 'public');
  for (const relPath of SAFE_RULESET_PATHS) {
    const diskFile = resolve(publicDir, relPath);
    if (!existsSync(diskFile)) {
      console.error(`Missing compiled safe ruleset on disk: ${diskFile}`);
      process.exit(1);
    }
    if (!zip.getEntry(relPath)) {
      console.error(`Baseline zip does not contain expected safe ruleset entry: ${relPath}`);
      process.exit(1);
    }
    zip.updateFile(relPath, readFileSync(diskFile));
  }

  mkdirSync(dirname(resolve(outPath)), { recursive: true });
  zip.writeZip(outPath);

  const verification = verifyRulesOnlyUpdate(baselinePath, outPath);
  console.log(JSON.stringify(verification, null, 2));
  if (!verification.ok) {
    console.error('[build-rules-only-zip] Produced zip FAILED Chrome skip-review verification.');
    process.exit(1);
  }
  console.log(`[build-rules-only-zip] Verified skip-review-eligible zip written to ${outPath}`);
}

main();
