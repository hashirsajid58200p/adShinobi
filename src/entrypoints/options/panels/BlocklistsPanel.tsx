import { useMemo, useState } from 'react';
import { parseUBlacklistText, STARTER_SPAM_RULES } from '@/core/domainFilter';
import type { AdShinobiSettings } from '@/core/types';

interface BlocklistsPanelProps {
  settings: AdShinobiSettings;
  domainDraft: string;
  onDomainDraftChange: (value: string) => void;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
}

export function BlocklistsPanel({
  settings,
  domainDraft,
  onDomainDraftChange,
  onPersist,
}: BlocklistsPanelProps) {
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
      <div className="section-header section-header-mascot">
        <img
          src="/icons/mascot-shinobi.png"
          alt=""
          width={56}
          height={56}
          className="section-mascot"
        />
        <div className="section-header-text">
          <h2>Blocklists &amp; Allowlists</h2>
          <p>Block specific sites, channels, or keywords, or keep trusted ones visible</p>
        </div>
      </div>

      <section className="options-card">
        <div className="card-title-row">
          <label htmlFor="google-domain-rules">
            <h3>Google Blocked Domains</h3>
          </label>
          <span className="cf-badge">
            {parsedDomainDraft.rules.length} custom, {STARTER_SPAM_RULES.length} built-in
          </span>
        </div>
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
          <button type="button" className="cf-btn cf-btn-primary" onClick={handleSaveDomainRules}>
            Save domain rules
          </button>
        </div>
      </section>

      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <label htmlFor="yt-channel-input">
              <h3>YouTube Blocked Channels</h3>
            </label>
          </div>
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
              <h3>YouTube Blocked Keywords</h3>
            </label>
          </div>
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
              placeholder="Keyword in title"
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
              <h3>Allowlisted Authors</h3>
            </label>
          </div>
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
            <h3>Allowlisted Channels &amp; Domains</h3>
          </div>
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
