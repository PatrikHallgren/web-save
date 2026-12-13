import { normalizeTag } from './tags';

const INVALID_CHARS = /[<>:"/\\|?*\u0000-\u001F\u202A-\u202E\u2066-\u2069]/g;
const RESERVED_DEVICE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const MAX_STEM_BYTES = 200;

export function truncateUtf8(value: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  if (encoder.encode(value).length <= maxBytes) return value;
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let out = '';
  let used = 0;
  for (const { segment } of segmenter.segment(value)) {
    const size = encoder.encode(segment).length;
    if (used + size > maxBytes) break;
    out += segment;
    used += size;
  }
  return out;
}

export function stemToFilename(stem: string): string {
  let name = stem.normalize('NFC').replace(INVALID_CHARS, '');
  name = name.replace(/[. ]+$/g, '').replace(/^[. ]+/g, '').trim();
  if (!name) name = 'untitled';
  name = truncateUtf8(name, MAX_STEM_BYTES);
  name = name.replace(/[. ]+$/g, '').trim();
  if (!name) name = 'untitled';
  const device = name.split('.')[0] ?? name;
  if (RESERVED_DEVICE.test(device)) {
    name = truncateUtf8(`_${name}`, MAX_STEM_BYTES);
  }
  return `${name}.md`;
}

export function sanitizeTagFilename(tag: string): string {
  return stemToFilename(normalizeTag(tag) ?? 'untitled');
}

export function sanitizeDefaultFilename(filename: string): string {
  const base = filename.trim().replace(/\\/g, '/').split('/').filter(Boolean).pop() ?? '';
  let stem = base.trim();
  if (stem.toLowerCase().endsWith('.markdown')) stem = stem.slice(0, -9);
  else if (stem.toLowerCase().endsWith('.md')) stem = stem.slice(0, -3);
  stem = stem.trim();
  if (!stem) stem = 'web-saves';
  return stemToFilename(stem);
}
