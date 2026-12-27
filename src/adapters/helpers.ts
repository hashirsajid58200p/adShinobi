import { hideElementCleanly, restoreElement } from '@/core/domEngine';
import { clearSlopUiForTarget } from '@/ui/collapseStub';

/**
 * Checks whether any leaf element inside `root` matches `pattern` after trimming whitespace.
 */
export function hasExactLeafText(
  root: Element,
  pattern: RegExp,
  selector = 'span, div, p, a',
): boolean {
  const nodes = root.querySelectorAll(selector);
  for (const node of nodes) {
    if (node.children.length > 0) continue;
    const text = (node.textContent ?? '').trim();
    if (pattern.test(text)) return true;
  }
  return false;
}

export interface AdapterTracker {
  readonly hiddenElements: Set<HTMLElement>;
  readonly slopTargets: Set<HTMLElement>;
  trackHide: (el: HTMLElement, reason: string, category: string) => void;
  restoreIfTracked: (el: HTMLElement) => void;
  restoreNotIn: (handled: ReadonlySet<HTMLElement>) => void;
  clearSlopIfTracked: (el: HTMLElement) => void;
  pruneDisconnected: () => void;
  reset: () => void;
}

/**
 * Shared element-tracking lifecycle for site adapters (hide, restore, prune detached SPA nodes,
 * and clear optional AI slop stubs cleanly on pause/disable).
 */
export function createAdapterTracker(): AdapterTracker {
  const hiddenElements = new Set<HTMLElement>();
  const slopTargets = new Set<HTMLElement>();

  const trackHide = (el: HTMLElement, reason: string, category: string) => {
    hideElementCleanly(el, reason, category);
    hiddenElements.add(el);
  };

  const restoreIfTracked = (el: HTMLElement) => {
    if (hiddenElements.has(el)) {
      restoreElement(el);
      hiddenElements.delete(el);
    }
  };

  const restoreNotIn = (handled: ReadonlySet<HTMLElement>) => {
    for (const prev of Array.from(hiddenElements)) {
      if (!handled.has(prev)) {
        restoreElement(prev);
        hiddenElements.delete(prev);
      }
    }
  };

  const clearSlopIfTracked = (el: HTMLElement) => {
    if (slopTargets.has(el)) {
      clearSlopUiForTarget(el);
      slopTargets.delete(el);
    }
  };

  const pruneDisconnected = () => {
    for (const el of hiddenElements) {
      if (!el.isConnected) hiddenElements.delete(el);
    }
    for (const el of slopTargets) {
      if (!el.isConnected) slopTargets.delete(el);
    }
  };

  const reset = () => {
    for (const el of hiddenElements) {
      restoreElement(el);
    }
    hiddenElements.clear();
    for (const el of slopTargets) {
      clearSlopUiForTarget(el);
    }
    slopTargets.clear();
  };

  return {
    hiddenElements,
    slopTargets,
    trackHide,
    restoreIfTracked,
    restoreNotIn,
    clearSlopIfTracked,
    pruneDisconnected,
    reset,
  };
}
