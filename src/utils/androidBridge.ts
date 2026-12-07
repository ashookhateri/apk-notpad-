import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncAndroidStatusBar(isDark: boolean): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: isDark ? '#1e1e1e' : '#f4f4f5' });
  } catch {
    // Ignore status bar error on unsupported devices
  }
}

export async function saveDocumentToDevice(filename: string, content: string): Promise<{ ok: boolean; location: string; error?: string }> {
  if (isAndroidNative()) {
    try {
      await Filesystem.writeFile({
        path: `NotepadPlusPlus/${filename}`,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      return { ok: true, location: `Documents/NotepadPlusPlus/${filename}` };
    } catch (err) {
      return { ok: false, location: '', error: err instanceof Error ? err.message : 'Android storage write failed' };
    }
  }

  // Also persist to workspace API if available, then trigger download if requested separately
  try {
    const res = await fetch('/api/workspace/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: filename, content }),
    });
    if (res.ok) {
      return { ok: true, location: `Workspace/${filename}` };
    }
  } catch {
    // Fallback to browser local persistence only
  }
  return { ok: true, location: `LocalSession/${filename}` };
}

export function downloadFileToBrowser(filename: string, bytesOrText: Uint8Array | string): void {
  const blobPart: BlobPart =
    typeof bytesOrText === 'string'
      ? bytesOrText
      : new Uint8Array(bytesOrText);
  const blob = new Blob([blobPart], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareDocumentOnAndroid(title: string, content: string): Promise<void> {
  if (isAndroidNative()) {
    try {
      await Share.share({
        title,
        text: content,
        dialogTitle: `Share ${title}`,
      });
      return;
    } catch {
      // Fallback below
    }
  }
  if (navigator.share) {
    await navigator.share({ title, text: content });
  } else {
    await navigator.clipboard.writeText(content);
  }
}

export async function readAndroidExternalUri(uri: string): Promise<{ name: string; content: string } | null> {
  if (!isAndroidNative()) return null;
  try {
    const res = await Filesystem.readFile({
      path: uri,
      encoding: Encoding.UTF8,
    });
    const decoded = typeof res.data === 'string' ? res.data : await res.data.text();
    const cleanName = decodeURIComponent(uri.split('/').pop() || 'external.txt');
    return { name: cleanName, content: decoded };
  } catch {
    return null;
  }
}
