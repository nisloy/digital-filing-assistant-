import React, { useState, useEffect } from 'react';
import { authFetch, errorMessage } from '../api';

const RED = '#B3261E';
const NAVY = '#0A2A5E';
const CONFIRM_WORD = 'DELETE';

export default function PrivacyView({ user, documentCount, fetchDocuments, onAccountDeleted }) {
  const [showDialog, setShowDialog] = useState(false);
  const [alsoDeleteAccount, setAlsoDeleteAccount] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [doneMessage, setDoneMessage] = useState(null);

  const openDialog = () => {
    setAlsoDeleteAccount(false);
    setUnderstood(false);
    setTyped('');
    setError(null);
    setDoneMessage(null);
    setShowDialog(true);
  };

  // Close the dialog with Escape (unless deleting is in progress)
  useEffect(() => {
    if (!showDialog) return;
    const onKey = (e) => { if (e.key === 'Escape' && !busy) setShowDialog(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDialog, busy]);

  const canDelete = understood && typed.trim() === CONFIRM_WORD && !busy;

  const handleDeleteEverything = async () => {
    if (!canDelete) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch(alsoDeleteAccount ? '/api/auth/account' : '/api/documents/', { method: 'DELETE' });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not delete. Nothing was changed on your side; please try again.'));
      const data = await res.json();
      if (alsoDeleteAccount) {
        onAccountDeleted();   // back to the public homepage
        return;
      }
      setShowDialog(false);
      setDoneMessage(`Done. ${data.deleted} document${data.deleted === 1 ? '' : 's'} and their files were permanently deleted.`);
      await fetchDocuments();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-12" style={{ color: NAVY }}>
      <header className="mb-6">
        <h1>Privacy &amp; Data</h1>
        <p style={{ color: '#5a6a8a', marginTop: '0.25rem' }}>How your documents are handled, and how to remove them.</p>
      </header>

      {doneMessage && (
        <div role="status" className="rounded-lg p-3 mb-5 font-semibold" style={{ backgroundColor: '#E6F4EC', color: '#1B6E3C', border: '1px solid #1B6E3C' }}>
          {doneMessage}
        </div>
      )}

      {/* Privacy statement */}
      <section className="rounded-xl p-6 mb-6" style={{ backgroundColor: '#E8EEF7' }}>
        <h2 className="mb-3" style={{ fontSize: '20px' }}>Privacy statement</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Where files are kept:</strong> your documents are saved on the computer that runs the Filing Assistant server, in its uploads folder and local database. They are not put in a public cloud folder.</li>
          <li><strong>Who can see them:</strong> only your account can open your files. Other users cannot see, open or change your documents.</li>
          <li><strong>Administrators:</strong> for statistics and reports, administrators can see your name, email and summary information about your documents (how many, their categories, dates and sizes). They never see your file names and cannot open or read your files.</li>
          <li><strong>When AI is used:</strong> AI reading (when you upload with AI switched on) and Ask AI send that one file, and your question, to Google Gemini over the internet to be read. If you upload with AI switched off, the file is not sent anywhere.</li>
          <li><strong>Your control:</strong> you can edit details, archive, delete a single document, or delete everything below at any time.</li>
        </ul>
      </section>

      {/* Danger zone */}
      <section className="rounded-xl p-6" style={{ border: `2px solid ${RED}`, backgroundColor: '#FFF7F6' }}>
        <div className="flex items-center gap-2 mb-2" style={{ color: RED }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
          <h2 style={{ fontSize: '20px', color: RED }}>Delete everything</h2>
        </div>
        <p className="mb-4">
          Permanently delete {documentCount === 1 ? <>your <strong>1</strong> document</> : <>all <strong>{documentCount}</strong> of your documents</>} (including archived ones)
          and their files. You can also choose to delete your account.
        </p>
        <button
          onClick={openDialog}
          className="px-5 rounded-lg font-bold text-white hover:opacity-90"
          style={{ backgroundColor: RED }}>
          Delete everything…
        </button>
      </section>

      {/* Critical confirmation dialog */}
      {showDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => !busy && setShowDialog(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-all-title"
            aria-describedby="delete-all-desc"
            className="w-full max-w-lg bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 flex items-center gap-3 text-white" style={{ backgroundColor: RED }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <h2 id="delete-all-title" className="text-white" style={{ fontSize: '20px' }}>Critical: this cannot be undone</h2>
            </div>

            <div className="p-6 flex flex-col gap-4" style={{ color: NAVY }}>
              <div id="delete-all-desc" className="rounded-lg p-4" style={{ backgroundColor: '#FCEAEA', color: RED }}>
                <p className="font-bold mb-2">This will permanently delete:</p>
                <ul className="list-disc pl-5 space-y-1" style={{ fontSize: '15px' }}>
                  <li>{documentCount === 1 ? 'Your 1 document' : `All ${documentCount} of your documents`}, including archived ones</li>
                  <li>Every uploaded file (PDFs and images) from the server</li>
                  <li>All AI-extracted details, dates and your edits</li>
                  {alsoDeleteAccount && <li>Your account <strong>{user?.email}</strong> — you will be logged out and must sign up again</li>}
                </ul>
                <p className="mt-3 font-semibold" style={{ fontSize: '14px' }}>
                  There is no recycle bin and no backup. Keep your own copies of anything you still need.
                </p>
              </div>

              <label className="flex items-start gap-3 cursor-pointer" style={{ fontSize: '15px' }}>
                <input type="checkbox" checked={alsoDeleteAccount} onChange={e => setAlsoDeleteAccount(e.target.checked)}
                       className="mt-1 w-5 h-5 shrink-0" style={{ minHeight: '20px', accentColor: RED }} />
                <span>Also delete my account</span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer" style={{ fontSize: '15px' }}>
                <input type="checkbox" checked={understood} onChange={e => setUnderstood(e.target.checked)}
                       className="mt-1 w-5 h-5 shrink-0" style={{ minHeight: '20px', accentColor: RED }} />
                <span>I understand that my documents will be <strong>permanently deleted</strong> and cannot be recovered.</span>
              </label>

              <label className="flex flex-col gap-1.5 font-semibold" style={{ fontSize: '15px' }}>
                <span>Type <span className="font-mono px-1.5 rounded" style={{ backgroundColor: '#FCEAEA', color: RED }}>{CONFIRM_WORD}</span> to confirm</span>
                <input
                  type="text"
                  value={typed}
                  onChange={e => setTyped(e.target.value)}
                  autoComplete="off"
                  aria-label={`Type ${CONFIRM_WORD} to confirm`}
                  className="px-3 rounded-lg border-2 outline-none font-mono"
                  style={{ borderColor: typed.trim() === CONFIRM_WORD ? RED : '#E8EEF7' }}
                />
              </label>

              {error && (
                <div role="alert" className="rounded-lg p-3 text-sm" style={{ backgroundColor: '#FCEAEA', color: RED, border: `1px solid ${RED}` }}>
                  {error}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                <button
                  onClick={() => setShowDialog(false)}
                  disabled={busy}
                  className="flex-1 rounded-lg font-bold border-2 border-[#0A2A5E] text-[#0A2A5E] bg-white hover:bg-[#E8EEF7]">
                  Cancel, keep my data
                </button>
                <button
                  onClick={handleDeleteEverything}
                  disabled={!canDelete}
                  className="flex-1 rounded-lg font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ backgroundColor: RED }}>
                  {busy ? 'Deleting…' : alsoDeleteAccount ? 'Delete everything & account' : 'Delete everything'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
