import Prism from 'prismjs';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-markup';

const LANGUAGE_DOT_MAP = {
  python: 'dot-amber',
  javascript: 'dot-amber',
  typescript: 'dot-teal',
  go: 'dot-teal',
  css: 'dot-teal',
  sql: 'dot-sage',
  bash: 'dot-sage',
  rust: 'dot-copper',
  java: 'dot-copper',
  cpp: 'dot-plum',
  c: 'dot-plum',
  php: 'dot-plum',
};

const LANGUAGE_LABEL_MAP = {
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  cpp: 'C++',
  c: 'C',
  java: 'Java',
  html: 'HTML',
  css: 'CSS',
  sql: 'SQL',
  go: 'Go',
  rust: 'Rust',
  bash: 'Bash',
  php: 'PHP',
  ruby: 'Ruby',
  json: 'JSON',
};

export function getLanguageDotClass(lang) {
  return LANGUAGE_DOT_MAP[lang?.toLowerCase()] || 'dot-neutral';
}

export function formatLanguageLabel(lang) {
  if (!lang) return 'Plain text';
  return LANGUAGE_LABEL_MAP[lang.toLowerCase()] || lang;
}

export function highlightCode(code, language) {
  try {
    const grammar = Prism.languages[language] || Prism.languages[language?.toLowerCase()];
    if (!grammar) return null;
    return Prism.highlight(code, grammar, language);
  } catch {
    return null;
  }
}
