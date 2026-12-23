import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Copy, Check, Upload, AlertCircle } from 'lucide-react';
import { getLanguageDotClass, formatLanguageLabel, highlightCode } from './codeUtils';
import AiProgressButton from './AiProgressButton';

const EXPLAIN_STAGES = [
  'Reading snippet',
  'Drafting notes',
  'Complexity',
];

const FIX_STAGES = [
  'Parsing syntax',
  'Checking bugs',
  'Preparing fix',
];

const PHOTO_STAGES = [
  'Uploading image',
  'Reading code',
  'Formatting',
];

export default function AiModal({
  isOpen,
  onClose,
  initialTab = 'explain',
  activeSnippetCode = '',
  activeSnippetLanguage = 'python',
  onApplyCode,
  autoStart = false,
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
  const [applying, setApplying] = useState(false);

  const abortRef = useRef(null);
  const getAuthToken = () => localStorage.getItem('vault_token');

  const cancelActiveRequest = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setLoading(false);
  }, []);

  const runJsonTask = useCallback(
    async (endpoint, onSuccess) => {
      if (!activeSnippetCode) {
        setError('No code provided');
        return;
      }

      cancelActiveRequest();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError('');
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${getAuthToken()}`,
          },
          body: JSON.stringify({
            code: activeSnippetCode,
            language: activeSnippetLanguage,
          }),
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Request failed');
        onSuccess(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    },
    [activeSnippetCode, activeSnippetLanguage, cancelActiveRequest]
  );

  const handleSmartFix = useCallback(() => {
    runJsonTask('/api/ai/smart-fix', setFixResult);
  }, [runJsonTask]);

  const handleExplainCode = useCallback(() => {
    runJsonTask('/api/ai/explain', setExplainResult);
  }, [runJsonTask]);

  useEffect(() => {
    if (!isOpen) {
      cancelActiveRequest();
      return;
    }

    setActiveTab(initialTab);
    setError('');
    setFixResult(null);
    setExplainResult(null);

    if (autoStart && activeSnippetCode) {
      if (initialTab === 'explain') {
        handleExplainCode();
      } else if (initialTab === 'fix') {
        handleSmartFix();
      }
    }
  }, [
    isOpen,
    initialTab,
    autoStart,
    activeSnippetCode,
    cancelActiveRequest,
    handleExplainCode,
    handleSmartFix,
  ]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        cancelActiveRequest();
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose, cancelActiveRequest]);

  if (!isOpen) return null;

  const estimatedCodeSeconds = Math.min(
    10,
    Math.max(4, Math.round(3 + (activeSnippetCode?.length || 0) / 400))
  );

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

    cancelActiveRequest();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    const formData = new FormData();
    formData.append('file', selectedImage);

    try {
      const res = await fetch('/api/ai/photo-to-code', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
        body: formData,
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to extract code');

      setExtractedCode(data.extracted_code || '');
      setExtractedLang(data.language || 'python');
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleModalClose = () => {
    cancelActiveRequest();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleModalClose();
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
          <button className="icon-btn" onClick={handleModalClose} aria-label="Close modal">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${activeTab === 'explain' ? 'active' : ''}`}
            onClick={() => {
              cancelActiveRequest();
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
              cancelActiveRequest();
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
              cancelActiveRequest();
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

                <AiProgressButton
                  label="Extract code"
                  loading={loading}
                  stages={PHOTO_STAGES}
                  estimatedSeconds={14}
                  disabled={!selectedImage}
                  onStart={handleExtractPhoto}
                  onCancel={cancelActiveRequest}
                />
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
                  <AiProgressButton
                    label="Run smart fix"
                    loading={loading}
                    stages={FIX_STAGES}
                    estimatedSeconds={estimatedCodeSeconds}
                    onStart={handleSmartFix}
                    onCancel={cancelActiveRequest}
                  />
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
                      <pre className={`code-body scrollable language-${activeSnippetLanguage}`}>
                        {(() => {
                          const html = highlightCode(fixResult.fixed_code, activeSnippetLanguage);
                          return html ? (
                            <code
                              className={`language-${activeSnippetLanguage}`}
                              dangerouslySetInnerHTML={{ __html: html }}
                            />
                          ) : (
                            <code>{fixResult.fixed_code}</code>
                          );
                        })()}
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
                  <AiProgressButton
                    label="Explain in Hinglish"
                    loading={loading}
                    stages={EXPLAIN_STAGES}
                    estimatedSeconds={estimatedCodeSeconds}
                    onStart={handleExplainCode}
                    onCancel={cancelActiveRequest}
                  />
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
                onClick={() => {
                  setFixResult(null);
                  handleSmartFix();
                }}
              >
                Re-run analysis
              </button>
            )}
            {activeTab === 'explain' && explainResult && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setExplainResult(null);
                  handleExplainCode();
                }}
              >
                Explain again
              </button>
            )}

            <button type="button" className="btn btn-secondary" onClick={handleModalClose}>
              Close
            </button>

            {activeTab === 'photo' && extractedCode && onApplyCode && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onApplyCode(extractedCode, extractedLang);
                  handleModalClose();
                }}
              >
                Use in editor
              </button>
            )}

            {activeTab === 'fix' && fixResult && onApplyCode && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={applying}
                onClick={async () => {
                  if (!fixResult.fixed_code) return;
                  setApplying(true);
                  setError('');
                  try {
                    await onApplyCode(fixResult.fixed_code, activeSnippetLanguage);
                    handleModalClose();
                  } catch (err) {
                    setError(err.message || 'Failed to apply fix');
                  } finally {
                    setApplying(false);
                  }
                }}
              >
                {applying ? 'Applying fix' : 'Apply & save fix'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
