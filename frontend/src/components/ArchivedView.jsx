import React, { useState } from 'react';
import DocumentModal from './DocumentModal';
import { authFetch, errorMessage } from '../api';

export default function ArchivedView({ documents, loading, fetchDocuments }) {
  const [previewDoc, setPreviewDoc] = useState(null);
  const [restoringId, setRestoringId] = useState(null);
  const [error, setError] = useState(null);

  const handleRestore = async (doc) => {
    setRestoringId(doc.id);
    setError(null);
    try {
      const res = await authFetch(`/api/documents/${doc.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_archived: false }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not restore the document.'));
      await fetchDocuments();
    } catch (err) {
      setError(err.message);
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto pb-12">
      <header className="mb-6">
        <h1 style={{ color: '#0A2A5E' }}>Archived Documents</h1>
        <p style={{ color: '#5a6a8a', marginTop: '0.25rem' }}>
          Archived documents are hidden from Home, Dashboard and Action Required, but nothing is deleted.
          Restore one to bring it back.
        </p>
      </header>

      {error && (
        <div role="alert" className="rounded-lg p-3 mb-4 text-sm bg-[#FCEAEA] text-[#B3261E] border border-[#B3261E]">
          {error}
        </div>
      )}

      {loading ? (
        <p style={{ color: '#5a6a8a' }}>Loading…</p>
      ) : documents.length === 0 ? (
        <div className="rounded-xl p-10 text-center" style={{ backgroundColor: '#E8EEF7' }}>
          <p className="font-bold text-[#0A2A5E]" style={{ fontSize: '18px' }}>No archived documents</p>
          <p className="text-[#5a6a8a] mt-1">Open any document and choose <strong>Archive</strong> to move it here.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {documents.map(doc => (
            <li key={doc.id}
                className="rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3"
                style={{ backgroundColor: '#E8EEF7', border: '1px solid rgba(10,42,94,0.1)' }}>
              <button
                onClick={() => setPreviewDoc(doc)}
                className="flex-1 text-left min-w-0"
                aria-label={`Open ${doc.filename}`}>
                <p className="font-bold text-[#0A2A5E] truncate">{doc.filename}</p>
                <p className="text-[#5a6a8a]" style={{ fontSize: '14px' }}>
                  {doc.category || 'Uncategorized'} · Added {new Date(doc.created_at).toLocaleDateString('en-GB')}
                  {doc.expiration_date && ` · Expires ${new Date(doc.expiration_date).toLocaleDateString('en-GB')}`}
                </p>
              </button>
              <button
                onClick={() => handleRestore(doc)}
                disabled={restoringId === doc.id}
                className="inline-flex items-center justify-center gap-2 px-4 rounded-lg font-bold text-white text-sm hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: '#0A2A5E' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="1 4 1 10 7 10"></polyline>
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                </svg>
                {restoringId === doc.id ? 'Restoring…' : 'Restore'}
              </button>
            </li>
          ))}
        </ul>
      )}

      {previewDoc && (
        <DocumentModal
          document={previewDoc}
          onClose={() => setPreviewDoc(null)}
          onDocumentUpdated={(updated) => { setPreviewDoc(updated); fetchDocuments(); }}
          onDocumentDeleted={() => { setPreviewDoc(null); fetchDocuments(); }}
        />
      )}
    </div>
  );
}
