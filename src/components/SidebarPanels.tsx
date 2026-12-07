import React, { useMemo, useState } from 'react';
import { FolderTree, FileCode2, FunctionSquare, Map as MapIcon, X, Plus, Braces, Hash } from 'lucide-react';
import type { NppDocument, SidebarPanel } from '../types/npp';
import { extractFunctionSymbols } from '../utils/languages';

interface SidebarPanelsProps {
  panel: SidebarPanel;
  docs: NppDocument[];
  activeDoc: NppDocument;
  workspaceFiles: { name: string; path: string; content: string; size: number }[];
  onClose: () => void;
  onSelectDoc: (id: string) => void;
  onOpenWorkspaceFile: (name: string, content: string) => void;
  onNewFile: () => void;
  onJumpToLine: (line: number) => void;
}

export const SidebarPanels: React.FC<SidebarPanelsProps> = ({
  panel,
  docs,
  activeDoc,
  workspaceFiles,
  onClose,
  onSelectDoc,
  onOpenWorkspaceFile,
  onNewFile,
  onJumpToLine,
}) => {
  const [filter, setFilter] = useState('');

  const symbols = useMemo(
    () => extractFunctionSymbols(activeDoc.content, activeDoc.language),
    [activeDoc.content, activeDoc.language]
  );

  const filteredSymbols = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return symbols;
    return symbols.filter((s) => s.name.toLowerCase().includes(q));
  }, [symbols, filter]);

  const lines = useMemo(() => activeDoc.content.split(/\r\n|\r|\n/), [activeDoc.content]);

  if (panel === 'none') return null;

  const isRight = panel === 'document-map' || panel === 'function-list';

  return (
    <aside
      className={`w-64 max-w-[75vw] shrink-0 flex flex-col bg-zinc-100 dark:bg-zinc-900 border-zinc-300 dark:border-zinc-800 ${
        isRight ? 'border-l' : 'border-r'
      } text-xs text-zinc-800 dark:text-zinc-200`}
    >
      <div className="flex items-center justify-between px-2.5 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-200/70 dark:bg-zinc-800/70">
        <div className="flex items-center gap-1.5 font-semibold truncate">
          {panel === 'workspace' && (
            <>
              <FolderTree className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">Folder as Workspace</span>
            </>
          )}
          {panel === 'function-list' && (
            <>
              <FunctionSquare className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">Function List</span>
            </>
          )}
          {panel === 'document-map' && (
            <>
              <MapIcon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">Document Map</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          {panel === 'workspace' && (
            <button
              type="button"
              onClick={onNewFile}
              className="p-1 rounded hover:bg-zinc-300 dark:hover:bg-zinc-700"
              title="New Document"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-zinc-300 dark:hover:bg-zinc-700"
            aria-label="Close panel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {panel === 'workspace' && (
        <div className="flex-1 overflow-y-auto p-2 space-y-3">
          <div>
            <div className="px-1.5 py-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Opened Buffers ({docs.length})
            </div>
            <div className="space-y-0.5">
              {docs.map((d) => {
                const dirty = d.content !== d.savedContent;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDoc(d.id)}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-left transition-colors ${
                      d.id === activeDoc.id
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-medium'
                        : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{d.title}</span>
                    </span>
                    {dirty && <span className="text-rose-500 font-bold ml-1">*</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="px-1.5 py-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Workspace Folder (.npp-workspace)
            </div>
            <div className="space-y-0.5">
              {workspaceFiles.map((f) => (
                <button
                  key={f.name}
                  type="button"
                  onClick={() => onOpenWorkspaceFile(f.name, f.content)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded text-left hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate">{f.name}</span>
                  </span>
                  <span className="text-[10px] text-zinc-500 tabular-nums">{f.size}B</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {panel === 'function-list' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2 border-b border-zinc-200 dark:border-zinc-800">
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter symbols..."
              className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
            {filteredSymbols.length === 0 ? (
              <div className="p-3 text-center text-zinc-500">
                No functions, classes, or headings found in {activeDoc.title}.
              </div>
            ) : (
              filteredSymbols.map((sym, idx) => (
                <button
                  key={`${sym.name}-${sym.line}-${idx}`}
                  type="button"
                  onClick={() => onJumpToLine(sym.line)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded text-left hover:bg-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-1.5 truncate font-mono">
                    {sym.kind === 'heading' ? (
                      <Hash className="w-3 h-3 text-amber-500 shrink-0" />
                    ) : (
                      <Braces className="w-3 h-3 text-sky-500 shrink-0" />
                    )}
                    <span className="truncate">{sym.name}</span>
                  </span>
                  <span className="text-[10px] text-zinc-500 tabular-nums ml-2">:{sym.line}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {panel === 'document-map' && (
        <div className="flex-1 overflow-y-auto p-2 bg-white dark:bg-zinc-950 font-mono">
          <div className="text-[10px] text-zinc-500 mb-1.5">
            Click any line to jump ({lines.length} lines)
          </div>
          <div className="space-y-[1px]">
            {lines.slice(0, 600).map((line, i) => {
              const lineNum = i + 1;
              const isCurrent = lineNum === activeDoc.cursorLine;
              const isBookmarked = activeDoc.bookmarks.includes(lineNum);
              return (
                <button
                  key={lineNum}
                  type="button"
                  onClick={() => onJumpToLine(lineNum)}
                  className={`block w-full text-left text-[6px] leading-[8px] truncate px-1 rounded-[1px] ${
                    isCurrent
                      ? 'bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold'
                      : isBookmarked
                      ? 'bg-sky-500/25 text-sky-400'
                      : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  {line || ' '}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
