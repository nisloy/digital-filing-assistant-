import React, { useState } from 'react';

import { API_URL } from '../api';
import PasswordInput from './PasswordInput';

const NAVY = '#0A2A5E';

const TITLES = {
  login:    ['Log in', 'Welcome back. Log in to see your documents.'],
  register: ['Create an account', 'Sign up to start organising your documents.'],
  forgot:   ['Forgot your password?', "Enter the email you signed up with. We'll send you a 6-digit code to reset your password."],
  reset:    ['Reset your password', 'Enter the 6-digit code from the email and choose a new password.'],
};

// Shows the email body with the 6-digit code made large and bold
function EmailBody({ text }) {
  return (
    <p className="text-sm leading-relaxed" style={{ whiteSpace: 'pre-wrap' }}>
      {text.split(/(\b\d{6}\b)/).map((part, i) =>
        /^\d{6}$/.test(part)
          ? <strong key={i} className="inline-block px-2 py-0.5 rounded text-lg tracking-[0.2em]"
                    style={{ backgroundColor: '#E8EEF7' }}>{part}</strong>
          : part
      )}
    </p>
  );
}

// "Demo email" card: shown when no email server is set up, in place of a real email
function DemoEmail({ email }) {
  return (
    <div className="mb-5 rounded-xl overflow-hidden border border-[#0A2A5E]/20" style={{ color: NAVY }}>
      <div className="px-4 py-2.5 flex items-center gap-2" style={{ backgroundColor: '#FFF4D6' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
             strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
        <p className="text-xs font-bold uppercase tracking-wide">Demo email</p>
      </div>
      <p className="px-4 pt-2.5 text-xs opacity-75">
        Email sending is not set up yet, so the email we would have sent is shown here instead.
      </p>
      <dl className="px-4 pt-2 text-xs grid grid-cols-[64px_1fr] gap-y-0.5">
        <dt className="font-bold">From</dt><dd>Filing Assistant &lt;no-reply@filing-assistant.local&gt;</dd>
        <dt className="font-bold">To</dt><dd className="break-all">{email.to}</dd>
        <dt className="font-bold">Subject</dt><dd>{email.subject}</dd>
      </dl>
      <div className="m-4 mt-3 p-4 rounded-lg bg-white border border-[#0A2A5E]/10">
        <EmailBody text={email.body} />
      </div>
    </div>
  );
}

export default function AuthPage({ onAuthenticated, initialMode = 'login', onBack }) {
  const [mode, setMode]         = useState(initialMode); // 'login' | 'register' | 'forgot' | 'reset'
  const [fullName, setFullName] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [code, setCode]         = useState('');
  const [error, setError]       = useState('');
  const [notice, setNotice]     = useState(''); // green message, e.g. after a password reset
  const [busy, setBusy]         = useState(false);
  const [deactivated, setDeactivated] = useState(false); // login found a deactivated account
  const [resetInfo, setResetInfo] = useState(null);      // answer from /forgot-password

  const isRegister = mode === 'register';

  const goTo = (next, message = '') => {
    setMode(next);
    setError('');
    setNotice(message);
    setDeactivated(false);
    setPassword('');
    setConfirm('');
    setCode('');
  };

  const switchMode = () => goTo(isRegister ? 'login' : 'register');

  const post = async (path, body) => {
    const res = await fetch(`${API_URL}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  const handleReactivate = async () => {
    setError('');
    setBusy(true);
    try {
      const { res, data } = await post('reactivate', { email, password });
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
    setNotice('');
    setDeactivated(false);

    if (isRegister && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { res, data } = await post(
        isRegister ? 'register' : 'login',
        isRegister ? { full_name: fullName, email, password } : { email, password },
      );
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

  // Step 1 of forgot password: ask for a code
  const requestCode = async (e) => {
    e?.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { res, data } = await post('forgot-password', { email });
      if (!res.ok) {
        setError(typeof data.detail === 'string' ? data.detail : 'Could not send the code. Please try again.');
        return;
      }
      setResetInfo(data);
      setCode('');
      setMode('reset');
    } catch {
      setError('Cannot reach the server. Make sure the backend is running.');
    } finally {
      setBusy(false);
    }
  };

  // Step 2 of forgot password: code + new password
  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const { res, data } = await post('reset-password', { email, code, new_password: password });
      if (!res.ok) {
        setError(typeof data.detail === 'string' ? data.detail : 'Could not reset the password. Please try again.');
        return;
      }
      goTo('login', data.message || 'Your password has been reset. Log in with your new password.');
    } catch {
      setError('Cannot reach the server. Make sure the backend is running.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full px-4 rounded-lg border border-[#0A2A5E]/20 bg-white text-[#0A2A5E] focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]';
  const labelClass = 'flex flex-col gap-1 text-sm font-semibold';
  const primaryButton = 'w-full rounded-lg font-bold text-white transition-opacity disabled:opacity-60 mt-2';
  const [title, subtitle] = TITLES[mode];

  const emailField = (
    <label className={labelClass} style={{ color: NAVY }}>
      Email
      <input className={inputClass} type="email" autoComplete="email" required
             value={email} onChange={e => setEmail(e.target.value)} />
    </label>
  );

  const backToLogin = (
    <p className="mt-6 text-sm text-center" style={{ color: NAVY }}>
      Remembered it?{' '}
      <button type="button" onClick={() => goTo('login')} className="font-bold underline">Back to log in</button>
    </p>
  );

  return (
    <div className="min-h-screen w-full flex items-center justify-center px-4 py-8"
         style={{ backgroundColor: '#E8EEF7', fontFamily: '"Noto Sans", Arial, sans-serif' }}>
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        {onBack && (
          <button type="button" onClick={onBack}
                  className="mb-4 -mt-2 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                  style={{ color: NAVY }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
            Back to home
          </button>
        )}
        <div className="flex items-center gap-3 mb-6">
          <span className="w-11 h-11 rounded-lg flex items-center justify-center font-bold text-white"
                style={{ backgroundColor: NAVY }}>FA</span>
          <div>
            <p className="font-bold text-lg leading-tight" style={{ color: NAVY }}>Filing Assistant</p>
          </div>
        </div>

        <h1 className="mb-1" style={{ color: NAVY }}>{title}</h1>
        <p className="mb-6 text-sm" style={{ color: NAVY, opacity: 0.7 }}>{subtitle}</p>

        {notice && (
          <div role="status" className="mb-4 px-4 py-3 rounded-lg text-sm font-semibold"
               style={{ backgroundColor: '#E6F4EA', color: '#1B6E3C' }}>
            {notice}
          </div>
        )}

        {deactivated && (
          <div role="alert" className="mb-4 px-4 py-3 rounded-lg text-sm"
               style={{ backgroundColor: '#E0F2FE', color: NAVY, border: '1px solid rgba(10,42,94,0.2)' }}>
            <p className="font-bold mb-1">This account is deactivated</p>
            <p className="mb-3">Your documents are still saved. Reactivate the account to log in again.</p>
            <button type="button" onClick={handleReactivate} disabled={busy}
                    className="w-full rounded-lg font-bold text-white disabled:opacity-60"
                    style={{ backgroundColor: NAVY }}>
              {busy ? 'Please wait…' : 'Reactivate my account'}
            </button>
          </div>
        )}

        {mode === 'reset' && resetInfo && (
          <>
            <div role="status" className="mb-4 px-4 py-3 rounded-lg text-sm"
                 style={{ backgroundColor: '#E0F2FE', color: NAVY }}>
              {resetInfo.message}
            </div>
            {resetInfo.demo_email && <DemoEmail email={resetInfo.demo_email} />}
            {resetInfo.demo_mode && !resetInfo.demo_email && (
              <div className="mb-4 px-4 py-3 rounded-lg text-sm"
                   style={{ backgroundColor: '#FFF4D6', color: NAVY }}>
                <span className="font-bold">Demo email mode:</span> no email appeared because no account
                uses {email}. Check the spelling and send a new code.
              </div>
            )}
          </>
        )}

        {error && (
          <div role="alert" className="mb-4 px-4 py-3 rounded-lg text-sm font-semibold"
               style={{ backgroundColor: '#FDECEA', color: '#B3261E' }}>
            {error}
          </div>
        )}

        {mode === 'forgot' && (
          <>
            <form onSubmit={requestCode} className="flex flex-col gap-4">
              {emailField}
              <button type="submit" disabled={busy} className={primaryButton} style={{ backgroundColor: NAVY }}>
                {busy ? 'Please wait…' : 'Send reset code'}
              </button>
            </form>
            {backToLogin}
          </>
        )}

        {mode === 'reset' && (
          <>
            <form onSubmit={handleReset} className="flex flex-col gap-4">
              <label className={labelClass} style={{ color: NAVY }}>
                6-digit code
                <input className={`${inputClass} tracking-[0.3em] font-bold`} type="text" inputMode="numeric"
                       autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required
                       title="Enter the 6 digits from the email"
                       value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
              </label>
              <label className={labelClass} style={{ color: NAVY }}>
                New password
                <PasswordInput className={inputClass} autoComplete="new-password"
                               value={password} onChange={e => setPassword(e.target.value)} />
              </label>
              <label className={labelClass} style={{ color: NAVY }}>
                Confirm new password
                <PasswordInput className={inputClass} autoComplete="new-password"
                               value={confirm} onChange={e => setConfirm(e.target.value)} />
              </label>
              <button type="submit" disabled={busy} className={primaryButton} style={{ backgroundColor: NAVY }}>
                {busy ? 'Please wait…' : 'Reset password'}
              </button>
            </form>
            <p className="mt-6 text-sm text-center" style={{ color: NAVY }}>
              Didn't get a code?{' '}
              <button type="button" onClick={() => requestCode()} disabled={busy} className="font-bold underline">
                Send a new code
              </button>
              <span className="mx-2 opacity-40">|</span>
              <button type="button" onClick={() => goTo('login')} className="font-bold underline">Back to log in</button>
            </p>
          </>
        )}

        {(mode === 'login' || mode === 'register') && (
          <>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {isRegister && (
                <label className={labelClass} style={{ color: NAVY }}>
                  Full name
                  <input className={inputClass} type="text" autoComplete="name" required
                         value={fullName} onChange={e => setFullName(e.target.value)} />
                </label>
              )}

              {emailField}

              <div className="flex flex-col gap-1">
                <label className={labelClass} style={{ color: NAVY }}>
                  Password
                  <PasswordInput className={inputClass}
                                 autoComplete={isRegister ? 'new-password' : 'current-password'}
                                 value={password} onChange={e => setPassword(e.target.value)} />
                </label>
                {!isRegister && (
                  <button type="button" onClick={() => goTo('forgot')}
                          className="self-end text-sm font-semibold underline" style={{ color: NAVY }}>
                    Forgot password?
                  </button>
                )}
              </div>

              {isRegister && (
                <label className={labelClass} style={{ color: NAVY }}>
                  Confirm password
                  <PasswordInput className={inputClass} autoComplete="new-password"
                                 value={confirm} onChange={e => setConfirm(e.target.value)} />
                </label>
              )}

              <button type="submit" disabled={busy} className={primaryButton} style={{ backgroundColor: NAVY }}>
                {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
              </button>
            </form>

            <p className="mt-6 text-sm text-center" style={{ color: NAVY }}>
              {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button type="button" onClick={switchMode} className="font-bold underline">
                {isRegister ? 'Log in' : 'Create one'}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
