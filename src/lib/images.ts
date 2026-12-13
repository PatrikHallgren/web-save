import { markdownDestination, markdownLabel } from './markdown-link';

function normalizeNewlines(markdown: string): string {
  return markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function isLineStart(input: string, index: number): boolean {
  return index === 0 || input[index - 1] === '\n';
}

function oddEscape(input: string, index: number): boolean {
  let slashes = 0;
  let cursor = index - 1;
  while (cursor >= 0 && input[cursor] === '\\') {
    slashes += 1;
    cursor -= 1;
  }
  return slashes % 2 === 1;
}

interface FenceState {
  inFence: boolean;
  char: string;
  len: number;
}

function consumeFenceLine(input: string, index: number, state: FenceState): number {
  if (!isLineStart(input, index)) return -1;
  let cursor = index;
  let spaces = 0;
  while (input[cursor] === ' ' && spaces < 3) {
    cursor += 1;
    spaces += 1;
  }
  const markerChar = input[cursor];
  if (markerChar !== '`' && markerChar !== '~') return -1;
  let len = 0;
  while (input[cursor + len] === markerChar) len += 1;
  if (len < 3) return -1;
  const lineBreak = input.indexOf('\n', cursor + len);
  const lineEnd = lineBreak === -1 ? input.length : lineBreak;
  const info = input.slice(cursor + len, lineEnd);
  const inclusiveEnd = lineBreak === -1 ? input.length : lineBreak + 1;
  if (state.inFence && markerChar === state.char && len >= state.len && info.trim() === '') {
    state.inFence = false;
    return inclusiveEnd;
  }
  if (!state.inFence) {
    state.inFence = true;
    state.char = markerChar;
    state.len = len;
    return inclusiveEnd;
  }
  return -1;
}

function consumeCodeSpan(input: string, index: number): number {
  if (input[index] !== '`') return -1;
  let ticks = 0;
  while (input[index + ticks] === '`') ticks += 1;
  let cursor = index + ticks;
  while (cursor < input.length) {
    if (input[cursor] !== '`') {
      cursor += 1;
      continue;
    }
    let close = 0;
    while (input[cursor + close] === '`') close += 1;
    if (close === ticks) return cursor + close;
    cursor += close;
  }
  return -1;
}

function imageLink(alt: string, url: string): string {
  const destination = url.trim();
  if (!destination || /^data:/i.test(destination)) return '';
  const label = alt.trim() || 'Image';
  return `[${markdownLabel(label)}](${markdownDestination(destination)})`;
}

function readAttr(tag: string, name: string): string {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return (match?.[1] ?? match?.[2] ?? '').trim();
}

function parseHtmlImage(input: string, index: number): { end: number; replacement: string } | null {
  const match = /^<img\b[^>]*>/i.exec(input.slice(index));
  if (!match) return null;
  const tag = match[0];
  return { end: index + tag.length, replacement: imageLink(readAttr(tag, 'alt'), readAttr(tag, 'src')) };
}

function parseMarkdownImage(input: string, index: number): { end: number; replacement: string } | null {
  if (input[index] !== '!' || input[index + 1] !== '[' || oddEscape(input, index)) return null;
  let cursor = index + 2;
  let alt = '';
  while (cursor < input.length && input[cursor] !== '\n') {
    if (input[cursor] === '\\') {
      alt += input[cursor + 1] ?? '';
      cursor += 2;
      continue;
    }
    if (input[cursor] === ']') break;
    alt += input[cursor];
    cursor += 1;
  }
  if (input[cursor] !== ']') return null;
  cursor += 1;

  if (input[cursor] === '(') {
    cursor += 1;
    let url = '';
    if (input[cursor] === '<') {
      const close = input.indexOf('>', cursor + 1);
      const paren = input.indexOf(')', close === -1 ? cursor : close);
      if (close === -1 || paren === -1) return null;
      url = input.slice(cursor + 1, close);
      return { end: paren + 1, replacement: imageLink(alt, url) };
    }
    let depth = 0;
    while (cursor < input.length && input[cursor] !== '\n') {
      if (input[cursor] === '\\') {
        url += input[cursor + 1] ?? '';
        cursor += 2;
        continue;
      }
      if (depth === 0 && /\s/.test(input[cursor])) break;
      if (input[cursor] === '(') depth += 1;
      else if (input[cursor] === ')') {
        if (depth === 0) break;
        depth -= 1;
      }
      url += input[cursor];
      cursor += 1;
    }
    while (cursor < input.length && input[cursor] !== ')' && input[cursor] !== '\n') cursor += 1;
    if (input[cursor] !== ')') return null;
    return { end: cursor + 1, replacement: imageLink(alt, url) };
  }

  if (input[cursor] === '[') {
    const close = input.indexOf(']', cursor + 1);
    if (close === -1 || input.slice(cursor, close).includes('\n')) return null;
    const label = alt.trim() || 'Image';
    const reference = input.slice(cursor, close + 1);
    return { end: close + 1, replacement: `[${markdownLabel(label)}]${reference}` };
  }

  return null;
}

export function linkifyImages(markdown: string): string {
  const input = normalizeNewlines(markdown);
  const out: string[] = [];
  const fence: FenceState = { inFence: false, char: '', len: 0 };
  let index = 0;

  while (index < input.length) {
    const fenceEnd = consumeFenceLine(input, index, fence);
    if (fenceEnd !== -1) {
      out.push(input.slice(index, fenceEnd));
      index = fenceEnd;
      continue;
    }
    if (fence.inFence) {
      out.push(input[index] ?? '');
      index += 1;
      continue;
    }

    const codeEnd = consumeCodeSpan(input, index);
    if (codeEnd !== -1) {
      out.push(input.slice(index, codeEnd));
      index = codeEnd;
      continue;
    }

    const htmlImage = input[index] === '<' ? parseHtmlImage(input, index) : null;
    const markdownImage = htmlImage ? null : parseMarkdownImage(input, index);
    const image = htmlImage ?? markdownImage;
    if (image) {
      if (image.replacement) out.push(image.replacement);
      else if (out.at(-1)?.endsWith(' ') && input[image.end] === ' ') image.end += 1;
      index = image.end;
      continue;
    }

    out.push(input[index] ?? '');
    index += 1;
  }

  return out.join('');
}
