import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import AdmZip from 'adm-zip';

export const CHROME_SAFE_RULE_ACTIONS = new Set([
  'block',
  'allow',
  'allowAllRequests',
  'upgradeScheme',
]);

export interface RulesOnlyVerificationResult {
  ok: boolean;
  baselineVersion: string;
  candidateVersion: string;
  changedRuleResources: string[];
  unchangedFilesChecked: number;
  errors: string[];
}

interface ManifestShape {
  version?: string;
  permissions?: string[];
  declarative_net_request?: {
    rule_resources?: Array<{ id: string; enabled: boolean; path: string }>;
  };
  [key: string]: unknown;
}

interface DnrRuleShape {
  id?: number;
  action?: { type?: string };
}

function sha256(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

function normalizeZipPath(entryName: string): string {
  return entryName.replace(/^\.?\//, '');
}

function readZipMap(zipPath: string): Map<string, Buffer> {
  const zip = new AdmZip(zipPath);
  const map = new Map<string, Buffer>();
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    map.set(normalizeZipPath(entry.entryName), entry.getData());
  }
  return map;
}

function canonicalizeWithoutVersion(manifest: ManifestShape): string {
  const clone: Record<string, unknown> = {};
  for (const key of Object.keys(manifest).sort()) {
    if (key === 'version') continue;
    clone[key] = manifest[key];
  }
  return JSON.stringify(clone);
}

/**
 * Verifies that `candidateZipPath` qualifies for Chrome Web Store's declarativeNetRequest
 * "Skip Review" fast update path relative to a published `baselineZipPath`:
 * 1. `declarativeNetRequest` is in manifest permissions.
 * 2. Exact same set of files in both zips (no files added/removed).
 * 3. `manifest.json` differs ONLY in `version` (same `rule_resources`, permissions, metadata).
 * 4. Every changed file other than `manifest.json` is listed in `rule_resources`, is strictly
 *    ASCII with no `<` characters, and contains ONLY Chrome-safe rules (`block`, `allow`,
 *    `allowAllRequests`, `upgradeScheme`) for every added/changed/removed rule.
 * 5. Every non-`rule_resources` file (JS, HTML, CSS, icons, cosmetics, redirect stubs) is
 *    byte-identical (SHA-256 match) to `baselineZipPath`.
 */
export function verifyRulesOnlyUpdate(
  baselineZipPath: string,
  candidateZipPath: string,
): RulesOnlyVerificationResult {
  const errors: string[] = [];
  const changedRuleResources: string[] = [];
  let unchangedFilesChecked = 0;

  const baseFiles = readZipMap(baselineZipPath);
  const candFiles = readZipMap(candidateZipPath);

  const baseManifestBuf = baseFiles.get('manifest.json');
  const candManifestBuf = candFiles.get('manifest.json');
  if (!baseManifestBuf || !candManifestBuf) {
    return {
      ok: false,
      baselineVersion: '',
      candidateVersion: '',
      changedRuleResources: [],
      unchangedFilesChecked: 0,
      errors: ['Both baseline and candidate zips must contain manifest.json'],
    };
  }

  const baseManifest = JSON.parse(baseManifestBuf.toString('utf-8')) as ManifestShape;
  const candManifest = JSON.parse(candManifestBuf.toString('utf-8')) as ManifestShape;
  const baselineVersion = String(baseManifest.version ?? '');
  const candidateVersion = String(candManifest.version ?? '');

  if (!candManifest.permissions?.includes('declarativeNetRequest')) {
    errors.push('manifest.json must declare "declarativeNetRequest" in permissions');
  }

  if (!candidateVersion || candidateVersion === baselineVersion) {
    errors.push(
      `manifest.json version must be incremented for a release (baseline=${baselineVersion}, candidate=${candidateVersion})`,
    );
  }

  if (canonicalizeWithoutVersion(baseManifest) !== canonicalizeWithoutVersion(candManifest)) {
    errors.push(
      'manifest.json changed fields other than "version" (adding/removing rule_resources or changing permissions requires normal store review)',
    );
  }

  const ruleResourcePaths = new Set(
    (baseManifest.declarative_net_request?.rule_resources ?? []).map((r) =>
      normalizeZipPath(r.path),
    ),
  );

  // Check exact same file inventory
  for (const filePath of baseFiles.keys()) {
    if (!candFiles.has(filePath)) {
      errors.push(`File removed in candidate zip: ${filePath}`);
    }
  }
  for (const filePath of candFiles.keys()) {
    if (!baseFiles.has(filePath)) {
      errors.push(`New file added in candidate zip: ${filePath}`);
    }
  }

  for (const [filePath, candBuf] of candFiles.entries()) {
    if (filePath === 'manifest.json') continue;
    const baseBuf = baseFiles.get(filePath);
    if (!baseBuf) continue;

    const baseHash = sha256(baseBuf);
    const candHash = sha256(candBuf);

    if (baseHash === candHash) {
      unchangedFilesChecked++;
      continue;
    }

    if (!ruleResourcePaths.has(filePath)) {
      errors.push(
        `Non-rule_resources file changed (not byte-identical): ${filePath} (baseline=${baseHash.slice(0, 12)}, candidate=${candHash.slice(0, 12)})`,
      );
      continue;
    }

    changedRuleResources.push(filePath);
    const candText = candBuf.toString('utf-8');
    const baseText = baseBuf.toString('utf-8');

    // Chrome Web Store Skip-Review constraint: modified rulesets must be pure ASCII and contain no '<'
    if (/[^\x09\x0A\x0D\x20-\x7E]/.test(candText)) {
      errors.push(`${filePath}: modified ruleset contains non-ASCII characters`);
    }
    if (candText.includes('<')) {
      errors.push(`${filePath}: modified ruleset contains forbidden '<' character`);
    }

    let baseRules: DnrRuleShape[];
    let candRules: DnrRuleShape[];
    try {
      baseRules = JSON.parse(baseText) as DnrRuleShape[];
      candRules = JSON.parse(candText) as DnrRuleShape[];
    } catch (err) {
      errors.push(`${filePath}: invalid JSON (${(err as Error).message})`);
      continue;
    }

    if (!Array.isArray(candRules) || !Array.isArray(baseRules)) {
      errors.push(`${filePath}: ruleset must be a JSON array`);
      continue;
    }

    // Verify every rule in the changed ruleset (and any removed baseline rule) uses strictly safe actions
    const unsafeCand = candRules.find((r) => !CHROME_SAFE_RULE_ACTIONS.has(String(r.action?.type ?? '')));
    if (unsafeCand) {
      errors.push(
        `${filePath}: contains non-safe action "${String(unsafeCand.action?.type)}" (id=${String(unsafeCand.id)}) — redirect/modifyHeaders updates require normal store review`,
      );
    }

    const unsafeBase = baseRules.find((r) => !CHROME_SAFE_RULE_ACTIONS.has(String(r.action?.type ?? '')));
    if (unsafeBase) {
      errors.push(
        `${filePath}: baseline ruleset contained non-safe action "${String(unsafeBase.action?.type)}" — editing a redirect ruleset requires normal store review`,
      );
    }
  }

  return {
    ok: errors.length === 0,
    baselineVersion,
    candidateVersion,
    changedRuleResources: changedRuleResources.sort(),
    unchangedFilesChecked,
    errors,
  };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('Usage: tsx scripts/verify-rules-only-release.ts <baseline.zip> <candidate.zip>');
    process.exit(2);
  }
  const [baselineZip, candidateZip] = args;
  const result = verifyRulesOnlyUpdate(baselineZip!, candidateZip!);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
