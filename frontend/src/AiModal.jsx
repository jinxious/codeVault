import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Upload, AlertCircle } from 'lucide-react';
import { getLanguageDotClass, formatLanguageLabel } from './codeUtils';

export default function AiModal({
  isOpen,
  onClose,
  initialTab = 'explain',
  activeSnippetCode = '',
  activeSnippetLanguage = 'python',
  onApplyCode,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [extractedCode, setExtractedCode] = useState('');
  const [extractedLang, setExtractedLang] = useState('python');

  const [fixResult, setFixResult] = useState(null);
  const [explainResult, setExplainResult] = useState(null);

  useEffect(() => {
    setActiveTab(initialTab);
    setError('');
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getAuthToken = () => localStorage.getItem('vault_token');

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedImage(file);
      setImagePreview(URL.createObjectURL(file));
      setError('');
    }
  };

  const handleExtractPhoto = async () => {
    if (!selectedImage) {
      setError('Select an image first');
      return;
    }

    setLoading(true);
    setError('');
    const formData = new FormData();
    formData.append('file', selectedImage);

    try {
      const res = await fetch('/api/ai/photo-to-code', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to extract code');

      setExtractedCode(data.extracted_code || '');
      setExtractedLang(data.language || 'python');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSmartFix = async () => {
    if (!activeSnippetCode) {
      setError('No code provided to analyze');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/smart-fix', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          code: activeSnippetCode,
          language: activeSnippetLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Analysis failed');
      setFixResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExplainCode = async () => {
    if (!activeSnippetCode) {
      setError('No code provided to explain');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          code: activeSnippetCode,
          language: activeSnippetLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Explanation failed');
      setExplainResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel narrow">
        <div className="modal-head">
          <div>
            <h3 className="modal-title">Code analysis and study notes</h3>
            <p className="modal-sub">
              Extract code from images, check edge cases, or read line-by-line in Hinglish
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${activeTab === 'explain' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('explain');
              setError('');
            }}
          >
            Hinglish explanation
          </button>
          <button
            type="button"
            className={`modal-tab ${activeTab === 'fix' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('fix');
              setError('');
            }}
          >
            Smart fix
          </button>
          <button
            type="button"
            className={`modal-tab ${activeTab === 'photo' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('photo');
              setError('');
            }}
          >
            Photo to code
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div className="error-banner">
              <AlertCircle size={16} strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: PHOTO TO CODE */}
          {activeTab === 'photo' && (
            <div className="form-grid-equal" style={{ marginBottom: 0 }}>
              <div className="upload-dropzone">
                <input
                  type="file"
                  accept="image/*"
                  id="photo-upload"
                  style={{ display: 'none' }}
                  onChange={handleImageChange}
                />
                <label htmlFor="photo-upload" className="upload-trigger">
                  <span
                    className="icon-box"
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: 'var(--r-md)',
                      background: 'var(--bg-raised)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Upload size={16} strokeWidth={1.5} />
                  </span>
                  <span style={{ fontWeight: 500, fontSize: '13px' }}>
                    {selectedImage ? selectedImage.name : 'Select screenshot or notebook photo'}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    PNG, JPG, WEBP
                  </span>
                </label>

                {imagePreview && (
                  <div className="upload-preview">
                    <img src={imagePreview} alt="Selected code screenshot" />
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={handleExtractPhoto}
                  disabled={loading || !selectedImage}
                >
                  {loading ? 'Extracting code' : 'Extract code'}
                </button>
              </div>

              <div className="editor-box">
                <div className="editor-bar">
                  <span className="lang-pill">
                    <span className={`lang-dot ${getLanguageDotClass(extractedLang)}`} />
                    {formatLanguageLabel(extractedLang)}
                  </span>
                  {extractedCode && (
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => handleCopy(extractedCode)}
                    >
                      {copied ? (
                        <Check size={14} strokeWidth={1.5} color="var(--positive)" />
                      ) : (
                        <Copy size={14} strokeWidth={1.5} />
                      )}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                <textarea
                  className="editor-textarea"
                  style={{ minHeight: '240px', padding: '12px 14px' }}
                  value={extractedCode}
                  onChange={(e) => setExtractedCode(e.target.value)}
                  placeholder="Extracted code appears here"
                  spellCheck="false"
                />
              </div>
            </div>
          )}

          {/* TAB 2: SMART FIX */}
          {activeTab === 'fix' && (
            <div>
              {!fixResult ? (
                <div className="empty-panel" style={{ padding: '40px 24px' }}>
                  <p className="empty-copy">
                    Inspect {formatLanguageLabel(activeSnippetLanguage)} snippet for syntax errors, logic bugs, and missing edge cases
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSmartFix}
                    disabled={loading}
                  >
                    {loading ? 'Analyzing code' : 'Run smart fix'}
                  </button>
                </div>
              ) : (
                <div>
                  <div className="issues-panel">
                    <div className="issues-title">
                      <AlertCircle size={16} strokeWidth={1.5} />
                      <span>Issues detected</span>
                    </div>
                    <ul className="issues-list">
                      {fixResult.issues &&
                        fixResult.issues.map((issue, idx) => <li key={idx}>{issue}</li>)}
                    </ul>
                  </div>

                  <div className="editor-box" style={{ marginBottom: '12px' }}>
                    <div className="editor-bar">
                      <span style={{ fontSize: '12.5px', color: 'var(--positive)', fontWeight: 500 }}>
                        Suggested fix
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => handleCopy(fixResult.fixed_code)}
                      >
                        {copied ? (
                          <Check size={14} strokeWidth={1.5} color="var(--positive)" />
                        ) : (
                          <Copy size={14} strokeWidth={1.5} />
                        )}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <div className="code-well" style={{ border: 'none', borderRadius: 0, maxHeight: '240px' }}>
                      <div className="code-gutter tabular">
                        {Array.from(
                          { length: Math.max(1, (fixResult.fixed_code || '').split('\n').length) },
                          (_, i) => i + 1
                        ).join('\n')}
                      </div>
                      <pre className="code-body scrollable">
                        <code>{fixResult.fixed_code}</code>
                      </pre>
                    </div>
                  </div>

                  {fixResult.explanation && (
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {fixResult.explanation}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HINGLISH EXPLANATION */}
          {activeTab === 'explain' && (
            <div>
              {!explainResult ? (
                <div className="empty-panel" style={{ padding: '40px 24px' }}>
                  <p className="empty-copy">
                    Generate a line-by-line Hinglish walkthrough with time and space complexity for this {formatLanguageLabel(activeSnippetLanguage)} snippet
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleExplainCode}
                    disabled={loading}
                  >
                    {loading ? 'Writing explanation' : 'Explain in Hinglish'}
                  </button>
                </div>
              ) : (
                <div>
                  <div className="complexity-row">
                    <div className="stat-tile">
                      <span className="stat-label">Time complexity</span>
                      <span className="stat-value accent tabular">
                        {explainResult.time_complexity || 'O(n)'}
                      </span>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-label">Space complexity</span>
                      <span className="stat-value tabular">
                        {explainResult.space_complexity || 'O(1)'}
                      </span>
                    </div>
                  </div>

                  <div className="prose-panel">{explainResult.explanation}</div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-foot">
          <kbd className="keycap">Esc</kbd>
          <div style={{ display: 'flex', gap: '8px' }}>
            {activeTab === 'fix' && fixResult && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setFixResult(null)}
              >
                Re-run analysis
              </button>
            )}
            {activeTab === 'explain' && explainResult && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setExplainResult(null)}
              >
                Explain again
              </button>
            )}

            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>

            {activeTab === 'photo' && extractedCode && onApplyCode && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onApplyCode(extractedCode, extractedLang);
                  onClose();
                }}
              >
                Use in editor
              </button>
            )}

            {activeTab === 'fix' && fixResult && onApplyCode && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onApplyCode(fixResult.fixed_code, activeSnippetLanguage);
                  onClose();
                }}
              >
                Apply to snippet
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
