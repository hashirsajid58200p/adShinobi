import { describe, expect, it } from 'vitest';
import { buildGitHubIssueReportUrl, GITHUB_ISSUES_NEW_URL } from '@/core/issueReporter';

describe('buildGitHubIssueReportUrl', () => {
  it('prefills only the sanitized hostname and strips paths, query tokens, and hashes', () => {
    const url = buildGitHubIssueReportUrl({
      siteOrUrl: 'https://www.ExampleNews.com/private/account?token=secret123#section',
      extensionVersion: '2.0.0',
    });

    expect(url.startsWith(`${GITHUB_ISSUES_NEW_URL}?`)).toBe(true);
    const parsed = new URL(url);
    const title = parsed.searchParams.get('title') ?? '';
    const body = parsed.searchParams.get('body') ?? '';

    expect(title).toBe('Site report: examplenews.com');
    expect(body).toContain('**Site hostname:** examplenews.com');
    expect(body).toContain('**AdShinobi version:** 2.0.0');
    expect(body).toContain('AdShinobi sends nothing automatically');
    expect(url).not.toContain('secret123');
    expect(url).not.toContain('private/account');
  });

  it('handles browser internal pages and empty hosts safely without leaking internal URLs', () => {
    const url = buildGitHubIssueReportUrl({
      siteOrUrl: 'chrome://extensions/?id=abcdef',
      extensionVersion: '2.0.0',
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.get('title')).toBe('Site report: broken site or missed ad');
    expect(parsed.searchParams.get('body')).not.toContain('chrome://');
    expect(parsed.searchParams.get('body')).not.toContain('abcdef');
  });
});
