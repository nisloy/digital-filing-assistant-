import React from 'react';

const NAVY = '#0A2A5E';

const features = [
  {
    title: 'Upload & let AI read it',
    text: 'Add PDFs or photos of your documents. If you choose, AI fills in the type, dates and key details for you.',
    icon: (
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
    ),
  },
  {
    title: 'Never miss an expiry',
    text: 'See at a glance which documents have expired or expire in the next 30 days — IDs, passports, insurance.',
    icon: (
      <>
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </>
    ),
  },
  {
    title: 'Ask AI about a document',
    text: 'Ask questions like "When does this expire?" or "What is the total paid?" and get a quick answer.',
    icon: (
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    ),
  },
  {
    title: 'Private to your account',
    text: 'Each account sees only its own documents. Archive what you no longer need, or delete everything at any time.',
    icon: (
      <>
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </>
    ),
  },
];

export default function LandingPage({ onLogin, onSignup }) {
  return (
    <div className="min-h-screen w-full overflow-y-auto"
         style={{ backgroundColor: '#FFFFFF', fontFamily: '"Noto Sans", Arial, sans-serif', color: NAVY }}>
      {/* Top bar */}
      <header className="flex items-center justify-between px-6 md:px-12 py-4 border-b border-[#0A2A5E]/10">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-white"
                style={{ backgroundColor: NAVY }}>FA</span>
          <div>
            <p className="font-bold text-base leading-tight">Filing Assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onLogin}
                  className="px-4 rounded-lg font-bold text-sm hover:bg-[#E8EEF7] transition-colors">
            Log in
          </button>
          <button onClick={onSignup}
                  className="px-4 rounded-lg font-bold text-sm text-white hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: NAVY }}>
            Create account
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="px-6 md:px-12 py-14 md:py-20"
               style={{ background: 'linear-gradient(135deg, #0A2A5E 0%, #123C7E 60%, #1A4E9E 100%)' }}>
        <div className="max-w-3xl">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide text-white mb-5"
                style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
            Digital Filing Assistant
          </span>
          <h1 className="text-white font-extrabold leading-tight mb-4" style={{ fontSize: 'clamp(30px, 5vw, 46px)' }}>
            All your important documents,<br />in one place.
          </h1>
          <p className="text-white/90 text-lg leading-relaxed mb-8 max-w-2xl">
            Keep your transcripts, certificates, ID, receipts and health documents organised, find them
            in seconds, and get warned before anything expires.
          </p>
          <div className="flex flex-wrap gap-3">
            <button onClick={onSignup}
                    className="px-6 rounded-lg font-bold text-base shadow-md hover:shadow-lg transition-all"
                    style={{ backgroundColor: '#FFFFFF', color: NAVY }}>
              Create a free account
            </button>
            <button onClick={onLogin}
                    className="px-6 rounded-lg font-bold text-base text-white hover:bg-white/10 transition-colors"
                    style={{ border: '2px solid rgba(255,255,255,0.5)' }}>
              I already have an account
            </button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-6 md:px-12 py-14">
        <h2 className="mb-2">What you can do</h2>
        <p className="mb-8 opacity-70">Built from feedback from students.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map(f => (
            <div key={f.title} className="rounded-xl p-5" style={{ backgroundColor: '#E8EEF7' }}>
              <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white mb-4"
                   style={{ backgroundColor: NAVY }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                     strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {f.icon}
                </svg>
              </div>
              <h3 className="font-bold text-base mb-1.5">{f.title}</h3>
              <p className="text-sm leading-relaxed opacity-80" style={{ fontSize: '14px' }}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy note */}
      <section className="px-6 md:px-12 pb-14">
        <div className="rounded-xl p-6 border border-[#0A2A5E]/15">
          <h2 className="mb-2" style={{ fontSize: '18px' }}>Your privacy, in plain words</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm" style={{ fontSize: '15px' }}>
            <li>Your files are saved on the computer that runs the Filing Assistant, not in a public cloud folder.</li>
            <li>AI reading and Ask AI are optional. When you use them, that one file is sent to Google Gemini to be read.</li>
            <li>Only you can open your files. Administrators see account details and document counts, categories and dates for reports — never your file names or file contents.</li>
            <li>You can upload without AI, archive documents, or delete everything — including your account — at any time.</li>
          </ul>
        </div>
      </section>

      <footer className="px-6 md:px-12 py-6 border-t border-[#0A2A5E]/10 text-xs opacity-60 text-center">
        © {new Date().getFullYear()} Digital Filing Assistant
      </footer>
    </div>
  );
}
