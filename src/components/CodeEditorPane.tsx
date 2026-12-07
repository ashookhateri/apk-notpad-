import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorState, Compartment, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightWhitespace,
  drawSelection,
  rectangularSelection,
  crosshairCursor,
  gutter,
  GutterMarker,
  Decoration,
  type DecorationSet,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undo,
  redo,
  toggleComment,
  indentMore,
  indentLess,
} from '@codemirror/commands';
import {
  indentOnInput,
  bracketMatching,
  foldGutter,
  foldKeymap,
  foldAll,
  unfoldAll,
  indentUnit,
  matchBrackets,
} from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap, autocompletion } from '@codemirror/autocomplete';
import { highlightSelectionMatches } from '@codemirror/search';
import type { EditorSettings, NppDocument } from '../types/npp';
import { getCodeMirrorLanguageExtension } from '../utils/languages';
import { createCodeMirrorThemeExtension } from '../utils/themes';
import { formatHexDump } from '../utils/textOperations';

export interface CodeEditorHandle {
  focus: () => void;
  undo: () => void;
  redo: () => void;
  toggleComment: () => void;
  indent: () => void;
  dedent: () => void;
  foldAll: () => void;
  unfoldAll: () => void;
  goToLine: (line: number) => void;
  goToPosition: (from: number, to?: number) => void;
  goToMatchingBrace: () => void;
  insertText: (text: string) => void;
  getSelectionText: () => string;
  getSelectionRange: () => { from: number; to: number };
  replaceSelectionText: (text: string) => void;
  selectAll: () => void;
  scrollToRatio: (ratio: number) => void;
}

interface CodeEditorPaneProps {
  doc: NppDocument;
  settings: EditorSettings;
  isFocusedPane: boolean;
  onFocusPane: () => void;
  onChangeContent: (docId: string, nextContent: string) => void;
  onCursorUpdate: (docId: string, line: number, col: number, selLen: number, selLines: number) => void;
  onToggleBookmark: (docId: string, line: number) => void;
  onScrollRatio?: (ratio: number) => void;
  onMacroTextInput?: (text: string) => void;
}

class BookmarkMarker extends GutterMarker {
  toDOM() {
    const el = document.createElement('span');
    el.className = 'inline-block w-2.5 h-2.5 rounded-full bg-sky-500 ring-2 ring-sky-400/30';
    el.title = 'Bookmark (F2)';
    return el;
  }
}

const bookmarkMarker = new BookmarkMarker();
const setBookmarksEffect = StateEffect.define<number[]>();
const setMarksEffect = StateEffect.define<{ from: number; to: number }[]>();

const bookmarkField = StateField.define<number[]>({
  create: () => [],
  update(value, tr) {
    for (const e of tr.effects) {
      if (e.is(setBookmarksEffect)) return e.value;
    }
    return value;
  },
});

const markDecorationsField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setMarksEffect)) {
        const builder = new RangeSetBuilder<Decoration>();
        const sorted = [...e.value].sort((a, b) => a.from - b.from);
        for (const r of sorted) {
          if (r.to > r.from && r.to <= tr.state.doc.length) {
            builder.add(r.from, r.to, Decoration.mark({ class: 'bg-rose-500/35 ring-1 ring-rose-500 rounded-[2px]' }));
          }
        }
        return builder.finish();
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export const CodeEditorPane = forwardRef<CodeEditorHandle, CodeEditorPaneProps>(function CodeEditorPane(
  { doc, settings, isFocusedPane, onFocusPane, onChangeContent, onCursorUpdate, onToggleBookmark, onScrollRatio, onMacroTextInput },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const activeDocIdRef = useRef(doc.id);
  const ignoreExternalRef = useRef(false);

  const callbacksRef = useRef({
    onFocusPane,
    onChangeContent,
    onCursorUpdate,
    onToggleBookmark,
    onScrollRatio,
    onMacroTextInput,
  });
  callbacksRef.current = {
    onFocusPane,
    onChangeContent,
    onCursorUpdate,
    onToggleBookmark,
    onScrollRatio,
    onMacroTextInput,
  };

  const compartmentsRef = useRef({
    language: new Compartment(),
    theme: new Compartment(),
    wordWrap: new Compartment(),
    lineNumbers: new Compartment(),
    activeLine: new Compartment(),
    whitespace: new Compartment(),
    fold: new Compartment(),
    readOnly: new Compartment(),
    tabSize: new Compartment(),
    indentUnit: new Compartment(),
    rtl: new Compartment(),
    closeBrackets: new Compartment(),
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const comp = compartmentsRef.current;

    const bookmarkGutterExt = gutter({
      class: 'cm-npp-bookmark-gutter w-4 cursor-pointer',
      lineMarker(view, line) {
        const lineNum = view.state.doc.lineAt(line.from).number;
        const bms = view.state.field(bookmarkField);
        return bms.includes(lineNum) ? bookmarkMarker : null;
      },
      domEventHandlers: {
        mousedown(view, line) {
          const lineNum = view.state.doc.lineAt(line.from).number;
          callbacksRef.current.onToggleBookmark(activeDocIdRef.current, lineNum);
          return true;
        },
      },
    });

    const state = EditorState.create({
      doc: doc.content,
      extensions: [
        bookmarkField,
        markDecorationsField,
        bookmarkGutterExt,
        comp.lineNumbers.of(settings.showLineNumbers ? lineNumbers() : []),
        comp.fold.of(settings.foldGutter ? foldGutter() : []),
        comp.activeLine.of(settings.highlightCurrentLine ? [highlightActiveLine(), highlightActiveLineGutter()] : []),
        comp.whitespace.of(settings.showWhitespace ? highlightWhitespace() : []),
        comp.wordWrap.of(settings.wordWrap ? EditorView.lineWrapping : []),
        comp.readOnly.of([EditorState.readOnly.of(doc.readOnly), EditorView.editable.of(!doc.readOnly)]),
        comp.tabSize.of(EditorState.tabSize.of(settings.tabSize)),
        comp.indentUnit.of(indentUnit.of(settings.replaceBySpace ? ' '.repeat(settings.tabSize) : '\t')),
        comp.rtl.of(EditorView.editorAttributes.of({ dir: doc.rtl ? 'rtl' : 'ltr' })),
        comp.closeBrackets.of(settings.autoCloseBrackets ? closeBrackets() : []),
        comp.language.of(getCodeMirrorLanguageExtension(doc.language)),
        comp.theme.of(createCodeMirrorThemeExtension(settings.theme, settings.fontSize, settings.fontFamily)),
        history(),
        drawSelection(),
        rectangularSelection(),
        crosshairCursor(),
        indentOnInput(),
        bracketMatching(),
        highlightSelectionMatches(),
        autocompletion(),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
        EditorView.updateListener.of((update) => {
          if (update.focusChanged && update.view.hasFocus) {
            callbacksRef.current.onFocusPane();
          }
          if (update.docChanged && !ignoreExternalRef.current) {
            const nextText = update.state.doc.toString();
            callbacksRef.current.onChangeContent(activeDocIdRef.current, nextText);
            for (const tr of update.transactions) {
              if (tr.isUserEvent('input.type')) {
                tr.changes.iterChanges((_fA, _tA, _fB, _tB, inserted) => {
                  const s = inserted.toString();
                  if (s) callbacksRef.current.onMacroTextInput?.(s);
                });
              }
            }
          }
          if (update.selectionSet || update.docChanged) {
            const sel = update.state.selection.main;
            const headLine = update.state.doc.lineAt(sel.head);
            const fromLine = update.state.doc.lineAt(sel.from).number;
            const toLine = update.state.doc.lineAt(sel.to).number;
            const selLines = sel.empty ? 0 : toLine - fromLine + 1;
            callbacksRef.current.onCursorUpdate(
              activeDocIdRef.current,
              headLine.number,
              sel.head - headLine.from + 1,
              sel.to - sel.from,
              selLines
            );
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });

    const scroller = view.scrollDOM;
    const onScroll = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      if (max > 0) {
        callbacksRef.current.onScrollRatio?.(scroller.scrollTop / max);
      }
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });

    viewRef.current = view;

    return () => {
      scroller.removeEventListener('scroll', onScroll);
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Switch active document buffer or sync external updates (e.g. Sort Lines, Replace All, EOL)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const prevDocId = activeDocIdRef.current;
    activeDocIdRef.current = doc.id;

    const currentText = view.state.doc.toString();
    if (prevDocId !== doc.id || currentText !== doc.content) {
      ignoreExternalRef.current = true;
      const targetPos = Math.min(view.state.selection.main.head, doc.content.length);
      view.dispatch({
        changes: { from: 0, to: currentText.length, insert: doc.content },
        selection: prevDocId !== doc.id ? { anchor: 0 } : { anchor: targetPos },
      });
      ignoreExternalRef.current = false;
    }

    view.dispatch({
      effects: [setBookmarksEffect.of(doc.bookmarks), setMarksEffect.of(doc.marks)],
    });
  }, [doc.id, doc.content, doc.bookmarks, doc.marks]);

  // Dynamic reconfiguration of settings & language & theme
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const comp = compartmentsRef.current;
    view.dispatch({
      effects: [
        comp.language.reconfigure(getCodeMirrorLanguageExtension(doc.language)),
        comp.theme.reconfigure(createCodeMirrorThemeExtension(settings.theme, settings.fontSize, settings.fontFamily)),
        comp.wordWrap.reconfigure(settings.wordWrap ? EditorView.lineWrapping : []),
        comp.lineNumbers.reconfigure(settings.showLineNumbers ? lineNumbers() : []),
        comp.activeLine.reconfigure(settings.highlightCurrentLine ? [highlightActiveLine(), highlightActiveLineGutter()] : []),
        comp.whitespace.reconfigure(settings.showWhitespace ? highlightWhitespace() : []),
        comp.fold.reconfigure(settings.foldGutter ? foldGutter() : []),
        comp.readOnly.reconfigure([EditorState.readOnly.of(doc.readOnly), EditorView.editable.of(!doc.readOnly)]),
        comp.tabSize.reconfigure(EditorState.tabSize.of(settings.tabSize)),
        comp.indentUnit.reconfigure(indentUnit.of(settings.replaceBySpace ? ' '.repeat(settings.tabSize) : '\t')),
        comp.rtl.reconfigure(EditorView.editorAttributes.of({ dir: doc.rtl ? 'rtl' : 'ltr' })),
        comp.closeBrackets.reconfigure(settings.autoCloseBrackets ? closeBrackets() : []),
      ],
    });
  }, [
    doc.language,
    doc.readOnly,
    doc.rtl,
    settings.theme,
    settings.fontSize,
    settings.fontFamily,
    settings.wordWrap,
    settings.showLineNumbers,
    settings.highlightCurrentLine,
    settings.showWhitespace,
    settings.foldGutter,
    settings.tabSize,
    settings.replaceBySpace,
    settings.autoCloseBrackets,
  ]);

  useImperativeHandle(ref, () => ({
    focus: () => viewRef.current?.focus(),
    undo: () => {
      if (viewRef.current) undo(viewRef.current);
    },
    redo: () => {
      if (viewRef.current) redo(viewRef.current);
    },
    toggleComment: () => {
      if (viewRef.current) toggleComment(viewRef.current);
    },
    indent: () => {
      if (viewRef.current) indentMore(viewRef.current);
    },
    dedent: () => {
      if (viewRef.current) indentLess(viewRef.current);
    },
    foldAll: () => {
      if (viewRef.current) foldAll(viewRef.current);
    },
    unfoldAll: () => {
      if (viewRef.current) unfoldAll(viewRef.current);
    },
    goToLine: (lineNum: number) => {
      const view = viewRef.current;
      if (!view) return;
      const clamped = Math.max(1, Math.min(lineNum, view.state.doc.lines));
      const line = view.state.doc.line(clamped);
      view.dispatch({
        selection: { anchor: line.from },
        effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
      });
      view.focus();
    },
    goToPosition: (from: number, to?: number) => {
      const view = viewRef.current;
      if (!view) return;
      const clampedFrom = Math.max(0, Math.min(from, view.state.doc.length));
      const clampedTo = to !== undefined ? Math.max(clampedFrom, Math.min(to, view.state.doc.length)) : clampedFrom;
      view.dispatch({
        selection: { anchor: clampedFrom, head: clampedTo },
        effects: EditorView.scrollIntoView(clampedFrom, { y: 'center' }),
      });
      view.focus();
    },
    goToMatchingBrace: () => {
      const view = viewRef.current;
      if (!view) return;
      const pos = view.state.selection.main.head;
      const match = matchBrackets(view.state, pos, -1) || matchBrackets(view.state, pos, 1);
      if (match?.end) {
        view.dispatch({
          selection: { anchor: match.end.from },
          effects: EditorView.scrollIntoView(match.end.from, { y: 'center' }),
        });
      }
      view.focus();
    },
    insertText: (text: string) => {
      const view = viewRef.current;
      if (!view || doc.readOnly) return;
      const sel = view.state.selection.main;
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: text },
        selection: { anchor: sel.from + text.length },
      });
      view.focus();
    },
    getSelectionText: () => {
      const view = viewRef.current;
      if (!view) return '';
      const sel = view.state.selection.main;
      return view.state.sliceDoc(sel.from, sel.to);
    },
    getSelectionRange: () => {
      const view = viewRef.current;
      if (!view) return { from: 0, to: 0 };
      const sel = view.state.selection.main;
      return { from: sel.from, to: sel.to };
    },
    replaceSelectionText: (text: string) => {
      const view = viewRef.current;
      if (!view || doc.readOnly) return;
      const sel = view.state.selection.main;
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: text },
        selection: { anchor: sel.from, head: sel.from + text.length },
      });
      view.focus();
    },
    selectAll: () => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
      view.focus();
    },
    scrollToRatio: (ratio: number) => {
      const view = viewRef.current;
      if (!view) return;
      const scroller = view.scrollDOM;
      const max = scroller.scrollHeight - scroller.clientHeight;
      if (max > 0) {
        scroller.scrollTop = ratio * max;
      }
    },
  }));

  if (doc.hexMode) {
    const dump = formatHexDump(doc.content, doc.encoding);
    return (
      <div
        onClick={onFocusPane}
        className={`flex-1 min-h-0 overflow-auto p-3 font-mono text-xs leading-6 select-text ${
          isFocusedPane ? 'ring-1 ring-inset ring-emerald-500/30' : ''
        } bg-zinc-950 text-emerald-300`}
      >
        <div className="mb-2 pb-1.5 border-b border-zinc-800 text-zinc-400 text-[11px] flex items-center justify-between">
          <span>HEX VIEW ({doc.encoding})</span>
          <span className="tabular-nums">{doc.content.length} chars</span>
        </div>
        <pre className="whitespace-pre font-mono">{dump}</pre>
      </div>
    );
  }

  return (
    <div
      onClick={onFocusPane}
      className={`relative flex-1 min-h-0 overflow-hidden ${
        isFocusedPane ? 'ring-1 ring-inset ring-emerald-500/20' : ''
      }`}
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
});
