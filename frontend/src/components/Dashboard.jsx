import React, { useState, useMemo } from 'react';
import DocumentModal from './DocumentModal';

export default function Dashboard({ documents, loading, setCurrentView, fetchDocuments }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');
  const [previewDoc, setPreviewDoc] = useState(null);

  const handleDocUpdated = (updatedDoc) => {
    setPreviewDoc(updatedDoc);
    if (fetchDocuments) fetchDocuments();
  };

  const handleDocDeleted = (deletedId) => {
    setPreviewDoc(null);
    if (fetchDocuments) fetchDocuments();
  };

  // Derive unique categories and their counts
  const categoriesWithCounts = useMemo(() => {
    const counts = {};
    documents.forEach(doc => {
      const cat = doc.category || 'Uncategorized';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [documents]);

  const allCategories = useMemo(() => {
    return ['All', ...Object.keys(categoriesWithCounts).sort()];
  }, [categoriesWithCounts]);

  // Filter and Sort documents
  const processedDocuments = useMemo(() => {
    let result = documents.filter(doc => {
      // 1. Category Filter
      if (selectedCategory !== 'All') {
        const cat = doc.category || 'Uncategorized';
        if (cat.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
      }

      // 2. Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesCategory = doc.category?.toLowerCase().includes(q);
        const matchesFilename = doc.filename?.toLowerCase().includes(q);
        let matchesMetadata = false;

        if (doc.extracted_data) {
          const allValues = Object.values(doc.extracted_data).map(v => String(v).toLowerCase());
          matchesMetadata = allValues.some(v => v.includes(q));
          if (!matchesMetadata) {
            const allKeys = Object.keys(doc.extracted_data).map(k => k.toLowerCase().replace(/_/g, ' '));
            matchesMetadata = allKeys.some(k => k.includes(q));
          }
        }
        return matchesCategory || matchesFilename || matchesMetadata;
      }

      return true;
    });

    // 3. Sorting
    result.sort((a, b) => {
      if (sortBy === 'date_desc') {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      }
      if (sortBy === 'date_asc') {
        return new Date(a.created_at || 0) - new Date(b.created_at || 0);
      }
      if (sortBy === 'expiry_asc') {
        if (!a.expiration_date) return 1;
        if (!b.expiration_date) return -1;
        return new Date(a.expiration_date) - new Date(b.expiration_date);
      }
      if (sortBy === 'name_asc') {
        return (a.filename || '').localeCompare(b.filename || '');
      }
      if (sortBy === 'name_desc') {
        return (b.filename || '').localeCompare(a.filename || '');
      }
      if (sortBy === 'category_asc') {
        return (a.category || '').localeCompare(b.category || '');
      }
      return 0;
    });

    return result;
  }, [documents, selectedCategory, searchQuery, sortBy]);

  const hasActiveFilters = searchQuery.trim() !== '' || selectedCategory !== 'All';

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
  };

  return (
    <div className="pb-16 max-w-7xl mx-auto">
      {/* Page Header */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#0A2A5E' }}>Dashboard</h1>
          <p style={{ fontSize: '16px', color: '#5a6a8a', marginTop: '0.25rem' }}>
            {documents.length} document{documents.length !== 1 ? 's' : ''} stored · Instant search &amp; categorization
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          {/* Metadata Search Input */}
          <div className="relative flex-1 md:w-80">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5a6a8a" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="search"
              id="doc-search"
              aria-label="Search documents by metadata"
              placeholder="Search by name, category, merchant…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ fontFamily: 'inherit', fontSize: '15px' }}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border-2 border-[#E8EEF7] bg-white focus:outline-none focus:border-[#0A2A5E] text-[#0A2A5E] placeholder-[#9aabbf] min-h-[44px] transition-colors"
            />
          </div>

          {/* Upload Button */}
          <button
            id="new-doc-btn"
            onClick={() => setCurrentView('upload')}
            className="flex items-center justify-center gap-2 px-5 rounded-lg font-bold text-white transition-all hover:opacity-90 hover:-translate-y-0.5 min-h-[44px]"
            style={{ backgroundColor: '#0A2A5E', fontSize: '15px' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            New Document
          </button>
        </div>
      </header>

      {/* 6. SORT AND FILTER CONTROLS BAR (No Yellow) */}
      <section 
        className="rounded-xl p-4 mb-8 flex flex-col gap-4 border"
        style={{ backgroundColor: '#F8FAFC', borderColor: 'rgba(10,42,94,0.1)' }}
        aria-label="Filter and sort controls"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Category Filter Pills */}
          <div className="flex-1 overflow-x-auto pb-1 lg:pb-0">
            <div className="flex items-center gap-2 min-w-max">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5a6a8a] mr-1">
                Category:
              </span>
              {allCategories.map(cat => {
                const isSelected = selectedCategory === cat;
                const count = cat === 'All' ? documents.length : (categoriesWithCounts[cat] || 0);
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[38px] flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? '#0A2A5E' : '#FFFFFF',
                      color: isSelected ? '#FFFFFF' : '#0A2A5E',
                      border: isSelected ? '1px solid #0A2A5E' : '1px solid rgba(10,42,94,0.15)',
                      boxShadow: isSelected ? '0 2px 6px rgba(10,42,94,0.2)' : 'none'
                    }}
                    aria-pressed={isSelected}
                  >
                    <span>{cat}</span>
                    <span 
                      className="px-1.5 py-0.2 rounded-full text-[10px]"
                      style={{
                        backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : '#E8EEF7',
                        color: isSelected ? '#FFFFFF' : '#0A2A5E'
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sort Controls Dropdown */}
          <div className="flex items-center gap-3 shrink-0 self-end lg:self-auto">
            <label htmlFor="sort-dropdown" className="text-xs font-bold uppercase tracking-wider text-[#5a6a8a] shrink-0">
              Sort by:
            </label>
            <div className="relative">
              <select
                id="sort-dropdown"
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
                className="px-3.5 py-2 pr-9 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] bg-white text-[#0A2A5E] text-xs font-bold outline-none cursor-pointer min-h-[40px] appearance-none"
              >
                <option value="date_desc">Date Added (Newest First)</option>
                <option value="date_asc">Date Added (Oldest First)</option>
                <option value="expiry_asc">Expiration Date (Urgent First)</option>
                <option value="name_asc">Filename (A - Z)</option>
                <option value="name_desc">Filename (Z - A)</option>
                <option value="category_asc">Category (A - Z)</option>
              </select>
              <svg className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0A2A5E" strokeWidth="2.5">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </div>

            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="text-xs font-bold px-3 py-2 text-[#0A2A5E] hover:underline cursor-pointer min-h-[40px] flex items-center gap-1"
                title="Reset all filters"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Filter Results Status */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs text-[#5a6a8a] pt-2 border-t border-gray-200/60">
            <span>
              Showing <strong>{processedDocuments.length}</strong> of {documents.length} document{documents.length !== 1 ? 's' : ''}
              {selectedCategory !== 'All' && <span> in <strong>{selectedCategory}</strong></span>}
              {searchQuery.trim() && <span> matching "<strong>{searchQuery.trim()}</strong>"</span>}
            </span>
          </div>
        )}
      </section>

      {/* Body states */}
      {loading ? (
        <div className="flex flex-col justify-center items-center min-h-[300px] gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#E8EEF7] border-t-[#0A2A5E]"></div>
          <p style={{ color: '#5a6a8a', fontSize: '16px' }}>Loading documents…</p>
        </div>

      ) : documents.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[350px] rounded-xl p-12 text-center" style={{ backgroundColor: '#E8EEF7' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#0A2A5E" strokeWidth="1.5" className="mb-4" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
          </svg>
          <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0A2A5E' }}>No documents yet</h2>
          <p style={{ fontSize: '16px', color: '#5a6a8a', marginTop: '0.5rem', maxWidth: '340px' }}>
            Upload your first course file and the AI will categorise it for you.
          </p>
          <button
            onClick={() => setCurrentView('upload')}
            className="mt-6 px-6 rounded-lg font-bold text-white min-h-[44px] hover:opacity-90 transition-opacity cursor-pointer"
            style={{ backgroundColor: '#0A2A5E', fontSize: '16px' }}>
            Upload a File
          </button>
        </div>

      ) : processedDocuments.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[300px] rounded-xl p-12 text-center" style={{ backgroundColor: '#E8EEF7' }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#5a6a8a" strokeWidth="1.5" className="mb-4" aria-hidden="true">
            <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0A2A5E' }}>No matching documents found</h2>
          <p style={{ fontSize: '16px', color: '#5a6a8a', marginTop: '0.5rem' }}>
            No documents matched your current search and category filters.
          </p>
          <button 
            onClick={clearAllFilters} 
            className="mt-4 px-5 rounded-lg font-bold min-h-[44px] hover:opacity-90 transition-opacity cursor-pointer" 
            style={{ backgroundColor: '#E8EEF7', color: '#0A2A5E', border: '2px solid #0A2A5E', fontSize: '16px' }}
          >
            Clear All Filters
          </button>
        </div>

      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {processedDocuments.map(doc => {
            const today = new Date();
            const expDate = doc.expiration_date ? new Date(doc.expiration_date) : null;
            const diffDays = expDate ? Math.ceil((expDate - today) / (1000 * 60 * 60 * 24)) : null;
            const isExpired = diffDays !== null && diffDays < 0;
            const isExpiringSoon = diffDays !== null && diffDays >= 0 && diffDays <= 30;

            const extractedKeys = doc.extracted_data 
              ? Object.keys(doc.extracted_data).filter(k => k !== 'ai_extraction_error')
              : [];
            const hasMoreFields = extractedKeys.length > 4;

            return (
              <article key={doc.id} className="flex flex-col rounded-xl p-5 transition-all hover:-translate-y-1 hover:shadow-lg" style={{ backgroundColor: '#E8EEF7', border: '1px solid rgba(10,42,94,0.1)' }}>
                {/* Card header */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider" style={{ backgroundColor: '#0A2A5E', color: '#FFFFFF' }}>
                    {doc.category || 'Uncategorized'}
                  </span>

                  {isExpired && (
                    <span className="flex items-center gap-1 px-2 py-1 rounded text-xs font-bold" style={{ backgroundColor: '#FCEAEA', color: '#B3261E' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                      Expired
                    </span>
                  )}
                  {isExpiringSoon && !isExpired && (
                    <span className="flex items-center gap-1 px-2 py-1 rounded text-xs font-bold" style={{ backgroundColor: '#E0F2FE', color: '#0369A1' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                      Due {diffDays === 0 ? 'Today' : `in ${diffDays}d`}
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3 className="font-bold truncate mb-1" style={{ fontSize: '16px', color: '#0A2A5E' }} title={doc.filename}>
                  {doc.filename}
                </h3>
                <p style={{ fontSize: '14px', color: '#5a6a8a' }} className="mb-4">
                  Added {new Date(doc.created_at).toLocaleDateString('en-GB')}
                  {doc.expiration_date && ` · Expires ${new Date(doc.expiration_date).toLocaleDateString('en-GB')}`}
                </p>

                {/* Extracted metadata table or Error block */}
                {doc.extracted_data?.ai_extraction_error ? (
                  <div className="rounded-lg p-3 mb-4 flex flex-col gap-2" style={{ backgroundColor: '#FCEAEA', border: '1px solid #B3261E' }}>
                    <div className="flex items-center gap-2" style={{ color: '#B3261E' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>
                      </svg>
                      <span className="font-bold" style={{ fontSize: '14px' }}>AI Processing Failed</span>
                    </div>
                    <p style={{ fontSize: '12px', color: '#B3261E', opacity: 0.9 }} className="break-words line-clamp-3" title={doc.extracted_data.ai_extraction_error}>
                      {doc.extracted_data.ai_extraction_error}
                    </p>
                  </div>
                ) : (
                  doc.extracted_data && extractedKeys.length > 0 && (
                    <div className="rounded-lg p-3 mb-4" style={{ backgroundColor: 'rgba(10,42,94,0.05)' }}>
                      {extractedKeys
                        .slice(0, 4)
                        .map(key => (
                        <div key={key} className="flex justify-between items-start gap-2 py-1 border-b last:border-b-0" style={{ borderColor: 'rgba(10,42,94,0.08)' }}>
                          <span style={{ fontSize: '14px', color: '#5a6a8a', minWidth: '80px' }} className="capitalize mt-0.5">
                            {key.replace(/_/g, ' ')}
                          </span>
                          <span className="font-semibold text-right truncate max-w-[160px]" style={{ fontSize: '14px', color: '#0A2A5E' }} title={String(doc.extracted_data[key])}>
                            {String(doc.extracted_data[key])}
                          </span>
                        </div>
                      ))}

                      {/* 5. ONCLICK OF +X MORE FIELDS (VIEW DETAILS) OPENS MORE DETAILS MODAL */}
                      {hasMoreFields && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          aria-label={`View ${extractedKeys.length - 4} more extracted fields for ${doc.filename}`}
                          className="w-full text-center mt-3 py-1.5 px-2 rounded-lg font-bold text-[#0A2A5E] hover:bg-[#0A2A5E]/10 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                          style={{ fontSize: '13px' }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                          </svg>
                          +{extractedKeys.length - 4} more fields (View Details)
                        </button>
                      )}
                    </div>
                  )
                )}

                {/* View button */}
                <button
                  onClick={() => setPreviewDoc(doc)}
                  className="mt-auto w-full rounded-lg font-bold transition-colors hover:opacity-90 flex items-center justify-center gap-2 min-h-[44px] cursor-pointer"
                  style={{ backgroundColor: 'white', color: '#0A2A5E', border: '2px solid #0A2A5E', fontSize: '16px' }}
                  aria-label={`View document ${doc.filename}`}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                  View Details &amp; Edit
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* In-App Preview & Edit / Delete Modal */}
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
