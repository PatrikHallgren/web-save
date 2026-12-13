import { describe, expect, it } from 'vitest';
import { appendSave } from '../src/lib/markdown-file';
import { resolveTargetFilename } from '../src/lib/routing';

describe('tag file routing', () => {
  it('keeps a single file by default and routes the first tag in per-tag mode', () => {
    expect(
      resolveTargetFilename({
        taggingMode: 'single',
        defaultFilename: 'notes.md',
        tags: ['CON', 'extra'],
      }),
    ).toEqual({ filename: 'notes.md', routeTag: null });

    expect(
      resolveTargetFilename({
        taggingMode: 'per-tag',
        defaultFilename: 'web-saves.md',
        tags: ['#CON', 'extra'],
      }),
    ).toEqual({ filename: '_CON.md', routeTag: 'CON' });

    expect(
      resolveTargetFilename({
        taggingMode: 'per-tag',
        defaultFilename: 'web-saves.md',
        tags: [],
      }),
    ).toEqual({ filename: 'web-saves.md', routeTag: null });
  });

  it('leaves additional tags inline when the first tag chooses the file', () => {
    const route = resolveTargetFilename({
      taggingMode: 'per-tag',
      defaultFilename: 'web-saves.md',
      tags: ['Reading', 'later'],
    });
    const file = appendSave('', {
      title: 'Essay',
      url: 'https://example.com/essay',
      savedAt: new Date('2026-12-12T12:00:00.000Z'),
      tags: ['Reading', 'later'],
      body: 'Body',
      linkStyle: 'github',
      timeZone: 'UTC',
    });

    expect(route).toEqual({ filename: 'Reading.md', routeTag: 'Reading' });
    expect(file).toContain('#Reading #later');
    expect(file).toContain('#### #Reading');
    expect(file).toContain('#### #later');
  });
});
