import { describe, expect, it } from 'vitest';
import { linkifyImages } from '../src/lib/images';
import { appendSave } from '../src/lib/markdown-file';
import { prepareExtractedMarkdown } from '../src/lib/prepare-markdown';

describe('images become links', () => {
  it('replaces markdown and html images and skips data urls, code, and empty sources', () => {
    const markdown = [
      'Before ![Cat](https://cdn.example/cat.png) after.',
      '',
      '![](https://cdn.example/bare.png)',
      '',
      '![Skip](data:image/png;base64,aaaa)',
      '',
      '<img src="https://cdn.example/html.png" alt="Diagram">',
      '<img alt="Hidden" src="data:image/gif;base64,bbbb">',
      '<img src="">',
      '',
      '```',
      '![keep](https://cdn.example/in-code.png)',
      '```',
      '',
      'Inline `![also](https://cdn.example/code.png)` stays.',
      '',
      '![Chart](https://cdn.example/chart.png "title")',
    ].join('\n');

    const linked = linkifyImages(markdown);
    expect(linked).toContain('Before [Cat](<https://cdn.example/cat.png>) after.');
    expect(linked).toContain('[Image](<https://cdn.example/bare.png>)');
    expect(linked).toContain('[Diagram](<https://cdn.example/html.png>)');
    expect(linked).toContain('[Chart](<https://cdn.example/chart.png>)');
    const outsideCode = linked.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]+`/g, '');
    expect(outsideCode).not.toMatch(/!\[[^\]]*\]\(/);
    expect(outsideCode).not.toMatch(/<img\b/i);
    expect(linked).not.toContain('data:image');
    expect(linked).toContain('![keep](https://cdn.example/in-code.png)');
    expect(linked).toContain('`![also](https://cdn.example/code.png)`');
  });

  it('stores linked images instead of image syntax in a saved entry', () => {
    const file = appendSave('', {
      title: 'Gallery',
      url: 'https://example.com/gallery',
      savedAt: new Date('2026-12-12T15:04:00.000Z'),
      tags: [],
      body: 'Look ![Shot](https://cdn.example/shot.png) here.',
      linkStyle: 'github',
      timeZone: 'UTC',
    });
    expect(file).toContain('[Shot](<https://cdn.example/shot.png>)');
    expect(file).not.toContain('![');
    expect(prepareExtractedMarkdown('Caption\n\n![](https://cdn.example/a.png)')).toBe(
      'Caption\n\n[Image](<https://cdn.example/a.png>)',
    );
  });
});