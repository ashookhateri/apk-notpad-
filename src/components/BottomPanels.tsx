import React, { useMemo, useState } from 'react';
import { diffLines } from 'diff';
import { X, Search, GitCompare, Binary, Terminal, Play } from 'lucide-react';
import type { BottomPanel, NppDocument, SearchMatch } from '../types/npp';
import { computeDigestHex } from '../utils/textOperations';

interface BottomPanelsProps {
  panel: BottomPanel;
  docs: NppDocument[];
  activeDoc: NppDocument;
  searchResults: SearchMatch[];
  searchQueryLabel: string;
  consoleLogs: string[];
  onChangePanel: (panel: BottomPanel) => void;
  onJumpToMatch: (match: SearchMatch) => void;
  onRunActiveCode: () => void;
  onApplyTextToActive: (nextText: string) => void;
}

export const BottomPanels: React.FC<BottomPanelsProps> = ({
  panel,
  docs,
  activeDoc,
  searchResults,
  searchQueryLabel,
  consoleLogs,
  onChangePanel,
  onJumpToMatch,
  onRunActiveCode,
  onApplyTextToActive,
}) => {
  const [compareLeftId, setCompareLeftId] = useState<string>(docs[0]?.id || '');
  const [compareRightId, setCompareRightId] = useState<string>(docs[1]?.id || docs[0]?.id || '');
  const [mimeInput, setMimeInput] = useState<string>('');
  const [mimeOutput, setMimeOutput] = useState<string>('');

  const leftDoc = docs.find((d) => d.id === compareLeftId) || docs[0];
  const rightDoc = docs.find((d) => d.id === compareRightId) || activeDoc;

  const diffChunks = useMemo(() => {
    if (panel !== 'compare' || !leftDoc || !rightDoc) return [];
    return diffLines(leftDoc.content, rightDoc.content);
  }, [panel, leftDoc, rightDoc]);

  const groupedHits = useMemo(() => {
    const map = new Map<string, { docTitle: string; docPath: string; items: SearchMatch[] }>();
    for (const m of searchResults) {
      const existing = map.get(m.docId);
      if (existing) existing.items.push(m);
      else map.set(m.docId, { docTitle: m.docTitle, docPath: m.docPath, items: [m] });
    }
    return Array.from(map.entries());
  }, [searchResults]);

  if (panel === 'none') return null;

  const tabs: { id: BottomPanel; label: string; icon: React.ReactNode }[] = [
    { id: 'search-results', label: `Search Results (${searchResults.length})`, icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'compare', label: 'Compare / Diff', icon: <GitCompare className="w-3.5 h-3.5" /> },
    { id: 'converter', label: 'MIME / JSON / Hash', icon: <Binary className="w-3.5 h-3.5" /> },
    { id: 'console', label: 'Run / Console', icon: <Terminal className="w-3.5 h-3.5" /> },
  ];

  const handleBase64Encode = () => {
    try {
      const bytes = new TextEncoder().encode(mimeInput || activeDoc.content);
      let bin = '';
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      setMimeOutput(btoa(bin));
    } catch (e) {
      setMimeOutput(`Error: ${e instanceof Error ? e.message : 'Encode failed'}`);
    }
  };

  const handleBase64Decode = () => {
    try {
      const bin = atob((mimeInput || activeDoc.content).trim());
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      setMimeOutput(new TextDecoder().decode(bytes));
    } catch (e) {
      setMimeOutput(`Error: ${e instanceof Error ? e.message : 'Invalid Base64'}`);
    }
  };

  const handleHash = async (algo: 'SHA-256' | 'SHA-1' | 'SHA-512') => {
    const hex = await computeDigestHex(mimeInput || activeDoc.content, algo);
    setMimeOutput(`${algo}: ${hex}`);
  };

  const handleFormatJson = (pretty: boolean) => {
    try {
      const parsed = JSON.parse(activeDoc.content);
      const formatted = JSON.stringify(parsed, null, pretty ? 2 : 0);
      onApplyTextToActive(formatted);
      setMimeOutput(pretty ? 'Formatted active JSON document (2-space indent).' : 'Minified active JSON document.');
    } catch (e) {
      setMimeOutput(`JSON Error: ${e instanceof Error ? e.message : 'Invalid JSON'}`);
    }
  };

  return (
    <section className="h-52 sm:h-60 shrink-0 flex flex-col border-t border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-800 dark:text-zinc-200">
      <div className="flex items-center justify-between px-2 py-1 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-200/70 dark:bg-zinc-800/80">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangePanel(t.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                panel === t.id
                  ? 'bg-white dark:bg-zinc-900 text-emerald-700 dark:text-emerald-400 border border-zinc-300 dark:border-zinc-700'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onChangePanel('none')}
          className="p-1 rounded hover:bg-zinc-300 dark:hover:bg-zinc-700 shrink-0 ml-2"
          aria-label="Close bottom panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-2.5">
        {panel === 'search-results' && (
          <div className="space-y-2 font-mono">
            <div className="text-[11px] text-zinc-500">
              {searchQueryLabel
                ? `Search "${searchQueryLabel}" — ${searchResults.length} hits in ${groupedHits.length} file(s)`
                : 'Run Find All or Find in Files (Ctrl+Shift+F) to view hits here.'}
            </div>
            {groupedHits.map(([docId, group]) => (
              <div key={docId} className="space-y-0.5">
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {group.docTitle} ({group.items.length} hits)
                </div>
                {group.items.map((hit, idx) => (
                  <button
                    key={`${hit.docId}-${hit.matchFrom}-${idx}`}
                    type="button"
                    onClick={() => onJumpToMatch(hit)}
                    className="w-full text-left px-2 py-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 flex items-baseline gap-2"
                  >
                    <span className="text-sky-600 dark:text-sky-400 tabular-nums shrink-0">
                      Line {hit.line}:
                    </span>
                    <span className="truncate text-zinc-700 dark:text-zinc-300">{hit.lineText}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {panel === 'compare' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5">
                <span className="text-zinc-500">Old / Left:</span>
                <select
                  value={leftDoc?.id || ''}
                  onChange={(e) => setCompareLeftId(e.target.value)}
                  className="px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-zinc-500">New / Right:</span>
                <select
                  value={rightDoc?.id || ''}
                  onChange={(e) => setCompareRightId(e.target.value)}
                  className="px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="rounded border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 font-mono text-[11px] overflow-x-auto">
              {diffChunks.map((part, i) => {
                const bg = part.added
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : part.removed
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'text-zinc-600 dark:text-zinc-400';
                const prefix = part.added ? '+ ' : part.removed ? '- ' : '  ';
                return (
                  <pre key={i} className={`px-2 py-0.5 whitespace-pre ${bg}`}>
                    {part.value
                      .split('\n')
                      .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''))
                      .map((line) => `${prefix}${line}`)
                      .join('\n')}
                  </pre>
                );
              })}
            </div>
          </div>
        )}

        {panel === 'converter' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={handleBase64Encode} className="px-2.5 py-1 rounded bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700">
                Base64 Encode
              </button>
              <button type="button" onClick={handleBase64Decode} className="px-2.5 py-1 rounded bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700">
                Base64 Decode
              </button>
              <button
                type="button"
                onClick={() => setMimeOutput(encodeURIComponent(mimeInput || activeDoc.content))}
                className="px-2.5 py-1 rounded bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                URL Encode
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setMimeOutput(decodeURIComponent(mimeInput || activeDoc.content));
                  } catch {
                    setMimeOutput('Invalid URL encoded input');
                  }
                }}
                className="px-2.5 py-1 rounded bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                URL Decode
              </button>
              <button type="button" onClick={() => handleHash('SHA-256')} className="px-2.5 py-1 rounded bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700">
                SHA-256
              </button>
              <button type="button" onClick={() => handleHash('SHA-512')} className="px-2.5 py-1 rounded bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700">
                SHA-512
              </button>
              <button type="button" onClick={() => handleFormatJson(true)} className="px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-500">
                Format Active JSON
              </button>
              <button type="button" onClick={() => handleFormatJson(false)} className="px-2.5 py-1 rounded bg-zinc-700 text-white hover:bg-zinc-600">
                Minify JSON
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <textarea
                value={mimeInput}
                onChange={(e) => setMimeInput(e.target.value)}
                placeholder="Input text (leave empty to use active document)..."
                rows={4}
                className="w-full p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-[11px]"
              />
              <textarea
                readOnly
                value={mimeOutput}
                placeholder="Output..."
                rows={4}
                className="w-full p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-950 font-mono text-[11px]"
              />
            </div>
          </div>
        )}

        {panel === 'console' && (
          <div className="space-y-2 font-mono">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Quick Run (JavaScript / HTML / JSON validation)</span>
              <button
                type="button"
                onClick={onRunActiveCode}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-medium"
              >
                <Play className="w-3 h-3" />
                <span>Run {activeDoc.title}</span>
              </button>
            </div>
            <div className="p-2 rounded border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-1 text-[11px] min-h-[100px]">
              {consoleLogs.length === 0 ? (
                <div className="text-zinc-500">No output yet. Press Run to execute JS or validate JSON/HTML.</div>
              ) : (
                consoleLogs.map((line, i) => <div key={i}>{line}</div>)
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
