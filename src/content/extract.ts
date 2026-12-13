import { Readability } from '@mozilla/readability';
import { htmlToMarkdown } from '../lib/html-to-markdown';
import type { ExtractedPage } from '../lib/types';

const MIN_ARTICLE_CHARS = 200;

declare global {
  var __webSaveExtract: (() => ExtractedPage) | undefined;
}

function cleanedBody(): HTMLElement | null {
  if (!document.body) return null;
  const body = document.body.cloneNode(true) as HTMLElement;
  body.querySelectorAll('script, style, noscript, template, iframe').forEach((node) => node.remove());
  return body;
}

function textLength(value: string | null | undefined): number {
  return (value ?? '').replace(/\s+/g, ' ').trim().length;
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

function articleFromReadability(): { title: string; html: string; textLength: number } | null {
  try {
    const clone = document.cloneNode(true) as Document;
    const article = new Readability(clone).parse();
    if (!article?.content) return null;
    return {
      title: article.title?.trim() ?? '',
      html: article.content,
      textLength: textLength(article.textContent),
    };
  } catch {
    return null;
  }
}

export function extractPage(): ExtractedPage {
  const url = location.href;
  const fallbackTitle = document.title?.trim() || 'Untitled';
  const article = articleFromReadability();
  const body = cleanedBody();
  const bodyHtml = body?.innerHTML ?? '';
  const articleUsable = Boolean(article && article.textLength >= MIN_ARTICLE_CHARS && article.html.trim());
  const html = articleUsable && article ? article.html : bodyHtml || article?.html || '';
  const title = (articleUsable && article?.title) || fallbackTitle;
  const selection = selectionFragment();

  return {
    title,
    url,
    pageMarkdown: htmlToMarkdown(html, url),
    selectionMarkdown: selection ? htmlToMarkdown(selection.html, url) : '',
    hasSelection: Boolean(selection && selection.text),
  };
}

globalThis.__webSaveExtract = extractPage;
