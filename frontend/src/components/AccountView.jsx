import React, { useState, useEffect } from 'react';
import { authFetch, errorMessage } from '../api';
import PasswordInput from './PasswordInput';

const NAVY = '#0A2A5E';
const RED = '#B3261E';
const inputClass =
  'w-full px-4 rounded-lg border border-[#0A2A5E]/20 bg-white text-[#0A2A5E] focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]';

export default function AccountView({ user, onDeactivated, setCurrentView }) {
  // Change password
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw]         = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy]       = useState(false);
  const [pwError, setPwError]     = useState(null);
  const [pwSuccess, setPwSuccess] = useState(null);

  // Deactivate
  const [showDialog, setShowDialog]   = useState(false);
  const [deactPw, setDeactPw]         = useState('');
  const [understood, setUnderstood]   = useState(false);
  const [deactBusy, setDeactBusy]     = useState(false);
  const [deactError, setDeactError]   = useState(null);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (newPw !== confirmPw) {
      setPwError('The new passwords do not match.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await authFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_password: currentPw, new_password: newPw }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not change the password.'));
      const data = await res.json();
      setPwSuccess(data.message);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setPwError(err.message || 'Cannot reach the server.');
    } finally {
      setPwBusy(false);
    }
  };

  const openDialog = () => {
    setDeactPw('');
    setUnderstood(false);
    setDeactError(null);
    setShowDialog(true);
  };

  useEffect(() => {
    if (!showDialog) return;
    const onKey = (e) => { if (e.key === 'Escape' && !deactBusy) setShowDialog(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDialog, deactBusy]);

  const canDeactivate = understood && deactPw.length > 0 && !deactBusy;

  const handleDeactivate = async () => {
    if (!canDeactivate) return;
    setDeactBusy(true);
    setDeactError(null);
    try {
      const res = await authFetch('/api/auth/deactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deactPw }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not deactivate the account.'));
      onDeactivated();   // logged out, back to the public homepage
    } catch (err) {
      setDeactError(err.message || 'Cannot reach the server.');
      setDeactBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-12" style={{ color: NAVY }}>
      <header className="mb-6">
        <h1>Account Settings</h1>
        <p style={{ color: '#5a6a8a', marginTop: '0.25rem' }}>Manage your password and your account.</p>
      </header>

      {/* Profile */}
      <section className="rounded-xl p-6 mb-6 flex items-center gap-4" style={{ backgroundColor: '#E8EEF7' }}>
        <span className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-white text-lg shrink-0"
              style={{ backgroundColor: NAVY }}>
          {(user?.full_name || '?').trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="font-bold truncate" style={{ fontSize: '18px' }}>{user?.full_name}</p>
          <p className="truncate" style={{ color: '#5a6a8a', fontSize: '15px' }}>{user?.email}</p>
        </div>
      </section>

      {/* Change password */}
      <section className="rounded-xl p-6 mb-6 border border-[#0A2A5E]/15">
        <h2 className="mb-1" style={{ fontSize: '20px' }}>Change password</h2>
        <p className="mb-4" style={{ color: '#5a6a8a', fontSize: '14px' }}>
          After changing it, you stay logged in here and are logged out on any other device.
        </p>

        {pwSuccess && (
          <div role="status" className="rounded-lg p-3 mb-4 text-sm font-semibold"
               style={{ backgroundColor: '#E6F4EC', color: '#1B6E3C', border: '1px solid #1B6E3C' }}>
            {pwSuccess}
          </div>
        )}
        {pwError && (
          <div role="alert" className="rounded-lg p-3 mb-4 text-sm font-semibold"
               style={{ backgroundColor: '#FCEAEA', color: RED, border: `1px solid ${RED}` }}>
            {pwError}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="flex flex-col gap-4 max-w-md">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Current password
            <PasswordInput className={inputClass} minLength={1} autoComplete="current-password"
                           value={currentPw} onChange={e => setCurrentPw(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            New password (at least 6 characters)
            <PasswordInput className={inputClass} autoComplete="new-password"
                           value={newPw} onChange={e => setNewPw(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Confirm new password
            <PasswordInput className={inputClass} autoComplete="new-password"
                           value={confirmPw} onChange={e => setConfirmPw(e.target.value)} />
          </label>
          <button type="submit" disabled={pwBusy}
                  className="self-start px-6 rounded-lg font-bold text-white disabled:opacity-60"
                  style={{ backgroundColor: NAVY }}>
            {pwBusy ? 'Saving…' : 'Change password'}
          </button>
        </form>
      </section>

      {/* Deactivate */}
      <section className="rounded-xl p-6" style={{ border: `2px solid ${RED}`, backgroundColor: '#FFF7F6' }}>
        <h2 className="mb-2" style={{ fontSize: '20px', color: RED }}>Deactivate account</h2>
        <p className="mb-2">
          Deactivating locks your account and logs you out everywhere. <strong>Your documents are kept</strong>, but no
          one can open them while the account is deactivated.
        </p>
        <p className="mb-4" style={{ fontSize: '14px', color: '#5a6a8a' }}>
          To come back, log in with your email and password and choose <strong>Reactivate my account</strong>.
          Want to remove your data for good instead? Use{' '}
          <button type="button" onClick={() => setCurrentView('privacy')} className="underline font-semibold" style={{ minHeight: 0 }}>
            Delete everything
          </button>{' '}
          on the Privacy &amp; Data page.
        </p>
        <button onClick={openDialog} className="px-5 rounded-lg font-bold text-white hover:opacity-90" style={{ backgroundColor: RED }}>
          Deactivate account…
        </button>
      </section>

      {/* Critical confirmation dialog */}
      {showDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
             onClick={() => !deactBusy && setShowDialog(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="deact-title" aria-describedby="deact-desc"
               className="w-full max-w-lg bg-white rounded-2xl overflow-hidden shadow-2xl"
               onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 flex items-center gap-3 text-white" style={{ backgroundColor: RED }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <h2 id="deact-title" className="text-white" style={{ fontSize: '20px' }}>Deactivate your account?</h2>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <div id="deact-desc" className="rounded-lg p-4" style={{ backgroundColor: '#FCEAEA', color: RED }}>
                <p className="font-bold mb-2">What happens:</p>
                <ul className="list-disc pl-5 space-y-1" style={{ fontSize: '15px' }}>
                  <li>You are logged out right away, on every device</li>
                  <li>Your account <strong>{user?.email}</strong> is locked until you reactivate it</li>
                  <li>Your documents are <strong>kept</strong>, but nobody can open them while deactivated</li>
                  <li>To come back: log in and choose <strong>Reactivate my account</strong></li>
                </ul>
              </div>

              <label className="flex flex-col gap-1 text-sm font-semibold">
                Enter your password to confirm
                <PasswordInput className={inputClass} minLength={1} autoComplete="current-password"
                               value={deactPw} onChange={e => setDeactPw(e.target.value)} />
              </label>

              <label className="flex items-start gap-3 cursor-pointer" style={{ fontSize: '15px' }}>
                <input type="checkbox" checked={understood} onChange={e => setUnderstood(e.target.checked)}
                       className="mt-1 w-5 h-5 shrink-0" style={{ minHeight: '20px', accentColor: RED }} />
                <span>I understand that I will be logged out and my account will be locked until I reactivate it.</span>
              </label>

              {deactError && (
                <div role="alert" className="rounded-lg p-3 text-sm"
                     style={{ backgroundColor: '#FCEAEA', color: RED, border: `1px solid ${RED}` }}>
                  {deactError}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                <button onClick={() => setShowDialog(false)} disabled={deactBusy}
                        className="flex-1 rounded-lg font-bold border-2 border-[#0A2A5E] text-[#0A2A5E] bg-white hover:bg-[#E8EEF7]">
                  Cancel, keep my account
                </button>
                <button onClick={handleDeactivate} disabled={!canDeactivate}
                        className="flex-1 rounded-lg font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{ backgroundColor: RED }}>
                  {deactBusy ? 'Deactivating…' : 'Deactivate account'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
