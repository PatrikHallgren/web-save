import { slug as githubSlug } from 'github-slugger';

// Obsidian decodes Markdown fragments with decodeURI(), which does not turn
// percent-encoded RFC 3986 reserved characters back into themselves. Leave
// those characters written out. Commas are the common case: %2C stays "%2C".
const OBSIDIAN_RAW = new Set([',', ';', '&', '+', '=', '$', '@', '!', "'", '*', ':', '/', '?', '#']);

export function githubHeadingSlug(heading: string): string {
  const collapsed = githubSlug(heading).replace(/-+/g, '-').replace(/^-+|-+$/g, '');
  return collapsed || 'section';
}

export function dedupeSlug(base: string, seen: Map<string, number>): string {
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

export function encodeObsidianHeading(heading: string): string {
  let encoded = '';
  for (const char of heading) {
    if (char === '%') {
      encoded += '%25';
      continue;
    }
    if (OBSIDIAN_RAW.has(char)) {
      encoded += char;
      continue;
    }
    if (/^[A-Za-z0-9\-_.!~*']$/.test(char)) {
      encoded += char;
      continue;
    }
    if (char === ' ') {
      encoded += '%20';
      continue;
    }
    const bytes = new TextEncoder().encode(char);
    for (const byte of bytes) {
      encoded += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return encoded;
}

export function sectionTarget(heading: string, style: 'github' | 'obsidian', seen?: Map<string, number>): string {
  if (style === 'obsidian') return `#${encodeObsidianHeading(heading)}`;
  const base = githubHeadingSlug(heading);
  return `#${seen ? dedupeSlug(base, seen) : base}`;
}

export function sectionLink(target: string): string {
  const inner = target.replaceAll('<', '%3C').replaceAll('>', '%3E').replace(/[\r\n]/g, '');
  return `[section](<${inner}>)`;
}
