export interface AtxHeading {
  level: number;
  text: string;
  index: number;
}

function normalizeNewlines(markdown: string): string {
  return markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function demoteMarkdownHeadings(markdown: string, by = 2): string {
  const input = normalizeNewlines(markdown);
  const lines = input.split('\n');
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  return lines
    .map((line) => {
      const fence = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
      if (fence) {
        const marker = fence[2] ?? '';
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0] ?? '';
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && (fence[3] ?? '').trim() === '') {
          inFence = false;
        }
        return line;
      }
      if (inFence) return line;
      const heading = /^(#{1,6})(\s+.*)$/.exec(line);
      if (!heading) return line;
      const level = Math.min(6, heading[1].length + by);
      return `${'#'.repeat(level)}${heading[2]}`;
    })
    .join('\n');
}

export function listAtxHeadings(markdown: string): AtxHeading[] {
  const text = normalizeNewlines(markdown);
  const out: AtxHeading[] = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let i = 0;

  while (i < text.length) {
    const lineEnd = text.indexOf('\n', i);
    const end = lineEnd === -1 ? text.length : lineEnd;
    const line = text.slice(i, end);
    const fence = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      const marker = fence[2] ?? '';
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0] ?? '';
        fenceLen = marker.length;
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && (fence[3] ?? '').trim() === '') {
        inFence = false;
      }
    } else if (!inFence) {
      const heading = /^(#{1,6})\s+(.*)$/.exec(line);
      if (heading) {
        const raw = heading[2].replace(/\s+#+\s*$/, '').trim();
        out.push({ level: heading[1].length, text: raw, index: i });
      }
    }
    if (lineEnd === -1) break;
    i = lineEnd + 1;
  }

  return out;
}
