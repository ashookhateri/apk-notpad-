import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FilePlus2,
  FolderOpen,
  Save,
  SaveAll,
  X,
  Undo2,
  Redo2,
  Search,
  Replace,
  Columns2,
  WrapText,
  Pilcrow,
  FolderTree,
  FunctionSquare,
  Map as MapIcon,
  CircleDot,
  Square,
  Play,
  GitCompare,
  Smartphone,
  Moon,
  Sun,
  Printer,
  Share2,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Languages,
} from 'lucide-react';
import type {
  BlankOperation,
  BottomPanel,
  CaseOperation,
  EditorSettings,
  EncodingType,
  EolType,
  LanguageId,
  LineOperation,
  MacroActionType,
  NppDocument,
  SavedMacro,
  SearchMatch,
  SearchOptions,
  SidebarPanel,
} from './types/npp';
import { LANGUAGES, detectLanguageFromFilename, getLanguageMeta } from './utils/languages';
import { NPP_THEMES } from './utils/themes';
import {
  applyBlankOperation,
  applyCaseOperation,
  applyColumnInsert,
  applyLineOperation,
  buildSearchRegex,
  convertEol,
  detectEol,
  encodeToBytes,
  getEolString,
} from './utils/textOperations';
import {
  downloadFileToBrowser,
  readAndroidExternalUri,
  saveDocumentToDevice,
  shareDocumentOnAndroid,
  syncAndroidStatusBar,
} from './utils/androidBridge';
import { CodeEditorPane, type CodeEditorHandle } from './components/CodeEditorPane';
import { MenuBar, type TopMenuGroup } from './components/MenuBar';
import { FindReplaceDialog, type FindDialogTab } from './components/FindReplaceDialog';
import { SidebarPanels } from './components/SidebarPanels';
import { BottomPanels } from './components/BottomPanels';
import {
  AndroidApkModal,
  ColumnEditorModal,
  GoToLineModal,
  PreferencesModal,
  RunMacroModal,
  SummaryModal,
} from './components/Modals';

const STORAGE_DOCS_KEY = 'npp_android_session_docs_v1';
const STORAGE_SETTINGS_KEY = 'npp_android_settings_v1';
const STORAGE_MACROS_KEY = 'npp_android_macros_v1';

const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'dark-default',
  fontSize: 14,
  fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  tabSize: 4,
  replaceBySpace: true,
  wordWrap: false,
  showLineNumbers: true,
  showWhitespace: false,
  showEol: false,
  showIndentGuides: true,
  highlightCurrentLine: true,
  autoIndent: true,
  autoCloseBrackets: true,
  foldGutter: true,
  syncScroll: false,
  androidExtraKeys: true,
  defaultDirectionRtl: false,
};

function createNewDoc(
  index: number,
  overrides: Partial<NppDocument> = {}
): NppDocument {
  const now = Date.now();
  const title = overrides.title || `new ${index}.txt`;
  const content = overrides.content ?? '';
  return {
    id: overrides.id || `doc-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    path: overrides.path || `/${title}`,
    content,
    savedContent: overrides.savedContent ?? content,
    language: overrides.language || detectLanguageFromFilename(title),
    encoding: overrides.encoding || 'UTF-8',
    eol: overrides.eol || detectEol(content),
    viewPane: overrides.viewPane || 1,
    readOnly: Boolean(overrides.readOnly),
    pinned: Boolean(overrides.pinned),
    bookmarks: overrides.bookmarks || [],
    marks: overrides.marks || [],
    cursorLine: 1,
    cursorCol: 1,
    selectionLength: 0,
    selectionLines: 0,
    rtl: Boolean(overrides.rtl),
    monitoring: false,
    hexMode: false,
    createdAt: now,
    updatedAt: now,
  };
}

const INITIAL_WELCOME_CPP = `// Notepad++ for Android (Scintilla / CodeMirror Engine)
#include <iostream>
#include <vector>
#include <string>

class TextBuffer {
public:
    explicit TextBuffer(std::string filename) : name_(std::move(filename)) {}

    void insertLine(const std::string& line) {
        lines_.push_back(line);
    }

    size_t count() const noexcept {
        return lines_.size();
    }

private:
    std::string name_;
    std::vector<std::string> lines_;
};

int main() {
    TextBuffer doc("change.log");
    doc.insertLine("Multi-view split editing, macros, regex search & APK build ready.");
    std::cout << "Lines: " << doc.count() << std::endl;
    return 0;
}
`;

export function App() {
  const [settings, setSettings] = useState<EditorSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [docs, setDocs] = useState<NppDocument[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_DOCS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as NppDocument[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      createNewDoc(1, {
        title: 'main.cpp',
        path: '/workspace/main.cpp',
        content: INITIAL_WELCOME_CPP,
        savedContent: INITIAL_WELCOME_CPP,
        language: 'cpp',
        eol: 'CRLF',
      }),
      createNewDoc(2, {
        title: 'notes.md',
        path: '/workspace/notes.md',
        content: `# Notepad++ Android Edition\n\n- Press Ctrl+F / Ctrl+H for Find & Replace (Regex, Extended, Mark, Find in Files)\n- Tap View -> Move to Other View for Split Screen editing\n- Use Android APK menu to download the Gradle + Capacitor APK source project\n`,
        savedContent: `# Notepad++ Android Edition\n\n- Press Ctrl+F / Ctrl+H for Find & Replace (Regex, Extended, Mark, Find in Files)\n- Tap View -> Move to Other View for Split Screen editing\n- Use Android APK menu to download the Gradle + Capacitor APK source project\n`,
        language: 'markdown',
        eol: 'LF',
      }),
    ];
  });

  const [activeDocId1, setActiveDocId1] = useState<string>(() => docs[0]?.id || '');
  const [activeDocId2, setActiveDocId2] = useState<string>(() => docs.find((d) => d.viewPane === 2)?.id || '');
  const [focusedPane, setFocusedPane] = useState<1 | 2>(1);
  const [splitOpen, setSplitOpen] = useState<boolean>(() => docs.some((d) => d.viewPane === 2));

  const [sidebarLeft, setSidebarLeft] = useState<SidebarPanel>('none');
  const [sidebarRight, setSidebarRight] = useState<SidebarPanel>('none');
  const [bottomPanel, setBottomPanel] = useState<BottomPanel>('none');
  const [fullscreen, setFullscreen] = useState(false);

  const [workspaceFiles, setWorkspaceFiles] = useState<{ name: string; path: string; content: string; size: number }[]>([]);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string>('');

  // Search & Find Dialog State
  const [findOpen, setFindOpen] = useState(false);
  const [findTab, setFindTab] = useState<FindDialogTab>('find');
  const [searchOptions, setSearchOptions] = useState<SearchOptions>({
    query: '',
    replaceWith: '',
    mode: 'normal',
    matchCase: false,
    wholeWord: false,
    wrapAround: true,
    inSelection: false,
  });
  const [searchStatus, setSearchStatus] = useState('');
  const [bookmarkOnMark, setBookmarkOnMark] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const [searchQueryLabel, setSearchQueryLabel] = useState('');

  // Modals
  const [goToOpen, setGoToOpen] = useState(false);
  const [columnModalOpen, setColumnModalOpen] = useState(false);
  const [runMacroOpen, setRunMacroOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);

  // Macros
  const [isRecordingMacro, setIsRecordingMacro] = useState(false);
  const [currentMacroActions, setCurrentMacroActions] = useState<MacroActionType[]>([]);
  const [savedMacros, setSavedMacros] = useState<SavedMacro[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MACROS_KEY);
      if (raw) return JSON.parse(raw) as SavedMacro[];
    } catch {
      // ignore
    }
    return [];
  });

  const editorRef1 = useRef<CodeEditorHandle | null>(null);
  const editorRef2 = useRef<CodeEditorHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sessionInputRef = useRef<HTMLInputElement | null>(null);
  const docCounterRef = useRef(docs.length + 1);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(''), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Sync Tailwind .dark class & Android StatusBar with active Notepad++ theme
  useEffect(() => {
    const theme = NPP_THEMES[settings.theme] || NPP_THEMES['dark-default'];
    document.documentElement.classList.toggle('dark', theme.isDark);
    void syncAndroidStatusBar(theme.isDark);
  }, [settings.theme]);

  // Persist session docs, settings, and macros
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docs));
    } catch {
      // ignore quota
    }
  }, [docs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MACROS_KEY, JSON.stringify(savedMacros));
    } catch {
      // ignore
    }
  }, [savedMacros]);

  // Load workspace files from backend
  const refreshWorkspace = useCallback(async () => {
    try {
      const res = await fetch('/api/workspace');
      if (res.ok) {
        const data = (await res.json()) as { files: { name: string; path: string; content: string; size: number }[] };
        setWorkspaceFiles(data.files || []);
      }
    } catch {
      // offline/native mode
    }
  }, []);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  const pane1Docs = useMemo(() => docs.filter((d) => d.viewPane === 1), [docs]);
  const pane2Docs = useMemo(() => docs.filter((d) => d.viewPane === 2), [docs]);

  const activeDoc1 = useMemo(
    () => pane1Docs.find((d) => d.id === activeDocId1) || pane1Docs[0] || docs[0],
    [pane1Docs, activeDocId1, docs]
  );
  const activeDoc2 = useMemo(
    () => pane2Docs.find((d) => d.id === activeDocId2) || pane2Docs[0] || null,
    [pane2Docs, activeDocId2]
  );

  const activeDoc = (focusedPane === 2 && splitOpen && activeDoc2 ? activeDoc2 : activeDoc1) || docs[0];
  const activeEditorRef = focusedPane === 2 && splitOpen && activeDoc2 ? editorRef2 : editorRef1;

  // Handle Android VIEW / EDIT external file intent
  useEffect(() => {
    const handler = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ uri?: string }>).detail;
      if (!detail?.uri) return;
      const loaded = await readAndroidExternalUri(detail.uri);
      if (loaded) {
        const newDoc = createNewDoc(docCounterRef.current++, {
          title: loaded.name,
          path: detail.uri,
          content: loaded.content,
          savedContent: loaded.content,
        });
        setDocs((prev) => [...prev, newDoc]);
        setActiveDocId1(newDoc.id);
        setFocusedPane(1);
        notify(`Opened ${loaded.name}`);
      }
    };
    window.addEventListener('nppOpenUri', handler);
    return () => window.removeEventListener('nppOpenUri', handler);
  }, [notify]);

  const updateDoc = useCallback((docId: string, updater: (d: NppDocument) => NppDocument) => {
    setDocs((prev) => prev.map((d) => (d.id === docId ? updater(d) : d)));
  }, []);

  const handleChangeContent = useCallback(
    (docId: string, nextContent: string) => {
      updateDoc(docId, (d) => ({ ...d, content: nextContent, updatedAt: Date.now() }));
    },
    [updateDoc]
  );

  const handleCursorUpdate = useCallback(
    (docId: string, line: number, col: number, selLen: number, selLines: number) => {
      updateDoc(docId, (d) =>
        d.cursorLine === line && d.cursorCol === col && d.selectionLength === selLen && d.selectionLines === selLines
          ? d
          : { ...d, cursorLine: line, cursorCol: col, selectionLength: selLen, selectionLines: selLines }
      );
    },
    [updateDoc]
  );

  const handleNewDocument = useCallback(() => {
    const newDoc = createNewDoc(docCounterRef.current++, {
      viewPane: focusedPane === 2 && splitOpen ? 2 : 1,
      rtl: settings.defaultDirectionRtl,
    });
    setDocs((prev) => [...prev, newDoc]);
    if (newDoc.viewPane === 2) setActiveDocId2(newDoc.id);
    else setActiveDocId1(newDoc.id);
  }, [focusedPane, splitOpen, settings.defaultDirectionRtl]);

  const handleOpenFilesSelected = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const added: NppDocument[] = [];
      for (const f of Array.from(files)) {
        const content = await f.text();
        added.push(
          createNewDoc(docCounterRef.current++, {
            title: f.name,
            path: `/${f.name}`,
            content,
            savedContent: content,
            viewPane: focusedPane === 2 && splitOpen ? 2 : 1,
          })
        );
      }
      setDocs((prev) => [...prev, ...added]);
      const last = added[added.length - 1];
      if (last.viewPane === 2) setActiveDocId2(last.id);
      else setActiveDocId1(last.id);
      notify(`Opened ${added.length} file(s)`);
    },
    [focusedPane, splitOpen, notify]
  );

  const handleSaveDoc = useCallback(
    async (doc: NppDocument, forceDownload = false) => {
      const res = await saveDocumentToDevice(doc.title, doc.content);
      updateDoc(doc.id, (d) => ({ ...d, savedContent: d.content, updatedAt: Date.now() }));
      if (forceDownload) {
        downloadFileToBrowser(doc.title, encodeToBytes(doc.content, doc.encoding));
      }
      void refreshWorkspace();
      notify(res.ok ? `Saved ${doc.title} (${res.location})` : `Save error: ${res.error}`);
    },
    [updateDoc, refreshWorkspace, notify]
  );

  const handleSaveAs = useCallback(
    async (doc: NppDocument) => {
      const nextName = window.prompt('Save As filename:', doc.title);
      if (!nextName || !nextName.trim()) return;
      const clean = nextName.trim();
      const lang = detectLanguageFromFilename(clean);
      updateDoc(doc.id, (d) => ({ ...d, title: clean, path: `/${clean}`, language: lang, savedContent: d.content }));
      await saveDocumentToDevice(clean, doc.content);
      downloadFileToBrowser(clean, encodeToBytes(doc.content, doc.encoding));
      void refreshWorkspace();
      notify(`Saved as ${clean}`);
    },
    [updateDoc, refreshWorkspace, notify]
  );

  const handleSaveAll = useCallback(async () => {
    for (const d of docs) {
      if (d.content !== d.savedContent) {
        await saveDocumentToDevice(d.title, d.content);
      }
    }
    setDocs((prev) => prev.map((d) => ({ ...d, savedContent: d.content })));
    void refreshWorkspace();
    notify('All modified buffers saved');
  }, [docs, refreshWorkspace, notify]);

  const handleCloseDoc = useCallback(
    (docId: string) => {
      setDocs((prev) => {
        const remaining = prev.filter((d) => d.id !== docId);
        if (remaining.length === 0) {
          const fresh = createNewDoc(docCounterRef.current++);
          setActiveDocId1(fresh.id);
          setSplitOpen(false);
          setFocusedPane(1);
          return [fresh];
        }
        const p1 = remaining.filter((d) => d.viewPane === 1);
        const p2 = remaining.filter((d) => d.viewPane === 2);
        if (p1.length === 0 && p2.length > 0) {
          // Move pane 2 docs back to pane 1
          const migrated = remaining.map((d) => ({ ...d, viewPane: 1 as const }));
          setActiveDocId1(migrated[0].id);
          setActiveDocId2('');
          setSplitOpen(false);
          setFocusedPane(1);
          return migrated;
        }
        if (p2.length === 0) {
          setSplitOpen(false);
          setFocusedPane(1);
          setActiveDocId2('');
        } else if (activeDocId2 === docId) {
          setActiveDocId2(p2[0].id);
        }
        if (activeDocId1 === docId && p1.length > 0) {
          setActiveDocId1(p1[0].id);
        }
        return remaining;
      });
    },
    [activeDocId1, activeDocId2]
  );

  const handleMoveToOtherView = useCallback(() => {
    if (!activeDoc) return;
    const targetPane: 1 | 2 = activeDoc.viewPane === 1 ? 2 : 1;
    if (targetPane === 2 && pane1Docs.length <= 1) {
      // Clone document to View 2 when only 1 tab is in View 1
      const clone = createNewDoc(docCounterRef.current++, {
        title: `${activeDoc.title} (View 2)`,
        path: activeDoc.path,
        content: activeDoc.content,
        savedContent: activeDoc.savedContent,
        language: activeDoc.language,
        encoding: activeDoc.encoding,
        eol: activeDoc.eol,
        viewPane: 2,
      });
      setDocs((prev) => [...prev, clone]);
      setActiveDocId2(clone.id);
      setSplitOpen(true);
      setFocusedPane(2);
      return;
    }
    updateDoc(activeDoc.id, (d) => ({ ...d, viewPane: targetPane }));
    if (targetPane === 2) {
      setSplitOpen(true);
      setActiveDocId2(activeDoc.id);
      setFocusedPane(2);
      const nextP1 = pane1Docs.find((d) => d.id !== activeDoc.id);
      if (nextP1) setActiveDocId1(nextP1.id);
    } else {
      setActiveDocId1(activeDoc.id);
      setFocusedPane(1);
      const remainingP2 = pane2Docs.filter((d) => d.id !== activeDoc.id);
      if (remainingP2.length === 0) setSplitOpen(false);
      else setActiveDocId2(remainingP2[0].id);
    }
  }, [activeDoc, pane1Docs, pane2Docs, updateDoc]);

  const recordMacroAction = useCallback(
    (action: MacroActionType) => {
      if (isRecordingMacro) {
        setCurrentMacroActions((prev) => [...prev, action]);
      }
    },
    [isRecordingMacro]
  );

  // Text operations
  const runLineOp = useCallback(
    (op: LineOperation) => {
      if (!activeDoc || activeDoc.readOnly) return;
      recordMacroAction({ kind: 'lineOp', op });
      const res = applyLineOperation(activeDoc.content, op, activeDoc.cursorLine - 1, activeDoc.eol);
      handleChangeContent(activeDoc.id, res.text);
      setTimeout(() => activeEditorRef.current?.goToLine(res.nextLine + 1), 10);
    },
    [activeDoc, activeEditorRef, handleChangeContent, recordMacroAction]
  );

  const runBlankOp = useCallback(
    (op: BlankOperation) => {
      if (!activeDoc || activeDoc.readOnly) return;
      recordMacroAction({ kind: 'blankOp', op });
      const next = applyBlankOperation(activeDoc.content, op, settings.tabSize, activeDoc.eol);
      handleChangeContent(activeDoc.id, next);
    },
    [activeDoc, settings.tabSize, handleChangeContent, recordMacroAction]
  );

  const runCaseOp = useCallback(
    (op: CaseOperation) => {
      if (!activeDoc || activeDoc.readOnly) return;
      recordMacroAction({ kind: 'caseOp', op });
      const sel = activeEditorRef.current?.getSelectionText() || '';
      if (sel) {
        activeEditorRef.current?.replaceSelectionText(applyCaseOperation(sel, op));
      } else {
        handleChangeContent(activeDoc.id, applyCaseOperation(activeDoc.content, op));
      }
    },
    [activeDoc, activeEditorRef, handleChangeContent, recordMacroAction]
  );

  // Search operations
  const findMatchesInDoc = useCallback((doc: NppDocument, opts: SearchOptions): SearchMatch[] => {
    const regex = buildSearchRegex(opts);
    if (!regex) return [];
    const matches: SearchMatch[] = [];
    const lines = doc.content.split(/\r\n|\r|\n/);
    let offset = 0;
    const sepLen = getEolString(doc.eol).length;

    // Walk full content with regex to preserve exact char offsets
    const text = doc.content;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (m[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      const before = text.slice(0, m.index);
      const lineIdx = before.split(/\r\n|\r|\n/).length - 1;
      const lastBreak = Math.max(before.lastIndexOf('\n'), before.lastIndexOf('\r'));
      const col = m.index - lastBreak;
      matches.push({
        docId: doc.id,
        docTitle: doc.title,
        docPath: doc.path,
        line: lineIdx + 1,
        col,
        lineText: lines[lineIdx] || '',
        matchFrom: m.index,
        matchTo: m.index + m[0].length,
        matchLength: m[0].length,
      });
    }
    void offset;
    void sepLen;
    return matches;
  }, []);

  const handleFindNext = useCallback(
    (reverse = false) => {
      if (!activeDoc) return;
      const matches = findMatchesInDoc(activeDoc, searchOptions);
      if (matches.length === 0) {
        setSearchStatus(`Can't find "${searchOptions.query}"`);
        return;
      }
      const sel = activeEditorRef.current?.getSelectionRange() || { from: 0, to: 0 };
      let target: SearchMatch | undefined;
      if (!reverse) {
        target = matches.find((m) => m.matchFrom >= sel.to);
        if (!target && searchOptions.wrapAround) target = matches[0];
      } else {
        target = [...matches].reverse().find((m) => m.matchTo <= sel.from);
        if (!target && searchOptions.wrapAround) target = matches[matches.length - 1];
      }
      if (target) {
        activeEditorRef.current?.goToPosition(target.matchFrom, target.matchTo);
        setSearchStatus(`Found match at Line ${target.line}, Col ${target.col} (${matches.length} total)`);
      } else {
        setSearchStatus('Reached end of document');
      }
    },
    [activeDoc, activeEditorRef, findMatchesInDoc, searchOptions]
  );

  const handleFindCount = useCallback(() => {
    if (!activeDoc) return;
    const matches = findMatchesInDoc(activeDoc, searchOptions);
    setSearchStatus(`Count: ${matches.length} match(es) in current document`);
  }, [activeDoc, findMatchesInDoc, searchOptions]);

  const handleFindAll = useCallback(
    (allOpened: boolean) => {
      const targetDocs = allOpened ? docs : [activeDoc];
      const all: SearchMatch[] = [];
      for (const d of targetDocs) {
        all.push(...findMatchesInDoc(d, searchOptions));
      }
      setSearchResults(all);
      setSearchQueryLabel(searchOptions.query);
      setBottomPanel('search-results');
      setSearchStatus(`Found ${all.length} hit(s) in ${targetDocs.length} document(s)`);
    },
    [docs, activeDoc, findMatchesInDoc, searchOptions]
  );

  const handleReplaceNext = useCallback(() => {
    if (!activeDoc || activeDoc.readOnly) return;
    const regex = buildSearchRegex(searchOptions);
    if (!regex) return;
    const selected = activeEditorRef.current?.getSelectionText() || '';
    const testRegex = new RegExp(regex.source, regex.flags.replace('g', ''));
    if (selected && testRegex.test(selected)) {
      const replaced = selected.replace(testRegex, searchOptions.replaceWith);
      activeEditorRef.current?.replaceSelectionText(replaced);
    }
    handleFindNext(false);
  }, [activeDoc, activeEditorRef, searchOptions, handleFindNext]);

  const handleReplaceAll = useCallback(
    (allOpened: boolean) => {
      const regex = buildSearchRegex(searchOptions);
      if (!regex) return;
      recordMacroAction({
        kind: 'replaceAll',
        query: searchOptions.query,
        replacement: searchOptions.replaceWith,
        regex: searchOptions.mode === 'regex',
        matchCase: searchOptions.matchCase,
      });
      let count = 0;
      const targets = allOpened ? docs : [activeDoc];
      for (const d of targets) {
        if (d.readOnly) continue;
        const matches = findMatchesInDoc(d, searchOptions);
        if (matches.length > 0) {
          count += matches.length;
          const next = d.content.replace(regex, searchOptions.replaceWith);
          handleChangeContent(d.id, next);
        }
      }
      setSearchStatus(`Replace All: ${count} occurrence(s) replaced`);
    },
    [docs, activeDoc, findMatchesInDoc, handleChangeContent, searchOptions, recordMacroAction]
  );

  const handleMarkAll = useCallback(() => {
    if (!activeDoc) return;
    const matches = findMatchesInDoc(activeDoc, searchOptions);
    const markRanges = matches.map((m) => ({ from: m.matchFrom, to: m.matchTo }));
    const markLines = Array.from(new Set(matches.map((m) => m.line)));
    updateDoc(activeDoc.id, (d) => ({
      ...d,
      marks: markRanges,
      bookmarks: bookmarkOnMark ? Array.from(new Set([...d.bookmarks, ...markLines])) : d.bookmarks,
    }));
    setSearchStatus(`Marked ${matches.length} occurrence(s)`);
  }, [activeDoc, bookmarkOnMark, findMatchesInDoc, searchOptions, updateDoc]);

  const handleClearMarks = useCallback(() => {
    if (!activeDoc) return;
    updateDoc(activeDoc.id, (d) => ({ ...d, marks: [] }));
    setSearchStatus('Cleared all marks');
  }, [activeDoc, updateDoc]);

  const handleToggleBookmark = useCallback(
    (docId: string, lineNum: number) => {
      updateDoc(docId, (d) => {
        const exists = d.bookmarks.includes(lineNum);
        const next = exists ? d.bookmarks.filter((b) => b !== lineNum) : [...d.bookmarks, lineNum].sort((a, b) => a - b);
        return { ...d, bookmarks: next };
      });
    },
    [updateDoc]
  );

  const handleJumpBookmark = useCallback(
    (dir: 1 | -1) => {
      if (!activeDoc || activeDoc.bookmarks.length === 0) {
        notify('No bookmarks in current document');
        return;
      }
      const sorted = [...activeDoc.bookmarks].sort((a, b) => a - b);
      let target = sorted[0];
      if (dir === 1) {
        target = sorted.find((l) => l > activeDoc.cursorLine) ?? sorted[0];
      } else {
        target = [...sorted].reverse().find((l) => l < activeDoc.cursorLine) ?? sorted[sorted.length - 1];
      }
      activeEditorRef.current?.goToLine(target);
    },
    [activeDoc, activeEditorRef, notify]
  );

  // Execute Macro
  const executeMacroActions = useCallback(
    (actions: MacroActionType[], times: number) => {
      if (!activeDoc || activeDoc.readOnly || actions.length === 0) return;
      let text = activeDoc.content;
      let lineIdx = activeDoc.cursorLine - 1;
      for (let t = 0; t < times; t++) {
        for (const act of actions) {
          if (act.kind === 'lineOp') {
            const res = applyLineOperation(text, act.op, lineIdx, activeDoc.eol);
            text = res.text;
            lineIdx = res.nextLine;
          } else if (act.kind === 'blankOp') {
            text = applyBlankOperation(text, act.op, settings.tabSize, activeDoc.eol);
          } else if (act.kind === 'caseOp') {
            text = applyCaseOperation(text, act.op);
          } else if (act.kind === 'replaceAll') {
            const rx = buildSearchRegex({
              query: act.query,
              replaceWith: act.replacement,
              mode: act.regex ? 'regex' : 'normal',
              matchCase: act.matchCase,
              wholeWord: false,
              wrapAround: true,
              inSelection: false,
            });
            if (rx) text = text.replace(rx, act.replacement);
          } else if (act.kind === 'insert') {
            text += act.text;
          }
        }
      }
      handleChangeContent(activeDoc.id, text);
      notify(`Executed macro (${times}x)`);
    },
    [activeDoc, settings.tabSize, handleChangeContent, notify]
  );

  // Quick Run Code in Console Panel
  const handleRunActiveCode = useCallback(() => {
    if (!activeDoc) return;
    setBottomPanel('console');
    if (activeDoc.language === 'json') {
      try {
        JSON.parse(activeDoc.content);
        setConsoleLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] JSON valid (${activeDoc.title})`]);
      } catch (e) {
        setConsoleLogs((prev) => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] JSON SyntaxError: ${e instanceof Error ? e.message : String(e)}`,
        ]);
      }
      return;
    }
    if (activeDoc.language === 'javascript') {
      const captured: string[] = [];
      const fakeConsole = {
        log: (...args: unknown[]) => captured.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
        error: (...args: unknown[]) => captured.push(`ERR: ${args.map(String).join(' ')}`),
      };
      try {
        const fn = new Function('console', activeDoc.content);
        const result = fn(fakeConsole);
        if (result !== undefined) captured.push(`=> ${String(result)}`);
        setConsoleLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] Ran ${activeDoc.title}:`, ...(captured.length ? captured : ['(no console output)'])]);
      } catch (e) {
        setConsoleLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] Runtime Error: ${e instanceof Error ? e.message : String(e)}`]);
      }
      return;
    }
    setConsoleLogs((prev) => [
      ...prev,
      `[${new Date().toLocaleTimeString()}] Ready (${getLanguageMeta(activeDoc.language).label}) — ${activeDoc.content.split(/\r\n|\r|\n/).length} lines.`,
    ]);
  }, [activeDoc]);

  // Global keyboard shortcuts (Ctrl+F, Ctrl+H, Ctrl+G, Ctrl+S, Ctrl+N, F2, etc.)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        const sel = activeEditorRef.current?.getSelectionText();
        if (sel && !sel.includes('\n')) setSearchOptions((s) => ({ ...s, query: sel }));
        setFindTab(e.shiftKey ? 'find-in-files' : 'find');
        setFindOpen(true);
      } else if (ctrl && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setFindTab('replace');
        setFindOpen(true);
      } else if (ctrl && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setFindTab('mark');
        setFindOpen(true);
      } else if (ctrl && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setGoToOpen(true);
      } else if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.altKey) void handleSaveAs(activeDoc);
        else void handleSaveDoc(activeDoc, false);
      } else if (ctrl && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewDocument();
      } else if (ctrl && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        activeEditorRef.current?.goToMatchingBrace();
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (ctrl) handleToggleBookmark(activeDoc.id, activeDoc.cursorLine);
        else handleJumpBookmark(e.shiftKey ? -1 : 1);
      } else if (e.key === 'F11') {
        e.preventDefault();
        setFullscreen((f) => !f);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDoc, activeEditorRef, handleJumpBookmark, handleNewDocument, handleSaveAs, handleSaveDoc, handleToggleBookmark]);

  // Complete Notepad++ Menu Hierarchy
  const menus: TopMenuGroup[] = useMemo(
    () => [
      {
        id: 'file',
        label: 'File',
        items: [
          { label: 'New', shortcut: 'Ctrl+N', onClick: handleNewDocument },
          { label: 'Open...', shortcut: 'Ctrl+O', onClick: () => fileInputRef.current?.click() },
          { label: 'Reload from Disk', onClick: () => { handleChangeContent(activeDoc.id, activeDoc.savedContent); notify('Reloaded saved buffer'); } },
          { type: 'divider' },
          { label: 'Save', shortcut: 'Ctrl+S', onClick: () => void handleSaveDoc(activeDoc, false) },
          { label: 'Save As...', shortcut: 'Ctrl+Alt+S', onClick: () => void handleSaveAs(activeDoc) },
          { label: 'Export / Download File', onClick: () => void handleSaveDoc(activeDoc, true) },
          { label: 'Save All', onClick: () => void handleSaveAll() },
          {
            label: 'Rename...',
            onClick: () => {
              const name = window.prompt('Rename tab:', activeDoc.title);
              if (name?.trim()) {
                updateDoc(activeDoc.id, (d) => ({ ...d, title: name.trim(), language: detectLanguageFromFilename(name.trim()) }));
              }
            },
          },
          { type: 'divider' },
          { label: 'Close', shortcut: 'Ctrl+W', onClick: () => handleCloseDoc(activeDoc.id) },
          {
            label: 'Close All',
            onClick: () => {
              const fresh = createNewDoc(docCounterRef.current++);
              setDocs([fresh]);
              setActiveDocId1(fresh.id);
              setSplitOpen(false);
            },
          },
          {
            label: 'Close All but Active Document',
            onClick: () => {
              setDocs([{ ...activeDoc, viewPane: 1 }]);
              setActiveDocId1(activeDoc.id);
              setSplitOpen(false);
              setFocusedPane(1);
            },
          },
          { type: 'divider' },
          {
            label: 'Save Session (.npp-session.json)...',
            onClick: () => downloadFileToBrowser('notepad-session.npp-session.json', JSON.stringify(docs, null, 2)),
          },
          { label: 'Load Session...', onClick: () => sessionInputRef.current?.click() },
          { label: 'Share via Android...', onClick: () => void shareDocumentOnAndroid(activeDoc.title, activeDoc.content) },
          { label: 'Print...', shortcut: 'Ctrl+P', onClick: () => window.print() },
        ],
      },
      {
        id: 'edit',
        label: 'Edit',
        items: [
          { label: 'Undo', shortcut: 'Ctrl+Z', onClick: () => activeEditorRef.current?.undo() },
          { label: 'Redo', shortcut: 'Ctrl+Y', onClick: () => activeEditorRef.current?.redo() },
          { type: 'divider' },
          { label: 'Copy', shortcut: 'Ctrl+C', onClick: () => void navigator.clipboard.writeText(activeEditorRef.current?.getSelectionText() || activeDoc.content) },
          {
            label: 'Paste',
            shortcut: 'Ctrl+V',
            onClick: async () => {
              try {
                const txt = await navigator.clipboard.readText();
                activeEditorRef.current?.insertText(txt);
              } catch {
                notify('Use system Paste or Ctrl+V');
              }
            },
          },
          { label: 'Select All', shortcut: 'Ctrl+A', onClick: () => activeEditorRef.current?.selectAll() },
          { type: 'divider' },
          {
            label: 'Line Operations',
            children: [
              { label: 'Duplicate Current Line', shortcut: 'Ctrl+D', onClick: () => runLineOp('duplicate') },
              { label: 'Delete Current Line', shortcut: 'Ctrl+L', onClick: () => runLineOp('deleteLine') },
              { label: 'Move Up Current Line', onClick: () => runLineOp('moveUp') },
              { label: 'Move Down Current Line', onClick: () => runLineOp('moveDown') },
              { label: 'Split Lines', onClick: () => runLineOp('splitLines') },
              { label: 'Join Lines', shortcut: 'Ctrl+J', onClick: () => runLineOp('joinLines') },
              { type: 'divider' },
              { label: 'Remove Empty Lines', onClick: () => runLineOp('removeEmpty') },
              { label: 'Remove Empty Lines (Containing Blank)', onClick: () => runLineOp('removeEmptyBlank') },
              { label: 'Remove Duplicate Lines', onClick: () => runLineOp('removeDuplicates') },
              { type: 'divider' },
              { label: 'Sort Lines Lexicographically Ascending', onClick: () => runLineOp('sortAsc') },
              { label: 'Sort Lines Lexicographically Descending', onClick: () => runLineOp('sortDesc') },
              { label: 'Sort Lines As Integers Ascending', onClick: () => runLineOp('sortIntAsc') },
              { label: 'Sort Lines As Integers Descending', onClick: () => runLineOp('sortIntDesc') },
            ],
          },
          {
            label: 'Blank Operations',
            children: [
              { label: 'Trim Trailing Space', onClick: () => runBlankOp('trimTrailing') },
              { label: 'Trim Leading Space', onClick: () => runBlankOp('trimLeading') },
              { label: 'Trim Leading and Trailing Space', onClick: () => runBlankOp('trimBoth') },
              { label: 'EOL to Space', onClick: () => runBlankOp('eolToSpace') },
              { label: 'TAB to Space', onClick: () => runBlankOp('tabToSpace') },
              { label: 'Space to TAB (Leading)', onClick: () => runBlankOp('spaceToTabLeading') },
              { label: 'Space to TAB (All)', onClick: () => runBlankOp('spaceToTabAll') },
            ],
          },
          {
            label: 'Convert Case to',
            children: [
              { label: 'UPPERCASE', onClick: () => runCaseOp('upper') },
              { label: 'lowercase', onClick: () => runCaseOp('lower') },
              { label: 'Proper Case', onClick: () => runCaseOp('proper') },
              { label: 'Sentence case', onClick: () => runCaseOp('sentence') },
              { label: 'iNVERT cASE', onClick: () => runCaseOp('invert') },
              { label: 'RanDoM CasE', onClick: () => runCaseOp('random') },
            ],
          },
          {
            label: 'Comment / Indent',
            children: [
              { label: 'Toggle Single Line Comment', shortcut: 'Ctrl+Q', onClick: () => activeEditorRef.current?.toggleComment() },
              { label: 'Increase Line Indent', shortcut: 'Tab', onClick: () => activeEditorRef.current?.indent() },
              { label: 'Decrease Line Indent', shortcut: 'Shift+Tab', onClick: () => activeEditorRef.current?.dedent() },
            ],
          },
          { type: 'divider' },
          { label: 'Column / Multi-Line Editor...', shortcut: 'Alt+C', onClick: () => setColumnModalOpen(true) },
          { label: 'Set Read-Only', checked: activeDoc.readOnly, onClick: () => updateDoc(activeDoc.id, (d) => ({ ...d, readOnly: !d.readOnly })) },
          { label: 'Text Direction RTL (Persian/Arabic)', checked: activeDoc.rtl, shortcut: 'Ctrl+Alt+R', onClick: () => updateDoc(activeDoc.id, (d) => ({ ...d, rtl: !d.rtl })) },
        ],
      },
      {
        id: 'search',
        label: 'Search',
        items: [
          { label: 'Find...', shortcut: 'Ctrl+F', onClick: () => { setFindTab('find'); setFindOpen(true); } },
          { label: 'Find in Files...', shortcut: 'Ctrl+Shift+F', onClick: () => { setFindTab('find-in-files'); setFindOpen(true); } },
          { label: 'Replace...', shortcut: 'Ctrl+H', onClick: () => { setFindTab('replace'); setFindOpen(true); } },
          { label: 'Mark...', shortcut: 'Ctrl+M', onClick: () => { setFindTab('mark'); setFindOpen(true); } },
          { label: 'Clear All Marks', onClick: handleClearMarks },
          { type: 'divider' },
          { label: 'Go to Line / Offset...', shortcut: 'Ctrl+G', onClick: () => setGoToOpen(true) },
          { label: 'Go to Matching Brace', shortcut: 'Ctrl+B', onClick: () => activeEditorRef.current?.goToMatchingBrace() },
          { type: 'divider' },
          { label: 'Toggle Bookmark', shortcut: 'Ctrl+F2', onClick: () => handleToggleBookmark(activeDoc.id, activeDoc.cursorLine) },
          { label: 'Next Bookmark', shortcut: 'F2', onClick: () => handleJumpBookmark(1) },
          { label: 'Previous Bookmark', shortcut: 'Shift+F2', onClick: () => handleJumpBookmark(-1) },
          { label: 'Clear All Bookmarks', onClick: () => updateDoc(activeDoc.id, (d) => ({ ...d, bookmarks: [] })) },
          {
            label: 'Remove Bookmarked Lines',
            onClick: () => {
              const sep = getEolString(activeDoc.eol);
              const filtered = activeDoc.content.split(/\r\n|\r|\n/).filter((_, i) => !activeDoc.bookmarks.includes(i + 1));
              handleChangeContent(activeDoc.id, (filtered.length ? filtered : ['']).join(sep));
              updateDoc(activeDoc.id, (d) => ({ ...d, bookmarks: [] }));
            },
          },
        ],
      },
      {
        id: 'view',
        label: 'View',
        items: [
          { label: 'Move / Clone to Other View (Split)', onClick: handleMoveToOtherView },
          { label: 'Synchronize Vertical Scrolling', checked: settings.syncScroll, onClick: () => setSettings((s) => ({ ...s, syncScroll: !s.syncScroll })) },
          { type: 'divider' },
          { label: 'Word Wrap', checked: settings.wordWrap, onClick: () => setSettings((s) => ({ ...s, wordWrap: !s.wordWrap })) },
          { label: 'Show White Space and TAB', checked: settings.showWhitespace, onClick: () => setSettings((s) => ({ ...s, showWhitespace: !s.showWhitespace })) },
          { label: 'Show Line Numbers', checked: settings.showLineNumbers, onClick: () => setSettings((s) => ({ ...s, showLineNumbers: !s.showLineNumbers })) },
          { label: 'Fold All', onClick: () => activeEditorRef.current?.foldAll() },
          { label: 'Unfold All', onClick: () => activeEditorRef.current?.unfoldAll() },
          { type: 'divider' },
          { label: 'Folder as Workspace', checked: sidebarLeft === 'workspace', onClick: () => setSidebarLeft((p) => (p === 'workspace' ? 'none' : 'workspace')) },
          { label: 'Function List', checked: sidebarRight === 'function-list', onClick: () => setSidebarRight((p) => (p === 'function-list' ? 'none' : 'function-list')) },
          { label: 'Document Map', checked: sidebarRight === 'document-map', onClick: () => setSidebarRight((p) => (p === 'document-map' ? 'none' : 'document-map')) },
          { type: 'divider' },
          { label: 'Zoom In', onClick: () => setSettings((s) => ({ ...s, fontSize: Math.min(28, s.fontSize + 1) })) },
          { label: 'Zoom Out', onClick: () => setSettings((s) => ({ ...s, fontSize: Math.max(9, s.fontSize - 1) })) },
          { label: 'Restore Default Zoom', onClick: () => setSettings((s) => ({ ...s, fontSize: 14 })) },
          { label: 'Toggle Fullscreen', shortcut: 'F11', checked: fullscreen, onClick: () => setFullscreen((f) => !f) },
          { label: 'Summary...', onClick: () => setSummaryOpen(true) },
        ],
      },
      {
        id: 'encoding',
        label: 'Encoding',
        items: [
          { type: 'label', label: 'Character Encoding' },
          ...(['UTF-8', 'UTF-8-BOM', 'UTF-16 LE BOM', 'UTF-16 BE BOM', 'ANSI', 'ISO 8859-1'] as EncodingType[]).map((enc) => ({
            label: `Convert to ${enc}`,
            checked: activeDoc.encoding === enc,
            onClick: () => updateDoc(activeDoc.id, (d) => ({ ...d, encoding: enc })),
          })),
          { type: 'divider' },
          { type: 'label', label: 'EOL Conversion' },
          ...([
            ['CRLF', 'Windows (CR LF)'],
            ['LF', 'Unix (LF)'],
            ['CR', 'Macintosh (CR)'],
          ] as [EolType, string][]).map(([eol, label]) => ({
            label,
            checked: activeDoc.eol === eol,
            onClick: () =>
              updateDoc(activeDoc.id, (d) => ({
                ...d,
                eol,
                content: convertEol(d.content, eol),
              })),
          })),
        ],
      },
      {
        id: 'language',
        label: 'Language',
        items: LANGUAGES.map((l) => ({
          label: l.label,
          checked: activeDoc.language === l.id,
          onClick: () => updateDoc(activeDoc.id, (d) => ({ ...d, language: l.id })),
        })),
      },
      {
        id: 'macro',
        label: 'Macro',
        items: [
          {
            label: isRecordingMacro ? 'Stop Recording' : 'Start Recording',
            checked: isRecordingMacro,
            onClick: () => {
              if (isRecordingMacro) {
                setIsRecordingMacro(false);
                notify(`Recorded ${currentMacroActions.length} macro step(s)`);
              } else {
                setCurrentMacroActions([]);
                setIsRecordingMacro(true);
                notify('Macro recording started');
              }
            },
          },
          {
            label: 'Playback Recorded Macro',
            disabled: currentMacroActions.length === 0,
            onClick: () => executeMacroActions(currentMacroActions, 1),
          },
          {
            label: 'Run a Macro Multiple Times...',
            disabled: currentMacroActions.length === 0 && savedMacros.length === 0,
            onClick: () => setRunMacroOpen(true),
          },
          {
            label: 'Save Current Recorded Macro...',
            disabled: currentMacroActions.length === 0,
            onClick: () => {
              const name = window.prompt('Macro name:', `Macro ${savedMacros.length + 1}`);
              if (name?.trim()) {
                setSavedMacros((prev) => [
                  ...prev,
                  { id: `mac-${Date.now()}`, name: name.trim(), actions: currentMacroActions, createdAt: Date.now() },
                ]);
                notify(`Saved macro "${name.trim()}"`);
              }
            },
          },
          ...(savedMacros.length > 0
            ? [
                { type: 'divider' as const },
                ...savedMacros.map((m) => ({
                  label: `Run: ${m.name}`,
                  onClick: () => executeMacroActions(m.actions, 1),
                })),
              ]
            : []),
        ],
      },
      {
        id: 'tools',
        label: 'Plugins / Tools',
        items: [
          { label: 'Compare / Diff Files', onClick: () => setBottomPanel('compare') },
          { label: 'Hex Viewer Mode', checked: activeDoc.hexMode, onClick: () => updateDoc(activeDoc.id, (d) => ({ ...d, hexMode: !d.hexMode })) },
          { label: 'MIME / Base64 / Hash Tools', onClick: () => setBottomPanel('converter') },
          {
            label: 'JSON Pretty Print',
            onClick: () => {
              try {
                handleChangeContent(activeDoc.id, JSON.stringify(JSON.parse(activeDoc.content), null, 2));
              } catch (e) {
                notify(`JSON Error: ${e instanceof Error ? e.message : 'Invalid JSON'}`);
              }
            },
          },
          { label: 'Run / Output Console', onClick: handleRunActiveCode },
          { type: 'divider' },
          { label: 'Preferences & Style Configurator...', onClick: () => setPrefsOpen(true) },
        ],
      },
      {
        id: 'apk',
        label: 'Android APK',
        items: [
          { label: 'Build Native Android APK (Gradle / Capacitor)...', onClick: () => setApkModalOpen(true) },
          {
            label: 'Download Android Studio + CI APK Project (.zip)',
            onClick: () => {
              window.location.href = '/api/android/download-project';
            },
          },
          {
            label: 'Toggle Android Quick-Keys Bar',
            checked: settings.androidExtraKeys,
            onClick: () => setSettings((s) => ({ ...s, androidExtraKeys: !s.androidExtraKeys })),
          },
        ],
      },
    ],
    [
      activeDoc,
      activeEditorRef,
      currentMacroActions,
      docs,
      executeMacroActions,
      fullscreen,
      handleChangeContent,
      handleClearMarks,
      handleCloseDoc,
      handleJumpBookmark,
      handleMoveToOtherView,
      handleNewDocument,
      handleRunActiveCode,
      handleSaveAll,
      handleSaveAs,
      handleSaveDoc,
      handleToggleBookmark,
      isRecordingMacro,
      notify,
      runBlankOp,
      runCaseOp,
      runLineOp,
      savedMacros,
      settings,
      sidebarLeft,
      sidebarRight,
      updateDoc,
    ]
  );

  const isDarkTheme = (NPP_THEMES[settings.theme] || NPP_THEMES['dark-default']).isDark;
  const activeLinesCount = activeDoc.content.split(/\r\n|\r|\n/).length;

  const renderTabStrip = (paneDocs: NppDocument[], activeId: string, onSelect: (id: string) => void, paneNum: 1 | 2) => (
    <div className="flex items-center bg-zinc-200/80 dark:bg-zinc-900 border-b border-zinc-300 dark:border-zinc-800 overflow-x-auto no-scrollbar">
      {paneDocs.map((d) => {
        const isActive = d.id === activeId;
        const isDirty = d.content !== d.savedContent;
        return (
          <div
            key={d.id}
            onClick={() => {
              onSelect(d.id);
              setFocusedPane(paneNum);
            }}
            className={`group flex items-center gap-2 px-3 py-1.5 text-xs border-r border-zinc-300 dark:border-zinc-800 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              isActive
                ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-semibold border-t-2 border-t-emerald-500'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
            }`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${isDirty ? 'bg-rose-500' : 'bg-emerald-500'}`} />
            <span className="max-w-[140px] truncate">{d.title}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCloseDoc(d.id);
              }}
              className="p-0.5 rounded opacity-60 group-hover:opacity-100 hover:bg-zinc-300 dark:hover:bg-zinc-700"
              aria-label={`Close ${d.title}`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden">
      {/* Hidden native file & session pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleOpenFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={sessionInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const parsed = JSON.parse(await f.text()) as NppDocument[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              setDocs(parsed);
              setActiveDocId1(parsed[0].id);
              notify(`Loaded session (${parsed.length} tabs)`);
            }
          } catch {
            notify('Invalid session file');
          }
          e.target.value = '';
        }}
      />

      {/* Notepad++ Top Title + Menu + Icon Toolbar */}
      {!fullscreen && (
        <header className="shrink-0">
          <div className="flex items-center justify-between px-3 py-1 bg-zinc-200 dark:bg-zinc-950 border-b border-zinc-300 dark:border-zinc-800 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <img src="/assets/aistudio/images__2__7295971b.png" alt="Notepad++" className="w-6 h-6 rounded bg-white p-0.5 object-contain shrink-0" />
              <span className="font-semibold truncate">
                {activeDoc.title}
                {activeDoc.content !== activeDoc.savedContent ? ' *' : ''} — Notepad++
              </span>
            </div>
            <button
              type="button"
              onClick={() => setApkModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium whitespace-nowrap shrink-0"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android APK</span>
            </button>
          </div>

          <MenuBar menus={menus} />

          {/* Classic Notepad++ Icon Toolbar */}
          <div className="flex items-center gap-0.5 px-2 py-1 bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-300 dark:border-zinc-800 overflow-x-auto no-scrollbar">
            <button type="button" onClick={handleNewDocument} title="New (Ctrl+N)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><FilePlus2 className="w-4 h-4" /></button>
            <button type="button" onClick={() => fileInputRef.current?.click()} title="Open (Ctrl+O)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><FolderOpen className="w-4 h-4" /></button>
            <button type="button" onClick={() => void handleSaveDoc(activeDoc, false)} title="Save (Ctrl+S)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Save className="w-4 h-4" /></button>
            <button type="button" onClick={() => void handleSaveAll()} title="Save All" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><SaveAll className="w-4 h-4" /></button>
            <button type="button" onClick={() => window.print()} title="Print" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Printer className="w-4 h-4" /></button>
            <div className="h-5 w-px bg-zinc-300 dark:bg-zinc-700 mx-1 shrink-0" />
            <button type="button" onClick={() => activeEditorRef.current?.undo()} title="Undo (Ctrl+Z)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Undo2 className="w-4 h-4" /></button>
            <button type="button" onClick={() => activeEditorRef.current?.redo()} title="Redo (Ctrl+Y)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Redo2 className="w-4 h-4" /></button>
            <div className="h-5 w-px bg-zinc-300 dark:bg-zinc-700 mx-1 shrink-0" />
            <button type="button" onClick={() => { setFindTab('find'); setFindOpen(true); }} title="Find (Ctrl+F)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Search className="w-4 h-4" /></button>
            <button type="button" onClick={() => { setFindTab('replace'); setFindOpen(true); }} title="Replace (Ctrl+H)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Replace className="w-4 h-4" /></button>
            <div className="h-5 w-px bg-zinc-300 dark:bg-zinc-700 mx-1 shrink-0" />
            <button type="button" onClick={() => setSettings((s) => ({ ...s, wordWrap: !s.wordWrap }))} title="Word Wrap" className={`p-2 rounded shrink-0 ${settings.wordWrap ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><WrapText className="w-4 h-4" /></button>
            <button type="button" onClick={() => setSettings((s) => ({ ...s, showWhitespace: !s.showWhitespace }))} title="Show All Characters" className={`p-2 rounded shrink-0 ${settings.showWhitespace ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><Pilcrow className="w-4 h-4" /></button>
            <button type="button" onClick={handleMoveToOtherView} title="Split View / Other View" className={`p-2 rounded shrink-0 ${splitOpen ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><Columns2 className="w-4 h-4" /></button>
            <button type="button" onClick={() => setSidebarLeft((p) => (p === 'workspace' ? 'none' : 'workspace'))} title="Folder as Workspace" className={`p-2 rounded shrink-0 ${sidebarLeft === 'workspace' ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><FolderTree className="w-4 h-4" /></button>
            <button type="button" onClick={() => setSidebarRight((p) => (p === 'function-list' ? 'none' : 'function-list'))} title="Function List" className={`p-2 rounded shrink-0 ${sidebarRight === 'function-list' ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><FunctionSquare className="w-4 h-4" /></button>
            <button type="button" onClick={() => setSidebarRight((p) => (p === 'document-map' ? 'none' : 'document-map'))} title="Document Map" className={`p-2 rounded shrink-0 ${sidebarRight === 'document-map' ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><MapIcon className="w-4 h-4" /></button>
            <button type="button" onClick={() => setBottomPanel((p) => (p === 'compare' ? 'none' : 'compare'))} title="Compare / Diff" className={`p-2 rounded shrink-0 ${bottomPanel === 'compare' ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><GitCompare className="w-4 h-4" /></button>
            <div className="h-5 w-px bg-zinc-300 dark:bg-zinc-700 mx-1 shrink-0" />
            <button
              type="button"
              onClick={() => {
                if (isRecordingMacro) setIsRecordingMacro(false);
                else {
                  setCurrentMacroActions([]);
                  setIsRecordingMacro(true);
                }
              }}
              title={isRecordingMacro ? 'Stop Macro Recording' : 'Record Macro'}
              className={`p-2 rounded shrink-0 ${isRecordingMacro ? 'text-rose-500 bg-rose-500/15' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}
            >
              {isRecordingMacro ? <Square className="w-4 h-4" /> : <CircleDot className="w-4 h-4" />}
            </button>
            <button
              type="button"
              disabled={currentMacroActions.length === 0}
              onClick={() => executeMacroActions(currentMacroActions, 1)}
              title="Playback Macro"
              className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-35 shrink-0"
            >
              <Play className="w-4 h-4" />
            </button>
            <div className="h-5 w-px bg-zinc-300 dark:bg-zinc-700 mx-1 shrink-0" />
            <button type="button" onClick={() => setSettings((s) => ({ ...s, fontSize: Math.min(28, s.fontSize + 1) }))} title="Zoom In" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><ZoomIn className="w-4 h-4" /></button>
            <button type="button" onClick={() => setSettings((s) => ({ ...s, fontSize: Math.max(9, s.fontSize - 1) }))} title="Zoom Out" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><ZoomOut className="w-4 h-4" /></button>
            <button type="button" onClick={() => updateDoc(activeDoc.id, (d) => ({ ...d, rtl: !d.rtl }))} title="Toggle RTL/LTR" className={`p-2 rounded shrink-0 ${activeDoc.rtl ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-400' : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}><Languages className="w-4 h-4" /></button>
            <button type="button" onClick={() => void shareDocumentOnAndroid(activeDoc.title, activeDoc.content)} title="Share" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Share2 className="w-4 h-4" /></button>
            <button type="button" onClick={() => setSettings((s) => ({ ...s, theme: isDarkTheme ? 'npp-classic' : 'dark-default' }))} title="Toggle Dark/Classic Theme" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0">
              {isDarkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button type="button" onClick={() => setFullscreen(true)} title="Fullscreen (F11)" className="p-2 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"><Maximize2 className="w-4 h-4" /></button>
          </div>
        </header>
      )}

      {fullscreen && (
        <button
          type="button"
          onClick={() => setFullscreen(false)}
          className="fixed right-3 top-3 z-50 flex items-center gap-1 px-2.5 py-1.5 rounded bg-zinc-900/85 text-white text-xs border border-zinc-700 shadow-lg"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Exit Fullscreen</span>
        </button>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <SidebarPanels
          panel={sidebarLeft}
          docs={docs}
          activeDoc={activeDoc}
          workspaceFiles={workspaceFiles}
          onClose={() => setSidebarLeft('none')}
          onSelectDoc={(id) => {
            const target = docs.find((d) => d.id === id);
            if (target?.viewPane === 2) {
              setActiveDocId2(id);
              setSplitOpen(true);
              setFocusedPane(2);
            } else {
              setActiveDocId1(id);
              setFocusedPane(1);
            }
          }}
          onOpenWorkspaceFile={(name, content) => {
            const existing = docs.find((d) => d.title === name);
            if (existing) {
              setActiveDocId1(existing.id);
              setFocusedPane(1);
              return;
            }
            const next = createNewDoc(docCounterRef.current++, {
              title: name,
              path: `/workspace/${name}`,
              content,
              savedContent: content,
            });
            setDocs((prev) => [...prev, next]);
            setActiveDocId1(next.id);
            setFocusedPane(1);
          }}
          onNewFile={handleNewDocument}
          onJumpToLine={(line) => activeEditorRef.current?.goToLine(line)}
        />

        {/* Central Editor Column + Bottom Docked Panels */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          <div className={`flex-1 min-h-0 flex ${splitOpen ? 'flex-col md:flex-row' : 'flex-col'}`}>
            {/* View 1 */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col">
              {renderTabStrip(pane1Docs, activeDoc1.id, setActiveDocId1, 1)}
              <CodeEditorPane
                ref={editorRef1}
                doc={activeDoc1}
                settings={settings}
                isFocusedPane={focusedPane === 1}
                onFocusPane={() => setFocusedPane(1)}
                onChangeContent={handleChangeContent}
                onCursorUpdate={handleCursorUpdate}
                onToggleBookmark={handleToggleBookmark}
                onScrollRatio={(ratio) => {
                  if (settings.syncScroll && splitOpen && focusedPane === 1) {
                    editorRef2.current?.scrollToRatio(ratio);
                  }
                }}
                onMacroTextInput={(txt) => recordMacroAction({ kind: 'insert', text: txt })}
              />
            </div>

            {/* View 2 (Split Screen) */}
            {splitOpen && activeDoc2 && (
              <div className="flex-1 min-w-0 min-h-0 flex flex-col border-t md:border-t-0 md:border-l border-zinc-300 dark:border-zinc-700">
                {renderTabStrip(pane2Docs, activeDoc2.id, setActiveDocId2, 2)}
                <CodeEditorPane
                  ref={editorRef2}
                  doc={activeDoc2}
                  settings={settings}
                  isFocusedPane={focusedPane === 2}
                  onFocusPane={() => setFocusedPane(2)}
                  onChangeContent={handleChangeContent}
                  onCursorUpdate={handleCursorUpdate}
                  onToggleBookmark={handleToggleBookmark}
                  onScrollRatio={(ratio) => {
                    if (settings.syncScroll && splitOpen && focusedPane === 2) {
                      editorRef1.current?.scrollToRatio(ratio);
                    }
                  }}
                  onMacroTextInput={(txt) => recordMacroAction({ kind: 'insert', text: txt })}
                />
              </div>
            )}
          </div>

          <BottomPanels
            panel={bottomPanel}
            docs={docs}
            activeDoc={activeDoc}
            searchResults={searchResults}
            searchQueryLabel={searchQueryLabel}
            consoleLogs={consoleLogs}
            onChangePanel={setBottomPanel}
            onJumpToMatch={(hit) => {
              const target = docs.find((d) => d.id === hit.docId);
              if (!target) return;
              if (target.viewPane === 2) {
                setActiveDocId2(target.id);
                setSplitOpen(true);
                setFocusedPane(2);
                setTimeout(() => editorRef2.current?.goToPosition(hit.matchFrom, hit.matchTo), 20);
              } else {
                setActiveDocId1(target.id);
                setFocusedPane(1);
                setTimeout(() => editorRef1.current?.goToPosition(hit.matchFrom, hit.matchTo), 20);
              }
            }}
            onRunActiveCode={handleRunActiveCode}
            onApplyTextToActive={(nextText) => handleChangeContent(activeDoc.id, nextText)}
          />
        </div>

        <SidebarPanels
          panel={sidebarRight}
          docs={docs}
          activeDoc={activeDoc}
          workspaceFiles={workspaceFiles}
          onClose={() => setSidebarRight('none')}
          onSelectDoc={(id) => setActiveDocId1(id)}
          onOpenWorkspaceFile={() => {}}
          onNewFile={handleNewDocument}
          onJumpToLine={(line) => activeEditorRef.current?.goToLine(line)}
        />
      </div>

      {/* Android Extra Coding Keys Accessory Bar */}
      {settings.androidExtraKeys && !fullscreen && (
        <div className="shrink-0 flex items-center gap-1 px-2 py-1 bg-zinc-200 dark:bg-zinc-900 border-t border-zinc-300 dark:border-zinc-800 overflow-x-auto no-scrollbar">
          {[
            { label: 'TAB', action: () => activeEditorRef.current?.insertText(settings.replaceBySpace ? ' '.repeat(settings.tabSize) : '\t') },
            { label: '{', action: () => activeEditorRef.current?.insertText('{') },
            { label: '}', action: () => activeEditorRef.current?.insertText('}') },
            { label: '(', action: () => activeEditorRef.current?.insertText('(') },
            { label: ')', action: () => activeEditorRef.current?.insertText(')') },
            { label: '[', action: () => activeEditorRef.current?.insertText('[') },
            { label: ']', action: () => activeEditorRef.current?.insertText(']') },
            { label: ';', action: () => activeEditorRef.current?.insertText(';') },
            { label: '=', action: () => activeEditorRef.current?.insertText('=') },
            { label: '"', action: () => activeEditorRef.current?.insertText('"') },
            { label: "'", action: () => activeEditorRef.current?.insertText("'") },
            { label: '<', action: () => activeEditorRef.current?.insertText('<') },
            { label: '>', action: () => activeEditorRef.current?.insertText('>') },
            { label: '/', action: () => activeEditorRef.current?.insertText('/') },
            { label: '\\', action: () => activeEditorRef.current?.insertText('\\') },
            { label: '//', action: () => activeEditorRef.current?.toggleComment() },
          ].map((k) => (
            <button
              key={k.label}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                k.action();
              }}
              className="px-2.5 py-1.5 min-w-[36px] text-xs font-mono font-semibold rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 active:scale-95 shrink-0"
            >
              {k.label}
            </button>
          ))}
        </div>
      )}

      {/* Authentic Notepad++ Status Bar */}
      <footer className="shrink-0 flex items-center justify-between gap-4 px-3 py-1 bg-zinc-200 dark:bg-zinc-900 border-t border-zinc-300 dark:border-zinc-800 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <span className="font-sans font-medium">{getLanguageMeta(activeDoc.language).label}</span>
          {activeDoc.readOnly && <span className="text-amber-600 dark:text-amber-400">READ-ONLY</span>}
          {activeDoc.hexMode && <span className="text-emerald-600 dark:text-emerald-400">HEX</span>}
          {isRecordingMacro && <span className="text-rose-500 font-semibold">REC ({currentMacroActions.length})</span>}
          {toastMsg && <span className="font-sans text-emerald-700 dark:text-emerald-400">— {toastMsg}</span>}
        </div>
        <div className="flex items-center gap-4 whitespace-nowrap shrink-0 tabular-nums">
          <span>
            length : {activeDoc.content.length} &nbsp; lines : {activeLinesCount}
          </span>
          <span>
            Ln : {activeDoc.cursorLine} &nbsp; Col : {activeDoc.cursorCol} &nbsp; Sel : {activeDoc.selectionLength} | {activeDoc.selectionLines}
          </span>
          <button
            type="button"
            onClick={() => {
              const order: EolType[] = ['CRLF', 'LF', 'CR'];
              const next = order[(order.indexOf(activeDoc.eol) + 1) % order.length];
              updateDoc(activeDoc.id, (d) => ({ ...d, eol: next, content: convertEol(d.content, next) }));
            }}
            className="hover:underline"
            title="Click to cycle EOL format"
          >
            {activeDoc.eol === 'CRLF' ? 'Windows (CR LF)' : activeDoc.eol === 'LF' ? 'Unix (LF)' : 'Macintosh (CR)'}
          </button>
          <button
            type="button"
            onClick={() => {
              const order: EncodingType[] = ['UTF-8', 'UTF-8-BOM', 'UTF-16 LE BOM', 'UTF-16 BE BOM', 'ANSI'];
              const next = order[(order.indexOf(activeDoc.encoding) + 1) % order.length];
              updateDoc(activeDoc.id, (d) => ({ ...d, encoding: next }));
            }}
            className="hover:underline"
            title="Click to cycle encoding"
          >
            {activeDoc.encoding}
          </button>
          <span>INS</span>
        </div>
      </footer>

      {/* Floating Dialogs & Modals */}
      <FindReplaceDialog
        open={findOpen}
        activeTab={findTab}
        options={searchOptions}
        statusMessage={searchStatus}
        bookmarkOnMark={bookmarkOnMark}
        onChangeTab={setFindTab}
        onChangeOptions={(patch) => setSearchOptions((s) => ({ ...s, ...patch }))}
        onChangeBookmarkOnMark={setBookmarkOnMark}
        onClose={() => setFindOpen(false)}
        onFindNext={() => handleFindNext(false)}
        onFindPrev={() => handleFindNext(true)}
        onCount={handleFindCount}
        onFindAllCurrent={() => handleFindAll(false)}
        onFindAllOpened={() => handleFindAll(true)}
        onReplaceNext={handleReplaceNext}
        onReplaceAllCurrent={() => handleReplaceAll(false)}
        onReplaceAllOpened={() => handleReplaceAll(true)}
        onMarkAll={handleMarkAll}
        onClearMarks={handleClearMarks}
      />

      <GoToLineModal
        open={goToOpen}
        maxLines={activeLinesCount}
        maxOffset={activeDoc.content.length}
        currentLine={activeDoc.cursorLine}
        onClose={() => setGoToOpen(false)}
        onGoToLine={(line) => activeEditorRef.current?.goToLine(line)}
        onGoToOffset={(off) => activeEditorRef.current?.goToPosition(off)}
      />

      <ColumnEditorModal
        open={columnModalOpen}
        totalLines={activeLinesCount}
        currentLine={activeDoc.cursorLine}
        currentCol={activeDoc.cursorCol}
        onClose={() => setColumnModalOpen(false)}
        onApply={(params) => {
          if (activeDoc.readOnly) return;
          const next = applyColumnInsert(
            activeDoc.content,
            params.fromLine,
            params.toLine,
            params.column,
            params.mode,
            params.insertText,
            params.initialNum,
            params.increment,
            params.repeat,
            params.leadingZero,
            params.format,
            activeDoc.eol
          );
          handleChangeContent(activeDoc.id, next);
        }}
      />

      <RunMacroModal
        open={runMacroOpen}
        macros={savedMacros}
        hasCurrentMacro={currentMacroActions.length > 0}
        onClose={() => setRunMacroOpen(false)}
        onRun={(id, times) => {
          const actions = id === 'current' ? currentMacroActions : savedMacros.find((m) => m.id === id)?.actions || [];
          executeMacroActions(actions, times);
        }}
      />

      <SummaryModal open={summaryOpen} doc={activeDoc} onClose={() => setSummaryOpen(false)} />

      <PreferencesModal
        open={prefsOpen}
        settings={settings}
        onUpdate={(patch) => setSettings((s) => ({ ...s, ...patch }))}
        onClose={() => setPrefsOpen(false)}
      />

      <AndroidApkModal open={apkModalOpen} onClose={() => setApkModalOpen(false)} />
    </div>
  );
}

export default App;
