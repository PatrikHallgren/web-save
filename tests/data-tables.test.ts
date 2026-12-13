import { Window } from 'happy-dom';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '../src/lib/html-to-markdown';
import { extractDocumentContent } from '../src/lib/page-content';

const previousParser = globalThis.DOMParser;

const HEADER = ['1-bit', '2-bit', '3-bit', '4-bit', '5-bit', '6-bit', '8-bit'];
const VALUES = ['10-11 GB', '12-16 GB', '17-19 GB', '21-25 GB', '26-28 GB', '29-31 GB', '41 GB'];
const TABLE = [
  `| ${HEADER.join(' | ')} |`,
  `| ${HEADER.map(() => '---').join(' | ')} |`,
  `| ${VALUES.join(' | ')} |`,
].join('\n');

beforeAll(() => {
  const window = new Window();
  globalThis.DOMParser = window.DOMParser as unknown as typeof DOMParser;
});

afterAll(() => {
  globalThis.DOMParser = previousParser;
});

describe('data tables survive Readability', () => {
  it('keeps a 2-row HTML table, including a header row whose cells contain divs and paragraphs', () => {
    const headers = HEADER.map((label) => `<th><div><p>${label}</p></div></th>`).join('');
    const cells = VALUES.map((label) => `<td><div><p>${label}</p></div></td>`).join('');
    const markdown = extract(`<!doctype html>
      <html><head><title>Hardware</title></head>
      <body><main>
        <p>Hardware requirements for Qwen4 (RAM + VRAM, or unified memory):</p>
        <table>
          <thead><tr>${headers}</tr></thead>
          <tbody><tr>${cells}</tr></tbody>
        </table>
      </main></body></html>`);
    expect(markdown).toContain(TABLE);
    expect(markdown).toContain('Hardware requirements for Qwen4');
  });

  it('converts a GitBook-style ARIA table and keeps the header row', () => {
    const headers = HEADER.map((label) => `<div role="columnheader">${label}</div>`).join('');
    const cells = VALUES.map((label) => `<div role="cell">${label}</div>`).join('');
    const markdown = extract(`<!doctype html>
      <html><head><title>Hardware</title></head>
      <body><main>
        <p>Hardware requirements for Qwen4 (RAM + VRAM, or unified memory):</p>
        <div role="table">
          <div role="row">${headers}</div>
          <div role="row">${cells}</div>
        </div>
      </main></body></html>`);
    expect(markdown).toContain(TABLE);
    expect(markdown).not.toMatch(/^1-bit$/m);
    expect(markdown).toContain('1-bit');
    expect(markdown).toContain('8-bit');
  });

  it('converts a CSS display:table grid with the same header and data rows', () => {
    const headers = HEADER.map((label) => `<div style="display: table-cell">${label}</div>`).join('');
    const cells = VALUES.map((label) => `<div style="display: table-cell">${label}</div>`).join('');
    const markdown = extract(`<!doctype html>
      <html><head><title>Hardware</title></head>
      <body><main>
        <div style="display: table">
          <div style="display: table-row">${headers}</div>
          <div style="display: table-row">${cells}</div>
        </div>
      </main></body></html>`);
    expect(markdown).toContain(TABLE);
  });
});

function extract(html: string): string {
  const window = new Window();
  const parser = globalThis.DOMParser;
  globalThis.DOMParser = window.DOMParser as unknown as typeof DOMParser;
  window.document.write(html);
  try {
    const doc = window.document as unknown as Document;
    const extracted = extractDocumentContent(doc, (element) => {
      const style = window.getComputedStyle(element as unknown as Parameters<Window['getComputedStyle']>[0]);
      return { display: style.display, visibility: style.visibility };
    });
    return htmlToMarkdown(extracted.html, 'https://docs.unsloth.ai/hardware');
  } finally {
    globalThis.DOMParser = parser;
    window.close();
  }
}
