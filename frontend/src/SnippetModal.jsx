import React, { useState, useEffect, useRef } from 'react';
import { X, Copy, Check, RotateCcw } from 'lucide-react';
import { getLanguageDotClass, formatLanguageLabel, highlightCode } from './codeUtils';

const COMMON_LANGUAGES = [
  'python',
  'javascript',
  'typescript',
  'cpp',
  'c',
  'java',
  'html',
  'css',
  'sql',
  'go',
  'rust',
  'bash',
  'php',
  'ruby',
  'json',
];

export default function SnippetModal({
  isOpen,
  onClose,
  snippet = null,
  onSaved,
  onOpenAi,
}) {
  const [activeTab, setActiveTab] = useState('editor');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('python');
  const [tags, setTags] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');

  const [versions, setVersions] = useState([]);
  const [selectedVersion, setSelectedVersion] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const gutterRef = useRef(null);

  const isEditing = Boolean(snippet && snippet.id);
  const getAuthToken = () => localStorage.getItem('vault_token');

  const fetchVersions = async (snippetId) => {
    try {
      const res = await fetch(`/api/snippets/${snippetId}/versions`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setVersions(data);
        if (data.length > 0) {
          setSelectedVersion(data[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load version history', err);
    }
  };

  useEffect(() => {
    if (snippet) {
      setTitle(snippet.title || '');
      setLanguage(snippet.language || 'python');
      setTags(snippet.tags || '');
      setDescription(snippet.description || '');
      setCode(snippet.code || '');
      if (isEditing) {
        fetchVersions(snippet.id);
      }
    } else {
      setTitle('');
      setLanguage('python');
      setTags('');
      setDescription('');
      setCode('def example():\n    print("Hello, Code Nest")\n');
      setVersions([]);
    }
    setActiveTab('editor');
    setError('');
    setSelectedVersion(null);
  }, [snippet, isOpen, isEditing]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a snippet title');
      return;
    }
    if (!code.trim()) {
      setError('Enter snippet code');
      return;
    }

    setLoading(true);
    setError('');

    const payload = {
      title: title.trim(),
      language: language.toLowerCase().trim(),
      tags: tags.trim(),
      description: description.trim(),
      code,
    };

    try {
      const url = isEditing ? `/api/snippets/${snippet.id}` : '/api/snippets';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to save snippet');

      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRollback = async (versionId) => {
    if (!window.confirm('Restore this version?')) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/snippets/${snippet.id}/rollback/${versionId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Rollback failed');

      setCode(data.code);
      setLanguage(data.language);
      fetchVersions(snippet.id);
      setActiveTab('editor');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const lineCount = Math.max(1, code.split('\n').length);
  const lineNumbersText = Array.from({ length: lineCount }, (_, i) => i + 1).join('\n');

  const subtitleText = isEditing
    ? `Version ${snippet.version_count || versions.length || 1} · ${title || 'Untitled'}`
    : 'Save a new snippet to your library';

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div>
            <h3 className="modal-title">{isEditing ? title || 'Edit snippet' : 'New snippet'}</h3>
            <p className="modal-sub tabular">{subtitleText}</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${activeTab === 'editor' ? 'active' : ''}`}
            onClick={() => setActiveTab('editor')}
          >
            Code editor
          </button>
          {isEditing && (
            <button
              type="button"
              className={`modal-tab ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              Version history <span className="nav-count tabular">{versions.length}</span>
            </button>
          )}
        </div>

        <div className="modal-body">
          {error && <div className="error-banner">{error}</div>}

          {activeTab === 'editor' && (
            <form id="snippet-form" onSubmit={handleSave}>
              <div className="form-grid">
                <div className="field">
                  <label className="field-label">Title</label>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Quick Sort algorithm"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label className="field-label">Language</label>
                  <select
                    className="field-input"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    {COMMON_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {formatLanguageLabel(lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-equal">
                <div className="field">
                  <label className="field-label">Tags</label>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="DSA, Sorting"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label className="field-label">Notes</label>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Short context or complexity note"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>

              <div className="editor-box">
                <div className="editor-bar">
                  <span className="lang-pill">
                    <span className={`lang-dot ${getLanguageDotClass(language)}`} />
                    {formatLanguageLabel(language)}
                  </span>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() =>
                        onOpenAi('photo', code, language, (newCode, newLang) => {
                          setCode(newCode);
                          if (newLang) setLanguage(newLang);
                        })
                      }
                    >
                      Photo to code
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => onOpenAi('fix', code, language, (newCode) => setCode(newCode), true)}
                    >
                      Fix
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => onOpenAi('explain', code, language, null, true)}
                    >
                      Explain
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={handleCopyCode}
                    >
                      {copied ? (
                        <Check size={14} strokeWidth={1.5} color="var(--positive)" />
                      ) : (
                        <Copy size={14} strokeWidth={1.5} />
                      )}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="editor-wrapper">
                  <div className="editor-gutter tabular" ref={gutterRef}>
                    {lineNumbersText}
                  </div>
                  <textarea
                    className="editor-textarea"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    onScroll={(e) => {
                      if (gutterRef.current) {
                        gutterRef.current.scrollTop = e.target.scrollTop;
                      }
                    }}
                    placeholder="Paste or write code"
                    spellCheck="false"
                  />
                </div>
              </div>
            </form>
          )}

          {activeTab === 'history' && (
            <div>
              {versions.length === 0 ? (
                <div className="empty-panel">
                  <p className="empty-copy">No saved snapshots yet</p>
                </div>
              ) : (
                <div className="history-split">
                  <div className="history-list">
                    {versions.map((ver) => (
                      <div
                        key={ver.id}
                        onClick={() => setSelectedVersion(ver)}
                        className={`history-card ${selectedVersion?.id === ver.id ? 'active' : ''}`}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '4px',
                          }}
                        >
                          <span style={{ fontWeight: 500 }}>Version {ver.version_number}</span>
                          <span className="lang-pill">
                            <span className={`lang-dot ${getLanguageDotClass(ver.language)}`} />
                            {formatLanguageLabel(ver.language)}
                          </span>
                        </div>
                        <div className="row-date tabular">
                          {new Date(ver.created_at).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="editor-box">
                    {selectedVersion ? (
                      <>
                        <div className="editor-bar">
                          <span className="tabular" style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                            Version {selectedVersion.version_number} ·{' '}
                            {new Date(selectedVersion.created_at).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => handleRollback(selectedVersion.id)}
                            disabled={loading}
                          >
                            <RotateCcw size={14} strokeWidth={1.5} />
                            Restore version
                          </button>
                        </div>

                        <div className="code-well" style={{ border: 'none', borderRadius: 0, maxHeight: '340px' }}>
                          <div className="code-gutter tabular">
                            {Array.from(
                              { length: Math.max(1, selectedVersion.code.split('\n').length) },
                              (_, i) => i + 1
                            ).join('\n')}
                          </div>
                          <pre className={`code-body scrollable language-${selectedVersion.language}`}>
                            {(() => {
                              const html = highlightCode(selectedVersion.code, selectedVersion.language);
                              return html ? (
                                <code
                                  className={`language-${selectedVersion.language}`}
                                  dangerouslySetInnerHTML={{ __html: html }}
                                />
                              ) : (
                                <code>{selectedVersion.code}</code>
                              );
                            })()}
                          </pre>
                        </div>
                      </>
                    ) : (
                      <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        Select a version on the left to inspect its code
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-foot">
          <kbd className="keycap">Esc</kbd>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            {activeTab === 'editor' && (
              <button
                type="submit"
                form="snippet-form"
                className="btn btn-primary"
                disabled={loading}
              >
                {loading ? 'Saving' : isEditing ? 'Save changes' : 'Create snippet'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
