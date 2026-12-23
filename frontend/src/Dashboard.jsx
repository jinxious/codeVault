import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
  Star,
  Trash2,
  Copy,
  Check,
  Camera,
  LogOut,
  LayoutGrid,
  List,
  Hash,
  Menu,
  X,
  Code2,
  AlertCircle,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { getLanguageDotClass, formatLanguageLabel, highlightCode } from './codeUtils';
import SnippetModal from './SnippetModal';
import AiModal from './AiModal';

function formatShortDate(isoDate) {
  try {
    return new Date(isoDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function getPreviewGutter(code) {
  const lines = Math.min(5, Math.max(1, (code || '').split('\n').length));
  return Array.from({ length: lines }, (_, i) => i + 1).join('\n');
}

export default function Dashboard({ userEmail, onLogout }) {
  const [snippets, setSnippets] = useState([]);
  const [allSnippetsSnapshot, setAllSnippetsSnapshot] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isSnippetModalOpen, setIsSnippetModalOpen] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState(null);

  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiInitialTab, setAiInitialTab] = useState('explain');
  const [aiActiveCode, setAiActiveCode] = useState('');
  const [aiActiveLang, setAiActiveLang] = useState('python');
  const [aiApplyCallback, setAiApplyCallback] = useState(null);
  const [aiAutoStart, setAiAutoStart] = useState(false);

  const [copiedId, setCopiedId] = useState(null);
  const searchInputRef = useRef(null);

  const getAuthToken = () => localStorage.getItem('vault_token');

  const fetchSnippets = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      if (selectedLanguage) params.append('language', selectedLanguage);
      if (selectedTag) params.append('tag', selectedTag);
      if (onlyFavorites) params.append('favorite', 'true');

      const res = await fetch(`/api/snippets?${params.toString()}`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });

      if (res.status === 401) {
        onLogout();
        return;
      }

      if (!res.ok) {
        throw new Error('Failed to load snippets');
      }

      const data = await res.json();
      setSnippets(data);
      if (!searchTerm && !selectedLanguage && !selectedTag && !onlyFavorites) {
        setAllSnippetsSnapshot(data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSnippets();
  }, [searchTerm, selectedLanguage, selectedTag, onlyFavorites]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleToggleFavorite = async (e, snippetId) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/snippets/${snippetId}/favorite`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        const updateItem = (list) =>
          list.map((s) => (s.id === snippetId ? { ...s, is_favorite: data.is_favorite } : s));
        setSnippets(updateItem);
        setAllSnippetsSnapshot(updateItem);
      }
    } catch (err) {
      console.error('Failed to toggle favorite', err);
    }
  };

  const handleDeleteSnippet = async (e, snippetId, snippetTitle) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${snippetTitle}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/snippets/${snippetId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      if (res.ok) {
        setSnippets((prev) => prev.filter((s) => s.id !== snippetId));
        setAllSnippetsSnapshot((prev) => prev.filter((s) => s.id !== snippetId));
      }
    } catch (err) {
      setError(`Failed to delete snippet: ${err.message}`);
    }
  };

  const handleCopyCode = (e, snippetId, code) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedId(snippetId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenCreate = () => {
    setEditingSnippet(null);
    setIsSnippetModalOpen(true);
  };

  const handleOpenEdit = (snippet) => {
    setEditingSnippet(snippet);
    setIsSnippetModalOpen(true);
  };

  const handleApplyFixToSnippet = async (snip, fixedCode, newLang) => {
    const res = await fetch(`/api/snippets/${snip.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getAuthToken()}`,
      },
      body: JSON.stringify({
        title: snip.title,
        language: (newLang || snip.language || 'python').toLowerCase().trim(),
        tags: snip.tags || '',
        description: snip.description || '',
        code: fixedCode,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to save fixed code');
    }
    await fetchSnippets();
  };

  const handleOpenAi = (tab, code = '', lang = 'python', applyCb = null, autoStart = false) => {
    setAiInitialTab(tab);
    setAiActiveCode(code);
    setAiActiveLang(lang);
    setAiApplyCallback(() => applyCb);
    setAiAutoStart(autoStart);
    setIsAiModalOpen(true);
  };

  const clearFilters = () => {
    setSelectedLanguage('');
    setSelectedTag('');
    setOnlyFavorites(false);
    setSearchTerm('');
  };

  const catalog = allSnippetsSnapshot.length > 0 ? allSnippetsSnapshot : snippets;

  const languageCounts = catalog.reduce((acc, s) => {
    if (s.language) {
      const key = s.language.toLowerCase();
      acc[key] = (acc[key] || 0) + 1;
    }
    return acc;
  }, {});

  const tagCounts = catalog.reduce((acc, s) => {
    if (s.tags) {
      s.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((t) => {
          acc[t] = (acc[t] || 0) + 1;
        });
    }
    return acc;
  }, {});

  const starredCount = catalog.filter((s) => s.is_favorite).length;
  const hasFilters = !!(searchTerm || selectedLanguage || selectedTag || onlyFavorites);

  const sectionHeading = selectedLanguage
    ? formatLanguageLabel(selectedLanguage)
    : selectedTag
      ? `#${selectedTag}`
      : onlyFavorites
        ? 'Starred snippets'
        : 'All snippets';

  return (
    <div className="app-shell">
      {/* LEFT RAIL */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div>
          <div className="brand-row" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <BrandMark />
              <span className="brand-name">Code Nest</span>
            </div>
            {mobileMenuOpen && (
              <button
                className="icon-btn"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="nav-section-label">Library</div>
          <div className="nav-list">
            <button
              className={`nav-row ${!onlyFavorites && !selectedLanguage && !selectedTag ? 'active' : ''}`}
              onClick={() => {
                setOnlyFavorites(false);
                setSelectedLanguage('');
                setSelectedTag('');
                setMobileMenuOpen(false);
              }}
            >
              <span className="nav-row-left">
                <span className="icon-box">
                  <LayoutGrid size={16} strokeWidth={1.5} />
                </span>
                <span className="nav-row-label">All snippets</span>
              </span>
              <span className="nav-count tabular">{catalog.length}</span>
            </button>

            <button
              className={`nav-row ${onlyFavorites ? 'active' : ''}`}
              onClick={() => {
                setOnlyFavorites(true);
                setSelectedLanguage('');
                setSelectedTag('');
                setMobileMenuOpen(false);
              }}
            >
              <span className="nav-row-left">
                <span className="icon-box">
                  <Star size={16} strokeWidth={1.5} />
                </span>
                <span className="nav-row-label">Starred</span>
              </span>
              <span className="nav-count tabular">{starredCount}</span>
            </button>
          </div>

          {Object.keys(languageCounts).length > 0 && (
            <>
              <div className="nav-section-label">Languages</div>
              <div className="nav-list">
                {Object.entries(languageCounts).map(([lang, count]) => (
                  <button
                    key={lang}
                    className={`nav-row ${selectedLanguage === lang ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedLanguage(selectedLanguage === lang ? '' : lang);
                      setSelectedTag('');
                      setOnlyFavorites(false);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <span className="nav-row-left">
                      <span className="icon-box">
                        <span className={`lang-dot ${getLanguageDotClass(lang)}`} />
                      </span>
                      <span className="nav-row-label">{formatLanguageLabel(lang)}</span>
                    </span>
                    <span className="nav-count tabular">{count}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {Object.keys(tagCounts).length > 0 && (
            <>
              <div className="nav-section-label">Tags</div>
              <div className="nav-list">
                {Object.entries(tagCounts).map(([tag, count]) => (
                  <button
                    key={tag}
                    className={`nav-row ${selectedTag === tag ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedTag(selectedTag === tag ? '' : tag);
                      setSelectedLanguage('');
                      setOnlyFavorites(false);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <span className="nav-row-left">
                      <span className="icon-box">
                        <Hash size={16} strokeWidth={1.5} />
                      </span>
                      <span className="nav-row-label">{tag}</span>
                    </span>
                    <span className="nav-count tabular">{count}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="user-meta">
            <span className="user-email">{userEmail}</span>
            <span className="user-plan tabular">
              {catalog.length} {catalog.length === 1 ? 'snippet' : 'snippets'} saved
            </span>
          </div>
          <button className="icon-btn" title="Sign out" onClick={onLogout} aria-label="Sign out">
            <LogOut size={16} strokeWidth={1.5} />
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={16} strokeWidth={1.5} />
            </button>

            <div className="search-wrap">
              <span className="search-icon">
                <Search size={16} strokeWidth={1.5} />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                className="search-input"
                placeholder="Search snippets"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <kbd className="keycap search-keycap">/</kbd>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              className="btn btn-secondary"
              onClick={() =>
                handleOpenAi('photo', '', 'python', (extractedCode, lang) => {
                  setEditingSnippet({
                    title: 'Extracted snippet',
                    code: extractedCode,
                    language: lang,
                    tags: 'Photo',
                  });
                  setIsSnippetModalOpen(true);
                })
              }
            >
              <Camera size={16} strokeWidth={1.5} />
              Photo to code
            </button>

            <button className="btn btn-primary" onClick={handleOpenCreate}>
              <Plus size={16} strokeWidth={1.5} />
              New snippet
            </button>
          </div>
        </header>

        <main className="workspace">
          <div className="page-header">
            <div>
              <h1 className="page-title">{sectionHeading}</h1>
              <p className="page-subtitle">
                Personal code repository with version snapshots and Hinglish study notes
              </p>
            </div>

            <div className="header-controls">
              {hasFilters && (
                <button className="btn btn-sm btn-ghost" onClick={clearFilters}>
                  Reset filters
                </button>
              )}

              <div className="view-switcher">
                <button
                  className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                  onClick={() => setViewMode('grid')}
                  title="Grid view"
                >
                  <LayoutGrid size={14} strokeWidth={1.5} />
                  Grid
                </button>
                <button
                  className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
                  onClick={() => setViewMode('list')}
                  title="List view"
                >
                  <List size={14} strokeWidth={1.5} />
                  List
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="error-banner">
              <AlertCircle size={16} strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="empty-panel">
              <p className="empty-copy">Loading Code Nest</p>
            </div>
          ) : snippets.length === 0 ? (
            <div className="empty-panel">
              <div className="empty-icon-box">
                <Code2 size={18} strokeWidth={1.5} />
              </div>
              <h3 className="empty-title">
                {hasFilters ? 'No matching snippets' : 'No snippets yet'}
              </h3>
              <p className="empty-copy">
                {hasFilters
                  ? 'Try adjusting your search query or active filters'
                  : 'Create your first snippet or extract code from a photo'}
              </p>
              {hasFilters ? (
                <button className="btn btn-secondary" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : (
                <button className="btn btn-primary" onClick={handleOpenCreate}>
                  <Plus size={16} strokeWidth={1.5} />
                  New snippet
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="snippet-grid">
              {snippets.map((snip) => {
                const html = highlightCode(snip.code, snip.language);
                const tags = snip.tags
                  ? snip.tags.split(',').map((t) => t.trim()).filter(Boolean)
                  : [];

                return (
                  <article
                    key={snip.id}
                    className="snippet-card"
                    onClick={() => handleOpenEdit(snip)}
                  >
                    <div className="card-top">
                      <div className="card-meta-left">
                        <span className="lang-pill">
                          <span className={`lang-dot ${getLanguageDotClass(snip.language)}`} />
                          {formatLanguageLabel(snip.language)}
                        </span>
                        <span className="meta-sep">·</span>
                        <span className="version-tag tabular">v{snip.version_count}</span>
                        <span className="meta-sep">·</span>
                        <span className="tabular" style={{ color: 'var(--text-muted)' }}>
                          {formatShortDate(snip.updated_at)}
                        </span>
                      </div>

                      <div className="card-actions-top" onClick={(e) => e.stopPropagation()}>
                        <button
                          className={`icon-btn ${snip.is_favorite ? 'starred' : ''}`}
                          title={snip.is_favorite ? 'Remove star' : 'Star snippet'}
                          onClick={(e) => handleToggleFavorite(e, snip.id)}
                        >
                          <Star
                            size={16}
                            strokeWidth={1.5}
                            fill={snip.is_favorite ? 'currentColor' : 'none'}
                          />
                        </button>
                        <button
                          className="icon-btn"
                          title="Copy code"
                          onClick={(e) => handleCopyCode(e, snip.id, snip.code)}
                        >
                          {copiedId === snip.id ? (
                            <Check size={16} strokeWidth={1.5} color="var(--positive)" />
                          ) : (
                            <Copy size={16} strokeWidth={1.5} />
                          )}
                        </button>
                        <button
                          className="icon-btn danger"
                          title="Delete snippet"
                          onClick={(e) => handleDeleteSnippet(e, snip.id, snip.title)}
                        >
                          <Trash2 size={16} strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h2 className="card-title">{snip.title}</h2>
                      {snip.description && <p className="card-desc">{snip.description}</p>}
                    </div>

                    <div className="code-well">
                      <div className="code-gutter">{getPreviewGutter(snip.code)}</div>
                      <pre className={`code-body language-${snip.language}`}>
                        {html ? (
                          <code
                            className={`language-${snip.language}`}
                            dangerouslySetInnerHTML={{ __html: html }}
                          />
                        ) : (
                          <code>{snip.code}</code>
                        )}
                      </pre>
                    </div>

                    <div className="card-footer">
                      {tags.length > 0 && (
                        <div className="tag-row">
                          {tags.map((t, idx) => (
                            <span key={idx} className="tag-chip">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="card-ai-btns" onClick={(e) => e.stopPropagation()}>
                        <button
                          className="btn btn-sm btn-ghost"
                          onClick={() => handleOpenAi('explain', snip.code, snip.language, null, true)}
                        >
                          Explain
                        </button>
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() =>
                            handleOpenAi(
                              'fix',
                              snip.code,
                              snip.language,
                              (fixedCode, lang) => handleApplyFixToSnippet(snip, fixedCode, lang),
                              true
                            )
                          }
                        >
                          Fix
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="snippet-table">
              <div className="table-header">
                <span />
                <span>Title</span>
                <span>Language</span>
                <span className="col-hide-sm">Version</span>
                <span className="col-hide-sm">Updated</span>
                <span style={{ textAlign: 'right' }}>Actions</span>
              </div>

              {snippets.map((snip) => (
                <div
                  key={snip.id}
                  className="table-row"
                  onClick={() => handleOpenEdit(snip)}
                >
                  <button
                    className={`icon-btn ${snip.is_favorite ? 'starred' : ''}`}
                    onClick={(e) => handleToggleFavorite(e, snip.id)}
                    title={snip.is_favorite ? 'Remove star' : 'Star snippet'}
                  >
                    <Star
                      size={16}
                      strokeWidth={1.5}
                      fill={snip.is_favorite ? 'currentColor' : 'none'}
                    />
                  </button>

                  <span className="row-title">{snip.title}</span>

                  <span className="lang-pill">
                    <span className={`lang-dot ${getLanguageDotClass(snip.language)}`} />
                    {formatLanguageLabel(snip.language)}
                  </span>

                  <span className="version-tag tabular col-hide-sm">v{snip.version_count}</span>

                  <span className="row-date tabular col-hide-sm">
                    {formatShortDate(snip.updated_at)}
                  </span>

                  <div
                    style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => handleOpenAi('explain', snip.code, snip.language, null, true)}
                    >
                      Explain
                    </button>
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() =>
                        handleOpenAi(
                          'fix',
                          snip.code,
                          snip.language,
                          (fixedCode, lang) => handleApplyFixToSnippet(snip, fixedCode, lang),
                          true
                        )
                      }
                    >
                      Fix
                    </button>
                    <button
                      className="icon-btn"
                      onClick={(e) => handleCopyCode(e, snip.id, snip.code)}
                      title="Copy code"
                    >
                      {copiedId === snip.id ? (
                        <Check size={16} strokeWidth={1.5} color="var(--positive)" />
                      ) : (
                        <Copy size={16} strokeWidth={1.5} />
                      )}
                    </button>
                    <button
                      className="icon-btn danger"
                      onClick={(e) => handleDeleteSnippet(e, snip.id, snip.title)}
                      title="Delete snippet"
                    >
                      <Trash2 size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      <SnippetModal
        isOpen={isSnippetModalOpen}
        onClose={() => setIsSnippetModalOpen(false)}
        snippet={editingSnippet}
        onSaved={fetchSnippets}
        onOpenAi={handleOpenAi}
      />

      <AiModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        initialTab={aiInitialTab}
        activeSnippetCode={aiActiveCode}
        activeSnippetLanguage={aiActiveLang}
        onApplyCode={aiApplyCallback}
        autoStart={aiAutoStart}
      />
    </div>
  );
}
