export type EolType = 'CRLF' | 'LF' | 'CR';

export type EncodingType =
  | 'UTF-8'
  | 'UTF-8-BOM'
  | 'UTF-16 LE BOM'
  | 'UTF-16 BE BOM'
  | 'ANSI'
  | 'ISO 8859-1';

export type LanguageId =
  | 'plaintext'
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'python'
  | 'c'
  | 'cpp'
  | 'java'
  | 'rust'
  | 'go'
  | 'php'
  | 'html'
  | 'xml'
  | 'css'
  | 'scss'
  | 'json'
  | 'yaml'
  | 'markdown'
  | 'sql'
  | 'shell'
  | 'powershell'
  | 'ini'
  | 'diff'
  | 'lua'
  | 'perl'
  | 'ruby';

export type NppThemeId =
  | 'npp-classic'
  | 'dark-default'
  | 'obsidian'
  | 'monokai'
  | 'solarized-dark'
  | 'solarized-light';

export interface NppDocument {
  id: string;
  title: string;
  path: string;
  content: string;
  savedContent: string;
  language: LanguageId;
  encoding: EncodingType;
  eol: EolType;
  viewPane: 1 | 2;
  readOnly: boolean;
  pinned: boolean;
  bookmarks: number[]; // 1-based line numbers
  marks: { from: number; to: number }[];
  cursorLine: number;
  cursorCol: number;
  selectionLength: number;
  selectionLines: number;
  rtl: boolean;
  monitoring: boolean;
  hexMode: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SearchMatch {
  docId: string;
  docTitle: string;
  docPath: string;
  line: number;
  col: number;
  lineText: string;
  matchFrom: number;
  matchTo: number;
  matchLength: number;
}

export type MacroActionType =
  | { kind: 'insert'; text: string }
  | { kind: 'replaceAll'; query: string; replacement: string; regex: boolean; matchCase: boolean }
  | { kind: 'lineOp'; op: LineOperation }
  | { kind: 'blankOp'; op: BlankOperation }
  | { kind: 'caseOp'; op: CaseOperation }
  | { kind: 'toggleComment' }
  | { kind: 'indent' }
  | { kind: 'dedent' };

export interface SavedMacro {
  id: string;
  name: string;
  shortcut?: string;
  actions: MacroActionType[];
  createdAt: number;
}

export type LineOperation =
  | 'duplicate'
  | 'deleteLine'
  | 'moveUp'
  | 'moveDown'
  | 'splitLines'
  | 'joinLines'
  | 'removeEmpty'
  | 'removeEmptyBlank'
  | 'sortAsc'
  | 'sortDesc'
  | 'sortIntAsc'
  | 'sortIntDesc'
  | 'removeDuplicates';

export type BlankOperation =
  | 'trimTrailing'
  | 'trimLeading'
  | 'trimBoth'
  | 'eolToSpace'
  | 'tabToSpace'
  | 'spaceToTabLeading'
  | 'spaceToTabAll';

export type CaseOperation =
  | 'upper'
  | 'lower'
  | 'proper'
  | 'sentence'
  | 'invert'
  | 'random';

export interface EditorSettings {
  theme: NppThemeId;
  fontSize: number;
  fontFamily: string;
  tabSize: number;
  replaceBySpace: boolean;
  wordWrap: boolean;
  showLineNumbers: boolean;
  showWhitespace: boolean;
  showEol: boolean;
  showIndentGuides: boolean;
  highlightCurrentLine: boolean;
  autoIndent: boolean;
  autoCloseBrackets: boolean;
  foldGutter: boolean;
  syncScroll: boolean;
  androidExtraKeys: boolean;
  defaultDirectionRtl: boolean;
}

export type SidebarPanel = 'none' | 'workspace' | 'function-list' | 'document-map';
export type BottomPanel = 'none' | 'search-results' | 'compare' | 'console' | 'converter';

export interface SearchOptions {
  query: string;
  replaceWith: string;
  mode: 'normal' | 'extended' | 'regex';
  matchCase: boolean;
  wholeWord: boolean;
  wrapAround: boolean;
  inSelection: boolean;
}

export interface FunctionSymbol {
  name: string;
  kind: 'function' | 'class' | 'method' | 'heading' | 'key';
  line: number;
}
