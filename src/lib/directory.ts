export const BLOCKED_DIRECTORY_MESSAGE =
  'Chrome blocks saving directly into Desktop, Documents, or Downloads. Create a subfolder — for example Downloads/Web Saves — and choose that instead.';

export const PICKER_UNAVAILABLE_MESSAGE =
  'This browser cannot choose a save folder. Open Web Save in Chrome or another Chromium browser that supports the File System Access API.';

export type PickerFailure = 'cancelled' | 'blocked' | 'unavailable' | 'unknown';

export class PickerError extends Error {
  readonly kind: PickerFailure;

  constructor(kind: PickerFailure, message: string) {
    super(message);
    this.name = 'PickerError';
    this.kind = kind;
  }
}

export function directoryPickerAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export function classifyPickerError(error: unknown): PickerFailure {
  const name = errorName(error);
  const message = error instanceof Error ? error.message : String(error ?? '');
  const haystack = `${name} ${message}`.toLowerCase();
  if (name === 'AbortError') return 'cancelled';
  if (/showdirectorypicker/.test(haystack) && /not a function|undefined/.test(haystack)) return 'unavailable';
  if (/well-known|sensitive|blocked directory|system directory/.test(haystack)) return 'blocked';
  if ((name === 'SecurityError' || name === 'NotAllowedError') && /director/.test(haystack)) return 'blocked';
  return 'unknown';
}

export function pickerErrorMessage(error: unknown): string {
  const kind = error instanceof PickerError ? error.kind : classifyPickerError(error);
  if (kind === 'cancelled') return 'Folder selection was canceled.';
  if (kind === 'blocked') return BLOCKED_DIRECTORY_MESSAGE;
  if (kind === 'unavailable') return PICKER_UNAVAILABLE_MESSAGE;
  if (error instanceof Error && error.message) return error.message;
  return 'Could not choose that folder.';
}

export async function pickSaveDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!directoryPickerAvailable()) {
    throw new PickerError('unavailable', PICKER_UNAVAILABLE_MESSAGE);
  }
  try {
    return await window.showDirectoryPicker({ mode: 'readwrite', id: 'web-save' });
  } catch (error) {
    const kind = classifyPickerError(error);
    throw new PickerError(kind, pickerErrorMessage(error));
  }
}

export type PermissionRequestSource = 'save' | 'allow';

export function folderPromptVisibility(hasFolder: boolean, permission: PermissionState): { setup: boolean; allow: boolean } {
  return {
    setup: !hasFolder,
    allow: hasFolder && permission === 'denied',
  };
}

export function shouldRequestWritePermission(current: PermissionState, source: PermissionRequestSource): boolean {
  if (current === 'granted') return false;
  if (source === 'save') return current === 'prompt';
  return current === 'prompt' || current === 'denied';
}

export async function ensureWritePermission(
  handle: FileSystemDirectoryHandle,
  source: PermissionRequestSource = 'save',
): Promise<PermissionState> {
  const current = await queryWritePermission(handle);
  if (!shouldRequestWritePermission(current, source)) return current;
  return requestWritePermission(handle);
}

export async function queryWritePermission(handle: FileSystemDirectoryHandle): Promise<PermissionState> {
  try {
    return await handle.queryPermission({ mode: 'readwrite' });
  } catch {
    return 'prompt';
  }
}

export async function requestWritePermission(handle: FileSystemDirectoryHandle): Promise<PermissionState> {
  try {
    return await handle.requestPermission({ mode: 'readwrite' });
  } catch {
    return 'denied';
  }
}

function errorName(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    return String((error as { name: unknown }).name);
  }
  return '';
}
