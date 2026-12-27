export interface DomObserverOptions {
  doc: Document;
  getRoot?: () => Node | null;
  onScan: () => void;
  spaEvents?: string[];
  onNavigation?: () => void;
}

export interface DomObserverController {
  scheduleScan: () => void;
  disconnect: () => void;
}

/**
 * Fast deterministic 32-bit FNV-1a hash for element signatures (virtualized DOM safe).
 */
export function fastTextHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

const injectedStylesByDoc = new WeakMap<Document, Map<string, HTMLStyleElement>>();

/**
 * Injects an idempotent early stylesheet to prevent Flash of Unstyled Slop (FOUS),
 * tracked strictly in an isolated-world WeakMap with zero extension-specific DOM IDs or attributes.
 */
export function injectEarlyStyle(
  doc: Document,
  styleId: string,
  cssText: string,
): HTMLStyleElement {
  let styleMap = injectedStylesByDoc.get(doc);
  if (!styleMap) {
    styleMap = new Map<string, HTMLStyleElement>();
    injectedStylesByDoc.set(doc, styleMap);
  }
  const existing = styleMap.get(styleId);
  if (existing && existing.isConnected) {
    if (existing.textContent !== cssText) {
      existing.textContent = cssText;
    }
    return existing;
  }

  const style = doc.createElement('style');
  registerInternalUiNode(style);
  style.textContent = cssText;
  (doc.head ?? doc.documentElement).appendChild(style);
  styleMap.set(styleId, style);
  return style;
}

/**
 * Applies `data-adshinobi-*` attributes on `<html>` to drive pre-paint CSS gates.
 */
export function applyRootGates(
  doc: Document,
  gates: Record<string, boolean>,
): void {
  const root = doc.documentElement;
  if (!root) return;
  for (const [attr, enabled] of Object.entries(gates)) {
    if (enabled) {
      root.setAttribute(attr, '1');
    } else {
      root.removeAttribute(attr);
    }
  }
}

interface HiddenElementMeta {
  reason: string;
  category: string;
  prevDisplay: string;
  prevPriority: string;
}

const hiddenElementMeta = new WeakMap<HTMLElement, HiddenElementMeta>();
const internalUiNodes = new WeakSet<Node>();

/**
 * Registers an extension-created DOM node in an isolated-world WeakSet so observers
 * ignore it without requiring detectable extension attributes in the page DOM.
 */
export function registerInternalUiNode(node: Node): void {
  internalUiNodes.add(node);
}

export function isElementHidden(el: HTMLElement): boolean {
  return hiddenElementMeta.has(el);
}

export function getHiddenCategory(el: HTMLElement): string | undefined {
  return hiddenElementMeta.get(el)?.category;
}

export function hasHiddenAncestor(el: Element): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (curr instanceof HTMLElement && hiddenElementMeta.has(curr)) {
      return true;
    }
    curr = curr.parentElement;
  }
  return false;
}

/**
 * Hides a container element cleanly without losing its previous inline display value
 * and without writing detectable extension attributes to the webpage DOM.
 */
export function hideElementCleanly(
  el: HTMLElement,
  reason: string,
  category: string,
): void {
  const existing = hiddenElementMeta.get(el);
  if (existing && existing.reason === reason && el.style.display === 'none') {
    return;
  }
  if (!existing) {
    hiddenElementMeta.set(el, {
      reason,
      category,
      prevDisplay: el.style.getPropertyValue('display'),
      prevPriority: el.style.getPropertyPriority('display'),
    });
  } else {
    existing.reason = reason;
    existing.category = category;
  }
  el.style.setProperty('display', 'none', 'important');
}

/**
 * Restores an element previously hidden by the engine.
 */
export function restoreElement(el: HTMLElement): void {
  const meta = hiddenElementMeta.get(el);
  if (!meta) return;
  if (meta.prevDisplay) {
    el.style.setProperty('display', meta.prevDisplay, meta.prevPriority);
  } else {
    el.style.removeProperty('display');
  }
  hiddenElementMeta.delete(el);
}

export function isInternalUiNode(node: Node): boolean {
  if (internalUiNodes.has(node)) return true;
  if (node.nodeType !== 1) return false;
  const el = node as Element;
  let curr: Element | null = el;
  while (curr) {
    if (internalUiNodes.has(curr)) return true;
    if (curr.hasAttribute('data-adshinobi-ui')) return true;
    curr = curr.parentElement;
  }
  return false;
}

const NOISY_PLAYER_STYLE_PATTERN =
  /(?:ytp-|vjs-|jw-|plyr|progress|scrubber|seek|buffer|time|caption|subtitle|volume|playhead|tooltip|preview)/i;

function isNoisyMediaStyleMutation(record: MutationRecord): boolean {
  if (record.type !== 'attributes' || record.attributeName !== 'style') return false;
  const target = record.target;
  if (!(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === 'VIDEO' || tag === 'AUDIO' || tag === 'CANVAS') return true;
  if (target.getAttribute('role') === 'slider') return true;
  const cls = typeof target.className === 'string' ? target.className : '';
  if (cls && NOISY_PLAYER_STYLE_PATTERN.test(cls)) return true;
  if (
    target.closest(
      '.ytp-chrome-bottom, .vjs-control-bar, .jw-controls, .plyr__controls',
    ) !== null
  ) {
    return true;
  }
  return false;
}

function isPureInternalMutation(records: MutationRecord[]): boolean {
  for (const record of records) {
    if (record.type === 'childList') {
      for (const n of Array.from(record.addedNodes)) {
        if (!isInternalUiNode(n)) return false;
      }
      for (const n of Array.from(record.removedNodes)) {
        if (!isInternalUiNode(n)) return false;
      }
    } else if (record.type === 'attributes') {
      if (record.attributeName?.startsWith('data-adshinobi')) {
        continue;
      }
      if (isInternalUiNode(record.target)) {
        continue;
      }
      if (isNoisyMediaStyleMutation(record)) {
        continue;
      }
      return false;
    } else {
      return false;
    }
  }
  return true;
}

/**
 * Shared MutationObserver + rAF micro-batching scheduler with SPA navigation listeners.
 */
export function createDomObserver(
  options: DomObserverOptions,
): DomObserverController {
  const { doc, getRoot, onScan, spaEvents = [], onNavigation } = options;
  const win = doc.defaultView;
  let rafId: number | null = null;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let lastScanAt = 0;
  let lastHref = win?.location?.href ?? '';
  let disconnected = false;
  const MIN_SCAN_INTERVAL_MS = 500;

  const runScan = () => {
    rafId = null;
    timerId = null;
    if (disconnected) return;
    lastScanAt = Date.now();
    if (win?.location?.href && win.location.href !== lastHref) {
      lastHref = win.location.href;
      onNavigation?.();
    }
    onScan();
  };

  const scheduleScan = () => {
    if (disconnected || rafId !== null || timerId !== null) return;
    const elapsed = Date.now() - lastScanAt;
    if (elapsed < MIN_SCAN_INTERVAL_MS) {
      timerId = setTimeout(runScan, MIN_SCAN_INTERVAL_MS - elapsed);
      return;
    }
    if (win && typeof win.requestAnimationFrame === 'function') {
      rafId = win.requestAnimationFrame(runScan);
    } else {
      timerId = setTimeout(runScan, 16);
    }
  };

  const observer = new MutationObserver((records) => {
    if (disconnected) return;
    if (isPureInternalMutation(records)) return;
    scheduleScan();
  });

  let observedTarget: Node | null = null;
  const ensureObserving = () => {
    if (disconnected) return;
    const nextTarget = getRoot?.() ?? doc.body ?? doc.documentElement;
    if (!nextTarget || nextTarget === observedTarget) return;
    observer.disconnect();
    observedTarget = nextTarget;
    observer.observe(nextTarget, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'hidden'],
    });
  };
  ensureObserving();

  const handleNav = () => {
    if (win?.location?.href) {
      lastHref = win.location.href;
    }
    ensureObserving();
    onNavigation?.();
    scheduleScan();
  };

  const handleVisibility = () => {
    if (doc.visibilityState === 'visible') {
      ensureObserving();
      scheduleScan();
    }
  };

  win?.addEventListener('popstate', handleNav);
  doc.addEventListener('visibilitychange', handleVisibility);
  for (const eventName of spaEvents) {
    doc.addEventListener(eventName, handleNav);
    win?.addEventListener(eventName, handleNav);
  }

  return {
    scheduleScan,
    disconnect() {
      disconnected = true;
      observer.disconnect();
      observedTarget = null;
      if (rafId !== null && win?.cancelAnimationFrame) {
        win.cancelAnimationFrame(rafId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      win?.removeEventListener('popstate', handleNav);
      doc.removeEventListener('visibilitychange', handleVisibility);
      for (const eventName of spaEvents) {
        doc.removeEventListener(eventName, handleNav);
        win?.removeEventListener(eventName, handleNav);
      }
    },
  };
}
