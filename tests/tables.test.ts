import { Window } from 'happy-dom';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '../src/lib/html-to-markdown';

const previousParser = globalThis.DOMParser;

beforeAll(() => {
  const window = new Window();
  globalThis.DOMParser = window.DOMParser as unknown as typeof DOMParser;
});

afterAll(() => {
  globalThis.DOMParser = previousParser;
});

describe('HTML tables become GFM tables', () => {
  it('converts a table that has a thead', () => {
    const markdown = convert(`
      <table>
        <thead><tr><th>Name</th><th>Role</th></tr></thead>
        <tbody><tr><td>Ada</td><td>Engineer</td></tr></tbody>
      </table>
    `);
    expect(markdown).toContain('| Name | Role |\n| --- | --- |\n| Ada | Engineer |');
  });

  it('converts a tbody of td cells when there is no thead', () => {
    const markdown = convert(`
      <table>
        <tbody>
          <tr><td>Name</td><td>Role</td></tr>
          <tr><td>Ada</td><td>Engineer</td></tr>
        </tbody>
      </table>
    `);
    expect(markdown).toContain('| Name | Role |\n| --- | --- |\n| Ada | Engineer |');
  });

  it('converts a header row of th cells that is not inside thead', () => {
    const markdown = convert(`
      <table>
        <tr><th>Name</th><th>Role</th></tr>
        <tr><td>Ada</td><td>Engineer</td></tr>
      </table>
    `);
    expect(markdown).toContain('| Name | Role |\n| --- | --- |\n| Ada | Engineer |');
  });

  it('escapes pipes, keeps links, and turns breaks and paragraphs into br', () => {
    const markdown = convert(`
      <table>
        <tr><th>Note</th><th>Detail</th></tr>
        <tr>
          <td>A | B</td>
          <td><a href="https://example.com/ada">Ada</a></td>
        </tr>
        <tr>
          <td><p>Line one</p><p>Line two</p></td>
          <td>Top<br>Bottom</td>
        </tr>
      </table>
    `);
    expect(markdown).toContain('| A \\| B | [Ada](https://example.com/ada) |');
    expect(markdown).toContain('| Line one<br>Line two | Top<br>Bottom |');
    expect(markdown).not.toContain('<table');
  });

  it('pads empty cells and uneven rows', () => {
    const markdown = convert(`
      <table>
        <tr><td>A</td><td>B</td><td>C</td></tr>
        <tr><td>Only</td><td></td></tr>
      </table>
    `);
    expect(markdown).toContain('| A | B | C |\n| --- | --- | --- |\n| Only |  |  |');
  });

  it('ignores colgroup and keeps a caption before the table', () => {
    const markdown = convert(`
      <table>
        <caption>Quarterly prices</caption>
        <colgroup><col /><col /></colgroup>
        <tbody>
          <tr><td>Item</td><td>Cost</td></tr>
          <tr><td>Tea</td><td>$3</td></tr>
        </tbody>
      </table>
    `);
    expect(markdown).toMatch(/Quarterly prices\n\n\| Item \| Cost \|\n\| --- \| --- \|\n\| Tea \| \$3 \|/);
    expect(markdown).not.toContain('<col');
  });

  it('flattens a single-column layout table instead of making a one-cell grid', () => {
    const markdown = convert(`
      <table><tr><td><p>Just a paragraph</p></td></tr></table>
    `);
    expect(markdown).toContain('Just a paragraph');
    expect(markdown).not.toContain('| --- |');
  });

  it('keeps list items inside a cell on separate lines', () => {
    const markdown = convert(`
      <table>
        <tr><th>Name</th><th>Points</th></tr>
        <tr><td>Ada</td><td><ul><li>One</li><li>Two</li></ul></td></tr>
      </table>
    `);
    expect(markdown).toContain('| Ada | - One<br>- Two |');
    expect(markdown).not.toContain('<ul');
  });
});

function convert(html: string): string {
  return htmlToMarkdown(html, 'https://example.com/article');
}
