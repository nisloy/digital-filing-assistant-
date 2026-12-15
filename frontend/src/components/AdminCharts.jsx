import React, { useState } from 'react';

// Single-series charts for the Admin Panel: one navy hue, no legend needed,
// values shown as direct labels (bars) or on hover (columns).
const NAVY = '#0A2A5E';
const MUTED = '#5a6a8a';

export function HBarChart({ items, emptyText = 'No data yet.' }) {
  if (!items || items.length === 0) {
    return <p className="text-sm italic" style={{ color: MUTED }}>{emptyText}</p>;
  }
  const max = Math.max(...items.map(i => i.count), 1);
  const total = items.reduce((s, i) => s + i.count, 0);
  return (
    <ul className="flex flex-col" style={{ gap: '6px' }}>
      {items.map(item => {
        const pct = total ? Math.round((100 * item.count) / total) : 0;
        return (
          <li key={item.label} className="flex items-center gap-3 group"
              title={`${item.label}: ${item.count} (${pct}%)`}>
            <span className="w-40 shrink-0 text-right text-sm leading-tight break-words" style={{ color: NAVY }}>{item.label}</span>
            <div className="flex-1 flex items-center gap-2 min-w-0">
              <div
                className="h-5 transition-opacity group-hover:opacity-80"
                style={{
                  width: item.count ? `${Math.max((item.count / max) * 100, 1.5)}%` : '0',
                  backgroundColor: NAVY,
                  borderRadius: '0 4px 4px 0',
                }}
              />
              <span className="text-sm font-bold tabular-nums" style={{ color: NAVY }}>{item.count}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ColumnChart({ points, unit }) {
  const [hover, setHover] = useState(null);
  if (!points || points.length === 0) return null;
  const max = Math.max(...points.map(p => p.count), 1);
  const ticks = [max, Math.round(max / 2), 0].filter((v, i, a) => a.indexOf(v) === i);
  const step = Math.max(1, Math.ceil(points.length / 8));

  const fmt = (label) => {
    if (unit === 'day') {
      return new Date(label + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    }
    const [y, m] = label.split('-');
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  };

  return (
    <div className="relative">
      <div className="relative flex" style={{ height: '170px' }}>
        {/* y-axis labels */}
        <div className="flex flex-col justify-between text-xs pr-2 tabular-nums" style={{ color: MUTED, width: '28px' }}>
          {ticks.map(t => <span key={t} className="text-right">{t}</span>)}
        </div>
        {/* plot */}
        <div className="relative flex-1 border-b" style={{ borderColor: '#D5DEEB' }}
             onMouseLeave={() => setHover(null)}>
          <div className="absolute inset-x-0 top-0 border-t border-dashed" style={{ borderColor: '#EEF2F8' }} />
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed" style={{ borderColor: '#EEF2F8' }} />
          <div className="absolute inset-0 flex items-end" style={{ gap: '2px' }}>
            {points.map((p, i) => (
              <div key={p.label} className="relative flex-1 h-full flex items-end cursor-default"
                   onMouseEnter={() => setHover(i)}>
                <div className="w-full transition-opacity"
                     style={{
                       height: p.count ? `${(p.count / max) * 100}%` : '0',
                       backgroundColor: NAVY,
                       borderRadius: '4px 4px 0 0',
                       opacity: hover === null || hover === i ? 1 : 0.45,
                     }} />
              </div>
            ))}
          </div>
          {hover !== null && (
            <div className="absolute z-10 -translate-x-1/2 px-2.5 py-1.5 rounded-md text-xs text-white shadow-lg pointer-events-none whitespace-nowrap"
                 style={{
                   backgroundColor: '#13213b',
                   left: `${((hover + 0.5) / points.length) * 100}%`,
                   bottom: `${Math.min((points[hover].count / max) * 100, 80) + 6}%`,
                 }}>
              <strong>{fmt(points[hover].label)}</strong>: {points[hover].count} upload{points[hover].count === 1 ? '' : 's'}
            </div>
          )}
        </div>
      </div>
      {/* x-axis labels */}
      <div className="flex" style={{ marginLeft: '28px', gap: '2px' }}>
        {points.map((p, i) => (
          <span key={p.label} className="flex-1 text-center text-[11px] whitespace-nowrap overflow-visible"
                style={{ color: MUTED }}>
            {i % step === 0 ? fmt(p.label) : ''}
          </span>
        ))}
      </div>
      {/* screen-reader table */}
      <table className="sr-only">
        <caption>Uploads per {unit}</caption>
        <tbody>
          {points.map(p => <tr key={p.label}><th>{fmt(p.label)}</th><td>{p.count}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
