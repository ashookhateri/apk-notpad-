import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import type { NppThemeId } from '../types/npp';

export interface NppThemeDefinition {
  id: NppThemeId;
  label: string;
  isDark: boolean;
  bg: string;
  gutterBg: string;
  gutterFg: string;
  fg: string;
  caret: string;
  selection: string;
  activeLine: string;
  accent: string;
}

export const NPP_THEMES: Record<NppThemeId, NppThemeDefinition> = {
  'npp-classic': {
    id: 'npp-classic',
    label: 'Default (stylers.xml)',
    isDark: false,
    bg: '#FFFFFF',
    gutterBg: '#F0F0F0',
    gutterFg: '#6E7781',
    fg: '#1F2328',
    caret: '#111827',
    selection: '#C0D9F5',
    activeLine: '#E8F2FF',
    accent: '#2B8A3E',
  },
  'dark-default': {
    id: 'dark-default',
    label: 'DarkModeDefault',
    isDark: true,
    bg: '#1E1E1E',
    gutterBg: '#252526',
    gutterFg: '#858585',
    fg: '#DCDCDC',
    caret: '#AEAFAD',
    selection: '#264F78',
    activeLine: '#2A2D2E',
    accent: '#4EC9B0',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    isDark: true,
    bg: '#293134',
    gutterBg: '#202629',
    gutterFg: '#7D8C93',
    fg: '#E0E2E4',
    caret: '#E0E2E4',
    selection: '#404E51',
    activeLine: '#2F393C',
    accent: '#93C763',
  },
  monokai: {
    id: 'monokai',
    label: 'Monokai',
    isDark: true,
    bg: '#272822',
    gutterBg: '#20211C',
    gutterFg: '#8F908A',
    fg: '#F8F8F2',
    caret: '#F8F8F0',
    selection: '#49483E',
    activeLine: '#3E3D32',
    accent: '#A6E22E',
  },
  'solarized-dark': {
    id: 'solarized-dark',
    label: 'Solarized',
    isDark: true,
    bg: '#002B36',
    gutterBg: '#073642',
    gutterFg: '#586E75',
    fg: '#93A1A1',
    caret: '#93A1A1',
    selection: '#073642',
    activeLine: '#073642',
    accent: '#2AA198',
  },
  'solarized-light': {
    id: 'solarized-light',
    label: 'Solarized-light',
    isDark: false,
    bg: '#FDF6E3',
    gutterBg: '#EEE8D5',
    gutterFg: '#93A1A1',
    fg: '#586E75',
    caret: '#586E75',
    selection: '#EEE8D5',
    activeLine: '#EEE8D5',
    accent: '#2AA198',
  },
};

export function createCodeMirrorThemeExtension(themeId: NppThemeId, fontSize: number, fontFamily: string): Extension {
  const t = NPP_THEMES[themeId] || NPP_THEMES['dark-default'];

  const editorTheme = EditorView.theme(
    {
      '&': {
        backgroundColor: t.bg,
        color: t.fg,
        fontSize: `${fontSize}px`,
        fontFamily,
        height: '100%',
      },
      '.cm-content': {
        caretColor: t.caret,
        fontFamily,
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: t.caret,
        borderLeftWidth: '2px',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: t.selection,
      },
      '.cm-activeLine': {
        backgroundColor: t.activeLine,
      },
      '.cm-gutters': {
        backgroundColor: t.gutterBg,
        color: t.gutterFg,
        borderRight: `1px solid ${t.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
        fontFamily,
      },
      '.cm-activeLineGutter': {
        backgroundColor: t.activeLine,
        color: t.fg,
        fontWeight: '600',
      },
      '.cm-foldPlaceholder': {
        backgroundColor: t.gutterBg,
        border: `1px solid ${t.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)'}`,
        color: t.accent,
        padding: '0 4px',
        borderRadius: '3px',
      },
      '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
        backgroundColor: t.isDark ? 'rgba(78, 201, 176, 0.25)' : 'rgba(43, 138, 62, 0.18)',
        outline: `1px solid ${t.accent}`,
      },
      '.cm-searchMatch': {
        backgroundColor: t.isDark ? 'rgba(250, 204, 21, 0.28)' : 'rgba(250, 204, 21, 0.45)',
        outline: '1px solid #eab308',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: t.isDark ? 'rgba(249, 115, 22, 0.45)' : 'rgba(249, 115, 22, 0.35)',
      },
    },
    { dark: t.isDark }
  );

  const highlight = HighlightStyle.define(
    t.isDark
      ? [
          { tag: tags.keyword, color: '#569CD6', fontWeight: '600' },
          { tag: [tags.controlKeyword, tags.moduleKeyword], color: '#C586C0', fontWeight: '600' },
          { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: t.fg },
          { tag: [tags.propertyName], color: '#9CDCFE' },
          { tag: [tags.function(tags.variableName), tags.labelName], color: '#DCDCAA' },
          { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#4FC1FF' },
          { tag: [tags.definition(tags.name), tags.separator], color: t.fg },
          { tag: [tags.typeName, tags.className, tags.changed, tags.annotation, tags.modifier, tags.self, tags.namespace], color: '#4EC9B0' },
          { tag: [tags.number, tags.bool], color: '#B5CEA8' },
          { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp], color: '#D16969' },
          { tag: [tags.meta, tags.comment], color: '#6A9955', fontStyle: 'italic' },
          { tag: tags.strong, fontWeight: 'bold' },
          { tag: tags.emphasis, fontStyle: 'italic' },
          { tag: tags.link, color: '#4FC1FF', textDecoration: 'underline' },
          { tag: tags.heading, fontWeight: 'bold', color: '#569CD6' },
          { tag: [tags.atom, tags.special(tags.variableName)], color: '#4FC1FF' },
          { tag: [tags.processingInstruction, tags.string, tags.inserted], color: '#CE9178' },
          { tag: tags.invalid, color: '#F44747' },
        ]
      : [
          { tag: tags.keyword, color: '#0000FF', fontWeight: '600' },
          { tag: [tags.controlKeyword, tags.moduleKeyword], color: '#8000FF', fontWeight: '600' },
          { tag: [tags.propertyName], color: '#0451A5' },
          { tag: [tags.function(tags.variableName), tags.labelName], color: '#795E26' },
          { tag: [tags.typeName, tags.className, tags.namespace], color: '#267F99' },
          { tag: [tags.number, tags.bool], color: '#FF8000' },
          { tag: [tags.operator, tags.regexp], color: '#000080' },
          { tag: [tags.meta, tags.comment], color: '#008000', fontStyle: 'italic' },
          { tag: [tags.string, tags.inserted], color: '#808080' },
          { tag: tags.heading, fontWeight: 'bold', color: '#000080' },
          { tag: tags.link, color: '#0000FF', textDecoration: 'underline' },
          { tag: tags.invalid, color: '#DC2626' },
        ]
  );

  return [editorTheme, syntaxHighlighting(highlight)];
}
