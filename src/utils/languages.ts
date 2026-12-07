import type { Extension } from '@codemirror/state';
import { StreamLanguage } from '@codemirror/language';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { rust } from '@codemirror/lang-rust';
import { go } from '@codemirror/lang-go';
import { php } from '@codemirror/lang-php';
import { html } from '@codemirror/lang-html';
import { xml } from '@codemirror/lang-xml';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import { markdown } from '@codemirror/lang-markdown';
import { sql } from '@codemirror/lang-sql';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { properties } from '@codemirror/legacy-modes/mode/properties';
import { diff } from '@codemirror/legacy-modes/mode/diff';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import type { FunctionSymbol, LanguageId } from '../types/npp';

export interface LanguageMeta {
  id: LanguageId;
  label: string;
  group: string;
  extensions: string[];
  lineComment: string;
}

export const LANGUAGES: LanguageMeta[] = [
  { id: 'plaintext', label: 'Normal text', group: 'Plain', extensions: ['txt', 'log', 'text'], lineComment: '//' },
  { id: 'c', label: 'C', group: 'C', extensions: ['c', 'h'], lineComment: '//' },
  { id: 'cpp', label: 'C++', group: 'C', extensions: ['cpp', 'cc', 'cxx', 'hpp', 'hh'], lineComment: '//' },
  { id: 'css', label: 'CSS', group: 'C', extensions: ['css'], lineComment: '/*' },
  { id: 'diff', label: 'Diff / Patch', group: 'D', extensions: ['diff', 'patch'], lineComment: '#' },
  { id: 'go', label: 'Go', group: 'G', extensions: ['go'], lineComment: '//' },
  { id: 'html', label: 'HTML', group: 'H', extensions: ['html', 'htm'], lineComment: '<!--' },
  { id: 'ini', label: 'INI / Properties', group: 'I', extensions: ['ini', 'cfg', 'conf', 'properties', 'env'], lineComment: '#' },
  { id: 'java', label: 'Java', group: 'J', extensions: ['java'], lineComment: '//' },
  { id: 'javascript', label: 'JavaScript', group: 'J', extensions: ['js', 'mjs', 'cjs'], lineComment: '//' },
  { id: 'jsx', label: 'JavaScript (JSX)', group: 'J', extensions: ['jsx'], lineComment: '//' },
  { id: 'json', label: 'JSON', group: 'J', extensions: ['json', 'jsonc'], lineComment: '//' },
  { id: 'lua', label: 'Lua', group: 'L', extensions: ['lua'], lineComment: '--' },
  { id: 'markdown', label: 'Markdown', group: 'M', extensions: ['md', 'markdown'], lineComment: '<!--' },
  { id: 'perl', label: 'Perl', group: 'P', extensions: ['pl', 'pm'], lineComment: '#' },
  { id: 'php', label: 'PHP', group: 'P', extensions: ['php'], lineComment: '//' },
  { id: 'powershell', label: 'PowerShell', group: 'P', extensions: ['ps1', 'psm1'], lineComment: '#' },
  { id: 'python', label: 'Python', group: 'P', extensions: ['py', 'pyw'], lineComment: '#' },
  { id: 'ruby', label: 'Ruby', group: 'R', extensions: ['rb'], lineComment: '#' },
  { id: 'rust', label: 'Rust', group: 'R', extensions: ['rs'], lineComment: '//' },
  { id: 'scss', label: 'SCSS / Less', group: 'S', extensions: ['scss', 'sass', 'less'], lineComment: '//' },
  { id: 'shell', label: 'Shell / Bash', group: 'S', extensions: ['sh', 'bash', 'zsh'], lineComment: '#' },
  { id: 'sql', label: 'SQL', group: 'S', extensions: ['sql'], lineComment: '--' },
  { id: 'typescript', label: 'TypeScript', group: 'T', extensions: ['ts', 'mts', 'cts'], lineComment: '//' },
  { id: 'tsx', label: 'TypeScript (TSX)', group: 'T', extensions: ['tsx'], lineComment: '//' },
  { id: 'xml', label: 'XML / SVG', group: 'X', extensions: ['xml', 'svg', 'gradle', 'plist'], lineComment: '<!--' },
  { id: 'yaml', label: 'YAML', group: 'Y', extensions: ['yml', 'yaml'], lineComment: '#' },
];

export function detectLanguageFromFilename(filename: string): LanguageId {
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) {
    if (lower === 'dockerfile' || lower === 'makefile') return 'shell';
    return 'plaintext';
  }
  const ext = lower.slice(dotIdx + 1);
  const found = LANGUAGES.find((l) => l.extensions.includes(ext));
  return found ? found.id : 'plaintext';
}

export function getLanguageMeta(id: LanguageId): LanguageMeta {
  return LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];
}

export function getCodeMirrorLanguageExtension(id: LanguageId): Extension {
  switch (id) {
    case 'javascript':
      return javascript();
    case 'jsx':
      return javascript({ jsx: true });
    case 'typescript':
      return javascript({ typescript: true });
    case 'tsx':
      return javascript({ typescript: true, jsx: true });
    case 'python':
      return python();
    case 'c':
    case 'cpp':
      return cpp();
    case 'java':
      return java();
    case 'rust':
      return rust();
    case 'go':
      return go();
    case 'php':
      return php();
    case 'html':
      return html();
    case 'xml':
      return xml();
    case 'css':
    case 'scss':
      return css();
    case 'json':
      return json();
    case 'yaml':
      return yaml();
    case 'markdown':
      return markdown();
    case 'sql':
      return sql();
    case 'shell':
      return StreamLanguage.define(shell);
    case 'powershell':
      return StreamLanguage.define(powerShell);
    case 'ini':
      return StreamLanguage.define(properties);
    case 'diff':
      return StreamLanguage.define(diff);
    case 'lua':
      return StreamLanguage.define(lua);
    case 'perl':
      return StreamLanguage.define(perl);
    case 'ruby':
      return StreamLanguage.define(ruby);
    case 'plaintext':
    default:
      return [];
  }
}

export function extractFunctionSymbols(content: string, language: LanguageId): FunctionSymbol[] {
  const lines = content.split(/\r\n|\r|\n/);
  const symbols: FunctionSymbol[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    if (language === 'markdown') {
      const m = line.match(/^(#{1,4})\s+(.+)/);
      if (m) symbols.push({ name: m[2].trim(), kind: 'heading', line: lineNum });
      continue;
    }

    if (language === 'json') {
      const m = line.match(/^\s*"([^"]+)"\s*:\s*(\{|\[)/);
      if (m) symbols.push({ name: m[1], kind: 'key', line: lineNum });
      continue;
    }

    if (language === 'python') {
      const cls = line.match(/^\s*class\s+([A-Za-z_]\w*)/);
      if (cls) {
        symbols.push({ name: cls[1], kind: 'class', line: lineNum });
        continue;
      }
      const fn = line.match(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/);
      if (fn) symbols.push({ name: fn[1], kind: 'function', line: lineNum });
      continue;
    }

    if (language === 'rust') {
      const st = line.match(/^\s*(?:pub\s+)?(?:struct|enum|trait|impl)\s+([A-Za-z_]\w*)/);
      if (st) {
        symbols.push({ name: st[1], kind: 'class', line: lineNum });
        continue;
      }
      const fn = line.match(/^\s*(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)/);
      if (fn) symbols.push({ name: fn[1], kind: 'function', line: lineNum });
      continue;
    }

    if (language === 'go') {
      const st = line.match(/^\s*type\s+([A-Za-z_]\w*)\s+(?:struct|interface)/);
      if (st) {
        symbols.push({ name: st[1], kind: 'class', line: lineNum });
        continue;
      }
      const fn = line.match(/^\s*func\s+(?:\([^)]+\)\s*)?([A-Za-z_]\w*)\s*\(/);
      if (fn) symbols.push({ name: fn[1], kind: 'function', line: lineNum });
      continue;
    }

    // JS / TS / Java / C / C++ / PHP / CSS
    const clsMatch = line.match(/^\s*(?:export\s+)?(?:abstract\s+)?(?:class|interface|struct|enum)\s+([A-Za-z_]\w*)/);
    if (clsMatch) {
      symbols.push({ name: clsMatch[1], kind: 'class', line: lineNum });
      continue;
    }

    const fnMatch = line.match(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s+([A-Za-z_$][\w$]*)\s*\(/);
    if (fnMatch) {
      symbols.push({ name: fnMatch[1], kind: 'function', line: lineNum });
      continue;
    }

    const arrowMatch = line.match(/^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/);
    if (arrowMatch) {
      symbols.push({ name: arrowMatch[1], kind: 'function', line: lineNum });
      continue;
    }

    const cppOrJavaMethod = line.match(/^\s*(?:public|private|protected|static|virtual|inline|explicit|void|int|bool|float|double|auto|std::\w+|[A-Z]\w*)\s+(?:[\w:*&<>]+\s+)?([A-Za-z_]\w*)\s*\([^;]*\)\s*(?:const\s*)?(?:noexcept\s*)?(?:\{|$)/);
    if (cppOrJavaMethod && !['if', 'for', 'while', 'switch', 'catch'].includes(cppOrJavaMethod[1])) {
      symbols.push({ name: cppOrJavaMethod[1], kind: 'method', line: lineNum });
    }
  }

  return symbols;
}
