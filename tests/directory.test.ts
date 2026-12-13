import { describe, expect, it } from 'vitest';
import {
  BLOCKED_DIRECTORY_MESSAGE,
  classifyPickerError,
  ensureWritePermission,
  folderPromptVisibility,
  pickerErrorMessage,
  shouldRequestWritePermission,
} from '../src/lib/directory';

describe('directory picker errors', () => {
  it('recognizes blocked well-known folders and cancellation', () => {
    const blocked = new DOMException(
      'Cannot select a well-known directory such as Desktop, Documents, or Downloads.',
      'NotAllowedError',
    );
    expect(classifyPickerError(blocked)).toBe('blocked');
    expect(pickerErrorMessage(blocked)).toBe(BLOCKED_DIRECTORY_MESSAGE);
    expect(BLOCKED_DIRECTORY_MESSAGE).toMatch(/subfolder/i);

    const cancelled = new DOMException('The user aborted a request.', 'AbortError');
    expect(classifyPickerError(cancelled)).toBe('cancelled');
    expect(pickerErrorMessage(cancelled)).toMatch(/canceled/);
  });

  it('hides the folder-access card while permission is only a prompt', () => {
    expect(folderPromptVisibility(true, 'prompt')).toEqual({ setup: false, allow: false });
    expect(folderPromptVisibility(true, 'granted')).toEqual({ setup: false, allow: false });
    expect(folderPromptVisibility(true, 'denied')).toEqual({ setup: false, allow: true });
    expect(folderPromptVisibility(false, 'prompt')).toEqual({ setup: true, allow: false });
    expect(folderPromptVisibility(false, 'denied')).toEqual({ setup: true, allow: false });
  });

  it('requests folder access only when the current grant needs it', () => {
    expect(shouldRequestWritePermission('granted', 'save')).toBe(false);
    expect(shouldRequestWritePermission('granted', 'allow')).toBe(false);
    expect(shouldRequestWritePermission('prompt', 'save')).toBe(true);
    expect(shouldRequestWritePermission('denied', 'save')).toBe(false);
    expect(shouldRequestWritePermission('prompt', 'allow')).toBe(true);
    expect(shouldRequestWritePermission('denied', 'allow')).toBe(true);
  });

  it('skips requestPermission when access is already granted', async () => {
    let requests = 0;
    const handle = fakeHandle('granted', () => {
      requests += 1;
      return 'granted';
    });
    expect(await ensureWritePermission(handle, 'save')).toBe('granted');
    expect(await ensureWritePermission(handle, 'allow')).toBe('granted');
    expect(requests).toBe(0);
  });

  it('asks during Save only for a prompt, and Allow can recover a denial', async () => {
    let requests = 0;
    const prompt = fakeHandle('prompt', () => {
      requests += 1;
      return 'granted';
    });
    expect(await ensureWritePermission(prompt, 'save')).toBe('granted');
    expect(requests).toBe(1);

    requests = 0;
    const denied = fakeHandle('denied', () => {
      requests += 1;
      return 'granted';
    });
    expect(await ensureWritePermission(denied, 'save')).toBe('denied');
    expect(requests).toBe(0);
    expect(await ensureWritePermission(denied, 'allow')).toBe('granted');
    expect(requests).toBe(1);
  });
});

function fakeHandle(initial: PermissionState, onRequest: () => PermissionState): FileSystemDirectoryHandle {
  let current = initial;
  return {
    queryPermission: async () => current,
    requestPermission: async () => {
      current = onRequest();
      return current;
    },
  } as unknown as FileSystemDirectoryHandle;
}
