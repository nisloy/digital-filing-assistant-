import React, { useState, useEffect, useCallback } from 'react';
import { authFetch, errorMessage, humanSize } from '../api';
import { HBarChart, ColumnChart } from './AdminCharts';
import AdminReports from './AdminReports';

const NAVY = '#0A2A5E';
const MUTED = '#5a6a8a';

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

function StatTile({ value, label, tone }) {
  const alert = tone === 'alert' && value > 0;
  return (
    <div className="rounded-xl p-4 flex flex-col justify-between min-h-[96px]"
         style={{ backgroundColor: alert ? '#FCEAEA' : '#E8EEF7', border: alert ? '1px solid #B3261E' : '1px solid rgba(10,42,94,0.08)' }}>
      <span className="text-xs font-bold uppercase tracking-wider" style={{ color: alert ? '#B3261E' : MUTED }}>{label}</span>
      <span className="text-3xl font-extrabold tabular-nums" style={{ color: alert ? '#B3261E' : NAVY }}>{value}</span>
    </div>
  );
}

function Card({ title, subtitle, children, className = '' }) {
  return (
    <section className={`rounded-xl p-5 border border-[#0A2A5E]/10 bg-white ${className}`}>
      <h2 style={{ fontSize: '17px', color: NAVY }}>{title}</h2>
      {subtitle && <p className="text-sm mb-4" style={{ color: MUTED }}>{subtitle}</p>}
      {!subtitle && <div className="mb-3" />}
      {children}
    </section>
  );
}

export default function AdminView() {
  const [tab, setTab] = useState('overview'); // overview | users | reports
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const loadStats = useCallback(async (from = dateFrom, to = dateTo) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (from) params.append('date_from', from);
      if (to) params.append('date_to', to);
      const res = await authFetch(`/api/admin/stats${params.toString() ? `?${params}` : ''}`);
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load statistics.'));
      setStats(await res.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadStats('', ''); }, []);

  const o = stats?.overview;
  const users = (stats?.users || []).filter(u => {
    const q = userSearch.trim().toLowerCase();
    return !q || u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });
  const periodActive = dateFrom || dateTo;

  return (
    <div className="max-w-6xl mx-auto pb-12" style={{ color: NAVY }}>
      <header className="mb-5 flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1>Admin Panel</h1>
          <p style={{ color: MUTED, marginTop: '0.25rem' }}>System statistics, user accounts and PDF reports.</p>
        </div>
        <div className="flex rounded-lg p-1 bg-[#E8EEF7] self-start" role="tablist" aria-label="Admin sections">
          {[['overview', 'Overview'], ['users', 'Users'], ['reports', 'Reports']].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                    className={`px-5 rounded-md font-bold text-sm transition-all ${tab === id ? 'bg-white shadow text-[#0A2A5E]' : 'text-[#5a6a8a] hover:text-[#0A2A5E]'}`}
                    style={{ minHeight: '38px' }}>
              {label}
            </button>
          ))}
        </div>
      </header>

      {tab !== 'reports' && (
        <div className="flex flex-wrap items-end gap-3 mb-6 p-3 rounded-xl" style={{ backgroundColor: '#F5F8FC' }}>
          <label className="flex flex-col text-xs font-bold uppercase tracking-wider" style={{ color: MUTED }}>
            From
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                   className="mt-1 px-3 rounded-lg border-2 border-[#E8EEF7] bg-white text-sm normal-case font-normal" style={{ color: NAVY }} />
          </label>
          <label className="flex flex-col text-xs font-bold uppercase tracking-wider" style={{ color: MUTED }}>
            To
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                   className="mt-1 px-3 rounded-lg border-2 border-[#E8EEF7] bg-white text-sm normal-case font-normal" style={{ color: NAVY }} />
          </label>
          <button onClick={() => loadStats()} className="px-4 rounded-lg font-bold text-white text-sm" style={{ backgroundColor: NAVY }}>
            Apply
          </button>
          {periodActive && (
            <button onClick={() => { setDateFrom(''); setDateTo(''); loadStats('', ''); }}
                    className="px-3 rounded-lg font-bold text-sm hover:underline" style={{ color: NAVY }}>
              Show all time
            </button>
          )}
          <span className="text-xs ml-auto" style={{ color: MUTED }}>
            The period filters documents and new users. User accounts are always all listed.
          </span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg p-3 mb-4 text-sm font-semibold" style={{ backgroundColor: '#FCEAEA', color: '#B3261E', border: '1px solid #B3261E' }}>
          {error}
        </div>
      )}

      {tab === 'overview' && (
        loading && !stats ? <p style={{ color: MUTED }}>Loading statistics…</p> : stats && (
          <div className={`flex flex-col gap-6 transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatTile value={o.users_total} label="Total users" />
              <StatTile value={o.users_active} label="Active users" />
              <StatTile value={o.new_users} label={`New users ${o.new_users_label}`} />
              <StatTile value={o.users_deactivated} label="Deactivated" />
              <StatTile value={o.documents_total} label="Documents" />
              <StatTile value={o.documents_archived} label="Archived" />
              <StatTile value={o.expired} label="Expired" tone="alert" />
              <StatTile value={o.expiring_soon} label="Expiring ≤ 30 days" tone="alert" />
              <StatTile value={o.ai_processed} label="Read by AI" />
              <StatTile value={o.manual} label="Filed without AI" />
              <StatTile value={humanSize(o.storage_bytes)} label="Storage used" />
              <StatTile value={o.reports_total} label="Reports generated" />
            </div>

            <Card title="Upload activity"
                  subtitle={`${stats.timeline.points.reduce((s, p) => s + p.count, 0)} uploads from ${fmtDate(stats.timeline.start)} to ${fmtDate(stats.timeline.end)}, per ${stats.timeline.unit}. Hover a column for details.`}>
              <ColumnChart points={stats.timeline.points} unit={stats.timeline.unit} />
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card title="Documents by category" subtitle="Which kinds of documents users upload.">
                <HBarChart items={stats.categories} emptyText="No documents in this period." />
              </Card>
              <Card title="Expiry status" subtitle="Expired and soon-to-expire documents need renewing.">
                <HBarChart items={stats.expiry} emptyText="No documents in this period." />
              </Card>
              <Card title="File types" subtitle="Formats of uploaded files.">
                <HBarChart items={stats.file_types} emptyText="No documents in this period." />
              </Card>
              <Card title="Most active users" subtitle="Accounts with the most documents.">
                <HBarChart
                  items={[...stats.users].filter(u => u.documents).sort((a, b) => b.documents - a.documents).slice(0, 8)
                    .map(u => ({ label: u.full_name, count: u.documents }))}
                  emptyText="No uploads in this period." />
              </Card>
            </div>
          </div>
        )
      )}

      {tab === 'users' && stats && (
        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="text-sm" style={{ color: MUTED }}>
              {stats.users.length} account{stats.users.length === 1 ? '' : 's'} · document counts {periodActive ? 'in the chosen period' : 'all time'}
            </p>
            <input type="search" value={userSearch} onChange={e => setUserSearch(e.target.value)}
                   placeholder="Search name or email…" aria-label="Search users"
                   className="px-3 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none text-sm w-64" style={{ color: NAVY }} />
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#0A2A5E]/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-white" style={{ backgroundColor: NAVY }}>
                  {['Name', 'Email', 'Joined', 'Status', 'Role', 'Documents', 'Storage', 'Last upload'].map(h => (
                    <th key={h} className="px-3 py-2.5 font-bold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u, i) => (
                  <tr key={u.id} style={{ backgroundColor: i % 2 ? '#F5F8FC' : 'white' }}>
                    <td className="px-3 py-2.5 font-semibold">{u.full_name}</td>
                    <td className="px-3 py-2.5">{u.email}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(u.created_at)}</td>
                    <td className="px-3 py-2.5">
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                            style={u.is_active ? { backgroundColor: '#E6F4EC', color: '#1B6E3C' } : { backgroundColor: '#FCEAEA', color: '#B3261E' }}>
                        {u.is_active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">{u.is_admin ? 'Admin' : 'User'}</td>
                    <td className="px-3 py-2.5 tabular-nums">{u.documents}</td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">{humanSize(u.storage_bytes)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(u.last_upload)}</td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={8} className="px-3 py-6 text-center" style={{ color: MUTED }}>No accounts match your search.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reports' && <AdminReports onGenerated={() => loadStats()} />}
    </div>
  );
}
