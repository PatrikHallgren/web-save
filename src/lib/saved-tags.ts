import { parseEntries } from './markdown-file';
import { normalizeTagList } from './tags';

export function collectTagsFromMarkdown(markdown: string): string[] {
  const fromEntries = parseEntries(markdown).flatMap((entry) => entry.tags);
  const fromHeadings = [...markdown.matchAll(/^#### #([^\s#]+)\s*$/gm)].map((match) => match[1] ?? '');
  const fromLines = markdown
    .split('\n')
    .filter((line) => /^(?:\s*#[^\s#]+)+\s*$/.test(line))
    .flatMap((line) => [...line.matchAll(/#([^\s#]+)/g)].map((match) => match[1] ?? ''));
  return normalizeTagList([...fromEntries, ...fromHeadings, ...fromLines]);
}

export function mergeAvailableTags(stored: string[], fromFiles: string[]): string[] {
  return normalizeTagList([...stored, ...fromFiles]);
}

function isWebSaveMarkdown(name: string, text: string): boolean {
  if (!name.toLowerCase().endsWith('.md')) return false;
  return text.includes('WEB-SAVE-ENTRY') || text.includes('WEB-SAVE-INDEX');
}

function directoryEntries(dir: FileSystemDirectoryHandle): AsyncIterable<[string, FileSystemHandle]> {
  const candidate = dir as FileSystemDirectoryHandle & {
    entries?: () => AsyncIterable<[string, FileSystemHandle]>;
  };
  if (typeof candidate.entries === 'function') return candidate.entries();
  return { async *[Symbol.asyncIterator]() {} };
}

export async function readSavedTags(dir: FileSystemDirectoryHandle): Promise<string[]> {
  const found: string[] = [];
  for await (const [name, handle] of directoryEntries(dir)) {
    if (handle.kind !== 'file' || !name.toLowerCase().endsWith('.md')) continue;
    try {
      const file = await (handle as FileSystemFileHandle).getFile();
      const text = await file.text();
      if (!isWebSaveMarkdown(name, text)) continue;
      found.push(...collectTagsFromMarkdown(text));
    } catch {
      // Skip files the browser will not read.
    }
  }
  return normalizeTagList(found);
}
