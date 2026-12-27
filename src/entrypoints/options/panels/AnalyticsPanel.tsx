import { useMemo, useState } from 'react';
import {
  getCountsForLastDays,
  getDailySeries,
  sumCounts,
} from '@/core/storage';
import type { AdShinobiSettings, StatsRecord } from '@/core/types';
import { SegmentedControl } from '@/ui/components/SegmentedControl';
import { ToggleSwitch } from '@/ui/components/ToggleSwitch';

type RangeKey = '7d' | '14d' | '30d' | 'all';

interface AnalyticsPanelProps {
  settings: AdShinobiSettings;
  stats: StatsRecord;
  onPersist: (next: AdShinobiSettings, notice?: string) => void;
  onStatsReset: () => void;
}

interface BreakdownItem {
  id: string;
  label: string;
  value: number;
  color: string;
}

function formatPercent(part: number, whole: number): string {
  if (whole <= 0 || part <= 0) return '0%';
  const pct = Math.round((part / whole) * 100);
  return `${pct}%`;
}

export function AnalyticsPanel({ settings, stats, onPersist, onStatsReset }: AnalyticsPanelProps) {
  const [range, setRange] = useState<RangeKey>('7d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const seriesDays = range === '7d' ? 7 : range === '14d' ? 14 : 30;
  const series = useMemo(() => getDailySeries(stats, seriesDays), [stats, seriesDays]);

  const activeCounts = useMemo(() => {
    if (range === 'all') return stats.totals;
    return getCountsForLastDays(stats, seriesDays);
  }, [stats, range, seriesDays]);

  const totalBlocked = useMemo(() => sumCounts(activeCounts), [activeCounts]);

  const adsCount = activeCounts.ads;
  const popupsCount = activeCounts.redirects;
  const aiCount = activeCounts.aiSlop + activeCounts.aiOverview;
  const feedsCount = activeCounts.shorts + activeCounts.watched;
  const domainsCount = activeCounts.domains;

  const breakdown: BreakdownItem[] = useMemo(
    () => [
      { id: 'ads', label: 'Ads', value: adsCount, color: '#22C55E' },
      { id: 'redirects', label: 'Popups', value: popupsCount, color: '#38BDF8' },
      { id: 'ai', label: 'AI Slop', value: aiCount, color: '#A78BFA' },
      { id: 'feeds', label: 'Shorts & Feeds', value: feedsCount, color: '#F59E0B' },
      { id: 'domains', label: 'Spam Domains', value: domainsCount, color: '#F472B6' },
    ],
    [adsCount, popupsCount, aiCount, feedsCount, domainsCount],
  );

  const topSites = useMemo(() => {
    const allEntries = Object.entries(stats.byHost ?? {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
    const totalHostCount = allEntries.reduce((acc, [, c]) => acc + c, 0);
    const entries = allEntries.slice(0, 7);
    const maxCount = entries[0]?.[1] ?? 1;
    return entries.map(([host, count]) => ({
      host,
      count,
      barPct: Math.max(6, Math.round((count / maxCount) * 100)),
      sharePct: formatPercent(count, totalHostCount),
    }));
  }, [stats.byHost]);

  const maxDayTotal = useMemo(
    () => Math.max(1, ...series.map((p) => p.total)),
    [series],
  );

  const focusedPoint =
    hoveredIdx !== null && series[hoveredIdx]
      ? series[hoveredIdx]
      : series[series.length - 1] ?? null;

  // Donut ring geometry
  const donutRadius = 46;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutSegments = useMemo(() => {
    if (totalBlocked <= 0) return [];
    let accumulated = 0;
    return breakdown
      .filter((b) => b.value > 0)
      .map((item) => {
        const fraction = item.value / totalBlocked;
        const length = Math.max(2, fraction * donutCircumference);
        const offset = accumulated * donutCircumference;
        accumulated += fraction;
        return {
          ...item,
          dashArray: `${length} ${donutCircumference - length}`,
          dashOffset: -offset,
        };
      });
  }, [breakdown, totalBlocked, donutCircumference]);

  // Bar chart SVG layout
  const chartW = 640;
  const chartH = 190;
  const padL = 36;
  const padR = 12;
  const padT = 16;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const stepX = plotW / Math.max(1, series.length);
  const barW = Math.max(6, Math.min(34, stepX * 0.58));

  const yTicks = Array.from(new Set([0, Math.round(maxDayTotal / 2), maxDayTotal]));
  const labelStride = series.length <= 7 ? 1 : series.length <= 14 ? 2 : 5;

  return (
    <>
      <div className="analytics-header">
        <div className="section-header">
          <h2>Analytics</h2>
          <p>See what AdShinobi blocked for you</p>
        </div>
        <div className="analytics-header-actions">
          <SegmentedControl<RangeKey>
            label="Analytics time range"
            value={range}
            options={[
              { value: '7d', label: '7D' },
              { value: '14d', label: '14D' },
              { value: '30d', label: '30D' },
              { value: 'all', label: 'All' },
            ]}
            onChange={(next) => {
              setRange(next);
              setHoveredIdx(null);
            }}
          />
          <button
            type="button"
            className="cf-btn cf-btn-danger"
            data-testid="analytics-reset-btn"
            onClick={() => {
              void (async () => {
                await browser.runtime.sendMessage({ type: 'RESET_STATS' });
                onStatsReset();
              })();
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="analytics-kpi-grid" data-testid="analytics-kpi-grid">
        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">Total Blocked</span>
          <div className="analytics-kpi-row">
            <span className="analytics-kpi-value" data-testid="analytics-total">
              {totalBlocked.toLocaleString()}
            </span>
            <span className="analytics-kpi-sub">
              {range === 'all' ? 'Lifetime' : `Last ${seriesDays}d`}
            </span>
          </div>
        </div>

        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">Ads</span>
          <div className="analytics-kpi-row">
            <span className="analytics-kpi-value">{adsCount.toLocaleString()}</span>
            <span className="analytics-kpi-pct analytics-pct-accent">
              {formatPercent(adsCount, totalBlocked)}
            </span>
          </div>
        </div>

        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">Popups</span>
          <div className="analytics-kpi-row">
            <span className="analytics-kpi-value">{popupsCount.toLocaleString()}</span>
            <span className="analytics-kpi-pct">{formatPercent(popupsCount, totalBlocked)}</span>
          </div>
        </div>

        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">AI &amp; Feed Clutter</span>
          <div className="analytics-kpi-row">
            <span className="analytics-kpi-value">{(aiCount + feedsCount).toLocaleString()}</span>
            <span className="analytics-kpi-pct">
              {formatPercent(aiCount + feedsCount, totalBlocked)}
            </span>
          </div>
        </div>
      </div>

      {/* Daily Activity Bar Chart */}
      <section className="options-card" data-testid="analytics-daily-chart">
        <div className="card-title-row">
          <h3>Daily Activity ({seriesDays} Days)</h3>
          {focusedPoint ? (
            <span className="analytics-chart-readout">
              <strong>{focusedPoint.fullLabel}:</strong>{' '}
              <span className="mono">{focusedPoint.total}</span> blocked
              {focusedPoint.total > 0 ? (
                <span className="analytics-readout-detail">
                  {' '}
                  ({focusedPoint.counts.ads} ads, {focusedPoint.counts.redirects} popups,{' '}
                  {focusedPoint.counts.aiSlop + focusedPoint.counts.aiOverview} AI)
                </span>
              ) : null}
            </span>
          ) : null}
        </div>

        <div className="analytics-chart-wrap">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="analytics-bar-svg"
            role="img"
            aria-label={`Daily blocked items chart for the last ${seriesDays} days`}
          >
            {yTicks.map((tick) => {
              const y = padT + plotH - (tick / maxDayTotal) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={y}
                    y2={y}
                    className="analytics-grid-line"
                  />
                  <text x={padL - 8} y={y + 4} textAnchor="end" className="analytics-axis-label">
                    {tick}
                  </text>
                </g>
              );
            })}

            {series.map((point, idx) => {
              const xCenter = padL + idx * stepX + stepX / 2;
              const barH = point.total > 0 ? Math.max(4, (point.total / maxDayTotal) * plotH) : 2;
              const y = padT + plotH - barH;
              const isHighlighted =
                hoveredIdx !== null ? hoveredIdx === idx : idx === series.length - 1;
              const showLabel = idx % labelStride === 0 || idx === series.length - 1;

              return (
                <g
                  key={point.dayKey}
                  className="analytics-bar-group"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <rect
                    x={padL + idx * stepX}
                    y={padT}
                    width={stepX}
                    height={plotH}
                    fill="transparent"
                  />
                  <rect
                    x={xCenter - barW / 2}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={Math.min(4, barW / 2)}
                    className={
                      point.total === 0
                        ? 'analytics-bar-empty'
                        : isHighlighted
                          ? 'analytics-bar-active'
                          : 'analytics-bar'
                    }
                  />
                  {showLabel ? (
                    <text
                      x={xCenter}
                      y={chartH - 6}
                      textAnchor="middle"
                      className="analytics-axis-label"
                    >
                      {point.shortLabel}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Category Share Donut + Top Sites */}
      <div className="grid-2">
        <section className="options-card">
          <div className="card-title-row">
            <h3>What Was Blocked</h3>
          </div>
          <div className="analytics-donut-layout">
            <div className="analytics-donut-wrap">
              <svg viewBox="0 0 120 120" className="analytics-donut-svg" aria-hidden="true">
                <circle
                  cx="60"
                  cy="60"
                  r={donutRadius}
                  fill="none"
                  stroke="var(--bg-elevated)"
                  strokeWidth="12"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.id}
                    cx="60"
                    cy="60"
                    r={donutRadius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    transform="rotate(-90 60 60)"
                  />
                ))}
              </svg>
              <div className="analytics-donut-center">
                <span className="analytics-donut-total">{totalBlocked.toLocaleString()}</span>
                <span className="analytics-donut-caption">blocked</span>
              </div>
            </div>

            <div className="analytics-legend-list">
              {breakdown.map((item) => (
                <div key={item.id} className="analytics-legend-row">
                  <div className="analytics-legend-left">
                    <span
                      className="analytics-legend-swatch"
                      style={{ background: item.color }}
                      aria-hidden="true"
                    />
                    <span className="analytics-legend-label">{item.label}</span>
                  </div>
                  <div className="analytics-legend-right">
                    <span className="analytics-legend-val">{item.value.toLocaleString()}</span>
                    <span className="analytics-legend-pct">
                      {formatPercent(item.value, totalBlocked)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="options-card">
          <div className="card-title-row">
            <h3>Top Websites</h3>
          </div>
          {topSites.length > 0 ? (
            <div className="analytics-sites-list">
              {topSites.map((site) => (
                <div key={site.host} className="analytics-site-item">
                  <div className="analytics-site-top">
                    <span className="analytics-site-host">{site.host}</span>
                    <span className="analytics-site-meta">
                      <span className="mono">{site.count.toLocaleString()}</span>
                      <span className="analytics-legend-pct">{site.sharePct}</span>
                    </span>
                  </div>
                  <div className="analytics-site-track">
                    <div
                      className="analytics-site-fill"
                      style={{ width: `${site.barPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="analytics-empty-note">
              Browse normally to see which sites generate the most blocked ads and popups.
            </p>
          )}
        </section>
      </div>

      {/* Private / Incognito Stats Privacy Toggle (OFF by default) */}
      <section className="options-card" data-testid="incognito-stats-card">
        <ToggleSwitch
          label="Track Incognito / Private window stats"
          description="Off by default. Ads and popups are still blocked in Private windows without counting or saving any stats."
          checked={settings.trackIncognitoStats}
          testId="toggle-incognito-stats"
          onChange={(v) =>
            onPersist(
              { ...settings, trackIncognitoStats: v },
              v ? 'Incognito stats tracking enabled' : 'Incognito stats tracking disabled',
            )
          }
        />
      </section>
    </>
  );
}
