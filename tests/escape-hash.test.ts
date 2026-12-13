import { describe, expect, it } from 'vitest';
import { escapeHashWords } from '../src/lib/escape-hash';
import { demoteMarkdownHeadings } from '../src/lib/headings';
import { prepareExtractedMarkdown } from '../src/lib/prepare-markdown';

describe('hash escaping and heading demotion', () => {
  it('escapes stray #word tokens and leaves code, links, urls, and heading markers alone', () => {
    const markdown = [
      '## Title #tag',
      '',
      'See #out and \\#kept and \\\\ #again and foo#bar.',
      '',
      'Code `#tag` and `more`.',
      '',
      'A [link #tag](https://example.com/a#b) and https://example.com/c#d.',
      '',
      '```',
      '#tag',
      '```',
      '',
      '#not-a-heading',
    ].join('\n');

    expect(escapeHashWords(markdown)).toBe(
      [
        '## Title \\#tag',
        '',
        'See \\#out and \\#kept and \\\\ \\#again and foo#bar.',
        '',
        'Code `#tag` and `more`.',
        '',
        'A [link #tag](https://example.com/a#b) and https://example.com/c#d.',
        '',
        '```',
        '#tag',
        '```',
        '',
        '\\#not-a-heading',
      ].join('\n'),
    );
  });

  it('demotes headings by two levels, clamps at h6, and skips fenced code', () => {
    const markdown = ['# Real', '##### Next', '###### Deep', '```', '# Title', '```'].join('\n');
    expect(demoteMarkdownHeadings(markdown)).toBe(['### Real', '###### Next', '###### Deep', '```', '# Title', '```'].join('\n'));
  });

  it('prepares extracted markdown by demoting, escaping, and neutralizing markers', () => {
    const prepared = prepareExtractedMarkdown('# Title\n\nSee #tag and <!-- WEB-SAVE-INDEX-START -->');
    expect(prepared).toBe('### Title\n\nSee \\#tag and <!-\u200b- WEB-SAVE-INDEX-START -->');
  });
});
