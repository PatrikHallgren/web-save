import { Readability } from '@mozilla/readability';
import { clearTableDisplayMarks, markTableDisplays, normalizeDataTables } from './normalize-tables';

export const HIDDEN_MARK = 'data-web-save-hidden';

const INVISIBLE_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME']);

const CHROME_SELECTOR = [
  'script',
  'style',
  'noscript',
  'template',
  'iframe',
  'nav',
  'header',
  'footer',
  'aside',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[role="complementary"]',
  '[role="toolbar"]',
  '[role="search"]',
  'form',
  'button',
  'textarea',
  'select',
  'input',
  'dialog',
  `[${HIDDEN_MARK}]`,
  '[hidden]',
  '[aria-hidden="true"]',
].join(',');

export interface TextBlock {
  html: string;
  textLength: number;
}

export interface ArticleBlock extends TextBlock {
  title: string;
}

export function textLength(value: string | null | undefined): number {
  return (value ?? '').replace(/\s+/g, ' ').trim().length;
}

export interface VisibilityStyle {
  display: string;
  visibility: string;
}

export function nodeIsHidden(element: Element, style: VisibilityStyle | null): boolean {
  const tag = element.tagName;
  if (tag === 'HTML' || tag === 'BODY' || tag === 'HEAD') return false;
  if (INVISIBLE_TAGS.has(tag)) return true;
  if (element.hasAttribute('hidden')) return true;
  if ((element.getAttribute('aria-hidden') ?? '').toLowerCase() === 'true') return true;
  if (tag === 'DIALOG' && !element.hasAttribute('open')) return true;
  const inline = (element.getAttribute('style') ?? '').replace(/\s+/g, '').toLowerCase();
  if (inline.includes('display:none') || inline.includes('visibility:hidden')) return true;
  if (!style) return false;
  return style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse';
}

export function createHiddenChecker(styleOf: (element: Element) => VisibilityStyle | null): (element: Element) => boolean {
  const cache = new WeakMap<Element, boolean>();
  const visit = (element: Element): boolean => {
    const cached = cache.get(element);
    if (cached !== undefined) return cached;
    const parent = element.parentElement;
    const hidden = (parent ? visit(parent) : false) || nodeIsHidden(element, styleOf(element));
    cache.set(element, hidden);
    return hidden;
  };
  return visit;
}

export function styleOfDocument(doc: Document): (element: Element) => VisibilityStyle | null {
  const view = doc.defaultView;
  return (element) => {
    if (!view) return null;
    try {
      return view.getComputedStyle(element);
    } catch {
      return null;
    }
  };
}

export function markHiddenElements(root: ParentNode, isHidden: (element: Element) => boolean): Element[] {
  const marked: Element[] = [];
  root.querySelectorAll('*').forEach((element) => {
    if (!isHidden(element) || element.hasAttribute(HIDDEN_MARK)) return;
    element.setAttribute(HIDDEN_MARK, '');
    marked.push(element);
  });
  return marked;
}

export function clearHiddenMarks(elements: Element[]): void {
  for (const element of elements) element.removeAttribute(HIDDEN_MARK);
}

export function removeHiddenMarks(root: ParentNode): void {
  root.querySelectorAll(`[${HIDDEN_MARK}], script, style, noscript, template, iframe, dialog:not([open])`).forEach((element) => {
    element.remove();
  });
}

export function cloneWithoutInvisible(doc: Document, styleOf: (element: Element) => VisibilityStyle | null): Document {
  const marked = markHiddenElements(doc, createHiddenChecker(styleOf));
  try {
    const Parser = doc.defaultView?.DOMParser ?? DOMParser;
    const clone = new Parser().parseFromString(doc.documentElement.outerHTML, 'text/html');
    removeHiddenMarks(clone);
    return clone;
  } finally {
    clearHiddenMarks(marked);
  }
}

export function findContentRoot(doc: Document): Element | null {
  return doc.querySelector('main, [role="main"]') ?? doc.querySelector('article');
}

function blockFrom(element: Element): TextBlock {
  const clone = element.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(CHROME_SELECTOR).forEach((node) => node.remove());
  clone.querySelectorAll<HTMLElement>('[style]').forEach((node) => {
    if (nodeIsHidden(node, null)) node.remove();
  });
  return { html: clone.innerHTML, textLength: textLength(clone.textContent) };
}

export function extractVisibleMain(doc: Document): TextBlock | null {
  const root = findContentRoot(doc);
  if (!root) return null;
  return blockFrom(root);
}

export function extractVisibleBody(doc: Document): TextBlock {
  if (!doc.body) return { html: '', textLength: 0 };
  return blockFrom(doc.body);
}

export function chooseVisibleContent(options: {
  article: ArticleBlock | null;
  main: TextBlock | null;
  body: TextBlock;
}): { html: string; useArticleTitle: boolean } {
  const articleLength = options.article?.textLength ?? 0;
  const mainLength = options.main?.textLength ?? 0;
  const articleHtml = options.article?.html.trim() ?? '';
  const mainHtml = options.main?.html.trim() ?? '';
  const mainKeepsTable = /<table[\s>]/i.test(mainHtml) && !/<table[\s>]/i.test(articleHtml);
  if (mainKeepsTable && options.main) return { html: options.main.html, useArticleTitle: false };
  const mainIsRicher = Boolean(mainHtml) && mainLength >= 80 && articleLength < mainLength * 0.5;
  if (mainIsRicher && options.main) return { html: options.main.html, useArticleTitle: false };
  if (articleHtml && articleLength >= 200 && options.article) return { html: options.article.html, useArticleTitle: true };
  if (mainHtml && options.main && mainLength >= articleLength) return { html: options.main.html, useArticleTitle: false };
  if (articleHtml && options.article) return { html: options.article.html, useArticleTitle: true };
  return { html: options.body.html, useArticleTitle: false };
}

function readArticle(doc: Document): ArticleBlock | null {
  try {
    const article = new Readability(doc).parse();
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

export function extractDocumentContent(
  doc: Document,
  styleOf: (element: Element) => VisibilityStyle | null = styleOfDocument(doc),
): { title: string; html: string } {
  const hidden = markHiddenElements(doc, createHiddenChecker(styleOf));
  const displays = markTableDisplays(doc, styleOf);
  let cleaned: Document;
  try {
    const Parser = doc.defaultView?.DOMParser ?? DOMParser;
    cleaned = new Parser().parseFromString(doc.documentElement.outerHTML, 'text/html');
  } finally {
    clearHiddenMarks(hidden);
    clearTableDisplayMarks(displays);
  }
  removeHiddenMarks(cleaned);
  normalizeDataTables(cleaned);
  const main = extractVisibleMain(cleaned);
  const body = extractVisibleBody(cleaned);
  const article = readArticle(cleaned);
  const chosen = chooseVisibleContent({ article, main, body });
  const title = (chosen.useArticleTitle && article?.title) || doc.title?.trim() || 'Untitled';
  return { title, html: chosen.html };
}
