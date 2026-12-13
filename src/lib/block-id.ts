import type { EntryMeta } from './types';

const BLOCK_SUFFIX = / \^ws-[a-zA-Z0-9-]+$/;

export function stripBlockId(heading: string): string {
  return heading.replace(BLOCK_SUFFIX, '');
}

export function blockIdFor(entry: Pick<EntryMeta, 'savedAt' | 'url' | 'heading'>): string {
  const basis = `${entry.savedAt}\n${entry.url}\n${stripBlockId(entry.heading)}`;
  let hash = 0x811c9dc5;
  for (let index = 0; index < basis.length; index += 1) {
    hash ^= basis.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `ws-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function assignBlockIds(entries: Pick<EntryMeta, 'savedAt' | 'url' | 'heading'>[]): string[] {
  const seen = new Map<string, number>();
  return entries.map((entry) => {
    const base = blockIdFor(entry);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  });
}

export function obsidianBlockLink(blockId: string): string {
  return `[[#^${blockId}|section]]`;
}

export function headingWithBlockId(heading: string, blockId: string | undefined, enabled: boolean): string {
  const bare = stripBlockId(heading);
  if (!enabled || !blockId) return bare;
  return `${bare} ^${blockId}`;
}
