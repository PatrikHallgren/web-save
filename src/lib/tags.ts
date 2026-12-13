const TAG_INVALID = /[<>:"/\\|?*#\[\]()`{}\u0000-\u001F]/g;

export function normalizeTag(raw: string): string | null {
  let tag = raw.trim().replace(/^#+/, '');
  tag = tag.replace(/\s+/g, '-').normalize('NFC');
  tag = tag.replace(TAG_INVALID, '');
  tag = tag.replace(/^[-.]+|[-.]+$/g, '');
  tag = tag.replace(/-+/g, '-');
  if (!tag) return null;
  const chars = [...tag];
  if (chars.length > 60) {
    tag = chars.slice(0, 60).join('').replace(/[-.]+$/g, '');
  }
  return tag || null;
}

export function normalizeTagList(tags: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of tags) {
    const tag = normalizeTag(raw);
    if (!tag) continue;
    const key = tag.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}
