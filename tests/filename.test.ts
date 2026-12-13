import { describe, expect, it } from 'vitest';
import { sanitizeDefaultFilename, sanitizeTagFilename, stemToFilename, truncateUtf8 } from '../src/lib/filename';

describe('filename sanitization', () => {
  it('strips invalid characters, trailing dots, and reserved device names', () => {
    expect(sanitizeTagFilename('foo:bar*baz')).toBe('foobarbaz.md');
    expect(sanitizeTagFilename('notes.')).toBe('notes.md');
    expect(sanitizeTagFilename('...')).toBe('untitled.md');
    expect(sanitizeTagFilename('CON')).toBe('_CON.md');
    expect(sanitizeTagFilename('nul')).toBe('_nul.md');
    expect(sanitizeTagFilename('com1')).toBe('_com1.md');
    expect(sanitizeTagFilename('CON.notes')).toBe('_CON.notes.md');
    expect(sanitizeDefaultFilename('..\\..\\web-saves.md')).toBe('web-saves.md');
    expect(sanitizeDefaultFilename('My Notes.md')).toBe('My Notes.md');
    expect(sanitizeDefaultFilename('')).toBe('web-saves.md');
  });

  it('caps UTF-8 bytes without splitting emoji or grapheme clusters', () => {
    expect(truncateUtf8('a'.repeat(50), 200)).toBe('a'.repeat(50));
    expect(new TextEncoder().encode(stemToFilename('a'.repeat(250)).slice(0, -3)).length).toBe(200);

    const han = '你'.repeat(66);
    const hanStem = stemToFilename(`${han}😀`).slice(0, -3);
    expect(hanStem).toBe(han);
    expect(new TextEncoder().encode(hanStem).length).toBe(198);

    const zwj = '👩‍💻';
    expect(new TextEncoder().encode(zwj).length).toBeGreaterThan(4);
    const filename = stemToFilename(`${'a'.repeat(196)}${zwj}`);
    expect(filename.slice(0, -3)).toBe('a'.repeat(196));
    expect(filename).not.toContain('👩');

    const emojiName = sanitizeTagFilename('😀'.repeat(60)).slice(0, -3);
    const emojiBytes = new TextEncoder().encode(emojiName);
    expect(emojiBytes.length).toBeLessThanOrEqual(200);
    expect(emojiBytes.length % 4).toBe(0);
    expect(emojiName.startsWith('😀')).toBe(true);
  });
});
