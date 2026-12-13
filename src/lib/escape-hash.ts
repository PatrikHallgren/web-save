function normalizeNewlines(markdown: string): string {
  return markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function isLineStart(input: string, index: number): boolean {
  return index === 0 || input[index - 1] === '\n';
}

function isWordChar(char: string): boolean {
  return /^[\p{L}\p{N}_]$/u.test(char);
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

function matchLink(input: string, index: number): number {
  if (input[index] !== '[') return -1;
  let cursor = index + 1;
  let depth = 1;
  while (cursor < input.length && depth > 0) {
    if (input[cursor] === '\\') {
      cursor += 2;
      continue;
    }
    if (input[cursor] === '[') depth += 1;
    else if (input[cursor] === ']') depth -= 1;
    cursor += 1;
  }
  if (depth !== 0) return -1;
  if (input[cursor] === '(') {
    let paren = 1;
    cursor += 1;
    while (cursor < input.length && paren > 0) {
      if (input[cursor] === '\\') {
        cursor += 2;
        continue;
      }
      if (input[cursor] === '(') paren += 1;
      else if (input[cursor] === ')') paren -= 1;
      cursor += 1;
    }
    return paren === 0 ? cursor : -1;
  }
  if (input[cursor] === '[') {
    const close = input.indexOf(']', cursor + 1);
    return close === -1 ? -1 : close + 1;
  }
  return -1;
}

function consumeLink(input: string, index: number): number {
  if (input[index] === '!' && input[index + 1] === '[') {
    const end = matchLink(input, index + 1);
    return end === -1 ? -1 : end;
  }
  if (input[index] === '[') return matchLink(input, index);
  return -1;
}

function consumeAutolink(input: string, index: number): number {
  if (input[index] !== '<') return -1;
  const close = input.indexOf('>', index + 1);
  if (close === -1 || close - index > 2048) return -1;
  const inner = input.slice(index + 1, close).trim();
  if (!/^https?:\/\//i.test(inner)) return -1;
  return close + 1;
}

function consumeBareUrl(input: string, index: number): number {
  if (!/^https?:\/\//i.test(input.slice(index, index + 8))) return -1;
  const prev = input[index - 1] ?? '';
  if (isWordChar(prev)) return -1;
  let cursor = index;
  while (cursor < input.length && !/[\s<)]/.test(input[cursor])) cursor += 1;
  return cursor;
}

function consumeHeadingMarker(input: string, index: number): number {
  if (!isLineStart(input, index) || input[index] !== '#') return -1;
  let len = 0;
  while (input[index + len] === '#') len += 1;
  if (len < 1 || len > 6) return -1;
  const next = input[index + len];
  if (next === undefined || next === ' ' || next === '\t' || next === '\n') return index + len;
  return -1;
}

function isHashWord(input: string, index: number): boolean {
  if (input[index] !== '#') return false;
  const next = input[index + 1] ?? '';
  if (!isWordChar(next)) return false;
  if (oddEscape(input, index)) return false;
  const prev = input[index - 1] ?? '';
  if (isWordChar(prev)) return false;
  return true;
}

export function escapeHashWords(markdown: string): string {
  const input = normalizeNewlines(markdown);
  const out: string[] = [];
  const fence: FenceState = { inFence: false, char: '', len: 0 };
  let i = 0;

  while (i < input.length) {
    const fenceEnd = consumeFenceLine(input, i, fence);
    if (fenceEnd !== -1) {
      out.push(input.slice(i, fenceEnd));
      i = fenceEnd;
      continue;
    }

    if (fence.inFence) {
      out.push(input[i] ?? '');
      i += 1;
      continue;
    }

    const codeEnd = consumeCodeSpan(input, i);
    if (codeEnd !== -1) {
      out.push(input.slice(i, codeEnd));
      i = codeEnd;
      continue;
    }

    const linkEnd = consumeLink(input, i);
    if (linkEnd !== -1) {
      out.push(input.slice(i, linkEnd));
      i = linkEnd;
      continue;
    }

    const autoEnd = consumeAutolink(input, i);
    if (autoEnd !== -1) {
      out.push(input.slice(i, autoEnd));
      i = autoEnd;
      continue;
    }

    const urlEnd = consumeBareUrl(input, i);
    if (urlEnd !== -1) {
      out.push(input.slice(i, urlEnd));
      i = urlEnd;
      continue;
    }

    const headingEnd = consumeHeadingMarker(input, i);
    if (headingEnd !== -1) {
      out.push(input.slice(i, headingEnd));
      i = headingEnd;
      continue;
    }

    if (isHashWord(input, i)) {
      out.push('\\#');
      i += 1;
      continue;
    }

    out.push(input[i] ?? '');
    i += 1;
  }

  return out.join('');
}
