import { extractCleanHostname } from './urlCleaner';

export const GITHUB_ISSUES_NEW_URL =
  'https://github.com/hashirsajid58200p/adShinobi/issues/new';

export interface IssueReportInput {
  /** Raw active tab URL or hostname; path, query params, and hashes are stripped for privacy. */
  siteOrUrl?: string;
  extensionVersion?: string;
}

/**
 * Builds a prefilled GitHub issue URL the user can inspect and edit before submitting.
 * Never sends automatic data and never includes URL paths, query parameters, or tokens.
 */
export function buildGitHubIssueReportUrl(input: IssueReportInput = {}): string {
  const raw = (input.siteOrUrl ?? '').trim();
  let safeHost = '';

  if (raw) {
    if (/^https?:\/\//i.test(raw)) {
      safeHost = extractCleanHostname(raw);
    } else if (!raw.includes('://') && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw.replace(/^www\./i, ''))) {
      safeHost = raw.toLowerCase().replace(/^www\./, '');
    }
  }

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
