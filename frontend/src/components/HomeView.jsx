import React, { useState, useEffect } from 'react';
import DocumentModal from './DocumentModal';

export default function HomeView({ documents, loading, setCurrentView, fetchDocuments }) {
  const [systemType, setSystemType] = useState(() => {
    return localStorage.getItem('dfs_system_type') || 'academic';
  });
  const [previewDoc, setPreviewDoc] = useState(null);

  const handleSystemTypeChange = (typeId) => {
    setSystemType(typeId);
    localStorage.setItem('dfs_system_type', typeId);
  };

  // Determine time of day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  // System type configuration dictionary
  const systemConfigs = {
    academic: {
      id: 'academic',
      name: 'Academic & Student Filing System',
      badge: 'University of Rwanda · CST Edition',
      heading: 'Academic Filing Assistant',
      greetingPhrase: 'Welcome to your University of Rwanda Academic Hub.',
      tagline: 'Centrally organise course modules, student ID, transcripts, tuition receipts, and exam registrations with automated AI intelligence.',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
          <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
        </svg>
      ),
      recommendedDocs: [
        { label: 'Student ID & Cards', category: 'ID Card' },
        { label: 'Academic Certificates', category: 'Certificate' },
        { label: 'Module Transcripts', category: 'Transcript' },
        { label: 'Tuition & Fee Receipts', category: 'Receipt' },
        { label: 'Internship & Offers', category: 'Contract' },
        { label: 'Course Syllabi & Notes', category: 'Other' },
      ],
      systemQuote: 'Optimized for University of Rwanda students, faculty, and academic cohorts.'
    },
    personal: {
      id: 'personal',
      name: 'Personal & Financial Document Vault',
      badge: 'Private Vault Edition',
      heading: 'Personal Document Vault',
      greetingPhrase: 'Welcome to your Secure Personal Document Vault.',
      tagline: 'Private filing for national IDs, passports, medical records, invoices, and warranties. Files stay on this server, and AI reading is your choice.',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
        </svg>
      ),
      recommendedDocs: [
        { label: 'Passports & Visas', category: 'Passport' },
        { label: 'National ID Cards', category: 'ID Card' },
        { label: 'Store & Expense Receipts', category: 'Receipt' },
        { label: 'Utility & Bill Invoices', category: 'Invoice' },
        { label: 'Bank Statements', category: 'Bank Statement' },
        { label: 'Leases & Agreements', category: 'Contract' },
      ],
      systemQuote: 'Files are saved on this server. Only AI reading and Ask AI send a file to Google Gemini — turn AI off when uploading to keep it here.'
    },
    enterprise: {
      id: 'enterprise',
      name: 'Institutional & Enterprise Archive',
      badge: 'Enterprise Compliance Edition',
      heading: 'Enterprise Filing Archive',
      greetingPhrase: 'Welcome to your Institutional Filing & Compliance Archive.',
      tagline: 'High-efficiency document processing for institutional policies, corporate contracts, invoices, and audit-ready records.',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
        </svg>
      ),
      recommendedDocs: [
        { label: 'Institutional Contracts', category: 'Contract' },
        { label: 'Vendor Invoices', category: 'Invoice' },
        { label: 'Financial Statements', category: 'Bank Statement' },
        { label: 'Accreditation Credentials', category: 'Certificate' },
        { label: 'Official Correspondence', category: 'Other' },
        { label: 'Audit Records', category: 'Receipt' },
      ],
      systemQuote: 'Structured multi-category indexing with automated AI metadata parsing.'
    }
  };

  const currentConfig = systemConfigs[systemType] || systemConfigs.academic;

  // Compute urgent stats
  const today = new Date();
  const expiringCount = documents.filter(d => {
    if (!d.expiration_date) return false;
    const diffDays = Math.ceil((new Date(d.expiration_date) - today) / (1000 * 60 * 60 * 24));
    return diffDays <= 30;
  }).length;

  const recentDocs = [...documents].slice(0, 3);

  const handleDocUpdated = (updatedDoc) => {
    setPreviewDoc(updatedDoc);
    if (fetchDocuments) fetchDocuments();
  };

  const handleDocDeleted = (deletedId) => {
    setPreviewDoc(null);
    if (fetchDocuments) fetchDocuments();
  };

  return (
    <div className="max-w-6xl mx-auto pb-12">
      {/* 1. HERO BANNER: System-Aware Welcome Header (Clean Navy / White / Sky, No Yellow) */}
      <section 
        className="rounded-2xl p-6 sm:p-8 md:p-10 mb-8 text-white relative overflow-hidden shadow-xl transition-all"
        style={{
          background: 'linear-gradient(135deg, #0A2A5E 0%, #123C7E 60%, #1A4E9E 100%)',
          border: '1px solid rgba(255,255,255,0.1)'
        }}
        aria-label="Welcome Hero Banner"
      >
        {/* Soft background blue glow */}
        <div 
          className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full pointer-events-none opacity-20"
          style={{ background: 'radial-gradient(circle, rgba(224, 242, 254, 0.4) 0%, transparent 70%)' }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-6">
          {/* Top badge: System Type only (Removed Linux Workstation and Host Linux) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span 
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase"
              style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: '#FFFFFF', backdropFilter: 'blur(4px)' }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#FFFFFF' }}></span>
              {currentConfig.badge}
            </span>
          </div>

          {/* Personalized System Greeting (Clean White Text) */}
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight leading-tight text-white mb-3">
              {getGreeting()}! <br className="hidden sm:inline" />
              <span className="text-white">{currentConfig.heading}</span>
            </h1>
            <p className="text-base sm:text-lg max-w-2xl text-white/90 leading-relaxed">
              {currentConfig.greetingPhrase} {currentConfig.tagline}
            </p>
          </div>

          {/* Quick Action Buttons (Crisp White + Navy, No Yellow) */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => setCurrentView('upload')}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg font-bold transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5 min-h-[44px]"
              style={{ backgroundColor: '#FFFFFF', color: '#0A2A5E', fontSize: '16px' }}
              aria-label="Upload document now"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Upload Document
            </button>

            <button
              onClick={() => setCurrentView('dashboard')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg font-bold text-white transition-all hover:bg-white/10 min-h-[44px]"
              style={{ border: '2px solid rgba(255,255,255,0.4)', fontSize: '16px' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7"></rect>
                <rect x="14" y="3" width="7" height="7"></rect>
                <rect x="14" y="14" width="7" height="7"></rect>
                <rect x="3" y="14" width="7" height="7"></rect>
              </svg>
              Browse All Documents
            </button>

            {expiringCount > 0 && (
              <button
                onClick={() => setCurrentView('alerts')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg font-bold transition-all hover:opacity-90 min-h-[44px]"
                style={{ backgroundColor: '#FCEAEA', color: '#B3261E', fontSize: '15px' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
                {expiringCount} Expirations Tracked
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. SYSTEM TYPE SELECTOR */}
      <section className="mb-10" aria-label="System Type Switcher">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0A2A5E' }}>
              System Configuration Type
            </h2>
            <p style={{ fontSize: '14px', color: '#5a6a8a' }}>
              Select the active system type to tailor categories, AI extractions, and workflows.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#E8EEF7] text-[#0A2A5E] self-start sm:self-auto">
            Stored Locally in Browser
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Object.values(systemConfigs).map((cfg) => {
            const isSelected = systemType === cfg.id;
            return (
              <button
                key={cfg.id}
                onClick={() => handleSystemTypeChange(cfg.id)}
                aria-pressed={isSelected}
                className="flex flex-col text-left p-5 rounded-xl transition-all duration-200 cursor-pointer min-h-[140px] relative overflow-hidden"
                style={{
                  backgroundColor: isSelected ? '#FFFFFF' : '#E8EEF7',
                  border: isSelected ? '2px solid #0A2A5E' : '1px solid rgba(10,42,94,0.1)',
                  boxShadow: isSelected ? '0 8px 20px -4px rgba(10,42,94,0.15)' : 'none',
                  transform: isSelected ? 'translateY(-2px)' : 'none'
                }}
              >
                {isSelected && (
                  <div 
                    className="absolute top-0 right-0 px-3 py-1 rounded-bl-lg font-bold text-xs text-white flex items-center gap-1"
                    style={{ backgroundColor: '#0A2A5E' }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    Active System
                  </div>
                )}

                <div className="flex items-center gap-3 mb-2.5" style={{ color: '#0A2A5E' }}>
                  <div 
                    className="w-10 h-10 rounded-lg flex items-center justify-center"
                    style={{ 
                      backgroundColor: isSelected ? '#0A2A5E' : 'rgba(10,42,94,0.08)',
                      color: isSelected ? '#FFFFFF' : '#0A2A5E'
                    }}
                  >
                    {cfg.icon}
                  </div>
                  <div>
                    <h3 className="font-bold text-base leading-tight" style={{ color: '#0A2A5E' }}>
                      {cfg.name}
                    </h3>
                    <span className="text-xs text-[#5a6a8a]">{cfg.badge}</span>
                  </div>
                </div>

                <p className="text-xs text-[#5a6a8a] leading-relaxed mt-1">
                  {cfg.systemQuote}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. SYSTEM HEALTH & ENVIRONMENT (No yellow) */}
      <section className="mb-10" aria-label="System Health and Status">
        <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0A2A5E', marginBottom: '1rem' }}>
          System Health &amp; Storage
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Documents Stored */}
          <div 
            onClick={() => setCurrentView('dashboard')}
            role="button"
            tabIndex={0}
            className="rounded-xl p-5 cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md flex flex-col justify-between"
            style={{ backgroundColor: '#E8EEF7', border: '1px solid rgba(10,42,94,0.1)' }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5a6a8a]">Total Documents</span>
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#0A2A5E]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                </svg>
              </div>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-[#0A2A5E]">{documents.length}</p>
              <p className="text-xs text-[#5a6a8a] mt-1">Indexed in local SQLite DB</p>
            </div>
          </div>

          {/* Card 2: Expiration Radar (Clean Blue/Red, Zero Yellow) */}
          <div 
            onClick={() => setCurrentView('alerts')}
            role="button"
            tabIndex={0}
            className="rounded-xl p-5 cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md flex flex-col justify-between"
            style={{ 
              backgroundColor: expiringCount > 0 ? '#FCEAEA' : '#E8EEF7',
              border: expiringCount > 0 ? '1px solid #B3261E' : '1px solid rgba(10,42,94,0.1)'
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: expiringCount > 0 ? '#B3261E' : '#5a6a8a' }}>
                Action Required
              </span>
              <div 
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ 
                  backgroundColor: expiringCount > 0 ? '#B3261E' : 'white',
                  color: expiringCount > 0 ? '#FFFFFF' : '#0A2A5E'
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                </svg>
              </div>
            </div>
            <div>
              <p className="text-3xl font-extrabold" style={{ color: expiringCount > 0 ? '#B3261E' : '#0A2A5E' }}>
                {expiringCount}
              </p>
              <p className="text-xs text-[#5a6a8a] mt-1">
                {expiringCount === 0 ? 'All deadlines healthy' : 'Expiring or expired files'}
              </p>
            </div>
          </div>

          {/* Card 3: AI Engine */}
          <div 
            className="rounded-xl p-5 flex flex-col justify-between"
            style={{ backgroundColor: '#E8EEF7', border: '1px solid rgba(10,42,94,0.1)' }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5a6a8a]">AI Intelligence</span>
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#1B6E3C]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                </svg>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1B6E3C] animate-pulse"></span>
                <p className="text-lg font-bold text-[#0A2A5E]">Google Gemini</p>
              </div>
              <p className="text-xs text-[#5a6a8a] mt-1">Optional · files you send to AI go to Google</p>
            </div>
          </div>

          {/* Card 4: Local Storage */}
          <div 
            className="rounded-xl p-5 flex flex-col justify-between"
            style={{ backgroundColor: '#E8EEF7', border: '1px solid rgba(10,42,94,0.1)' }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5a6a8a]">Storage Mode</span>
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#0A2A5E]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                  <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                  <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
                </svg>
              </div>
            </div>
            <div>
              <p className="text-lg font-bold text-[#0A2A5E]">On this server</p>
              <p className="text-xs text-[#5a6a8a] mt-1">Only you can see your files</p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. RECOMMENDED CATEGORIES */}
      <section className="mb-10" aria-label="Recommended Document Types">
        <div className="rounded-xl p-6" style={{ backgroundColor: '#E8EEF7', border: '1px solid rgba(10,42,94,0.1)' }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0A2A5E' }}>
                Recommended Categories for {currentConfig.name}
              </h2>
              <p style={{ fontSize: '14px', color: '#5a6a8a' }}>
                The AI extraction prompt is optimized to parse and categorize these document types automatically.
              </p>
            </div>
            <button
              onClick={() => setCurrentView('upload')}
              className="text-xs font-bold px-3 py-2 rounded-lg bg-white text-[#0A2A5E] border border-[#0A2A5E]/20 hover:bg-[#0A2A5E] hover:text-white transition-all self-start sm:self-auto min-h-[38px] flex items-center gap-1.5"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Upload Any Category
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {currentConfig.recommendedDocs.map((item, idx) => {
              const count = documents.filter(d => d.category?.toLowerCase() === item.category.toLowerCase()).length;
              return (
                <div 
                  key={idx} 
                  className="bg-white rounded-lg p-3 text-center border border-gray-100 flex flex-col justify-between transition-transform hover:-translate-y-0.5"
                >
                  <p className="text-xs font-bold text-[#0A2A5E] leading-tight">{item.label}</p>
                  <div className="mt-2 flex items-center justify-center gap-1">
                    <span 
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ 
                        backgroundColor: count > 0 ? '#E8EEF7' : '#F4F5F7',
                        color: count > 0 ? '#0A2A5E' : '#8A99AD'
                      }}
                    >
                      {count} in system
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. RECENT DOCUMENTS IN SYSTEM */}
      <section aria-label="Recent Documents">
        <div className="flex items-center justify-between mb-4">
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0A2A5E' }}>
            Recent Activity in System
          </h2>
          {documents.length > 0 && (
            <button
              onClick={() => setCurrentView('dashboard')}
              className="text-sm font-bold text-[#0A2A5E] hover:underline flex items-center gap-1"
            >
              View all ({documents.length})
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          )}
        </div>

        {documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[220px] rounded-xl p-8 text-center" style={{ backgroundColor: '#E8EEF7' }}>
            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-[#0A2A5E] mb-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0A2A5E' }}>No documents stored yet</h3>
            <p style={{ fontSize: '14px', color: '#5a6a8a', maxWidth: '320px', marginTop: '0.25rem' }}>
              Upload your first document to experience automated categorization and AI extraction.
            </p>
            <button
              onClick={() => setCurrentView('upload')}
              className="mt-4 px-5 rounded-lg font-bold text-white min-h-[44px]"
              style={{ backgroundColor: '#0A2A5E', fontSize: '15px' }}
            >
              Upload Document
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentDocs.map(doc => {
              const isExpired = doc.expiration_date && new Date(doc.expiration_date) < today;
              return (
                <article 
                  key={doc.id}
                  className="rounded-xl p-5 flex flex-col justify-between transition-all hover:-translate-y-1 hover:shadow-md"
                  style={{ backgroundColor: '#E8EEF7', border: '1px solid rgba(10,42,94,0.1)' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider text-white" style={{ backgroundColor: '#0A2A5E' }}>
                        {doc.category || 'Uncategorized'}
                      </span>
                      {isExpired && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded text-[#B3261E] bg-[#FCEAEA]">
                          Expired
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-[#0A2A5E] text-base truncate mb-1" title={doc.filename}>
                      {doc.filename}
                    </h3>
                    <p className="text-xs text-[#5a6a8a] mb-3">
                      Added {new Date(doc.created_at).toLocaleDateString('en-GB')}
                      {doc.expiration_date && ` · Expires ${new Date(doc.expiration_date).toLocaleDateString('en-GB')}`}
                    </p>

                    {/* Extracted metadata preview with View Details */}
                    {doc.extracted_data && Object.keys(doc.extracted_data).filter(k => k !== 'ai_extraction_error').length > 0 && (
                      <div className="rounded-lg p-2.5 mb-3 bg-white/70 border border-gray-100 text-xs">
                        {Object.entries(doc.extracted_data)
                          .filter(([k]) => k !== 'ai_extraction_error')
                          .slice(0, 2)
                          .map(([key, val]) => (
                            <div key={key} className="flex justify-between items-center py-0.5 border-b last:border-b-0 border-gray-100">
                              <span className="text-[#5a6a8a] capitalize truncate mr-2">{key.replace(/_/g, ' ')}</span>
                              <span className="font-semibold text-[#0A2A5E] truncate max-w-[140px]">{String(val)}</span>
                            </div>
                          ))}
                        {Object.keys(doc.extracted_data).filter(k => k !== 'ai_extraction_error').length > 2 && (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="w-full text-center mt-2 font-bold text-[#0A2A5E] hover:underline cursor-pointer flex items-center justify-center gap-1 text-[11px]"
                          >
                            +{Object.keys(doc.extracted_data).filter(k => k !== 'ai_extraction_error').length - 2} more fields (View Details)
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-gray-200/50">
                    <button
                      onClick={() => setPreviewDoc(doc)}
                      className="flex-1 rounded-lg font-bold bg-white text-[#0A2A5E] border-2 border-[#0A2A5E] hover:bg-[#0A2A5E] hover:text-white transition-all py-2 text-sm flex items-center justify-center gap-2 min-h-[44px]"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                      View &amp; Edit
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Document Detail / Edit / Delete Modal */}
      {previewDoc && (
        <DocumentModal
          document={previewDoc}
          onClose={() => setPreviewDoc(null)}
          onDocumentUpdated={handleDocUpdated}
          onDocumentDeleted={handleDocDeleted}
        />
      )}
    </div>
  );
}
