import { describe, expect, it } from 'vitest';
import {
  buildDiscordIssueReportData,
  buildEmailIssueReportUrl,
  buildGitHubIssueReportUrl,
  buildReportChannels,
  DISCORD_INVITE_URL,
  GITHUB_ISSUES_NEW_URL,
  SUPPORT_EMAIL,
} from '@/core/issueReporter';

describe('issueReporter (GitHub, Email, Discord)', () => {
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

  it('builds sanitized Email (mailto:) and Discord report channels alongside GitHub', () => {
    const emailUrl = buildEmailIssueReportUrl({
      siteOrUrl: 'https://www.ShopSite.com/orders/999?auth=secret',
      extensionVersion: '2.0.0',
    });
    expect(emailUrl.startsWith(`mailto:${SUPPORT_EMAIL}?`)).toBe(true);
    expect(decodeURIComponent(emailUrl)).toContain('shopsite.com');
    expect(emailUrl).not.toContain('secret');
    expect(emailUrl).not.toContain('orders/999');

    const discord = buildDiscordIssueReportData({
      siteOrUrl: 'https://www.ShopSite.com/orders/999?auth=secret',
      extensionVersion: '2.0.0',
    });
    expect(discord.inviteUrl).toBe(DISCORD_INVITE_URL);
    expect(discord.hostname).toBe('shopsite.com');
    expect(discord.prefilledText).toContain('Site: shopsite.com');
    expect(discord.prefilledText).not.toContain('secret');

    const all = buildReportChannels({ siteOrUrl: 'https://news.example.org/article?id=5' });
    expect(all.hostname).toBe('news.example.org');
    expect(all.emailUrl).toContain('mailto:');
    expect(all.githubUrl).toContain(GITHUB_ISSUES_NEW_URL);
    expect(all.discord.inviteUrl).toBe(DISCORD_INVITE_URL);
  });
});
