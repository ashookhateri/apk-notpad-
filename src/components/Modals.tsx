import React, { useEffect, useState } from 'react';
import { X, Download, Smartphone, CheckCircle2, Play, Settings as SettingsIcon } from 'lucide-react';
import type { EditorSettings, NppDocument, NppThemeId, SavedMacro } from '../types/npp';
import { NPP_THEMES } from '../utils/themes';
import { encodeToBytes } from '../utils/textOperations';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, children, wide }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
    <div
      className={`w-full ${
        wide ? 'max-w-2xl' : 'max-w-md'
      } max-h-[88vh] flex flex-col rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xl`}
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800/80 rounded-t-lg">
        <h2 className="text-sm font-semibold">{title}</h2>
        <button type="button" onClick={onClose} className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700" aria-label="Close">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 overflow-y-auto text-xs space-y-3">{children}</div>
    </div>
  </div>
);

export const GoToLineModal: React.FC<{
  open: boolean;
  maxLines: number;
  maxOffset: number;
  currentLine: number;
  onClose: () => void;
  onGoToLine: (line: number) => void;
  onGoToOffset: (offset: number) => void;
}> = ({ open, maxLines, maxOffset, currentLine, onClose, onGoToLine, onGoToOffset }) => {
  const [mode, setMode] = useState<'line' | 'offset'>('line');
  const [value, setValue] = useState(String(currentLine));

  useEffect(() => {
    if (open) setValue(String(currentLine));
  }, [open, currentLine]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(value, 10);
    if (!Number.isFinite(num)) return;
    if (mode === 'line') onGoToLine(num);
    else onGoToOffset(num);
    onClose();
  };

  return (
    <ModalShell title="Go To..." onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="radio" checked={mode === 'line'} onChange={() => setMode('line')} className="accent-emerald-600" />
            <span>Line</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="radio" checked={mode === 'offset'} onChange={() => setMode('offset')} className="accent-emerald-600" />
            <span>Offset</span>
          </label>
        </div>
        <div className="text-zinc-500 tabular-nums">
          {mode === 'line' ? `You are here: ${currentLine} · Max line: ${maxLines}` : `Max offset: ${maxOffset}`}
        </div>
        <input
          type="number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-full px-3 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700">
            Cancel
          </button>
          <button type="submit" className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium">
            Go
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const ColumnEditorModal: React.FC<{
  open: boolean;
  totalLines: number;
  currentLine: number;
  currentCol: number;
  onClose: () => void;
  onApply: (params: {
    fromLine: number;
    toLine: number;
    column: number;
    mode: 'text' | 'number';
    insertText: string;
    initialNum: number;
    increment: number;
    repeat: number;
    leadingZero: boolean;
    format: 'dec' | 'hex' | 'oct' | 'bin';
  }) => void;
}> = ({ open, totalLines, currentLine, currentCol, onClose, onApply }) => {
  const [mode, setMode] = useState<'text' | 'number'>('text');
  const [insertText, setInsertText] = useState('');
  const [fromLine, setFromLine] = useState(currentLine);
  const [toLine, setToLine] = useState(totalLines);
  const [column, setColumn] = useState(Math.max(0, currentCol - 1));
  const [initialNum, setInitialNum] = useState(1);
  const [increment, setIncrement] = useState(1);
  const [repeat, setRepeat] = useState(1);
  const [leadingZero, setLeadingZero] = useState(false);
  const [format, setFormat] = useState<'dec' | 'hex' | 'oct' | 'bin'>('dec');

  useEffect(() => {
    if (open) {
      setFromLine(currentLine);
      setToLine(totalLines);
      setColumn(Math.max(0, currentCol - 1));
    }
  }, [open, currentLine, totalLines, currentCol]);

  if (!open) return null;

  return (
    <ModalShell title="Column / Multi-Line Editor" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-1">
            <span className="text-zinc-500">From Line</span>
            <input type="number" min={1} max={totalLines} value={fromLine} onChange={(e) => setFromLine(Number(e.target.value) || 1)} className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-500">To Line</span>
            <input type="number" min={1} max={totalLines} value={toLine} onChange={(e) => setToLine(Number(e.target.value) || totalLines)} className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-500">Column (0-idx)</span>
            <input type="number" min={0} value={column} onChange={(e) => setColumn(Math.max(0, Number(e.target.value) || 0))} className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono" />
          </label>
        </div>

        <div className="flex items-center gap-4 pt-1">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="radio" checked={mode === 'text'} onChange={() => setMode('text')} className="accent-emerald-600" />
            <span>Text to Insert</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="radio" checked={mode === 'number'} onChange={() => setMode('number')} className="accent-emerald-600" />
            <span>Number to Insert</span>
          </label>
        </div>

        {mode === 'text' ? (
          <input
            type="text"
            value={insertText}
            onChange={(e) => setInsertText(e.target.value)}
            placeholder="Text inserted at column across lines..."
            className="w-full px-2.5 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
          />
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-zinc-500">Initial</span>
                <input type="number" value={initialNum} onChange={(e) => setInitialNum(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-500">Increase by</span>
                <input type="number" value={increment} onChange={(e) => setIncrement(Number(e.target.value) || 1)} className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-500">Repeat</span>
                <input type="number" min={1} value={repeat} onChange={(e) => setRepeat(Math.max(1, Number(e.target.value) || 1))} className="w-full px-2 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono" />
              </label>
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={leadingZero} onChange={(e) => setLeadingZero(e.target.checked)} className="accent-emerald-600" />
                <span>Leading zeros</span>
              </label>
              <select value={format} onChange={(e) => setFormat(e.target.value as 'dec' | 'hex' | 'oct' | 'bin')} className="px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950">
                <option value="dec">Dec</option>
                <option value="hex">Hex</option>
                <option value="oct">Oct</option>
                <option value="bin">Bin</option>
              </select>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApply({ fromLine: fromLine - 1, toLine: toLine - 1, column, mode, insertText, initialNum, increment, repeat, leadingZero, format });
              onClose();
            }}
            className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
          >
            OK
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const RunMacroModal: React.FC<{
  open: boolean;
  macros: SavedMacro[];
  hasCurrentMacro: boolean;
  onClose: () => void;
  onRun: (macroId: string | 'current', times: number) => void;
}> = ({ open, macros, hasCurrentMacro, onClose, onRun }) => {
  const [selected, setSelected] = useState<string>('current');
  const [times, setTimes] = useState<number>(5);

  if (!open) return null;

  return (
    <ModalShell title="Run a Macro Multiple Times..." onClose={onClose}>
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-zinc-500">Macro to run:</span>
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="w-full px-2.5 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
          >
            {hasCurrentMacro && <option value="current">Current Recorded Macro</option>}
            {macros.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.actions.length} steps)
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-zinc-500">Run times:</span>
          <input
            type="number"
            min={1}
            max={500}
            value={times}
            onChange={(e) => setTimes(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
            className="w-full px-2.5 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700">
            Cancel
          </button>
          <button
            type="button"
            disabled={!hasCurrentMacro && macros.length === 0}
            onClick={() => {
              onRun(selected === 'current' ? 'current' : selected, times);
              onClose();
            }}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const SummaryModal: React.FC<{
  open: boolean;
  doc: NppDocument;
  onClose: () => void;
}> = ({ open, doc, onClose }) => {
  if (!open) return null;
  const charsNoBlanks = doc.content.replace(/\s/g, '').length;
  const words = doc.content.trim() ? doc.content.trim().split(/\s+/).length : 0;
  const lines = doc.content.split(/\r\n|\r|\n/).length;
  const byteSize = encodeToBytes(doc.content, doc.encoding).length;

  return (
    <ModalShell title={`Summary — ${doc.title}`} onClose={onClose}>
      <div className="space-y-2 font-mono text-xs">
        <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-zinc-500">Full file path:</span>
          <span>{doc.path}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-zinc-500">Characters (without blanks):</span>
          <span className="tabular-nums">{charsNoBlanks}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-zinc-500">Words:</span>
          <span className="tabular-nums">{words}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-zinc-500">Lines:</span>
          <span className="tabular-nums">{lines}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-zinc-500">Current document length:</span>
          <span className="tabular-nums">{doc.content.length} chars / {byteSize} bytes</span>
        </div>
        <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-zinc-500">Encoding / EOL:</span>
          <span>{doc.encoding} / {doc.eol}</span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-zinc-500">Created / Modified:</span>
          <span>{new Date(doc.updatedAt).toLocaleString()}</span>
        </div>
      </div>
    </ModalShell>
  );
};

export const PreferencesModal: React.FC<{
  open: boolean;
  settings: EditorSettings;
  onUpdate: (patch: Partial<EditorSettings>) => void;
  onClose: () => void;
}> = ({ open, settings, onUpdate, onClose }) => {
  if (!open) return null;

  return (
    <ModalShell title="Preferences & Style Configurator" onClose={onClose} wide>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 font-semibold text-zinc-700 dark:text-zinc-300">
            <SettingsIcon className="w-3.5 h-3.5" />
            <span>Appearance &amp; Typography</span>
          </div>
          <label className="block space-y-1">
            <span className="text-zinc-500">Notepad++ Theme</span>
            <select
              value={settings.theme}
              onChange={(e) => onUpdate({ theme: e.target.value as NppThemeId })}
              className="w-full px-2.5 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            >
              {Object.values(NPP_THEMES).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-zinc-500">Font Size ({settings.fontSize}px)</span>
            <input
              type="range"
              min={10}
              max={24}
              value={settings.fontSize}
              onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
              className="w-full accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-zinc-500">Tab Size</span>
            <select
              value={settings.tabSize}
              onChange={(e) => onUpdate({ tabSize: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            >
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
              <option value={8}>8 spaces</option>
            </select>
          </label>
        </div>

        <div className="space-y-2">
          <div className="font-semibold text-zinc-700 dark:text-zinc-300">Editing &amp; Android Behavior</div>
          {(
            [
              ['replaceBySpace', 'Replace Tab by space'],
              ['wordWrap', 'Word wrap'],
              ['showLineNumbers', 'Display line number margin'],
              ['foldGutter', 'Code folding margin'],
              ['highlightCurrentLine', 'Enable current line highlighting'],
              ['showWhitespace', 'Show White Space and TAB'],
              ['autoCloseBrackets', 'Auto-close brackets & quotes'],
              ['syncScroll', 'Synchronize Vertical Scrolling (Split View)'],
              ['androidExtraKeys', 'Show Android Quick-Keys Bar (Tab/Esc/Braces)'],
              ['defaultDirectionRtl', 'Default RTL text direction (Persian/Arabic)'],
            ] as [keyof EditorSettings, string][]
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer py-0.5">
              <input
                type="checkbox"
                checked={Boolean(settings[key])}
                onChange={(e) => onUpdate({ [key]: e.target.checked })}
                className="accent-emerald-600"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};

export const AndroidApkModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const [info, setInfo] = useState<{
    appId: string;
    appName: string;
    versionName: string;
    minSdkVersion: number;
    targetSdkVersion: number;
    androidProjectReady: boolean;
    githubActionsWorkflowReady: boolean;
    apkOutputPath: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/android/project-info')
      .then((r) => r.json())
      .then((data) => setInfo(data))
      .catch(() => setInfo(null));
  }, [open]);

  if (!open) return null;

  return (
    <ModalShell title="Android Native APK Project (Gradle + Capacitor)" onClose={onClose} wide>
      <div className="space-y-3">
        <div className="flex items-start gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
          <Smartphone className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-emerald-800 dark:text-emerald-300">
              Native Android APK Wrapper Configured (No PWA)
            </div>
            <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
              This project includes a complete Capacitor Android Gradle project (<code className="font-mono">android/</code>),
              Android file-intent support (<code className="font-mono">Open With Notepad++</code>), native <code className="font-mono">Documents</code> storage integration,
              and a GitHub Actions workflow (<code className="font-mono">.github/workflows/build-apk.yml</code>). Because this preview server does not have the Android SDK installed, download the project ZIP below and compile the <code className="font-mono">.apk</code> in Android Studio or by pushing to GitHub (Actions tab builds <code className="font-mono">app-debug.apk</code> automatically).
            </p>
          </div>
        </div>

        {info && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 font-mono text-[11px]">
            <div>
              <div className="text-zinc-500">Package ID</div>
              <div className="truncate font-semibold">{info.appId}</div>
            </div>
            <div>
              <div className="text-zinc-500">Android SDK</div>
              <div className="tabular-nums font-semibold">API {info.minSdkVersion}–{info.targetSdkVersion}</div>
            </div>
            <div>
              <div className="text-zinc-500">Gradle Project</div>
              <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{info.androidProjectReady ? 'Ready' : 'Pending'}</span>
              </div>
            </div>
            <div>
              <div className="text-zinc-500">CI APK Workflow</div>
              <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{info.githubActionsWorkflowReady ? 'Ready' : 'Missing'}</span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="font-semibold">Compile Installable .APK Locally or via GitHub Actions:</div>
          <pre className="p-3 rounded bg-zinc-950 text-emerald-300 font-mono text-[11px] overflow-x-auto leading-relaxed">{`# 1. Build web assets & sync to Android native project
npm install
npm run build
npx cap sync android

# 2. Build installable Android APK (requires JDK 21 + Android SDK)
cd android
./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk`}</pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <span className="text-zinc-500">
            Download the full project ZIP and push to GitHub or open <code className="font-mono">android/</code> in Android Studio to generate <code className="font-mono">.apk</code>.
          </span>
          <a
            href="/api/android/download-project"
            download="notepad-plus-plus-android-apk-project.zip"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Download Android APK Project (.zip)</span>
          </a>
        </div>
      </div>
    </ModalShell>
  );
};
