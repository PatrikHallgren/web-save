import { describe, expect, it } from 'vitest';
import { appendSave } from '../src/lib/markdown-file';
import { collectTagsFromMarkdown, mergeAvailableTags, readSavedTags } from '../src/lib/saved-tags';

describe('available tags', () => {
  it('collects tags from saved entries, tag headings, and tag lines', () => {
    const markdown = [
      '#### #FromHeading',
      '',
      '#line-tag #Second',
      '',
      '<!-- WEB-SAVE-ENTRY: {"title":"T","url":"https://example.com","savedAt":"2026-12-12T00:00:00.000Z","tags":["AI","models"],"heading":"T (2026-12-12)"} -->',
      '',
      'A mention of #not-a-line does not count by itself.',
    ].join('\n');
    expect(collectTagsFromMarkdown(markdown)).toEqual(['AI', 'models', 'FromHeading', 'line-tag', 'Second']);
  });

  it('merges stored tags with tags read from Web Save files only', async () => {
    const saved = appendSave('', {
      title: 'Page',
      url: 'https://example.com/p',
      savedAt: new Date('2026-12-12T00:00:00.000Z'),
      tags: ['AI', 'models'],
      body: 'Body',
      linkStyle: 'obsidian',
      timeZone: 'UTC',
    });
    const dir = fakeDir({
      'web-saves.md': saved,
      'notes.md': 'A private #secret note',
      'photo.png': 'nope',
    });
    expect(mergeAvailableTags(['models', 'pinned'], ['AI'])).toEqual(['models', 'pinned', 'AI']);
    expect(await readSavedTags(dir)).toEqual(['AI', 'models']);
  });
});

function fakeDir(files: Record<string, string>): FileSystemDirectoryHandle {
  return {
    async *entries() {
      for (const [name, text] of Object.entries(files)) {
        yield [
          name,
          {
            kind: 'file' as const,
            async getFile() {
              return { text: async () => text };
            },
          },
        ] as [string, FileSystemFileHandle];
      }
    },
  } as unknown as FileSystemDirectoryHandle;
}
