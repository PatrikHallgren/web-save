import { describe, expect, it } from 'vitest';
import { BLOCKED_DIRECTORY_MESSAGE, classifyPickerError, pickerErrorMessage } from '../src/lib/directory';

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
});
