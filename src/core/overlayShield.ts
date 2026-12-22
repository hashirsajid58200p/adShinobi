import { createDomObserver } from './domEngine';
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
import type { WebBroomSettings, RuntimeMessage } from './types';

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

const SHIELD_MOUNTED_FLAG = '__webbroomOverlayShieldMounted';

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

export function scanAndNeutralizeOverlays(doc: Document): number {
  const win = doc.defaultView;
  if (!win || !doc.body) return 0;

  let neutralized = 0;
  const viewportWidth = win.innerWidth || 1280;
  const viewportHeight = win.innerHeight || 720;

  const candidates = doc.querySelectorAll<HTMLElement>('div, a, section, aside, span');
  for (const el of candidates) {
    if (el.hasAttribute('data-webbroom-ui') || el.dataset.webbroomOverlay === 'neutralized') {
      continue;
    }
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

    const hasMediaOrControls =
      el.querySelector('video, audio, input, textarea, select, button, canvas, svg, img') !== null;

    // Protect legitimate interactive player click-to-play/poster layers (which carry player UI classes
    // or button/aria semantics), while still neutralizing anonymous high-z-index click-hijack traps.
    if (el.tagName !== 'A') {
      const tokens = `${el.id} ${typeof el.className === 'string' ? el.className : ''}`;
      const isLegitPlayerLayer =
        el.hasAttribute('role') ||
        el.hasAttribute('aria-label') ||
        el.hasAttribute('tabindex') ||
        /(?:vjs-|jw-|plyr|ytp-|fp-|poster|play[-_]?layer|click[-_]?to[-_]?play|controls?)/i.test(
          tokens,
        );
      if (isLegitPlayerLayer) {
        continue;
      }
    }

    const suspicious = isSuspiciousOverlay({
      position: style.position,
      zIndex,
      opacity: parseFloat(style.opacity),
      backgroundColor: style.backgroundColor,
      width: rect.width,
      height: rect.height,
      viewportWidth,
      viewportHeight,
      textLength: (el.textContent ?? '').trim().length,
      hasMediaOrControls,
      coversMediaElement: elementCoversMedia(doc, rect),
    });

    if (suspicious) {
      if (el.dataset.webbroomPrevPe === undefined) {
        el.dataset.webbroomPrevPe = el.style.getPropertyValue('pointer-events');
        el.dataset.webbroomPrevPePriority = el.style.getPropertyPriority('pointer-events');
      }
      el.dataset.webbroomOverlay = 'neutralized';
      el.style.setProperty('pointer-events', 'none', 'important');
      neutralized++;
    }
  }
  return neutralized;
}

export function restoreNeutralizedOverlays(doc: Document): void {
  const nodes = doc.querySelectorAll<HTMLElement>('[data-webbroom-overlay="neutralized"]');
  for (const el of nodes) {
    const prev = el.dataset.webbroomPrevPe ?? '';
    const priority = el.dataset.webbroomPrevPePriority ?? '';
    if (prev) {
      el.style.setProperty('pointer-events', prev, priority);
    } else {
      el.style.removeProperty('pointer-events');
    }
    delete el.dataset.webbroomOverlay;
    delete el.dataset.webbroomPrevPe;
    delete el.dataset.webbroomPrevPePriority;
  }
}

export function unwrapPageRedirectLinks(doc: Document): number {
  let unwrapped = 0;
  const links = doc.querySelectorAll<HTMLAnchorElement>('a[href^="http"]');
  for (const link of links) {
    if (link.dataset.webbroomUnwrapped === '1') continue;
    const direct = unwrapRedirectUrl(link.href);
    if (direct && direct !== link.href) {
      link.href = direct;
      link.dataset.webbroomUnwrapped = '1';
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
  doc.getElementById('webbroom-redirect-toast')?.remove();

  const host = doc.createElement('div');
  host.id = 'webbroom-redirect-toast';
  host.setAttribute('data-webbroom-ui', 'toast');
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');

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
  strong.textContent = 'WebBroom';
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

  let currentSettings: WebBroomSettings = structuredClone(DEFAULT_SETTINGS);

  const isTrustedOrAllowlisted = (): boolean =>
    isSiteTrusted(window.location.href, currentSettings.antiRedirect.trustedSites) ||
    isHostAllowlisted(window.location.href, currentSettings.adBlock.allowlistedSites);

  const syncDomBridge = () => {
    const root = document.documentElement;
    if (!root) return;
    const active =
      !isFilteringPaused(currentSettings) &&
      currentSettings.antiRedirect.enabled &&
      currentSettings.antiRedirect.blockPopunders &&
      !isTrustedOrAllowlisted();

    root.setAttribute('data-webbroom-antiredirect', active ? '1' : '0');
  };

  const runOverlayScan = () => {
    syncDomBridge();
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
        syncDomBridge();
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
  window.setTimeout(() => {
    if (!receivedBridgePort && document.readyState === 'loading') {
      try {
        window.postMessage({ type: PORT_HANDSHAKE_REQ }, '*');
      } catch {
        // Ignore restricted frames
      }
    }
  }, 0);

  const init = async () => {
    try {
      currentSettings = await getSettings();
    } catch {
      currentSettings = structuredClone(DEFAULT_SETTINGS);
    }
    syncDomBridge();

    const startObserver = () => {
      runOverlayScan();
      createDomObserver({
        doc: document,
        getRoot: () => document.body ?? document.documentElement,
        onScan: runOverlayScan,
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
    runOverlayScan();
  });
}
