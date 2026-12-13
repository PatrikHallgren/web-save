import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import { prepareExtractedMarkdown } from './prepare-markdown';
import { installTableRules } from './tables';

const URL_ATTRS = ['href', 'src', 'poster', 'data-src'];

let service: TurndownService | null = null;

function turndown(): TurndownService {
  if (!service) {
    service = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      bulletListMarker: '-',
      emDelimiter: '*',
    });
    service.use(gfm);
    installTableRules(service);
  }
  return service;
}

function rewriteSrcset(srcset: string, baseUrl: string): string {
  return srcset
    .split(',')
    .map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return '';
      const [url, ...rest] = trimmed.split(/\s+/);
      if (!url) return trimmed;
      try {
        return [new URL(url, baseUrl).href, ...rest].join(' ');
      } catch {
        return trimmed;
      }
    })
    .filter(Boolean)
    .join(', ');
}

export function absolutizeHtml(html: string, baseUrl: string): string {
  const doc = new DOMParser().parseFromString(`<div id="web-save-root">${html}</div>`, 'text/html');
  const root = doc.getElementById('web-save-root');
  if (!root) return html;
  root.querySelectorAll('script, style, noscript').forEach((node) => node.remove());
  root.querySelectorAll<HTMLElement>('*').forEach((element) => {
    for (const attr of URL_ATTRS) {
      const value = element.getAttribute(attr);
      if (!value || /^(?:data:|blob:|javascript:|mailto:)/i.test(value)) continue;
      try {
        element.setAttribute(attr, new URL(value, baseUrl).href);
      } catch {
        // Leave values that are not URLs alone.
      }
    }
    const srcset = element.getAttribute('srcset');
    if (srcset) element.setAttribute('srcset', rewriteSrcset(srcset, baseUrl));
  });
  return root.innerHTML;
}

export function htmlToMarkdown(html: string, baseUrl: string): string {
  return prepareExtractedMarkdown(turndown().turndown(absolutizeHtml(html, baseUrl)));
}
