import { useMemo, useState } from 'react';
import {
  domainToMatchPattern,
  formatUBlacklistText,
  parseUBlacklistText,
  STARTER_SPAM_RULES,
} from '@/core/domainFilter';
import { normalizeHostname } from '@/core/storage';
import type { AdShinobiSettings } from '@/core/types';

interface BlocklistsPanelProps {
  settings: AdShinobiSettings;
  domainDraft: string;
  onDomainDraftChange: (value: string) => void;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
}

function formatRuleDisplay(raw: string): string {
  const m = raw.match(/^\*:\/\/\*\.([^/*]+)\/\*$/);
  if (m?.[1]) return m[1];
  const m2 = raw.match(/^https?:\/\/([^/*]+)\/\*$/);
  if (m2?.[1]) return m2[1];
  return raw;
}

export function BlocklistsPanel({
  settings,
  domainDraft,
  onDomainDraftChange,
  onPersist,
}: BlocklistsPanelProps) {
  const [quickSiteInput, setQuickSiteInput] = useState('');
  const [channelInput, setChannelInput] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [allowAuthorInput, setAllowAuthorInput] = useState('');
  const [allowChannelInput, setAllowChannelInput] = useState('');
  const [allowDomainInput, setAllowDomainInput] = useState('');

  const parsedDomainDraft = useMemo(() => parseUBlacklistText(domainDraft), [domainDraft]);

  const addChip = (
    value: string,
    clear: () => void,
    updater: (clean: string) => AdShinobiSettings,
  ) => {
    const clean = value.trim();
    if (!clean) return;
    onPersist(updater(clean));
    clear();
  };

  const handleQuickBlockSite = () => {
    const host = normalizeHostname(quickSiteInput);
    if (!host) return;
    const rule = domainToMatchPattern(host);
    const nextRules = Array.from(new Set([...settings.sites.google.blockedDomains, rule]));
    onDomainDraftChange(formatUBlacklistText(nextRules));
    onPersist(
      {
        ...settings,
        sites: {
          ...settings.sites,
          google: {
            ...settings.sites.google,
            blockedDomains: nextRules,
          },
        },
      },
      `Hidden ${host} from Google`,
    );
    setQuickSiteInput('');
  };

  const handleRemoveBlockedDomain = (ruleToRemove: string) => {
    const nextRules = settings.sites.google.blockedDomains.filter((r) => r !== ruleToRemove);
    onDomainDraftChange(formatUBlacklistText(nextRules));
    onPersist({
      ...settings,
      sites: {
        ...settings.sites,
        google: {
          ...settings.sites.google,
          blockedDomains: nextRules,
        },
      },
    });
  };

  const handleSaveDomainRules = () => {
    const validRules = parsedDomainDraft.rules.map((r) => r.raw);
    onPersist(
      {
        ...settings,
        sites: {
          ...settings.sites,
          google: {
            ...settings.sites.google,
            blockedDomains: validRules,
          },
        },
      },
      `Saved ${validRules.length} rules`,
    );
  };

  return (
    <>
      <div className="section-header">
        <h2>Blocked Sites &amp; Channels</h2>
        <p>
          Hide spammy websites from Google Search, mute YouTube channels or topics, or keep
          favorite creators always visible
        </p>
      </div>

      <section className="options-card">
        <div className="card-title-row">
          <label htmlFor="quick-block-site-input">
            <h3>Hide Websites from Google Search</h3>
          </label>
          <span className="cf-badge">
            {settings.sites.google.blockedDomains.length +
              (settings.sites.google.useStarterSpamList ? STARTER_SPAM_RULES.length : 0)}{' '}
            sites hidden
          </span>
        </div>
        <p className="cf-switch-desc card-desc">
          Type a website name you never want to see in Google Search (for example, pinterest.com)
        </p>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleQuickBlockSite();
          }}
        >
          <input
            id="quick-block-site-input"
            className="cf-input"
            placeholder="example.com"
            value={quickSiteInput}
            onChange={(e) => setQuickSiteInput(e.target.value)}
          />
          <button type="submit" className="cf-btn cf-btn-primary">
            Hide site
          </button>
        </form>
        {settings.sites.google.blockedDomains.length > 0 ? (
          <div className="chip-list">
            {settings.sites.google.blockedDomains.map((rule) => (
              <span key={rule} className="chip">
                <span>{formatRuleDisplay(rule)}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove blocked site ${formatRuleDisplay(rule)}`}
                  onClick={() => handleRemoveBlockedDomain(rule)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <details className="advanced-disclosure">
          <summary>Advanced list</summary>
          <p className="cf-switch-desc" style={{ marginTop: '8px', marginBottom: '8px' }}>
            Edit or paste multiple website rules, one per line
          </p>
          <textarea
            id="google-domain-rules"
            className="cf-textarea mono"
            value={domainDraft}
            placeholder="*://*.spam-domain.com/*"
            onChange={(e) => onDomainDraftChange(e.target.value)}
          />
          {parsedDomainDraft.invalidLines.length > 0 ? (
            <div className="status-banner error" role="alert" style={{ marginTop: '8px' }}>
              Invalid syntax on line {parsedDomainDraft.invalidLines[0]?.lineNumber}:{' '}
              {parsedDomainDraft.invalidLines[0]?.error}
            </div>
          ) : null}
          <div className="actions-row">
            <button type="button" className="cf-btn" onClick={handleSaveDomainRules}>
              Save bulk list
            </button>
          </div>
        </details>
      </section>

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <label htmlFor="yt-channel-input">
              <h3>Hide YouTube Channels</h3>
            </label>
          </div>
          <p className="cf-switch-desc card-desc">
            Hide videos from channels you don&apos;t want recommended
          </p>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              addChip(channelInput, () => setChannelInput(''), (clean) => ({
                ...settings,
                sites: {
                  ...settings.sites,
                  youtube: {
                    ...settings.sites.youtube,
                    blockedChannels: Array.from(
                      new Set([...settings.sites.youtube.blockedChannels, clean]),
                    ),
                  },
                },
              }));
            }}
          >
            <input
              id="yt-channel-input"
              className="cf-input"
              placeholder="Channel name"
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
            />
            <button type="submit" className="cf-btn">
              Add
            </button>
          </form>
          <div className="chip-list">
            {settings.sites.youtube.blockedChannels.map((ch) => (
              <span key={ch} className="chip">
                <span>{ch}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove blocked channel ${ch}`}
                  onClick={() =>
                    onPersist({
                      ...settings,
                      sites: {
                        ...settings.sites,
                        youtube: {
                          ...settings.sites.youtube,
                          blockedChannels: settings.sites.youtube.blockedChannels.filter(
                            (c) => c !== ch,
                          ),
                        },
                      },
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <label htmlFor="yt-keyword-input">
              <h3>Hide YouTube Topics / Words</h3>
            </label>
          </div>
          <p className="cf-switch-desc card-desc">
            Hide videos whose title contains specific words or spoilers
          </p>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              addChip(keywordInput, () => setKeywordInput(''), (clean) => ({
                ...settings,
                sites: {
                  ...settings.sites,
                  youtube: {
                    ...settings.sites.youtube,
                    blockedKeywords: Array.from(
                      new Set([...settings.sites.youtube.blockedKeywords, clean]),
                    ),
                  },
                },
              }));
            }}
          >
            <input
              id="yt-keyword-input"
              className="cf-input"
              placeholder="Word or phrase in title"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
            />
            <button type="submit" className="cf-btn">
              Add
            </button>
          </form>
          <div className="chip-list">
            {settings.sites.youtube.blockedKeywords.map((kw) => (
              <span key={kw} className="chip">
                <span>{kw}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove blocked keyword ${kw}`}
                  onClick={() =>
                    onPersist({
                      ...settings,
                      sites: {
                        ...settings.sites,
                        youtube: {
                          ...settings.sites.youtube,
                          blockedKeywords: settings.sites.youtube.blockedKeywords.filter(
                            (k) => k !== kw,
                          ),
                        },
                      },
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>
      </div>

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <label htmlFor="allow-author-input">
              <h3>Never Hide These People</h3>
            </label>
          </div>
          <p className="cf-switch-desc card-desc">
            Always keep posts and replies from these usernames visible
          </p>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              addChip(allowAuthorInput, () => setAllowAuthorInput(''), (clean) => ({
                ...settings,
                allowlist: {
                  ...settings.allowlist,
                  authors: Array.from(
                    new Set([...settings.allowlist.authors, clean.toLowerCase()]),
                  ),
                },
              }));
            }}
          >
            <input
              id="allow-author-input"
              className="cf-input"
              placeholder="username or @handle"
              value={allowAuthorInput}
              onChange={(e) => setAllowAuthorInput(e.target.value)}
            />
            <button type="submit" className="cf-btn">
              Add
            </button>
          </form>
          <div className="chip-list">
            {settings.allowlist.authors.map((a) => (
              <span key={a} className="chip">
                <span>{a}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove allowlisted author ${a}`}
                  onClick={() =>
                    onPersist({
                      ...settings,
                      allowlist: {
                        ...settings.allowlist,
                        authors: settings.allowlist.authors.filter((x) => x !== a),
                      },
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <h3>Never Hide These Channels or Sites</h3>
          </div>
          <p className="cf-switch-desc card-desc">
            Keep your favorite YouTube channels and websites always visible
          </p>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              addChip(allowChannelInput, () => setAllowChannelInput(''), (clean) => ({
                ...settings,
                allowlist: {
                  ...settings.allowlist,
                  channels: Array.from(
                    new Set([...settings.allowlist.channels, clean.toLowerCase()]),
                  ),
                },
              }));
            }}
          >
            <input
              aria-label="Allowlisted YouTube channel"
              className="cf-input"
              placeholder="YouTube channel"
              value={allowChannelInput}
              onChange={(e) => setAllowChannelInput(e.target.value)}
            />
            <button type="submit" className="cf-btn">
              Add
            </button>
          </form>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              addChip(allowDomainInput, () => setAllowDomainInput(''), (clean) => ({
                ...settings,
                allowlist: {
                  ...settings.allowlist,
                  domains: Array.from(
                    new Set([...settings.allowlist.domains, clean.toLowerCase()]),
                  ),
                },
              }));
            }}
          >
            <input
              aria-label="Allowlisted domain"
              className="cf-input"
              placeholder="example.org"
              value={allowDomainInput}
              onChange={(e) => setAllowDomainInput(e.target.value)}
            />
            <button type="submit" className="cf-btn">
              Add
            </button>
          </form>
          <div className="chip-list">
            {settings.allowlist.channels.map((c) => (
              <span key={`ch-${c}`} className="chip">
                <span>ch: {c}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove allowlisted channel ${c}`}
                  onClick={() =>
                    onPersist({
                      ...settings,
                      allowlist: {
                        ...settings.allowlist,
                        channels: settings.allowlist.channels.filter((x) => x !== c),
                      },
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
            {settings.allowlist.domains.map((d) => (
              <span key={`dom-${d}`} className="chip">
                <span>{d}</span>
                <button
                  type="button"
                  className="chip-remove"
                  aria-label={`Remove allowlisted domain ${d}`}
                  onClick={() =>
                    onPersist({
                      ...settings,
                      allowlist: {
                        ...settings.allowlist,
                        domains: settings.allowlist.domains.filter((x) => x !== d),
                      },
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
