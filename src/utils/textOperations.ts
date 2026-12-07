import type {
  BlankOperation,
  CaseOperation,
  EncodingType,
  EolType,
  LineOperation,
  SearchOptions,
} from '../types/npp';

export function getEolString(eol: EolType): string {
  if (eol === 'CRLF') return '\r\n';
  if (eol === 'CR') return '\r';
  return '\n';
}

export function convertEol(text: string, target: EolType): string {
  const normalized = text.replace(/\r\n|\r|\n/g, '\n');
  const sep = getEolString(target);
  return sep === '\n' ? normalized : normalized.split('\n').join(sep);
}

export function detectEol(text: string): EolType {
  if (text.includes('\r\n')) return 'CRLF';
  if (text.includes('\r')) return 'CR';
  return 'LF';
}

export function applyLineOperation(text: string, op: LineOperation, activeLineIdx: number, eol: EolType): { text: string; nextLine: number } {
  const sep = getEolString(eol);
  const lines = text.split(/\r\n|\r|\n/);
  const idx = Math.max(0, Math.min(activeLineIdx, lines.length - 1));

  switch (op) {
    case 'duplicate': {
      lines.splice(idx + 1, 0, lines[idx]);
      return { text: lines.join(sep), nextLine: idx + 1 };
    }
    case 'deleteLine': {
      if (lines.length === 1) return { text: '', nextLine: 0 };
      lines.splice(idx, 1);
      return { text: lines.join(sep), nextLine: Math.min(idx, lines.length - 1) };
    }
    case 'moveUp': {
      if (idx === 0) return { text, nextLine: 0 };
      const tmp = lines[idx - 1];
      lines[idx - 1] = lines[idx];
      lines[idx] = tmp;
      return { text: lines.join(sep), nextLine: idx - 1 };
    }
    case 'moveDown': {
      if (idx >= lines.length - 1) return { text, nextLine: idx };
      const tmp = lines[idx + 1];
      lines[idx + 1] = lines[idx];
      lines[idx] = tmp;
      return { text: lines.join(sep), nextLine: idx + 1 };
    }
    case 'splitLines': {
      const words = lines[idx].split(/\s+/).filter(Boolean);
      if (words.length > 1) {
        lines.splice(idx, 1, ...words);
      }
      return { text: lines.join(sep), nextLine: idx };
    }
    case 'joinLines': {
      if (idx < lines.length - 1) {
        const joined = `${lines[idx].trimEnd()} ${lines[idx + 1].trimStart()}`;
        lines.splice(idx, 2, joined);
      }
      return { text: lines.join(sep), nextLine: idx };
    }
    case 'removeEmpty': {
      const filtered = lines.filter((l) => l.length > 0);
      return { text: (filtered.length ? filtered : ['']).join(sep), nextLine: 0 };
    }
    case 'removeEmptyBlank': {
      const filtered = lines.filter((l) => l.trim().length > 0);
      return { text: (filtered.length ? filtered : ['']).join(sep), nextLine: 0 };
    }
    case 'sortAsc': {
      const sorted = [...lines].sort((a, b) => a.localeCompare(b));
      return { text: sorted.join(sep), nextLine: idx };
    }
    case 'sortDesc': {
      const sorted = [...lines].sort((a, b) => b.localeCompare(a));
      return { text: sorted.join(sep), nextLine: idx };
    }
    case 'sortIntAsc': {
      const sorted = [...lines].sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0));
      return { text: sorted.join(sep), nextLine: idx };
    }
    case 'sortIntDesc': {
      const sorted = [...lines].sort((a, b) => (parseFloat(b) || 0) - (parseFloat(a) || 0));
      return { text: sorted.join(sep), nextLine: idx };
    }
    case 'removeDuplicates': {
      const seen = new Set<string>();
      const unique: string[] = [];
      for (const l of lines) {
        if (!seen.has(l)) {
          seen.add(l);
          unique.push(l);
        }
      }
      return { text: unique.join(sep), nextLine: 0 };
    }
  }
}

export function applyBlankOperation(text: string, op: BlankOperation, tabSize: number, eol: EolType): string {
  const sep = getEolString(eol);
  const spaces = ' '.repeat(Math.max(1, tabSize));
  const lines = text.split(/\r\n|\r|\n/);

  switch (op) {
    case 'trimTrailing':
      return lines.map((l) => l.replace(/[ \t]+$/, '')).join(sep);
    case 'trimLeading':
      return lines.map((l) => l.replace(/^[ \t]+/, '')).join(sep);
    case 'trimBoth':
      return lines.map((l) => l.trim()).join(sep);
    case 'eolToSpace':
      return lines.join(' ');
    case 'tabToSpace':
      return lines.map((l) => l.replace(/\t/g, spaces)).join(sep);
    case 'spaceToTabLeading':
      return lines
        .map((l) =>
          l.replace(/^[ ]+/, (m) => {
            const tabs = Math.floor(m.length / tabSize);
            const rem = m.length % tabSize;
            return '\t'.repeat(tabs) + ' '.repeat(rem);
          })
        )
        .join(sep);
    case 'spaceToTabAll':
      return lines.map((l) => l.split(spaces).join('\t')).join(sep);
  }
}

export function applyCaseOperation(text: string, op: CaseOperation): string {
  switch (op) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'proper':
      return text.replace(/\b\w+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, (m) => m.toUpperCase());
    case 'invert':
      return Array.from(text)
        .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
        .join('');
    case 'random':
      return Array.from(text)
        .map((ch) => (Math.random() > 0.5 ? ch.toUpperCase() : ch.toLowerCase()))
        .join('');
  }
}

export function unescapeExtended(input: string): string {
  return input
    .replace(/\\r/g, '\r')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\0/g, '\0')
    .replace(/\\\\/g, '\\');
}

export function buildSearchRegex(opts: SearchOptions): RegExp | null {
  if (!opts.query) return null;
  const flags = opts.matchCase ? 'g' : 'gi';
  try {
    let pattern = '';
    if (opts.mode === 'regex') {
      pattern = opts.query;
    } else if (opts.mode === 'extended') {
      pattern = unescapeExtended(opts.query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } else {
      pattern = opts.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    if (opts.wholeWord && opts.mode !== 'regex') {
      pattern = `\\b${pattern}\\b`;
    }
    return new RegExp(pattern, flags);
  } catch {
    return null;
  }
}

export function encodeToBytes(text: string, encoding: EncodingType): Uint8Array {
  if (encoding === 'UTF-8') {
    return new TextEncoder().encode(text);
  }
  if (encoding === 'UTF-8-BOM') {
    const body = new TextEncoder().encode(text);
    const out = new Uint8Array(body.length + 3);
    out[0] = 0xef;
    out[1] = 0xbb;
    out[2] = 0xbf;
    out.set(body, 3);
    return out;
  }
  if (encoding === 'UTF-16 LE BOM') {
    const out = new Uint8Array(2 + text.length * 2);
    out[0] = 0xff;
    out[1] = 0xfe;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      out[2 + i * 2] = code & 0xff;
      out[2 + i * 2 + 1] = (code >> 8) & 0xff;
    }
    return out;
  }
  if (encoding === 'UTF-16 BE BOM') {
    const out = new Uint8Array(2 + text.length * 2);
    out[0] = 0xfe;
    out[1] = 0xff;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      out[2 + i * 2] = (code >> 8) & 0xff;
      out[2 + i * 2 + 1] = code & 0xff;
    }
    return out;
  }
  // ANSI / ISO 8859-1 single-byte fallback
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

export function formatHexDump(text: string, encoding: EncodingType): string {
  const bytes = encodeToBytes(text, encoding);
  const lines: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const slice = bytes.slice(offset, offset + 16);
    const addr = offset.toString(16).padStart(8, '0').toUpperCase();
    const hexParts: string[] = [];
    let ascii = '';
    for (let i = 0; i < 16; i++) {
      if (i < slice.length) {
        const b = slice[i];
        hexParts.push(b.toString(16).padStart(2, '0').toUpperCase());
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
        ascii += ' ';
      }
      if (i === 7) hexParts.push('');
    }
    lines.push(`${addr}  ${hexParts.join(' ')}  |${ascii}|`);
  }
  return lines.length > 0 ? lines.join('\n') : '00000000  (empty buffer)';
}

export function applyColumnInsert(
  text: string,
  fromLine: number,
  toLine: number,
  column: number,
  mode: 'text' | 'number',
  insertText: string,
  initialNum: number,
  increment: number,
  repeat: number,
  leadingZero: boolean,
  format: 'dec' | 'hex' | 'oct' | 'bin',
  eol: EolType
): string {
  const sep = getEolString(eol);
  const lines = text.split(/\r\n|\r|\n/);
  const start = Math.max(0, Math.min(fromLine, lines.length - 1));
  const end = Math.max(start, Math.min(toLine, lines.length - 1));
  const maxWidth = (initialNum + (end - start) * increment).toString(
    format === 'hex' ? 16 : format === 'oct' ? 8 : format === 'bin' ? 2 : 10
  ).length;

  let val = initialNum;
  let repCount = 0;

  for (let i = start; i <= end; i++) {
    let line = lines[i];
    if (line.length < column) {
      line = line + ' '.repeat(column - line.length);
    }
    let chunk = insertText;
    if (mode === 'number') {
      const radix = format === 'hex' ? 16 : format === 'oct' ? 8 : format === 'bin' ? 2 : 10;
      let formatted = val.toString(radix).toUpperCase();
      if (leadingZero) {
        formatted = formatted.padStart(maxWidth, '0');
      }
      chunk = formatted;
      repCount += 1;
      if (repCount >= Math.max(1, repeat)) {
        val += increment;
        repCount = 0;
      }
    }
    lines[i] = line.slice(0, column) + chunk + line.slice(column);
  }
  return lines.join(sep);
}

export async function computeDigestHex(text: string, algo: 'SHA-256' | 'SHA-1' | 'SHA-512'): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest(algo, bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
