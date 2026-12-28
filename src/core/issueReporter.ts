import { extractCleanHostname } from './urlCleaner';

export const GITHUB_ISSUES_NEW_URL =
  'https://github.com/hashirsajid58200p/adShinobi/issues/new';
export const SUPPORT_EMAIL = 'support@adshinobi.xyz';
export const DISCORD_INVITE_URL = 'https://discord.gg/Ftd7yJQHs';

export interface IssueReportInput {
  /** Raw active tab URL or hostname; path, query params, and hashes are stripped for privacy. */
  siteOrUrl?: string;
  extensionVersion?: string;
  supportEmail?: string;
  discordInviteUrl?: string;
}

export interface DiscordIssueReportData {
  inviteUrl: string;
  hostname: string;
  prefilledText: string;
}

export interface ReportChannels {
  hostname: string;
  emailUrl: string;
  discord: DiscordIssueReportData;
  githubUrl: string;
}

function sanitizeReportHost(rawInput?: string): string {
  const raw = (rawInput ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) {
    return extractCleanHostname(raw);
  }
  if (!raw.includes('://') && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw.replace(/^www\./i, ''))) {
    return raw.toLowerCase().replace(/^www\./, '');
  }
  return '';
}

function buildPlainTextReport(safeHost: string, version: string): string {
  return [
    'Issue type: (Broken site / Missed ad / Popup or redirect / Anti-adblock wall)',
    `Site: ${safeHost || '(enter website domain, e.g. example.com)'}`,
    `AdShinobi version: ${version}`,
    'Browser & OS: (e.g. Chrome on Windows 11)',
    '',
    'What happened?',
    '',
  ].join('\n');
}

/**
 * Builds a prefilled GitHub issue URL the user can inspect and edit before submitting.
 * Never sends automatic data and never includes URL paths, query parameters, or tokens.
 */
export function buildGitHubIssueReportUrl(input: IssueReportInput = {}): string {
  const safeHost = sanitizeReportHost(input.siteOrUrl);
  const version = (input.extensionVersion ?? '2.0.0').trim() || '2.0.0';
  const title = safeHost
    ? `Site report: ${safeHost}`
    : 'Site report: broken site or missed ad';

  const bodyLines = [
    '<!-- Review and edit this report before clicking Submit. AdShinobi sends nothing automatically. -->',
    '',
    '### Issue type',
    '- [ ] Broken site / layout / login / video',
    '- [ ] Missed ad or banner',
    '- [ ] Unwanted popup or redirect',
    '- [ ] Anti-adblock wall',
    '',
    '### Details',
    `- **Site hostname:** ${safeHost || '(enter domain, e.g. example.com)'}`,
    `- **AdShinobi version:** ${version}`,
    '- **Browser & OS:** (e.g. Chrome 134 on Windows 11)',
    '',
    '### What happened?',
    'Describe what broke or what ad/popup slipped through:',
    '',
  ];

  const params = new URLSearchParams({
    title,
    labels: 'site-report',
    body: bodyLines.join('\n'),
  });

  return `${GITHUB_ISSUES_NEW_URL}?${params.toString()}`;
}

/**
 * Builds a prefilled `mailto:` link for everyday non-technical users to report a broken
 * site or missed ad directly via email (hostname only, never paths/tokens).
 */
export function buildEmailIssueReportUrl(input: IssueReportInput = {}): string {
  const safeHost = sanitizeReportHost(input.siteOrUrl);
  const version = (input.extensionVersion ?? '2.0.0').trim() || '2.0.0';
  const to = (input.supportEmail ?? SUPPORT_EMAIL).trim() || SUPPORT_EMAIL;
  const subject = safeHost
    ? `AdShinobi Site Report: ${safeHost}`
    : 'AdShinobi Site Report';
  const body = buildPlainTextReport(safeHost, version);
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Builds the Discord support link plus ready-to-copy sanitized report text.
 */
export function buildDiscordIssueReportData(input: IssueReportInput = {}): DiscordIssueReportData {
  const safeHost = sanitizeReportHost(input.siteOrUrl);
  const version = (input.extensionVersion ?? '2.0.0').trim() || '2.0.0';
  const inviteUrl = (input.discordInviteUrl ?? DISCORD_INVITE_URL).trim() || DISCORD_INVITE_URL;
  return {
    inviteUrl,
    hostname: safeHost,
    prefilledText: buildPlainTextReport(safeHost, version),
  };
}

/**
 * Convenience bundle returning all 3 user-facing report channels (Email, Discord, GitHub).
 */
export function buildReportChannels(input: IssueReportInput = {}): ReportChannels {
  return {
    hostname: sanitizeReportHost(input.siteOrUrl),
    emailUrl: buildEmailIssueReportUrl(input),
    discord: buildDiscordIssueReportData(input),
    githubUrl: buildGitHubIssueReportUrl(input),
  };
}
