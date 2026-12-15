import React, { useState } from 'react';

import { API_URL } from '../api';
import PasswordInput from './PasswordInput';

export default function AuthPage({ onAuthenticated, initialMode = 'login', onBack }) {
  const [mode, setMode]         = useState(initialMode); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [error, setError]       = useState('');
  const [busy, setBusy]         = useState(false);
  const [deactivated, setDeactivated] = useState(false); // login found a deactivated account

  const isRegister = mode === 'register';

  const switchMode = () => {
    setMode(isRegister ? 'login' : 'register');
    setError('');
    setDeactivated(false);
    setPassword('');
    setConfirm('');
  };

  const handleReactivate = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/reactivate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.detail === 'string' ? data.detail : 'Could not reactivate the account.');
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Cannot reach the server. Make sure the backend is running.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setDeactivated(false);

    if (isRegister && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const body = isRegister
        ? { full_name: fullName, email, password }
        : { email, password };
      const res = await fetch(`${API_URL}/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.detail?.code === 'ACCOUNT_DEACTIVATED') {
        setDeactivated(true);
        return;
      }
      if (!res.ok) {
        setError(typeof data.detail === 'string' ? data.detail : 'Something went wrong. Please try again.');
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Cannot reach the server. Make sure the backend is running.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full px-4 rounded-lg border border-[#0A2A5E]/20 bg-white text-[#0A2A5E] focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]';

  return (
    <div className="min-h-screen w-screen flex items-center justify-center px-4"
         style={{ backgroundColor: '#E8EEF7', fontFamily: '"Noto Sans", Arial, sans-serif' }}>
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        {onBack && (
          <button type="button" onClick={onBack}
                  className="mb-4 -mt-2 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                  style={{ color: '#0A2A5E' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
            Back to home
          </button>
        )}
        <div className="flex items-center gap-3 mb-6">
          <span className="w-11 h-11 rounded-lg flex items-center justify-center font-bold text-white"
                style={{ backgroundColor: '#0A2A5E' }}>FA</span>
          <div>
            <p className="font-bold text-lg leading-tight" style={{ color: '#0A2A5E' }}>Filing Assistant</p>
          </div>
        </div>

        <h1 className="mb-1" style={{ color: '#0A2A5E' }}>
          {isRegister ? 'Create an account' : 'Log in'}
        </h1>
        <p className="mb-6 text-sm" style={{ color: '#0A2A5E', opacity: 0.7 }}>
          {isRegister ? 'Sign up to start organising your documents.' : 'Welcome back. Log in to see your documents.'}
        </p>

        {deactivated && (
          <div role="alert" className="mb-4 px-4 py-3 rounded-lg text-sm"
               style={{ backgroundColor: '#E0F2FE', color: '#0A2A5E', border: '1px solid rgba(10,42,94,0.2)' }}>
            <p className="font-bold mb-1">This account is deactivated</p>
            <p className="mb-3">Your documents are still saved. Reactivate the account to log in again.</p>
            <button type="button" onClick={handleReactivate} disabled={busy}
                    className="w-full rounded-lg font-bold text-white disabled:opacity-60"
                    style={{ backgroundColor: '#0A2A5E' }}>
              {busy ? 'Please wait…' : 'Reactivate my account'}
            </button>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 px-4 py-3 rounded-lg text-sm font-semibold"
               style={{ backgroundColor: '#FDECEA', color: '#B3261E' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {isRegister && (
            <label className="flex flex-col gap-1 text-sm font-semibold" style={{ color: '#0A2A5E' }}>
              Full name
              <input className={inputClass} type="text" autoComplete="name" required
                     value={fullName} onChange={e => setFullName(e.target.value)} />
            </label>
          )}

          <label className="flex flex-col gap-1 text-sm font-semibold" style={{ color: '#0A2A5E' }}>
            Email
            <input className={inputClass} type="email" autoComplete="email" required
                   value={email} onChange={e => setEmail(e.target.value)} />
          </label>

          <label className="flex flex-col gap-1 text-sm font-semibold" style={{ color: '#0A2A5E' }}>
            Password
            <PasswordInput className={inputClass}
                           autoComplete={isRegister ? 'new-password' : 'current-password'}
                           value={password} onChange={e => setPassword(e.target.value)} />
          </label>

          {isRegister && (
            <label className="flex flex-col gap-1 text-sm font-semibold" style={{ color: '#0A2A5E' }}>
              Confirm password
              <PasswordInput className={inputClass} autoComplete="new-password"
                             value={confirm} onChange={e => setConfirm(e.target.value)} />
            </label>
          )}

          <button type="submit" disabled={busy}
                  className="w-full rounded-lg font-bold text-white transition-opacity disabled:opacity-60 mt-2"
                  style={{ backgroundColor: '#0A2A5E' }}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p className="mt-6 text-sm text-center" style={{ color: '#0A2A5E' }}>
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button type="button" onClick={switchMode} className="font-bold underline">
            {isRegister ? 'Log in' : 'Create one'}
          </button>
        </p>
      </div>
    </div>
  );
}
