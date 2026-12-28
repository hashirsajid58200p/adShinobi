/**
 * Lightweight hostname normalizer (kept zero-dependency so MAIN-world scripts can
 * import `trustedApps.ts` without pulling isolated-world `storage.ts` / `browser.*`).
 */
function normalizeAppHostname(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const withScheme = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
    return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return trimmed
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0] ?? '';
  }
}

/**
 * Interactive communication, productivity, developer, auth, and payment web apps where
 * heuristic DOM/overlay/popunder hooks and generic ad CSS are unnecessary and risk breaking
 * participant avatars, WebRTC video tiles, file previews, modals, or OAuth flows.
 */
export const TRUSTED_INTERACTIVE_APP_HOSTS = new Set([
  'meet.google.com',
  'docs.google.com',
  'drive.google.com',
  'mail.google.com',
  'calendar.google.com',
  'accounts.google.com',
  'ogs.google.com',
  'chat.google.com',
  'classroom.google.com',
  'contacts.google.com',
  'photos.google.com',
  'keep.google.com',
  'workspace.google.com',
  'admin.google.com',
  'web.whatsapp.com',
  'discord.com',
  'app.slack.com',
  'teams.microsoft.com',
  'teams.live.com',
  'zoom.us',
  'app.zoom.us',
  'figma.com',
  'notion.so',
  'linear.app',
  'github.com',
  'gitlab.com',
  'vercel.com',
  'dash.cloudflare.com',
  'console.cloud.google.com',
  'chrome.google.com',
  'chromewebstore.google.com',
  'gemini.google.com',
  'aistudio.google.com',
  'colab.research.google.com',
  'outlook.live.com',
  'outlook.office.com',
  'onedrive.live.com',
  'web.telegram.org',
  'chatgpt.com',
  'claude.ai',
  'stripe.com',
  'checkout.stripe.com',
  'paypal.com',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'login.live.com',
  'auth0.com',
  'okta.com',
  'id.atlassian.com',
  'shop.app',
  'paddle.com',
  'lemonsqueezy.com',
  'razorpay.com',
  'canva.com',
  'trello.com',
]);

/**
 * Non-search Google app subdomains that must never inherit `google.com` search cosmetics.
 */
export const NON_SEARCH_GOOGLE_SUBDOMAINS = new Set([
  'meet.google.com',
  'docs.google.com',
  'drive.google.com',
  'mail.google.com',
  'calendar.google.com',
  'accounts.google.com',
  'ogs.google.com',
  'chat.google.com',
  'classroom.google.com',
  'contacts.google.com',
  'photos.google.com',
  'keep.google.com',
  'workspace.google.com',
  'admin.google.com',
  'console.cloud.google.com',
  'chrome.google.com',
  'chromewebstore.google.com',
  'gemini.google.com',
  'aistudio.google.com',
  'colab.research.google.com',
]);

export function isTrustedInteractiveAppHost(hrefOrHost: string): boolean {
  if (!hrefOrHost) return false;
  const host = normalizeAppHostname(hrefOrHost);
  if (!host) return false;
  if (TRUSTED_INTERACTIVE_APP_HOSTS.has(host)) return true;
  for (const trusted of TRUSTED_INTERACTIVE_APP_HOSTS) {
    if (host.endsWith(`.${trusted}`)) return true;
  }
  return false;
}
