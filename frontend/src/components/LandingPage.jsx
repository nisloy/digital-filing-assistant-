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

// Illustration for the right side of the hero: a file folder holding documents.
function HeroIllustration() {
  const line = (x, y, w) => <rect x={x} y={y} width={w} height="7" rx="3.5" fill="#C9D4E5" />;
  return (
    <svg viewBox="0 0 440 360" className="w-full h-auto" role="img"
         aria-label="A file folder holding a certificate, an ID card and a receipt">
      <defs>
        <filter id="heroShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#020C1E" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* Folder back */}
      <path d="M82 78 h92 a12 12 0 0 1 9 4 l16 18 h160 a14 14 0 0 1 14 14 v190 a14 14 0 0 1 -14 14 H82 a14 14 0 0 1 -14 -14 V92 a14 14 0 0 1 14 -14 z"
            fill="#E0A93B" filter="url(#heroShadow)" />

      {/* Certificate (back sheet) */}
      <g transform="rotate(-9 190 170)">
        <rect x="104" y="58" width="170" height="210" rx="8" fill="#FFFFFF" />
        <rect x="104" y="58" width="170" height="210" rx="8" fill="none" stroke="#E8EEF7" strokeWidth="2" />
        <rect x="132" y="80" width="114" height="10" rx="5" fill="#0A2A5E" />
        {line(124, 104, 130)}{line(124, 118, 110)}{line(124, 132, 122)}
        <circle cx="232" cy="236" r="15" fill="#F5C35B" />
        <path d="M225 248 l-5 16 l12 -6 l12 6 l-5 -16" fill="#E0A93B" />
      </g>

      {/* Receipt (middle sheet) */}
      <g transform="rotate(8 280 160)">
        <rect x="210" y="52" width="140" height="200" rx="8" fill="#F7F9FC" />
        <rect x="226" y="72" width="70" height="10" rx="5" fill="#123C7E" />
        {line(226, 96, 108)}{line(226, 110, 90)}{line(226, 124, 100)}
        <rect x="226" y="146" width="108" height="2" fill="#C9D4E5" />
        <rect x="226" y="158" width="44" height="9" rx="4.5" fill="#0A2A5E" />
        <rect x="292" y="158" width="42" height="9" rx="4.5" fill="#0A2A5E" />
      </g>

      {/* ID card (front sheet) */}
      <g>
        <rect x="150" y="70" width="150" height="190" rx="8" fill="#FFFFFF" />
        <rect x="150" y="70" width="150" height="30" rx="8" fill="#1A4E9E" />
        <rect x="150" y="90" width="150" height="10" fill="#1A4E9E" />
        <rect x="166" y="114" width="44" height="54" rx="6" fill="#E8EEF7" />
        <circle cx="188" cy="133" r="10" fill="#9FB3D1" />
        <path d="M172 164 a16 14 0 0 1 32 0 z" fill="#9FB3D1" />
        {line(220, 118, 64)}{line(220, 132, 50)}{line(220, 146, 58)}
        {line(166, 182, 118)}{line(166, 196, 96)}
      </g>

      {/* Folder front */}
      <path d="M60 200 a14 14 0 0 1 14 -14 h300 a14 14 0 0 1 14 15 l-12 100 a14 14 0 0 1 -14 13 H86 a14 14 0 0 1 -14 -13 z"
            fill="#F5C35B" />
      <rect x="168" y="230" width="112" height="34" rx="6" fill="#FFFFFF" opacity="0.9" />
      <text x="224" y="252" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0A2A5E"
            fontFamily='"Noto Sans", Arial, sans-serif'>My Documents</text>

      {/* Expiry reminder chip */}
      <g filter="url(#heroShadow)">
        <rect x="262" y="22" width="166" height="40" rx="20" fill="#FFFFFF" />
        <circle cx="284" cy="42" r="7" fill="#E0A93B" />
        <text x="298" y="47" fontSize="13" fontWeight="700" fill="#0A2A5E"
              fontFamily='"Noto Sans", Arial, sans-serif'>Expires in 12 days</text>
      </g>

      {/* AI sorted chip */}
      <g filter="url(#heroShadow)">
        <rect x="14" y="290" width="176" height="40" rx="20" fill="#FFFFFF" />
        <circle cx="36" cy="310" r="9" fill="#1E8E5A" />
        <path d="M31.5 310 l3 3 l6 -6" fill="none" stroke="#FFFFFF" strokeWidth="2.2"
              strokeLinecap="round" strokeLinejoin="round" />
        <text x="52" y="315" fontSize="13" fontWeight="700" fill="#0A2A5E"
              fontFamily='"Noto Sans", Arial, sans-serif'>Sorted: Certificate</text>
      </g>
    </svg>
  );
}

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
        <div className="flex items-center justify-between gap-10">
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
        <div className="hidden lg:block flex-shrink-0 w-[380px] xl:w-[440px]">
          <HeroIllustration />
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
