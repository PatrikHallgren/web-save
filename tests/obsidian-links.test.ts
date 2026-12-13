import { describe, expect, it } from 'vitest';
import { encodeObsidianHeading } from '../src/lib/anchors';
import { appendSave } from '../src/lib/markdown-file';

const reserved = [',', ';', '&', '+', '=', '$', '@', '!', "'", '*', ':', '/', '?'] as const;

describe('Obsidian heading links', () => {
  it('leaves decodeURI-preserved characters raw and still round-trips the heading', () => {
    for (const char of reserved) {
      const heading = `Pre ${char} post (2026-12-12)`;
      const encoded = encodeObsidianHeading(heading);
      expect(encoded, char).toContain(char);
      expect(decodeURI(encoded), char).toBe(heading);
    }
    expect(encodeObsidianHeading('GGUF, MLX')).toBe('GGUF,%20MLX');
    expect(encodeObsidianHeading('GGUF, MLX')).not.toContain('%2C');
  });

  it('encodes parentheses, brackets, quotes, and pipes only when decodeURI restores them', () => {
    for (const char of ['(', ')', '[', ']', '|', '"']) {
      const heading = `Pre ${char} post`;
      expect(decodeURI(encodeObsidianHeading(heading)), char).toBe(heading);
    }
  });

  it('uses the same comma-safe target in the main index and under each tag', () => {
    const title = 'Local UI to run and train LLMs and diffusion models. Supports GGUF, MLX, Qwen4, DeepSeek-V4.1, MiniMax-H3, Gemma 4, FLUX and more.';
    const file = appendSave('', {
      title,
      url: 'https://example.com/llm',
      savedAt: new Date('2026-12-12T12:00:00.000Z'),
      tags: ['AI'],
      body: 'Notes',
      linkStyle: 'obsidian',
      timeZone: 'UTC',
    });
    const heading = `${title} (2026-12-12)`;
    const targets = [...file.matchAll(/\[section\]\(<([^>\n]+)>\)/g)].map((match) => match[1] ?? '');
    expect(targets).toHaveLength(2);
    expect(targets[0]).toBe(targets[1]);
    expect(targets[0]).not.toContain('%2C');
    expect(targets[0]).toContain('GGUF,');
    expect(decodeURI((targets[0] ?? '').slice(1))).toBe(heading);
  });
});
