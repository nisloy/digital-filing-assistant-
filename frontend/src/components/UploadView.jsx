import React, { useState, useRef } from 'react';
import { authFetch } from '../api';

export default function UploadView({ fetchDocuments, setCurrentView }) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [aiFailedConfirm, setAiFailedConfirm] = useState(false);
  const [failedFile, setFailedFile] = useState(null);
  const [duplicateInfo, setDuplicateInfo] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const fileInputRef = useRef(null);
  // Privacy choice: read the file with AI (sends it to Google Gemini) or keep it fully on this server
  const [useAi, setUseAi] = useState(() => localStorage.getItem('dfs_use_ai') !== 'false');

  const toggleUseAi = () => {
    setUseAi(prev => {
      localStorage.setItem('dfs_use_ai', String(!prev));
      return !prev;
    });
  };

  const handleFileUpload = async (fileToUpload, options = {}) => {
    const { skipAi = !useAi, allowDuplicate = false, replaceId = null } = options;
    const file = fileToUpload || failedFile || pendingFile;
    if (!file) return;

    // Check file size (20 MB limit per HCD spec)
    if (file.size > 20 * 1024 * 1024) {
      setUploadError('File too large. Choose a file under 20 MB.');
      return;
    }

    setIsUploading(true);
    setUploadSuccess(false);
    setUploadError(null);
    setDuplicateInfo(null);

    if (!skipAi && !allowDuplicate && !replaceId) {
      setAiFailedConfirm(false);
      setFailedFile(file);
    }
    setPendingFile(file);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const params = new URLSearchParams();
      if (skipAi) params.append('skip_ai', 'true');
      if (allowDuplicate) params.append('allow_duplicate', 'true');
      if (replaceId) params.append('replace_id', replaceId);

      const queryString = params.toString() ? `?${params.toString()}` : '';
      const response = await authFetch(`/api/documents/upload${queryString}`, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        setUploadSuccess(true);
        setAiFailedConfirm(false);
        setFailedFile(null);
        setDuplicateInfo(null);
        setPendingFile(null);
        await fetchDocuments();
        setTimeout(() => {
          setCurrentView('dashboard');
          setUploadSuccess(false);
        }, 1800);
      } else {
        const errorData = await response.json().catch(() => null);

        if (response.status === 409 && errorData?.detail?.code === "DUPLICATE_DETECTED") {
          // DUPLICATE DETECTED
          setDuplicateInfo(errorData.detail.existing_document);
          setPendingFile(file);
        } else if (errorData?.detail?.code === "AI_EXTRACTION_FAILED") {
          setAiFailedConfirm(true);
          setUploadError(errorData.detail.message);
        } else {
          setUploadError(errorData?.detail || 'Upload failed. Please try again.');
        }
      }
    } catch {
      setUploadError('Network error. Check your connection and try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleInitialFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleCancelAll = () => {
    setUploadError(null);
    setAiFailedConfirm(false);
    setFailedFile(null);
    setDuplicateInfo(null);
    setPendingFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="max-w-2xl mx-auto pb-12">
      {/* Header */}
      <header className="mb-8">
        <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#0A2A5E' }}>Upload Document</h1>
        <p style={{ fontSize: '16px', color: '#5a6a8a', marginTop: '0.25rem' }}>
          Your file is saved on this Filing Assistant server. You choose whether AI reads it.
        </p>
      </header>

      {/* AI privacy choice */}
      <div className="rounded-xl p-4 mb-6 flex items-start gap-4 border"
           style={{ backgroundColor: useAi ? '#E0F2FE' : '#E8EEF7', borderColor: 'rgba(10,42,94,0.15)' }}>
        <button
          type="button"
          role="switch"
          aria-checked={useAi}
          aria-label="Read this file with AI"
          onClick={toggleUseAi}
          disabled={isUploading}
          className="relative shrink-0 w-12 rounded-full transition-colors mt-0.5"
          style={{ backgroundColor: useAi ? '#0A2A5E' : '#9aabbf', height: '28px', minHeight: '28px' }}>
          <span className="absolute top-1 w-5 h-5 rounded-full bg-white transition-all"
                style={{ left: useAi ? '24px' : '4px' }} />
        </button>
        <div className="flex-1">
          <p className="font-bold text-[#0A2A5E]" style={{ fontSize: '16px' }}>
            {useAi ? 'AI reading is ON' : 'AI reading is OFF'}
          </p>
          <p className="text-[#0A2A5E]" style={{ fontSize: '14px', marginTop: '0.15rem' }}>
            {useAi
              ? 'The file is sent to Google Gemini so it can fill in the category, dates and details for you.'
              : 'The file stays on this server only. You can fill in the category and dates yourself afterwards.'}
          </p>
        </div>
      </div>

      {/* 4. DUPLICATE DETECTION PROMPT (HCD Spec 2.1.11 - Zero Yellow) */}
      {duplicateInfo && (
        <div 
          role="alert" 
          className="rounded-xl p-6 mb-6 flex flex-col gap-4 border"
          style={{ backgroundColor: '#F0F4FA', borderColor: '#0A2A5E' }}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0A2A5E] text-white flex items-center justify-center shrink-0">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
            </div>
            <div className="flex-1">
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0A2A5E' }}>
                Duplicate Document Detected
              </h2>
              <p style={{ fontSize: '14px', color: '#5a6a8a', marginTop: '0.25rem' }}>
                A document with the exact same content fingerprint already exists in your filing system:
              </p>
              
              <div className="bg-white rounded-lg p-3.5 mt-3 border border-gray-200 flex flex-col gap-1">
                <p className="font-bold text-[#0A2A5E] text-sm truncate">
                  {duplicateInfo.filename}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5a6a8a]">
                  <span className="px-2 py-0.5 rounded bg-[#E8EEF7] font-semibold text-[#0A2A5E]">
                    {duplicateInfo.category || 'Uncategorized'}
                  </span>
                  {duplicateInfo.created_at && (
                    <span>Uploaded on {new Date(duplicateInfo.created_at).toLocaleDateString('en-GB')}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-200">
            <button
              onClick={() => handleFileUpload(pendingFile, { replaceId: duplicateInfo.id })}
              disabled={isUploading}
              className="px-4 py-2.5 rounded-lg font-bold text-white transition-opacity hover:opacity-90 min-h-[44px] text-sm flex items-center gap-2"
              style={{ backgroundColor: '#0A2A5E' }}
            >
              Replace Existing File
            </button>

            <button
              onClick={() => handleFileUpload(pendingFile, { allowDuplicate: true })}
              disabled={isUploading}
              className="px-4 py-2.5 rounded-lg font-bold transition-all min-h-[44px] text-sm bg-white text-[#0A2A5E] border-2 border-[#0A2A5E] hover:bg-[#E8EEF7]"
            >
              Keep Both Files
            </button>

            <button
              onClick={handleCancelAll}
              disabled={isUploading}
              className="px-4 py-2.5 rounded-lg font-bold transition-colors min-h-[44px] text-sm text-[#5a6a8a] hover:text-[#0A2A5E]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* AI Error Alert – plain English per HCD spec */}
      {uploadError && !duplicateInfo && (
        <div role="alert" className="flex items-start gap-3 rounded-lg p-4 mb-5" style={{ backgroundColor: '#FCEAEA', border: '1px solid #B3261E', color: '#B3261E' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0" aria-hidden="true">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <div className="flex-1">
            <p className="font-bold" style={{ fontSize: '16px' }}>{aiFailedConfirm ? 'AI Processing Failed' : 'Upload Failed'}</p>
            <p style={{ fontSize: '16px', marginTop: '0.15rem' }}>{uploadError}</p>
            {aiFailedConfirm && (
              <div className="mt-4 flex gap-3">
                <button
                  onClick={() => handleFileUpload(failedFile, { skipAi: true })}
                  className="px-4 py-2 bg-[#B3261E] text-white rounded font-bold hover:opacity-90 min-h-[44px]"
                >
                  Yes, save without AI
                </button>
                <button
                  onClick={handleCancelAll}
                  className="px-4 py-2 border border-[#B3261E] text-[#B3261E] rounded font-bold hover:bg-[#B3261E]/10 min-h-[44px]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
          <button 
            onClick={handleCancelAll} 
            aria-label="Dismiss error"
            className="ml-auto text-[#B3261E] hover:opacity-70 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      )}

      {/* Upload Drop Zone */}
      <div
        role="button"
        tabIndex={isUploading || uploadSuccess ? -1 : 0}
        aria-label="Click or press Enter to select a file"
        onClick={() => !isUploading && !uploadSuccess && fileInputRef.current?.click()}
        onKeyDown={e => e.key === 'Enter' && !isUploading && !uploadSuccess && fileInputRef.current?.click()}
        className="rounded-xl flex flex-col items-center justify-center min-h-[280px] text-center cursor-pointer transition-all p-10"
        style={{
          border: `2px dashed ${isUploading ? '#0A2A5E' : uploadError ? '#B3261E' : '#9aabbf'}`,
          backgroundColor: isUploading ? 'rgba(10,42,94,0.04)' : '#E8EEF7',
        }}>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/*,application/pdf"
          aria-hidden="true"
          disabled={isUploading}
          onChange={handleInitialFileSelect}
        />

        {isUploading ? (
          <>
            <div className="animate-spin rounded-full h-14 w-14 border-4 border-[#E8EEF7] border-t-[#0A2A5E] mb-5"></div>
            <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0A2A5E' }}>Processing Document…</h2>
            <p style={{ fontSize: '16px', color: '#5a6a8a', marginTop: '0.25rem' }}>{useAi ? 'Checking for duplicates and reading the file with AI.' : 'Checking for duplicates and saving the file.'}</p>
          </>

        ) : uploadSuccess ? (
          <>
            <div className="w-16 h-16 rounded-full flex items-center justify-center mb-5" style={{ backgroundColor: '#E6F4EC' }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1B6E3C" strokeWidth="3" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1B6E3C' }}>File saved!</h2>
            <p style={{ fontSize: '16px', color: '#5a6a8a', marginTop: '0.25rem' }}>Redirecting you to the Dashboard…</p>
          </>

        ) : (
          <>
            <div className="w-16 h-16 rounded-full flex items-center justify-center mb-5" style={{ backgroundColor: 'white' }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0A2A5E" strokeWidth="2" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0A2A5E' }}>Click to select a file</h2>
            <p style={{ fontSize: '16px', color: '#5a6a8a', marginTop: '0.25rem', marginBottom: '1.25rem' }}>
              Supports PDF, JPG, and PNG · Max 20 MB · Automatic duplicate detection
            </p>
            <button
              type="button"
              className="px-6 rounded-lg font-bold text-white hover:opacity-90 transition-opacity min-h-[44px]"
              style={{ backgroundColor: '#0A2A5E', fontSize: '16px' }}>
              Select File
            </button>
          </>
        )}
      </div>
    </div>
  );
}
