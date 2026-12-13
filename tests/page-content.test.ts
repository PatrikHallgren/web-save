import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '../src/lib/html-to-markdown';
import { chooseVisibleContent, extractDocumentContent } from '../src/lib/page-content';

const FILE_TYPE_ERROR = 'We don\'t support that file type. Try again with GIF, JPEG, JPG, MOV, MP4, PNG, SVG, WEBM, WEBP, BMP, COPILOTMD, CPP, CS, CSV.';

describe('visible page extraction', () => {
  it('drops hidden, aria-hidden, display:none, and template nodes before reading the page', () => {
    const { markdown, title } = extract(`<!doctype html>
      <html>
        <head>
          <title>Use Obsidian block ids and hide the prompt card</title>
          <style>.d-none { display: none !important; }</style>
        </head>
        <body>
          <header><nav>GitHub navigation</nav></header>
          <main>
            <h1>Use Obsidian block ids and hide the prompt card</h1>
            <h2>Obsidian links</h2>
            <p>Each saved heading now ends with a stable block id.</p>
            <h2>Folder card</h2>
            <p>When a folder is already chosen, the card is hidden.</p>
            <h2>Verification</h2>
            <ul>
              <li>npm test passed</li>
              <li>npm run build completed without errors</li>
            </ul>
            <form class="js-new-comment-form">
              <div hidden>
                <p>${FILE_TYPE_ERROR}</p>
              </div>
              <div aria-hidden="true"><p>ARIA_HIDDEN ${FILE_TYPE_ERROR}</p></div>
              <div style="display: none"><p>DISPLAY_NONE ${FILE_TYPE_ERROR}</p></div>
              <div style="visibility: hidden"><p>VISIBILITY_HIDDEN ${FILE_TYPE_ERROR}</p></div>
              <div class="d-none"><p>CLASS_HIDDEN ${FILE_TYPE_ERROR}</p></div>
              <template><p>TEMPLATE_HIDDEN ${FILE_TYPE_ERROR}</p></template>
              <dialog><p>DIALOG_HIDDEN ${FILE_TYPE_ERROR}</p></dialog>
            </form>
          </main>
        </body>
      </html>`);

    expect(title).toContain('Use Obsidian block ids');
    expect(markdown).toContain('Obsidian links');
    expect(markdown).toContain('Folder card');
    expect(markdown).toContain('Verification');
    expect(markdown).toContain('npm test passed');
    expect(markdown).not.toContain("We don't support that file type");
    expect(markdown).not.toContain('ARIA_HIDDEN');
    expect(markdown).not.toContain('DISPLAY_NONE');
    expect(markdown).not.toContain('VISIBILITY_HIDDEN');
    expect(markdown).not.toContain('CLASS_HIDDEN');
    expect(markdown).not.toContain('TEMPLATE_HIDDEN');
    expect(markdown).not.toContain('DIALOG_HIDDEN');
    expect(markdown).not.toContain('GitHub navigation');
  });

  it('prefers the visible main region when Readability only captured a tiny unrelated block', () => {
    const main = '<h2>Obsidian links</h2><p>' + 'Visible pull request description. '.repeat(40) + '</p>';
    const chosen = chooseVisibleContent({
      article: { title: 'Upload error', html: `<p>${FILE_TYPE_ERROR}</p>`, textLength: FILE_TYPE_ERROR.length },
      main: { html: main, textLength: main.length },
      body: { html: `${main}<p>${FILE_TYPE_ERROR}</p>`, textLength: main.length + FILE_TYPE_ERROR.length },
    });
    expect(chosen.useArticleTitle).toBe(false);
    expect(chosen.html).toContain('Obsidian links');
    expect(chosen.html).not.toContain("We don't support that file type");
  });
});

function extract(html: string): { title: string; markdown: string } {
  const window = new Window();
  const previousParser = globalThis.DOMParser;
  globalThis.DOMParser = window.DOMParser as unknown as typeof DOMParser;
  window.document.write(html);
  try {
    const doc = window.document as unknown as Document;
    const extracted = extractDocumentContent(doc, (element) => {
      const style = window.getComputedStyle(element as unknown as Parameters<Window['getComputedStyle']>[0]);
      return { display: style.display, visibility: style.visibility };
    });
    expect(extracted.html).not.toContain("We don't support that file type");
    expect(extracted.html).toContain('Obsidian links');
    expect(doc.documentElement.outerHTML).toContain("We don't support that file type");
    expect(doc.documentElement.outerHTML).not.toContain('data-web-save-hidden');
    return {
      title: extracted.title,
      markdown: htmlToMarkdown(extracted.html, 'https://github.com/PatrikHallgren/web-save/pull/4'),
    };
  } finally {
    globalThis.DOMParser = previousParser;
    window.close();
  }
}
