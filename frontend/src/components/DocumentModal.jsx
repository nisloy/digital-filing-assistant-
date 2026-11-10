import React, { useState, useEffect } from 'react';

export default function DocumentModal({
  document: doc,
  onClose,
  onDocumentUpdated,
  onDocumentDeleted
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Form State
  const [category, setCategory] = useState(doc?.category || 'Uncategorized');
  const [issueDate, setIssueDate] = useState(doc?.issue_date || '');
  const [expirationDate, setExpirationDate] = useState(doc?.expiration_date || '');
  const [extractedPairs, setExtractedPairs] = useState([]);

  const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080';

  const categoryPresets = [
    'Certificate',
    'Student ID',
    'Transcript',
    'Fee Receipt',
    'Passport',
    'ID Card',
    'Invoice',
    'Receipt',
    'Contract',
    'Bank Statement',
    'Course Material',
    'Other'
  ];

  // Initialize extracted data fields
  useEffect(() => {
    if (doc?.extracted_data && typeof doc.extracted_data === 'object') {
      const pairs = Object.entries(doc.extracted_data)
        .filter(([key]) => key !== 'ai_extraction_error')
        .map(([key, value]) => ({
          key,
          value: typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')
        }));
      setExtractedPairs(pairs);
    } else {
      setExtractedPairs([]);
    }
    setCategory(doc?.category || 'Uncategorized');
    setIssueDate(doc?.issue_date || '');
    setExpirationDate(doc?.expiration_date || '');
    setIsEditing(false);
    setIsConfirmingDelete(false);
    setErrorMessage(null);
  }, [doc]);

  if (!doc) return null;

  // Handle Extracted Data key/value manipulation
  const handlePairChange = (index, field, val) => {
    setExtractedPairs(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  const handleAddPair = () => {
    setExtractedPairs(prev => [...prev, { key: '', value: '' }]);
  };

  const handleRemovePair = (index) => {
    setExtractedPairs(prev => prev.filter((_, i) => i !== index));
  };

  // Save metadata updates via PUT /api/documents/{id}
  const handleSaveMetadata = async (e) => {
    e?.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);

    const reassembledData = {};
    extractedPairs.forEach(p => {
      const trimmedKey = p.key.trim();
      if (trimmedKey) {
        reassembledData[trimmedKey] = p.value;
      }
    });

    // Retain ai error if previously flagged
    if (doc.extracted_data?.ai_extraction_error) {
      reassembledData.ai_extraction_error = doc.extracted_data.ai_extraction_error;
    }

    const payload = {
      category: category.trim() || 'Uncategorized',
      issue_date: issueDate || null,
      expiration_date: expirationDate || null,
      extracted_data: reassembledData
    };

    try {
      const res = await fetch(`${API_URL}/api/documents/${doc.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.detail || 'Failed to update document metadata');
      }

      const updated = await res.json();
      setIsEditing(false);
      if (onDocumentUpdated) onDocumentUpdated(updated);
    } catch (err) {
      setErrorMessage(err.message || 'Error updating metadata.');
    } finally {
      setIsSaving(false);
    }
  };

  // Delete attached document and DB record via DELETE /api/documents/{id}
  const handleDeleteDocument = async () => {
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`${API_URL}/api/documents/${doc.id}`, {
        method: 'DELETE'
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.detail || 'Failed to delete document');
      }

      if (onDocumentDeleted) {
        onDocumentDeleted(doc.id);
      }
      onClose();
    } catch (err) {
      setErrorMessage(err.message || 'Error deleting document.');
      setIsDeleting(false);
    }
  };

  // Compute expiry status
  const today = new Date();
  const expDate = doc.expiration_date ? new Date(doc.expiration_date) : null;
  const diffDays = expDate ? Math.ceil((expDate - today) / (1000 * 60 * 60 * 24)) : null;
  const isExpired = diffDays !== null && diffDays < 0;
  const isExpiringSoon = diffDays !== null && diffDays >= 0 && diffDays <= 30;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-modal-title"
    >
      <div 
        className="bg-white w-full max-w-5xl h-[92vh] rounded-2xl flex flex-col overflow-hidden shadow-2xl transition-all"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div 
          className="flex items-center justify-between px-6 py-4 shrink-0 text-white"
          style={{ backgroundColor: '#0A2A5E' }}
        >
          <div className="flex items-center gap-3 overflow-hidden mr-4">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
            </div>
            <div className="truncate">
              <h2 id="doc-modal-title" className="font-bold text-base sm:text-lg truncate leading-tight">
                {doc.filename}
              </h2>
              <span className="text-xs text-white/70">
                Added on {new Date(doc.created_at).toLocaleDateString('en-GB')}
              </span>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/15 rounded-lg transition-colors text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close dialog"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        {/* Modal Body: Left Preview, Right Metadata/Editor */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left panel: File viewer */}
          <div className="flex-1 bg-[#E8EEF7] relative min-h-[260px] md:min-h-0">
            <iframe 
              src={`${API_URL}/api/documents/${doc.id}/file`} 
              title={`Preview of ${doc.filename}`}
              className="w-full h-full border-none absolute inset-0"
            />
          </div>

          {/* Right panel: Metadata display or Edit form */}
          <div className="w-full md:w-[410px] bg-white border-t md:border-t-0 md:border-l border-gray-200 overflow-y-auto p-6 flex flex-col gap-6">
            
            {/* Global Error Banner if action fails */}
            {errorMessage && (
              <div className="rounded-lg p-3 text-sm flex items-start gap-2 bg-[#FCEAEA] text-[#B3261E] border border-[#B3261E]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0 mt-0.5">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Delete Confirmation Dialog */}
            {isConfirmingDelete ? (
              <div className="rounded-xl p-5 bg-[#FCEAEA] border border-[#B3261E] flex flex-col gap-3">
                <div className="flex items-center gap-2 text-[#B3261E]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                    <line x1="12" y1="9" x2="12" y2="13"></line>
                    <line x1="12" y1="17" x2="12.01" y2="17"></line>
                  </svg>
                  <h3 className="font-bold text-base">Permanently Delete Document?</h3>
                </div>
                <p className="text-xs text-[#5a6a8a] leading-relaxed">
                  Are you sure you want to delete <strong>{doc.filename}</strong>? This removes the record and deletes the attached file from local storage.
                </p>
                <div className="flex gap-2.5 pt-1">
                  <button
                    onClick={handleDeleteDocument}
                    disabled={isDeleting}
                    className="flex-1 py-2.5 px-3 rounded-lg font-bold text-white bg-[#B3261E] hover:opacity-90 transition-opacity text-sm min-h-[44px] flex items-center justify-center gap-2"
                  >
                    {isDeleting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Deleting…
                      </>
                    ) : (
                      'Yes, Delete'
                    )}
                  </button>
                  <button
                    onClick={() => setIsConfirmingDelete(false)}
                    disabled={isDeleting}
                    className="px-4 py-2.5 rounded-lg font-bold border border-gray-300 text-[#0A2A5E] bg-white hover:bg-gray-50 transition-colors text-sm min-h-[44px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            {/* ACTION TOOLBAR: Edit & Delete Buttons */}
            {!isEditing && !isConfirmingDelete && (
              <div className="flex items-center gap-2.5 pb-4 border-b border-gray-100">
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-bold text-white transition-all hover:opacity-90 min-h-[44px] text-sm"
                  style={{ backgroundColor: '#0A2A5E' }}
                  aria-label="Edit document metadata"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                  </svg>
                  Edit Metadata
                </button>

                <button
                  onClick={() => setIsConfirmingDelete(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-bold transition-all text-[#B3261E] bg-[#FCEAEA] hover:bg-[#B3261E] hover:text-white border border-[#B3261E] min-h-[44px] text-sm"
                  aria-label="Delete attached document"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                  </svg>
                  Delete
                </button>
              </div>
            )}

            {/* EDIT MODE FORM */}
            {isEditing ? (
              <form onSubmit={handleSaveMetadata} className="flex flex-col gap-4">
                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                  <h3 className="font-bold text-[#0A2A5E] text-base">Edit Metadata</h3>
                  <span className="text-xs text-[#5a6a8a]">Manual Override</span>
                </div>

                {/* Category selector */}
                <div>
                  <label htmlFor="edit-category" className="block text-xs font-bold uppercase tracking-wider text-[#5a6a8a] mb-1.5">
                    Category
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="edit-category"
                      value={category}
                      onChange={e => setCategory(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none text-[#0A2A5E] text-sm bg-white min-h-[44px]"
                    >
                      {categoryPresets.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      {!categoryPresets.includes(category) && (
                        <option value={category}>{category}</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* Issue Date & Expiration Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="edit-issue-date" className="block text-xs font-bold uppercase tracking-wider text-[#5a6a8a] mb-1.5">
                      Issue Date
                    </label>
                    <input
                      id="edit-issue-date"
                      type="date"
                      value={issueDate}
                      onChange={e => setIssueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none text-[#0A2A5E] text-sm bg-white min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-exp-date" className="block text-xs font-bold uppercase tracking-wider text-[#5a6a8a] mb-1.5">
                      Expiration Date
                    </label>
                    <input
                      id="edit-exp-date"
                      type="date"
                      value={expirationDate}
                      onChange={e => setExpirationDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border-2 border-[#E8EEF7] focus:border-[#0A2A5E] outline-none text-[#0A2A5E] text-sm bg-white min-h-[44px]"
                    />
                  </div>
                </div>

                {/* Dynamic Extracted Fields Editor */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#5a6a8a]">
                      Extracted Fields
                    </label>
                    <button
                      type="button"
                      onClick={handleAddPair}
                      className="text-xs font-bold text-[#0A2A5E] hover:underline flex items-center gap-1"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                      </svg>
                      Add Field
                    </button>
                  </div>

                  <div className="flex flex-col gap-2.5 max-h-[220px] overflow-y-auto pr-1">
                    {extractedPairs.map((pair, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Field name"
                          value={pair.key}
                          onChange={e => handlePairChange(idx, 'key', e.target.value)}
                          className="w-1/3 px-2.5 py-1.5 text-xs rounded-lg border border-gray-200 focus:border-[#0A2A5E] outline-none text-[#0A2A5E]"
                        />
                        <input
                          type="text"
                          placeholder="Value"
                          value={pair.value}
                          onChange={e => handlePairChange(idx, 'value', e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-gray-200 focus:border-[#0A2A5E] outline-none text-[#0A2A5E]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePair(idx)}
                          className="p-1.5 text-gray-400 hover:text-[#B3261E] rounded transition-colors"
                          aria-label={`Remove field ${pair.key}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                          </svg>
                        </button>
                      </div>
                    ))}
                    {extractedPairs.length === 0 && (
                      <p className="text-xs text-[#5a6a8a] italic py-2 text-center">
                        No custom fields. Click "+ Add Field" to create one.
                      </p>
                    )}
                  </div>
                </div>

                {/* Save and Cancel Buttons */}
                <div className="flex gap-2.5 pt-3 border-t border-gray-100">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex-1 py-2.5 px-4 rounded-lg font-bold text-white transition-opacity hover:opacity-90 text-sm min-h-[44px] flex items-center justify-center gap-2"
                    style={{ backgroundColor: '#0A2A5E' }}
                  >
                    {isSaving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Saving…
                      </>
                    ) : (
                      'Save Changes'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    disabled={isSaving}
                    className="px-4 py-2.5 rounded-lg font-bold border border-gray-300 text-[#0A2A5E] bg-white hover:bg-gray-50 transition-colors text-sm min-h-[44px]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              /* VIEW MODE DETAILS */
              <div className="flex flex-col gap-6">
                <div>
                  <h4 className="font-bold text-[#5a6a8a] text-xs uppercase tracking-widest mb-2">Category</h4>
                  <span className="px-3.5 py-1.5 rounded-full text-sm font-bold tracking-wide inline-block" style={{ backgroundColor: '#0A2A5E', color: '#FFFFFF' }}>
                    {doc.category || 'Uncategorized'}
                  </span>
                </div>

                {/* Expiry / Issue Dates */}
                {(doc.issue_date || doc.expiration_date) && (
                  <div className="flex gap-4 p-3.5 rounded-xl bg-[#E8EEF7]">
                    {doc.issue_date && (
                      <div className="flex-1">
                        <h4 className="font-bold text-[#5a6a8a] text-xs uppercase tracking-widest mb-1">Issue Date</h4>
                        <p className="text-[15px] font-semibold text-[#0A2A5E]">{new Date(doc.issue_date).toLocaleDateString('en-GB')}</p>
                      </div>
                    )}
                    {doc.expiration_date && (
                      <div className="flex-1">
                        <h4 className="font-bold text-[#5a6a8a] text-xs uppercase tracking-widest mb-1">Expiration</h4>
                        <p className="text-[15px] font-semibold text-[#0A2A5E]">{new Date(doc.expiration_date).toLocaleDateString('en-GB')}</p>
                        {isExpired && (
                          <span className="inline-block mt-1 text-xs font-bold text-[#B3261E]">Expired</span>
                        )}
                        {isExpiringSoon && !isExpired && (
                          <span className="inline-block mt-1 text-xs font-bold text-[#0369A1]">Due in {diffDays}d</span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* AI Error Display */}
                {doc.extracted_data?.ai_extraction_error ? (
                  <div className="rounded-lg p-4" style={{ backgroundColor: '#FCEAEA', border: '1px solid #B3261E' }}>
                    <div className="flex items-center gap-2 mb-2" style={{ color: '#B3261E' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>
                      </svg>
                      <h4 className="font-bold text-sm">AI Error</h4>
                    </div>
                    <p style={{ fontSize: '13px', color: '#B3261E' }}>{doc.extracted_data.ai_extraction_error}</p>
                  </div>
                ) : doc.extracted_data && Object.keys(doc.extracted_data).length > 0 && (
                  <div>
                    <h4 className="font-bold text-[#0A2A5E] text-base mb-3 pb-2 border-b border-gray-100">
                      Extracted Metadata
                    </h4>
                    <div className="flex flex-col gap-3">
                      {Object.entries(doc.extracted_data).map(([key, value]) => (
                        <div key={key} className="flex flex-col gap-0.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#5a6a8a]">
                            {key.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[14px] text-[#0A2A5E] break-words font-medium leading-snug">
                            {String(value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

