import { useCallback, useEffect, useState } from 'react';
import { getAnalyticsSummary } from '../api/analytics';
import { ApiError } from '../api/client';
import type { AnalyticsSummary } from '../types/analytics';

const EVENT_LABELS: Record<string, string> = {
  PATIENT_CREATED: 'Patient registered',
  PATIENT_UPDATED: 'Patient record updated',
  PATIENT_DELETED: 'Patient record removed',
};

function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
}

function timeAgo(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86400], ['hour', 3600], ['minute', 60],
  ];
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

function changeText(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? 'No change vs last month' : `+${current} vs last month`;
  const percent = Math.round(((current - previous) / previous) * 100);
  return `${percent >= 0 ? '▲' : '▼'} ${Math.abs(percent)}% vs last month`;
}

export function DashboardPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSummary(await getAnalyticsSummary());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load analytics.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (error) {
    return (
      <div className="card state">
        <p>{error}</p>
        <button className="button secondary" onClick={load}>Try again</button>
      </div>
    );
  }
  if (!summary) {
    return <div className="state"><span className="spinner" aria-label="Loading" /></div>;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Anonymised statistics from patient events</p>
        </div>
        <button className="button secondary" onClick={load}>Refresh</button>
      </div>

      <div className="stats">
        <div className="card stat">
          <span className="stat-label">Total patients</span>
          <span className="stat-value">{summary.totalPatients}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">New this month</span>
          <span className="stat-value">{summary.newThisMonth}</span>
          <span className="muted small">{changeText(summary.newThisMonth, summary.newLastMonth)}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Average age</span>
          <span className="stat-value">{summary.averageAge ?? '—'}</span>
        </div>
      </div>

      <div className="card panel">
        <h2>Registrations per month</h2>
        <RegistrationsChart data={summary.registrationsPerMonth} />
      </div>

      <div className="dashboard-grid">
        <div className="card panel">
          <h2>Age groups</h2>
          <AgeGroups data={summary.ageGroups} />
        </div>
        <div className="card panel">
          <h2>Recent activity</h2>
          {summary.recentActivity.length === 0 ? (
            <p className="muted">No activity yet.</p>
          ) : (
            <ul className="activity">
              {summary.recentActivity.map((event, i) => (
                <li key={i}>
                  <span className={`dot ${event.eventType.toLowerCase()}`} />
                  <span>{EVENT_LABELS[event.eventType] ?? event.eventType}</span>
                  <span className="muted small">{timeAgo(event.occurredAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

// Column chart drawn with SVG (no chart library needed)
function RegistrationsChart({ data }: { data: AnalyticsSummary['registrationsPerMonth'] }) {
  const width = 600, height = 220, top = 20, bottom = 28;
  const max = Math.max(1, ...data.map((d) => d.count));
  const slot = width / data.length;
  const barWidth = slot * 0.6;

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img"
         aria-label="Patient registrations per month for the last 12 months">
      <line x1="0" x2={width} y1={height - bottom} y2={height - bottom} className="axis" />
      {data.map((d, i) => {
        const barHeight = (d.count / max) * (height - top - bottom);
        const x = i * slot + (slot - barWidth) / 2;
        const y = height - bottom - barHeight;
        return (
          <g key={d.month}>
            <title>{`${monthLabel(d.month)} ${d.month.slice(0, 4)}: ${d.count}`}</title>
            <rect x={x} y={y} width={barWidth} height={barHeight} rx="4" className="bar" />
            {d.count > 0 && <text x={x + barWidth / 2} y={y - 6} className="bar-value">{d.count}</text>}
            <text x={x + barWidth / 2} y={height - 8} className="bar-label">{monthLabel(d.month)}</text>
          </g>
        );
      })}
    </svg>
  );
}

function AgeGroups({ data }: { data: AnalyticsSummary['ageGroups'] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <ul className="age-groups">
      {data.map((d) => (
        <li key={d.ageGroup}>
          <span className="age-label">{d.ageGroup}</span>
          <span className="age-track"><span className="age-fill" style={{ width: `${(d.count / max) * 100}%` }} /></span>
          <span className="age-count">{d.count}</span>
        </li>
      ))}
    </ul>
  );
}
