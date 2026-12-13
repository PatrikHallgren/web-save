import { describe, expect, it } from 'vitest';
import { assignBlockIds, blockIdFor } from '../src/lib/block-id';
import { appendSave, rebuildIndex } from '../src/lib/markdown-file';

const trickyTitle = 'Fix Obsidian commas, Brave folder prompts, and tag chips by PatrikHallgren · Pull Request #3 · PatrikHallgren/web-save';

describe('Obsidian block links', () => {
  it('links headings that contain #, commas, pipes, carets, and brackets to a block id', () => {
    const samples = [
      trickyTitle,
      'A, B; C & D + E = F $ G @ H',
      'Caret ^ pipe | brackets [ok] slash / colon : (parens)',
      'Quote "hi" and middle-dot · path',
    ];
    for (const title of samples) {
      const file = appendSave('', {
        title,
        url: 'https://example.com/page',
        savedAt: new Date('2026-12-12T12:00:00.000Z'),
        tags: ['MD'],
        body: 'Notes',
        linkStyle: 'obsidian',
        timeZone: 'UTC',
      });
      const links = blockLinks(file);
      expect(links, title).toHaveLength(2);
      expect(links[0], title).toBe(links[1]);
      expect(links[0], title).toMatch(/^ws-[a-z0-9]+$/);
      expect(file, title).toContain(`[[#^${links[0]}|section]]`);
      expect(file, title).toContain(`^${links[0]}`);
      expect(file, title).not.toContain('%23');
      expect(file, title).not.toContain('%2C');
    }
  });

  it('adds block ids to older headings when the index is rebuilt', () => {
    const heading = `${trickyTitle} (2026-12-12)`;
    const meta = {
      title: trickyTitle,
      url: 'https://github.com/PatrikHallgren/web-save/pull/3',
      savedAt: '2026-12-12T00:00:00.000Z',
      tags: ['MD'],
      heading,
    };
    const old = [
      '<!-- WEB-SAVE-INDEX-START -->',
      'old index',
      '<!-- WEB-SAVE-INDEX-END -->',
      '',
      `## ${heading}`,
      '',
      `<!-- WEB-SAVE-ENTRY: ${JSON.stringify(meta)} -->`,
      '',
      'Source: [https://github.com/PatrikHallgren/web-save/pull/3](<https://github.com/PatrikHallgren/web-save/pull/3>)',
    ].join('\n');

    const rebuilt = rebuildIndex(old, 'obsidian', 'UTC');
    const id = blockIdFor(meta);
    expect(rebuilt).toContain(`## ${heading} ^${id}`);
    expect(rebuilt.match(new RegExp(`\\[\\[#\\^${id}\\|section\\]\\]`, 'g'))).toHaveLength(2);
    expect(rebuildIndex(rebuilt, 'obsidian', 'UTC')).toBe(rebuilt);

    const github = rebuildIndex(rebuilt, 'github', 'UTC');
    expect(github).toContain(`## ${heading}`);
    expect(github).not.toContain(`^${id}`);
    expect(github).not.toContain('[[#^');
    expect(github).toContain('[section](<#');
  });

  it('keeps GitHub headings free of Obsidian block ids', () => {
    const file = appendSave('', {
      title: trickyTitle,
      url: 'https://example.com/pr',
      savedAt: new Date('2026-12-12T12:00:00.000Z'),
      tags: [],
      body: 'Body',
      linkStyle: 'github',
      timeZone: 'UTC',
    });
    expect(file).not.toMatch(/\^ws-[a-z0-9]+/);
    expect(file).toContain('[section](<#');
    expect(assignBlockIds([{ savedAt: '2026-12-12T00:00:00.000Z', url: 'https://example.com', heading: 'Same' }])[0]).toMatch(/^ws-[a-z0-9]+$/);
  });
});

function blockLinks(file: string): string[] {
  return [...file.matchAll(/\[\[#\^(ws-[a-z0-9]+)\|section\]\]/g)].map((match) => match[1] ?? '');
}
