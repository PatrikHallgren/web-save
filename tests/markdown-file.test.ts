import GithubSlugger from 'github-slugger';
import { describe, expect, it } from 'vitest';
import { appendSave, parseEntries, rebuildIndex } from '../src/lib/markdown-file';
import type { AppendSaveInput } from '../src/lib/types';

const savedAt = new Date('2026-12-12T15:04:00.000Z');

function input(overrides: Partial<AppendSaveInput> = {}): AppendSaveInput {
  return {
    title: 'Hello World',
    url: 'https://example.com/a',
    savedAt,
    tags: ['news'],
    note: 'A short note',
    body: 'Paragraph with #topic',
    linkStyle: 'github',
    timeZone: 'UTC',
    ...overrides,
  };
}

describe('markdown index', () => {
  it('writes an entry and a top index with source, section, tag, and date', () => {
    const slugger = new GithubSlugger();
    slugger.slug('Index');
    slugger.slug('By tag');
    slugger.slug('#news');
    const slug = slugger.slug('Hello World (2026-12-12)');
    const file = appendSave('', input());

    expect(file.startsWith('<!-- WEB-SAVE-INDEX-START -->')).toBe(true);
    expect(file).toContain(
      `- [Hello World (2026-12-12)](<https://example.com/a>) — [section](#${slug}) — #news — 2026-12-12`,
    );
    expect(file).toContain(`#### #news`);
    expect(file).toContain(`- [Hello World (2026-12-12)](#${slug}) — 2026-12-12`);
    expect(file).toContain('## Hello World (2026-12-12)');
    expect(file).toContain('Source: [https://example.com/a](<https://example.com/a>)');
    expect(file).toMatch(/Saved: 2026-12-12 15:04\b/);
    expect(file).toContain('#news');
    expect(file).toContain('A short note');
    expect(file).toContain('Paragraph with #topic');
    expect(file.endsWith('\n')).toBe(true);
    expect(file).not.toContain('\r');
  });

  it('rebuilds the same index and preserves text outside the markers', () => {
    const existing = [
      'USER-ABOVE',
      '',
      '<!-- WEB-SAVE-INDEX-START -->',
      'old index that should disappear',
      '<!-- WEB-SAVE-INDEX-END -->',
      '',
      'USER-BELOW',
      '',
      '## Kept (2026-01-01)',
      '',
      '<!-- WEB-SAVE-ENTRY: {"title":"Kept","url":"https://example.com/old","savedAt":"2026-01-01T00:00:00.000Z","tags":["old"],"heading":"Kept (2026-01-01)"} -->',
      '',
      'Previous body',
    ].join('\n');

    const file = appendSave(existing.replace(/\n/g, '\r\n'), input({ tags: [] }));
    expect(file).not.toContain('\r');
    expect(file.startsWith('USER-ABOVE\n')).toBe(true);
    expect(file).toContain('USER-BELOW');
    expect(file).toContain('Previous body');
    expect(file).not.toContain('old index that should disappear');
    expect(file).toContain('[Kept (2026-01-01)](<https://example.com/old>)');
    expect(file).toContain('[Hello World (2026-12-12)](<https://example.com/a>)');
    expect(rebuildIndex(file, 'github', 'UTC')).toBe(file);
  });

  it('neutralizes marker text copied from the page and ignores it when rebuilding', () => {
    const file = appendSave(
      '',
      input({
        tags: [],
        note: 'Note <!-- WEB-SAVE-INDEX-END -->',
        body: 'Before <!-- WEB-SAVE-INDEX-START --> middle <!-- WEB-SAVE-ENTRY: {"heading":"Fake","url":"https://evil.example"} --> after',
      }),
    );

    expect(file.match(/<!-- WEB-SAVE-INDEX-START -->/g)).toHaveLength(1);
    expect(file.match(/<!-- WEB-SAVE-INDEX-END -->/g)).toHaveLength(1);
    expect(file).toContain('<!-\u200b- WEB-SAVE-INDEX-START -->');
    expect(file).toContain('<!-\u200b- WEB-SAVE-INDEX-END -->');
    expect(file).toContain('<!-\u200b- WEB-SAVE-ENTRY:');
    expect(parseEntries(file)).toHaveLength(1);
    expect(parseEntries(file)[0]?.url).toBe('https://example.com/a');

    const again = appendSave(file, input({ title: 'Second', tags: [], savedAt: new Date('2026-12-13T00:00:00.000Z') }));
    expect(again.match(/<!-- WEB-SAVE-INDEX-START -->/g)).toHaveLength(1);
    expect(parseEntries(again)).toHaveLength(2);
  });

  it('disambiguates the same title saved twice on the same day', () => {
    const first = appendSave('', input({ tags: [] }));
    const second = appendSave(first, input({ tags: [], note: '' }));
    const third = appendSave(second, input({ title: 'Hello World', tags: [], savedAt: new Date('2026-12-13T08:00:00.000Z') }));

    expect(second).toContain('## Hello World (2026-12-12)');
    expect(second).toContain('## Hello World (2026-12-12, 2)');
    expect(second).not.toContain('## Hello World (2026-12-12, 3)');
    expect(third).toContain('## Hello World (2026-12-13)');
    expect(parseEntries(third).map((entry) => entry.heading)).toEqual([
      'Hello World (2026-12-12)',
      'Hello World (2026-12-12, 2)',
      'Hello World (2026-12-13)',
    ]);
  });

  it('uses Obsidian encoded headings and GitHub slugs that account for earlier headings', () => {
    const obsidian = appendSave('', input({ linkStyle: 'obsidian', tags: ['news'] }));
    expect(obsidian).toContain('[section](#Hello%20World%20(2026-12-12))');
    expect(obsidian).not.toContain('[section](#hello-world-2026-12-12)');

    const first = appendSave('', input({ title: 'First', tags: [], body: '## Stolen (2026-12-13)\n\nParagraph' }));
    const second = appendSave(first, input({ title: 'Stolen', tags: [], savedAt: new Date('2026-12-13T00:00:00.000Z'), body: 'Next' }));
    const slugger = new GithubSlugger();
    slugger.slug('Index');
    slugger.slug('By tag');
    slugger.slug('First (2026-12-12)');
    slugger.slug('Stolen (2026-12-13)');
    const expected = slugger.slug('Stolen (2026-12-13)');
    expect(second).toContain(`[section](#${expected})`);
    expect(expected.endsWith('-1')).toBe(true);
  });

  it('keeps metadata readable when values contain double hyphens', () => {
    const file = appendSave('', input({ url: 'https://example.com/a--b', tags: [] }));
    expect(file).not.toMatch(/<!-- WEB-SAVE-ENTRY:[^>]*--[^>]*-->/);
    expect(parseEntries(file)[0]?.url).toBe('https://example.com/a--b');
  });
});
