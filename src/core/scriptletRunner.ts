import { scriptlets } from '@adguard/scriptlets';
import { DOMAIN_SCRIPTLETS, type DomainScriptletEntry } from '@/generated/domainScriptlets';

const executedWindows = new WeakSet<Window>();

/**
 * Looks up reviewed scriptlet tuples matching a hostname (walking subdomains up to apex).
 */
export function resolveScriptletsForHost(
  hostname: string,
  map: Record<string, readonly DomainScriptletEntry[]> = DOMAIN_SCRIPTLETS,
): DomainScriptletEntry[] {
  const clean = hostname.trim().toLowerCase().replace(/^www\./, '');
  if (!clean) return [];

  const parts = clean.split('.');
  const out: DomainScriptletEntry[] = [];
  const seen = new Set<string>();

  for (let i = 0; i <= parts.length - 2; i++) {
    const candidate = parts.slice(i).join('.');
    const list = map[candidate];
    if (!list) continue;
    for (const entry of list) {
      const key = JSON.stringify(entry);
      if (!seen.has(key)) {
        seen.add(key);
        out.push(entry);
      }
    }
  }

  return out;
}

/**
 * Executes ONLY the bundled, reviewed `@adguard/scriptlets` rules that explicitly match
 * the current hostname. Leaves all non-matching websites 100% untouched (zero global patches).
 */
export function runTargetedScriptlets(win: Window = window): number {
  if (executedWindows.has(win)) return 0;
  executedWindows.add(win);

  const host = win.location?.hostname ?? '';
  const entries = resolveScriptletsForHost(host);
  if (entries.length === 0) return 0;

  let ran = 0;
  for (const [name, ...args] of entries) {
    try {
      const fn = scriptlets.getScriptletFunction(name);
      if (typeof fn !== 'function') continue;
      fn(
        {
          name,
          args,
          engine: 'extension',
          version: '1.0.1',
          verbose: false,
          domainName: host,
        },
        args,
      );
      ran++;
    } catch {
      // Never allow an individual scriptlet rule to break page execution
    }
  }
  return ran;
}
