import { htmlToMarkdown } from '../lib/html-to-markdown';
import { extractDocumentContent } from '../lib/page-content';
import type { ExtractedPage } from '../lib/types';

declare global {
  var __webSaveExtract: (() => ExtractedPage) | undefined;
}

function selectionFragment(): { html: string; text: string } | null {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const text = selection.toString().trim();
  if (!text) return null;
  const container = document.createElement('div');
  for (let index = 0; index < selection.rangeCount; index += 1) {
    container.appendChild(selection.getRangeAt(index).cloneContents());
  }
  return { html: container.innerHTML, text };
}

export function extractPage(): ExtractedPage {
  const url = location.href;
  const extracted = extractDocumentContent(document);
  const selection = selectionFragment();
  return {
    title: extracted.title,
    url,
    pageMarkdown: htmlToMarkdown(extracted.html, url),
    selectionMarkdown: selection ? htmlToMarkdown(selection.html, url) : '',
    hasSelection: Boolean(selection?.text),
  };
}

globalThis.__webSaveExtract = extractPage;
