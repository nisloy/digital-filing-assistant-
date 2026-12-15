import React, { useState, useEffect } from 'react';
import { authFetch, errorMessage, humanSize } from '../api';

const NAVY = '#0A2A5E';
const MUTED = '#5a6a8a';
const RED = '#B3261E';

const PRESETS = [
  { id: 'full', title: 'Full System Report', label: 'Full system report', description: 'Everything, all sections.',
    sections: ['summary', 'users', 'top_users', 'categories', 'file_types', 'timeline', 'expiry', 'ai_usage', 'storage'] },
  { id: 'users', title: 'Users Report', label: 'Users report', description: 'Accounts, activity and storage.',
    sections: ['summary', 'users', 'top_users', 'storage'] },
  { id: 'documents', title: 'Documents Report', label: 'Documents report', description: 'Categories, file types, uploads, AI.',
    sections: ['summary', 'categories', 'file_types', 'timeline', 'ai_usage'] },
  { id: 'expiry', title: 'Expiry & Compliance Report', label: 'Expiry & compliance', description: 'Expired and soon-to-expire documents.',
    sections: ['summary', 'expiry'] },
];

const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtDate = (iso) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : null);

// Download a report PDF using the login token, then save it with the server's file name
async function downloadReport(report) {
  const res = await authFetch(`/api/admin/reports/${report.id}/download`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not download the report.'));
  const blob = await res.blob();
  const match = /filename="?([^"]+)"?/.exec(res.headers.get('Content-Disposition') || '');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = match ? match[1] : `${report.title}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AdminReports({ onGenerated }) {
  const [sections, setSections] = useState([]);          // catalog from the server
  const [selected, setSelected] = useState(PRESETS[0].sections);
  const [preset, setPreset] = useState('full');
  const [title, setTitle] = useState(PRESETS[0].title);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const loadHistory = async () => {
    const res = await authFetch('/api/admin/reports');
    if (res.ok) setHistory(await res.json());
  };

  useEffect(() => {
    authFetch('/api/admin/report-sections').then(r => (r.ok ? r.json() : [])).then(setSections).catch(() => {});
    loadHistory();
  }, []);

  const choosePreset = (p) => {
    setPreset(p.id);
    setSelected(p.sections);
    setTitle(p.title);
  };

  const toggleSection = (id) => {
    setPreset('custom');
    setSelected(prev => (prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]));
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (selected.length === 0) {
      setError('Choose at least one section.');
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'System Report',
          sections: selected,
          date_from: dateFrom || null,
          date_to: dateTo || null,
          notes,
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not generate the report.'));
      const report = await res.json();
      await downloadReport(report);
      setMessage(`"${report.title}" was generated (${humanSize(report.size_bytes)}) and downloaded.`);
      loadHistory();
      if (onGenerated) onGenerated();
    } catch (err) {
      setError(err.message || 'Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (report) => {
    setDownloadingId(report.id);
    setError(null);
    try {
      await downloadReport(report);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (report) => {
    setError(null);
    const res = await authFetch(`/api/admin/reports/${report.id}`, { method: 'DELETE' });
    if (!res.ok) {
      setError(await errorMessage(res, 'Could not delete the report.'));
      return;
    }
    setConfirmDelete(null);
    loadHistory();
  };

  const sectionTitle = (id) => sections.find(s => s.id === id)?.title || id;

  return (
    <div className="flex flex-col gap-6" style={{ color: NAVY }}>
      {/* Builder */}
      <form onSubmit={handleGenerate} className="rounded-xl p-6 border border-[#0A2A5E]/10 bg-white flex flex-col gap-5">
        <div>
          <h2 style={{ fontSize: '19px' }}>Create a report</h2>
          <p className="text-sm" style={{ color: MUTED }}>
            Start from a ready-made report or tick the sections you want. Reports are PDF files with the Filing Assistant
            logo, the report title, the period and page numbers.
          </p>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PRESETS.map(p => (
            <button type="button" key={p.id} onClick={() => choosePreset(p)} aria-pressed={preset === p.id}
                    className="text-left rounded-xl p-4 transition-all"
                    style={{
                      backgroundColor: preset === p.id ? '#FFFFFF' : '#E8EEF7',
                      border: preset === p.id ? `2px solid ${NAVY}` : '2px solid transparent',
                      boxShadow: preset === p.id ? '0 6px 16px -6px rgba(10,42,94,0.25)' : 'none',
                    }}>
              <p className="font-bold" style={{ fontSize: '15px' }}>{p.label}</p>
              <p className="text-xs mt-1" style={{ color: MUTED }}>{p.description}</p>
              <p className="text-xs mt-2 font-semibold">{p.sections.length} section{p.sections.length === 1 ? '' : 's'}</p>
            </button>
          ))}
        </div>

        {/* Custom sections */}
        <fieldset>
          <div className="flex items-center justify-between mb-2">
            <legend className="font-bold" style={{ fontSize: '15px' }}>
              Sections {preset === 'custom' && <span className="text-xs font-semibold px-2 py-0.5 rounded-full ml-1 text-white" style={{ backgroundColor: NAVY }}>Custom</span>}
            </legend>
            <div className="flex gap-3 text-sm font-semibold">
              <button type="button" className="hover:underline" style={{ minHeight: 0 }}
                      onClick={() => { setPreset('custom'); setSelected(sections.map(s => s.id)); }}>Select all</button>
              <button type="button" className="hover:underline" style={{ minHeight: 0 }}
                      onClick={() => { setPreset('custom'); setSelected([]); }}>Clear</button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {sections.map(s => (
              <label key={s.id} className="flex items-start gap-3 rounded-lg p-3 cursor-pointer transition-colors"
                     style={{ backgroundColor: selected.includes(s.id) ? '#E8EEF7' : '#FFFFFF', border: '1px solid rgba(10,42,94,0.12)' }}>
                <input type="checkbox" checked={selected.includes(s.id)} onChange={() => toggleSection(s.id)}
                       className="mt-0.5 w-5 h-5 shrink-0" style={{ minHeight: '20px', accentColor: NAVY }} />
                <span>
                  <span className="block font-semibold text-sm">{s.title}</span>
                  <span className="block text-xs" style={{ color: MUTED }}>{s.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* Title, period, notes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-1">
            Report title
            <input type="text" value={title} maxLength={120} onChange={e => setTitle(e.target.value)} required
                   className="px-3 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none font-normal" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Period from <span className="font-normal text-xs" style={{ color: MUTED }}>(optional)</span>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                   className="px-3 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none font-normal" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Period to <span className="font-normal text-xs" style={{ color: MUTED }}>(optional)</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                   className="px-3 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none font-normal" />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Notes for the summary <span className="font-normal text-xs" style={{ color: MUTED }}>(optional, shown in the Executive summary)</span>
          <textarea value={notes} maxLength={2000} rows={3} onChange={e => setNotes(e.target.value)}
                    className="px-3 py-2 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none font-normal resize-y" />
        </label>

        {error && (
          <div role="alert" className="rounded-lg p-3 text-sm font-semibold" style={{ backgroundColor: '#FCEAEA', color: RED, border: `1px solid ${RED}` }}>
            {error}
          </div>
        )}
        {message && (
          <div role="status" className="rounded-lg p-3 text-sm font-semibold" style={{ backgroundColor: '#E6F4EC', color: '#1B6E3C', border: '1px solid #1B6E3C' }}>
            {message}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy || selected.length === 0}
                  className="inline-flex items-center gap-2 px-6 rounded-lg font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: NAVY }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            {busy ? 'Generating…' : 'Generate & download PDF'}
          </button>
          <span className="text-sm" style={{ color: MUTED }}>
            {selected.length} section{selected.length === 1 ? '' : 's'} selected
          </span>
        </div>
      </form>

      {/* History */}
      <section className="rounded-xl p-6 border border-[#0A2A5E]/10 bg-white">
        <h2 className="mb-1" style={{ fontSize: '19px' }}>Generated reports</h2>
        <p className="text-sm mb-4" style={{ color: MUTED }}>Every report is saved here so you can download it again.</p>
        {history.length === 0 ? (
          <p className="text-sm italic" style={{ color: MUTED }}>No reports yet. Create one above.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {history.map(r => (
              <li key={r.id} className="rounded-lg p-3 flex flex-col md:flex-row md:items-center gap-3" style={{ backgroundColor: '#F5F8FC' }}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 text-white text-xs font-bold" style={{ backgroundColor: RED }}>
                  PDF
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{r.title}</p>
                  <p className="text-xs" style={{ color: MUTED }}>
                    {fmtDateTime(r.created_at)} · by {r.created_by_name || 'unknown'} · {humanSize(r.size_bytes)} ·{' '}
                    {r.date_from || r.date_to ? `${fmtDate(r.date_from) || 'start'} – ${fmtDate(r.date_to) || 'today'}` : 'All time'}
                  </p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: MUTED }} title={r.sections.map(sectionTitle).join(', ')}>
                    {r.sections.map(sectionTitle).join(' · ')}
                  </p>
                </div>
                {confirmDelete === r.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: RED }}>Delete this report?</span>
                    <button onClick={() => handleDelete(r)} className="px-3 rounded-lg font-bold text-white text-sm" style={{ backgroundColor: RED }}>Delete</button>
                    <button onClick={() => setConfirmDelete(null)} className="px-3 rounded-lg font-bold text-sm border border-gray-300 bg-white">Cancel</button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button onClick={() => handleDownload(r)} disabled={downloadingId === r.id}
                            className="px-4 rounded-lg font-bold text-white text-sm disabled:opacity-60" style={{ backgroundColor: NAVY }}>
                      {downloadingId === r.id ? 'Downloading…' : 'Download PDF'}
                    </button>
                    <button onClick={() => setConfirmDelete(r.id)} aria-label={`Delete ${r.title}`}
                            className="px-3 rounded-lg font-bold text-sm border" style={{ color: RED, borderColor: RED }}>
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
