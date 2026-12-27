import { isInternalUiNode, registerInternalUiNode } from './domEngine';
import { PORT_HANDSHAKE_INIT, PORT_HANDSHAKE_REQ } from './mainWorldGuard';
import {
  isSiteTrusted,
  isSuspiciousOverlay,
  unwrapRedirectUrl,
} from './redirectGuard';
import {
  addTrustedRedirectSite,
  DEFAULT_SETTINGS,
  getSettings,
  isFilteringPaused,
  isHostAllowlisted,
  migrateSettings,
  SETTINGS_STORAGE_KEY,
} from './storage';
import { isTrustedInteractiveAppHost } from './trustedApps';
import type { AdShinobiSettings, RuntimeMessage } from './types';

const TOAST_CSS = `
:host {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483647;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color-scheme: light dark;
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #111114;
  color: #F4F4F5;
  font-size: 12.5px;
  line-height: 1.35;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #22C55E;
  flex: 0 0 auto;
}
.text {
  color: #D4D4D8;
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.text strong {
  color: #F4F4F5;
  font-weight: 500;
}
button {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: #18181C;
  color: #F4F4F5;
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  padding: 4px 9px;
  border-radius: 6px;
  cursor: pointer;
}
button:hover {
  background: #222228;
}
`;

const SHIELD_MOUNTED_FLAG = '__as_os_m';
const neutralizedOverlayMeta = new WeakMap<
  HTMLElement,
  { prevPe: string; prevPriority: string }
>();
const neutralizedOverlays = new Set<HTMLElement>();
const unwrappedAnchors = new WeakSet<HTMLAnchorElement>();
let activeToastHost: HTMLElement | null = null;

function elementCoversMedia(doc: Document, rect: DOMRect): boolean {
  const mediaEls = doc.querySelectorAll('video, iframe');
  for (const media of mediaEls) {
    const mRect = media.getBoundingClientRect();
    if (mRect.width < 120 || mRect.height < 80) continue;
    const overlapX = Math.max(0, Math.min(rect.right, mRect.right) - Math.max(rect.left, mRect.left));
    const overlapY = Math.max(0, Math.min(rect.bottom, mRect.bottom) - Math.max(rect.top, mRect.top));
    const overlapArea = overlapX * overlapY;
    const mediaArea = mRect.width * mRect.height;
    if (mediaArea > 0 && overlapArea / mediaArea >= 0.7) {
      return true;
    }
  }
  return false;
}

const OVERLAY_CANDIDATE_TAGS = new Set(['DIV', 'A', 'SECTION', 'ASIDE', 'SPAN']);

export function scanAndNeutralizeOverlays(
  doc: Document,
  nodes?: Iterable<HTMLElement>,
): number {
  const win = doc.defaultView;
  if (!win || !doc.body) return 0;

  let neutralized = 0;
  const viewportWidth = win.innerWidth || 1280;
  const viewportHeight = win.innerHeight || 720;

  const candidates: Iterable<HTMLElement> =
    nodes ?? doc.querySelectorAll<HTMLElement>('div, a, section, aside, span');
  for (const el of candidates) {
    if (!el.isConnected || !OVERLAY_CANDIDATE_TAGS.has(el.tagName)) continue;
    if (isInternalUiNode(el) || neutralizedOverlayMeta.has(el)) {
      continue;
    }

    // Cheap DOM-only rejections BEFORE calling getComputedStyle() so we never force style
    // recalculation on text containers, interactive UI, or native HTML popovers (which avoids
    // triggering host-page CSS deprecation warnings like `position-visibility: anchors-visible`).
    if (el.hasAttribute('popover')) continue;
    if (el.style.pointerEvents === 'none' || el.style.display === 'none') continue;

    const textLength = (el.textContent ?? '').trim().length;
    if (textLength > 4) continue;

    // Protect legitimate interactive player click-to-play/poster layers and UI modal/menu/popover backdrops
    // (Primer/GitHub, Radix, Headless UI, MUI, Bootstrap, consent/dialog overlays) so sites never break.
    if (el.tagName !== 'A') {
      const tokens = `${el.id} ${typeof el.className === 'string' ? el.className : ''}`;
      const isLegitUiLayer =
        el.hasAttribute('role') ||
        el.hasAttribute('aria-label') ||
        el.hasAttribute('aria-modal') ||
        el.hasAttribute('aria-hidden') ||
        el.hasAttribute('tabindex') ||
        Array.from(el.attributes).some(
          (a) =>
            a.name.startsWith('data-radix') ||
            a.name.startsWith('data-headlessui') ||
            a.name.startsWith('data-mui') ||
            a.name.startsWith('data-dismiss') ||
            a.name.startsWith('data-bs-') ||
            a.name.startsWith('data-popover') ||
            a.name.startsWith('data-tooltip'),
        ) ||
        /(?:vjs-|jw-|plyr|ytp-|fp-|hls|shaka|bitmovin|mux|poster|play[-_]?layer|click[-_]?to[-_]?play|overlay[-_]?play|tap[-_]?to|click[-_]?layer|player[-_]?overlay|video[-_]?overlay|scrubber|seek|controls?|backdrop|modal|dialog|drawer|sheet|toast|popover|dropdown|menu|tooltip|lightbox|cookie|consent|anchored|meet|participant|avatar|tile)/i.test(
          tokens,
        );
      if (isLegitUiLayer) {
        continue;
      }
    }

    const hasMediaOrControls =
      el.querySelector('video, audio, input, textarea, select, button, canvas, svg, img') !== null;
    if (hasMediaOrControls) continue;

    const style = win.getComputedStyle(el);
    if (style.pointerEvents === 'none' || style.display === 'none' || style.visibility === 'hidden') {
      continue;
    }
    if (style.position !== 'fixed' && style.position !== 'absolute') {
      continue;
    }
    const zIndex = parseInt(style.zIndex, 10) || 0;
    if (zIndex < 900) continue;

    const rect = el.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 80) continue;

    const suspicious = isSuspiciousOverlay({
      position: style.position,
      zIndex,
      opacity: parseFloat(style.opacity),
      backgroundColor: style.backgroundColor,
      width: rect.width,
      height: rect.height,
      viewportWidth,
      viewportHeight,
      textLength,
      hasMediaOrControls,
      coversMediaElement: elementCoversMedia(doc, rect),
    });

    if (suspicious) {
      if (!neutralizedOverlayMeta.has(el)) {
        neutralizedOverlayMeta.set(el, {
          prevPe: el.style.getPropertyValue('pointer-events'),
          prevPriority: el.style.getPropertyPriority('pointer-events'),
        });
        neutralizedOverlays.add(el);
      }
      el.style.setProperty('pointer-events', 'none', 'important');
      neutralized++;
    }
  }
  return neutralized;
}

export function restoreNeutralizedOverlays(_doc: Document): void {
  for (const el of neutralizedOverlays) {
    const meta = neutralizedOverlayMeta.get(el);
    if (meta) {
      if (meta.prevPe) {
        el.style.setProperty('pointer-events', meta.prevPe, meta.prevPriority);
      } else {
        el.style.removeProperty('pointer-events');
      }
      neutralizedOverlayMeta.delete(el);
    }
  }
  neutralizedOverlays.clear();
}

export function unwrapPageRedirectLinks(
  doc: Document,
  links?: Iterable<HTMLAnchorElement>,
): number {
  let unwrapped = 0;
  const targets = links ?? doc.querySelectorAll<HTMLAnchorElement>('a[href^="http"]');
  for (const link of targets) {
    if (!link.isConnected || unwrappedAnchors.has(link)) continue;
    if (!link.href || !link.href.startsWith('http')) continue;
    const direct = unwrapRedirectUrl(link.href);
    if (direct && direct !== link.href) {
      link.href = direct;
      unwrappedAnchors.add(link);
      unwrapped++;
    }
  }
  return unwrapped;
}

/**
 * Strictly validates an HTTP(S) target URL and derives its display hostname directly
 * from the parsed URL (never trusting page-supplied host labels).
 */
export function parseSafeBlockedUrl(
  rawUrl: unknown,
): { url: string; host: string } | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host) return null;
    return { url: parsed.toString(), host };
  } catch {
    return null;
  }
}

function showBlockedToast(
  doc: Document,
  targetUrl: string,
  targetHost: string,
  onTrustSite: () => void,
): void {
  activeToastHost?.remove();

  // No fixed extension ID or custom data-* attributes in the page DOM
  const host = doc.createElement('div');
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  registerInternalUiNode(host);
  activeToastHost = host;

  // Closed shadow root so webpage scripts cannot inspect or invoke toast buttons
  const shadow = host.attachShadow({ mode: 'closed', delegatesFocus: true });
  const style = doc.createElement('style');
  style.textContent = TOAST_CSS;
  shadow.appendChild(style);

  const bar = doc.createElement('div');
  bar.className = 'toast';

  const dot = doc.createElement('span');
  dot.className = 'dot';
  dot.setAttribute('aria-hidden', 'true');

  const text = doc.createElement('span');
  text.className = 'text';
  const strong = doc.createElement('strong');
  strong.textContent = 'AdShinobi';
  text.append(strong, ` blocked redirect to ${targetHost}`);

  const allowOnceBtn = doc.createElement('button');
  allowOnceBtn.type = 'button';
  allowOnceBtn.dataset.action = 'allow-once';
  allowOnceBtn.textContent = 'Allow once';
  allowOnceBtn.addEventListener('click', (ev) => {
    if (!ev.isTrusted) return;
    host.remove();
    const msg: RuntimeMessage = {
      type: 'OPEN_ALLOWED_URL',
      url: targetUrl,
    };
    void browser.runtime.sendMessage(msg).catch(() => {});
  });

  const trustBtn = doc.createElement('button');
  trustBtn.type = 'button';
  trustBtn.dataset.action = 'trust-site';
  trustBtn.textContent = 'Trust site';
  trustBtn.addEventListener('click', (ev) => {
    if (!ev.isTrusted) return;
    host.remove();
    onTrustSite();
  });

  bar.append(dot, text, allowOnceBtn, trustBtn);
  shadow.appendChild(bar);
  (doc.body ?? doc.documentElement).appendChild(host);

  setTimeout(() => {
    if (host.isConnected) host.remove();
  }, 4500);
}

export function mountOverlayAndRedirectShield(): void {
  const g = window as unknown as Record<string, unknown>;
  if (g[SHIELD_MOUNTED_FLAG]) return;
  g[SHIELD_MOUNTED_FLAG] = true;

  // Never attach overlay/redirect observers or style mutations on trusted interactive web apps
  // (Google Meet, Docs, Drive, Mail, Figma, Discord, Zoom, Teams, GitHub, payment checkouts).
  if (isTrustedInteractiveAppHost(window.location.href)) return;

  let currentSettings: AdShinobiSettings = structuredClone(DEFAULT_SETTINGS);

  const isTrustedOrAllowlisted = (): boolean =>
    isTrustedInteractiveAppHost(window.location.href) ||
    isSiteTrusted(window.location.href, currentSettings.antiRedirect.trustedSites) ||
    isHostAllowlisted(window.location.href, currentSettings.adBlock.allowlistedSites);

  const pendingOverlayNodes = new Set<HTMLElement>();
  const pendingLinkNodes = new Set<HTMLAnchorElement>();
  let idleFlushScheduled = false;

  const scheduleIdleFlush = (fn: () => void) => {
    if (idleFlushScheduled) return;
    idleFlushScheduled = true;
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: (deadline: { timeRemaining: () => number }) => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(
        () => {
          idleFlushScheduled = false;
          fn();
        },
        { timeout: 250 },
      );
    } else {
      window.setTimeout(() => {
        idleFlushScheduled = false;
        fn();
      }, 60);
    }
  };

  const processPendingNodes = () => {
    if (
      isFilteringPaused(currentSettings) ||
      !currentSettings.antiRedirect.enabled ||
      isTrustedOrAllowlisted()
    ) {
      pendingOverlayNodes.clear();
      pendingLinkNodes.clear();
      restoreNeutralizedOverlays(document);
      return;
    }

    if (currentSettings.antiRedirect.neutralizeOverlays && pendingOverlayNodes.size > 0) {
      const batch: HTMLElement[] = [];
      for (const el of pendingOverlayNodes) {
        batch.push(el);
        pendingOverlayNodes.delete(el);
        if (batch.length >= 120) break;
      }
      const neutralized = scanAndNeutralizeOverlays(document, batch);
      if (neutralized > 0) {
        const msg: RuntimeMessage = {
          type: 'REPORT_REDIRECT_BLOCKED',
          url: window.location.href,
          blockedTarget: 'invisible-overlay',
        };
        void browser.runtime.sendMessage(msg).catch(() => {});
      }
    } else {
      pendingOverlayNodes.clear();
    }

    if (currentSettings.antiRedirect.unwrapRedirectLinks && pendingLinkNodes.size > 0) {
      const linkBatch: HTMLAnchorElement[] = [];
      for (const link of pendingLinkNodes) {
        linkBatch.push(link);
        pendingLinkNodes.delete(link);
        if (linkBatch.length >= 120) break;
      }
      unwrapPageRedirectLinks(document, linkBatch);
    } else {
      pendingLinkNodes.clear();
    }

    if (pendingOverlayNodes.size > 0 || pendingLinkNodes.size > 0) {
      scheduleIdleFlush(processPendingNodes);
    }
  };

  const enqueueSubtree = (node: Node) => {
    if (!(node instanceof HTMLElement)) return;
    if (isInternalUiNode(node)) return;
    if (OVERLAY_CANDIDATE_TAGS.has(node.tagName)) {
      pendingOverlayNodes.add(node);
    }
    if (node.tagName === 'A' && (node as HTMLAnchorElement).href?.startsWith('http')) {
      pendingLinkNodes.add(node as HTMLAnchorElement);
    }
    if (node.childElementCount > 0) {
      const descendants = node.querySelectorAll<HTMLElement>('div, a, section, aside, span');
      let count = 0;
      for (const d of descendants) {
        pendingOverlayNodes.add(d);
        if (d.tagName === 'A' && (d as HTMLAnchorElement).href?.startsWith('http')) {
          pendingLinkNodes.add(d as HTMLAnchorElement);
        }
        if (++count >= 300) break;
      }
    }
  };

  const runInitialOverlayScan = () => {
    if (
      isFilteringPaused(currentSettings) ||
      !currentSettings.antiRedirect.enabled ||
      isTrustedOrAllowlisted()
    ) {
      restoreNeutralizedOverlays(document);
      return;
    }

    if (currentSettings.antiRedirect.neutralizeOverlays) {
      const neutralized = scanAndNeutralizeOverlays(document);
      if (neutralized > 0) {
        const msg: RuntimeMessage = {
          type: 'REPORT_REDIRECT_BLOCKED',
          url: window.location.href,
          blockedTarget: 'invisible-overlay',
        };
        void browser.runtime.sendMessage(msg).catch(() => {});
      }
    }
    if (currentSettings.antiRedirect.unwrapRedirectLinks) {
      unwrapPageRedirectLinks(document);
    }
  };

  // Establish a private one-time MessageChannel with our MAIN-world guard at document_start.
  // Never listen to public page CustomEvents or trust page-supplied host labels.
  let receivedBridgePort = false;

  const handleBlockedReport = (rawTargetUrl: unknown) => {
    if (
      isFilteringPaused(currentSettings) ||
      !currentSettings.antiRedirect.enabled ||
      isTrustedOrAllowlisted()
    ) {
      return;
    }

    const parsed = parseSafeBlockedUrl(rawTargetUrl);
    if (!parsed) return;

    const msg: RuntimeMessage = {
      type: 'REPORT_REDIRECT_BLOCKED',
      url: window.location.href,
      blockedTarget: parsed.host,
      blockedUrl: parsed.url,
    };
    void browser.runtime.sendMessage(msg).catch(() => {});

    showBlockedToast(document, parsed.url, parsed.host, () => {
      void (async () => {
        currentSettings = await addTrustedRedirectSite(window.location.hostname);
      })();
    });
  };

  const onHandshakeInit = (ev: MessageEvent) => {
    if (ev.source !== window || receivedBridgePort) return;
    const data = ev.data as { type?: string } | null;
    if (data?.type !== PORT_HANDSHAKE_INIT) return;
    const port = ev.ports?.[0];
    if (!port) return;
    receivedBridgePort = true;
    window.removeEventListener('message', onHandshakeInit);
    port.onmessage = (portEv: MessageEvent) => {
      const payload = portEv.data as { kind?: string; targetUrl?: unknown } | null;
      if (payload?.kind === 'blocked') {
        handleBlockedReport(payload.targetUrl);
      }
    };
    try {
      port.postMessage({ kind: 'ack' });
    } catch {
      // Ignore closed port errors
    }
  };

  window.addEventListener('message', onHandshakeInit);
  const requestBridgePort = () => {
    if (receivedBridgePort) return;
    try {
      window.postMessage({ type: PORT_HANDSHAKE_REQ }, '*');
    } catch {
      // Ignore restricted frames
    }
  };
  // Give an in-flight document_start INIT port one tick to arrive, then request if not yet paired
  window.setTimeout(requestBridgePort, 0);
  window.setTimeout(requestBridgePort, 60);

  const init = async () => {
    try {
      currentSettings = await getSettings();
    } catch {
      currentSettings = structuredClone(DEFAULT_SETTINGS);
    }

    const startObserver = () => {
      runInitialOverlayScan();
      const target = document.body ?? document.documentElement;
      if (!target) return;
      const observer = new MutationObserver((records) => {
        for (const rec of records) {
          if (rec.type === 'childList') {
            for (const added of Array.from(rec.addedNodes)) {
              enqueueSubtree(added);
            }
          } else if (rec.type === 'attributes' && rec.target instanceof HTMLElement) {
            if (rec.attributeName?.startsWith('data-adshinobi')) continue;
            if (isInternalUiNode(rec.target)) continue;
            if (OVERLAY_CANDIDATE_TAGS.has(rec.target.tagName)) {
              pendingOverlayNodes.add(rec.target);
            }
            if (
              rec.target.tagName === 'A' &&
              rec.attributeName === 'href' &&
              (rec.target as HTMLAnchorElement).href?.startsWith('http')
            ) {
              pendingLinkNodes.add(rec.target as HTMLAnchorElement);
            }
          }
        }
        if (pendingOverlayNodes.size > 0 || pendingLinkNodes.size > 0) {
          scheduleIdleFlush(processPendingNodes);
        }
      });
      observer.observe(target, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'href'],
      });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObserver, { once: true });
    } else {
      startObserver();
    }
  };

  void init();

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const nextRaw = changes[SETTINGS_STORAGE_KEY]?.newValue;
    if (!nextRaw) return;
    currentSettings = migrateSettings(nextRaw);
    runInitialOverlayScan();
  });
}
