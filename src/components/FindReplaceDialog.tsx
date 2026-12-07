import React, { useState } from 'react';
import { X, Search, Replace, FolderSearch, Highlighter } from 'lucide-react';
import type { SearchOptions } from '../types/npp';

export type FindDialogTab = 'find' | 'replace' | 'find-in-files' | 'mark';

interface FindReplaceDialogProps {
  open: boolean;
  activeTab: FindDialogTab;
  options: SearchOptions;
  statusMessage: string;
  bookmarkOnMark: boolean;
  onChangeTab: (tab: FindDialogTab) => void;
  onChangeOptions: (patch: Partial<SearchOptions>) => void;
  onChangeBookmarkOnMark: (val: boolean) => void;
  onClose: () => void;
  onFindNext: () => void;
  onFindPrev: () => void;
  onCount: () => void;
  onFindAllCurrent: () => void;
  onFindAllOpened: () => void;
  onReplaceNext: () => void;
  onReplaceAllCurrent: () => void;
  onReplaceAllOpened: () => void;
  onMarkAll: () => void;
  onClearMarks: () => void;
}

export const FindReplaceDialog: React.FC<FindReplaceDialogProps> = ({
  open,
  activeTab,
  options,
  statusMessage,
  bookmarkOnMark,
  onChangeTab,
  onChangeOptions,
  onChangeBookmarkOnMark,
  onClose,
  onFindNext,
  onFindPrev,
  onCount,
  onFindAllCurrent,
  onFindAllOpened,
  onReplaceNext,
  onReplaceAllCurrent,
  onReplaceAllOpened,
  onMarkAll,
  onClearMarks,
}) => {
  const [minimized, setMinimized] = useState(false);

  if (!open) return null;

  const tabs: { id: FindDialogTab; label: string; icon: React.ReactNode }[] = [
    { id: 'find', label: 'Find', icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'replace', label: 'Replace', icon: <Replace className="w-3.5 h-3.5" /> },
    { id: 'find-in-files', label: 'Find in Files', icon: <FolderSearch className="w-3.5 h-3.5" /> },
    { id: 'mark', label: 'Mark', icon: <Highlighter className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-x-2 top-14 sm:inset-x-auto sm:right-6 sm:top-20 z-50 w-auto sm:w-[540px] max-w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 shadow-2xl text-zinc-900 dark:text-zinc-100">
      <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800/80 rounded-t-lg">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                activeTab === t.id
                  ? 'bg-white dark:bg-zinc-900 text-emerald-700 dark:text-emerald-400 border border-zinc-300 dark:border-zinc-700'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-2">
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className="px-2 py-1 text-xs rounded hover:bg-zinc-200 dark:hover:bg-zinc-700"
            title={minimized ? 'Expand' : 'Collapse'}
          >
            {minimized ? '▾' : '▴'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            aria-label="Close Find dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="p-3 space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Find what:</span>
              <input
                type="text"
                value={options.query}
                onChange={(e) => onChangeOptions({ query: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (activeTab === 'find-in-files') onFindAllOpened();
                    else if (activeTab === 'mark') onMarkAll();
                    else if (e.shiftKey) onFindPrev();
                    else onFindNext();
                  }
                }}
                placeholder="Enter search text or regex pattern..."
                className="w-full px-2.5 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                autoFocus
              />
            </label>

            {(activeTab === 'replace' || activeTab === 'find-in-files') && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Replace with:</span>
                <input
                  type="text"
                  value={options.replaceWith}
                  onChange={(e) => onChangeOptions({ replaceWith: e.target.value })}
                  placeholder="Replacement text..."
                  className="w-full px-2.5 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">Search Mode</div>
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'extended', label: 'Extended (\\n, \\r, \\t, \\0)' },
                  { id: 'regex', label: 'Regular expression' },
                ] as const
              ).map((m) => (
                <label key={m.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="npp-search-mode"
                    checked={options.mode === m.id}
                    onChange={() => onChangeOptions({ mode: m.id })}
                    className="accent-emerald-600"
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">Options</div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.matchCase}
                  onChange={(e) => onChangeOptions({ matchCase: e.target.checked })}
                  className="accent-emerald-600"
                />
                <span>Match case</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.wholeWord}
                  onChange={(e) => onChangeOptions({ wholeWord: e.target.checked })}
                  className="accent-emerald-600"
                />
                <span>Match whole word only</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.wrapAround}
                  onChange={(e) => onChangeOptions({ wrapAround: e.target.checked })}
                  className="accent-emerald-600"
                />
                <span>Wrap around</span>
              </label>
              {activeTab === 'mark' && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bookmarkOnMark}
                    onChange={(e) => onChangeBookmarkOnMark(e.target.checked)}
                    className="accent-sky-600"
                  />
                  <span>Bookmark line</span>
                </label>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            {activeTab === 'find' && (
              <>
                <button type="button" onClick={onFindNext} className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium whitespace-nowrap">
                  Find Next
                </button>
                <button type="button" onClick={onFindPrev} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap">
                  Find Previous
                </button>
                <button type="button" onClick={onCount} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap">
                  Count
                </button>
                <button type="button" onClick={onFindAllCurrent} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap">
                  Find All in Current
                </button>
                <button type="button" onClick={onFindAllOpened} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap">
                  Find All in Opened
                </button>
              </>
            )}

            {activeTab === 'replace' && (
              <>
                <button type="button" onClick={onFindNext} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap">
                  Find Next
                </button>
                <button type="button" onClick={onReplaceNext} className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium whitespace-nowrap">
                  Replace
                </button>
                <button type="button" onClick={onReplaceAllCurrent} className="px-3 py-1.5 rounded bg-zinc-800 dark:bg-zinc-700 hover:bg-zinc-700 text-white font-medium whitespace-nowrap">
                  Replace All
                </button>
                <button type="button" onClick={onReplaceAllOpened} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap">
                  Replace All in Opened
                </button>
              </>
            )}

            {activeTab === 'find-in-files' && (
              <>
                <button type="button" onClick={onFindAllOpened} className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium whitespace-nowrap">
                  Find All in Workspace &amp; Tabs
                </button>
                <button type="button" onClick={onReplaceAllOpened} className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-medium whitespace-nowrap">
                  Replace in All Opened
                </button>
              </>
            )}

            {activeTab === 'mark' && (
              <>
                <button type="button" onClick={onMarkAll} className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-medium whitespace-nowrap">
                  Mark All
                </button>
                <button type="button" onClick={onClearMarks} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap">
                  Clear All Marks
                </button>
              </>
            )}
          </div>

          {statusMessage && (
            <div className="px-2.5 py-1.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-[11px]">
              {statusMessage}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
