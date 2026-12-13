import GithubSlugger from 'github-slugger';
import { formatHeadingDate, formatSaved } from './dates';
import { listAtxHeadings } from './headings';
import { markdownDestination, markdownLabel } from './markdown-link';
import { INDEX_END, INDEX_START, neutralizeIndexMarkers, neutralizeScrapedMarkers } from './markers';
import { normalizeTagList } from './tags';
import { cleanTitle, disambiguateHeading } from './title';
import type { AppendSaveInput, EntryMeta, LinkStyle } from './types';

interface Slugger {
  slug(value: string): string;
}

function normalizeNewlines(markdown: string): string {
  return markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function createSlugger(): Slugger {
  return new GithubSlugger();
}

export function encodeEntryMeta(meta: EntryMeta): string {
  return JSON.stringify(meta).replace(/--/g, '-\\u002d');
}

export function parseEntries(markdown: string): EntryMeta[] {
  const entries: EntryMeta[] = [];
  const pattern = /<!--\s*WEB-SAVE-ENTRY:\s*([\s\S]*?)\s*-->/g;
  for (const match of markdown.matchAll(pattern)) {
    const meta = decodeEntryMeta(match[1] ?? '');
    if (meta) entries.push(meta);
  }
  return entries;
}

function decodeEntryMeta(raw: string): EntryMeta | null {
  try {
    const value = JSON.parse(raw) as Partial<EntryMeta>;
    if (!value || typeof value.heading !== 'string' || typeof value.url !== 'string') return null;
    const tags = Array.isArray(value.tags) ? value.tags.filter((tag): tag is string => typeof tag === 'string') : [];
    return {
      title: typeof value.title === 'string' ? value.title : value.heading,
      url: value.url,
      savedAt: typeof value.savedAt === 'string' ? value.savedAt : '',
      tags,
      heading: value.heading,
    };
  } catch {
    return null;
  }
}

function splitAndClean(markdown: string): { before: string; after: string } {
  const start = markdown.indexOf(INDEX_START);
  const end = start === -1 ? -1 : markdown.indexOf(INDEX_END, start + INDEX_START.length);
  if (start === -1 || end === -1) {
    return { before: '', after: neutralizeIndexMarkers(markdown).trim() };
  }
  return {
    before: neutralizeIndexMarkers(markdown.slice(0, start)).trim(),
    after: neutralizeIndexMarkers(markdown.slice(end + INDEX_END.length)).trim(),
  };
}

function entryHeadingIndexes(markdown: string): Set<number> {
  const indexes = new Set<number>();
  const pattern = /^## [^\n]+\n+<!--\s*WEB-SAVE-ENTRY:/gm;
  for (const match of markdown.matchAll(pattern)) {
    if (match.index !== undefined) indexes.add(match.index);
  }
  return indexes;
}

function sortedTags(entries: EntryMeta[]): string[] {
  const tags = new Set<string>();
  for (const entry of entries) {
    for (const tag of entry.tags) tags.add(tag);
  }
  return [...tags].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

function indexHeadingTexts(entries: EntryMeta[]): string[] {
  return ['Index', 'By tag', ...sortedTags(entries).map((tag) => `#${tag}`)];
}

function savedDate(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return formatHeadingDate(date, timeZone);
}

export function sectionHrefs(
  entries: EntryMeta[],
  linkStyle: LinkStyle,
  before: string,
  after: string,
): string[] {
  if (linkStyle === 'obsidian') {
    return entries.map((entry) => `#${encodeURIComponent(entry.heading)}`);
  }

  const slugger = createSlugger();
  const hrefs: string[] = [];
  const assign = (markdown: string) => {
    const entryAt = entryHeadingIndexes(markdown);
    for (const heading of listAtxHeadings(markdown)) {
      const slug = slugger.slug(heading.text);
      if (entryAt.has(heading.index)) hrefs.push(`#${slug}`);
    }
  };

  assign(before);
  for (const text of indexHeadingTexts(entries)) slugger.slug(text);
  assign(after);

  while (hrefs.length < entries.length) {
    hrefs.push(`#${slugger.slug(entries[hrefs.length]?.heading ?? 'untitled')}`);
  }
  return hrefs.slice(0, entries.length);
}

function renderIndex(
  entries: EntryMeta[],
  linkStyle: LinkStyle,
  before: string,
  after: string,
  timeZone?: string,
): string {
  const hrefs = sectionHrefs(entries, linkStyle, before, after);
  const lines: string[] = ['# Index', ''];

  if (entries.length === 0) {
    lines.push('_No saved pages yet._', '');
  } else {
    entries.forEach((entry, index) => {
      const tags = entry.tags.length ? ` — ${entry.tags.map((tag) => `#${tag}`).join(' ')}` : '';
      const date = savedDate(entry.savedAt, timeZone);
      const section = hrefs[index] ?? '#';
      lines.push(
        `- [${markdownLabel(entry.heading)}](${markdownDestination(entry.url)}) — [section](${section})${tags} — ${date}`,
      );
    });
    lines.push('');
  }

  lines.push('### By tag', '');
  const tags = sortedTags(entries);
  if (tags.length === 0) {
    lines.push('_No tags yet._');
  } else {
    for (const tag of tags) {
      lines.push(`#### #${tag}`, '');
      entries.forEach((entry, index) => {
        if (!entry.tags.includes(tag)) return;
        const section = hrefs[index] ?? '#';
        lines.push(`- [${markdownLabel(entry.heading)}](${section}) — ${savedDate(entry.savedAt, timeZone)}`);
      });
      lines.push('');
    }
  }

  return `${INDEX_START}\n${lines.join('\n').trim()}\n${INDEX_END}`;
}

function renderEntry(meta: EntryMeta, note: string | undefined, body: string, timeZone?: string): string {
  const savedAt = new Date(meta.savedAt);
  const savedLine = Number.isNaN(savedAt.getTime()) ? meta.savedAt : formatSaved(savedAt, timeZone);
  const lines = [
    `## ${meta.heading}`,
    '',
    `<!-- WEB-SAVE-ENTRY: ${encodeEntryMeta(meta)} -->`,
    '',
    `Source: [${markdownLabel(meta.url)}](${markdownDestination(meta.url)})`,
    '',
    `Saved: ${savedLine}`,
    '',
  ];
  if (meta.tags.length) {
    lines.push(meta.tags.map((tag) => `#${tag}`).join(' '), '');
  }
  if (note?.trim()) lines.push(note.trim(), '');
  if (body.trim()) lines.push(body.trim(), '');
  return lines.join('\n').trim();
}

function assembleDocument(before: string, indexBlock: string, after: string): string {
  const parts: string[] = [];
  if (before.trim()) parts.push(before.trim());
  parts.push(indexBlock.trim());
  if (after.trim()) parts.push(after.trim());
  return `${parts.join('\n\n')}\n`;
}

export function rebuildIndex(existing: string, linkStyle: LinkStyle, timeZone?: string): string {
  const { before, after } = splitAndClean(normalizeNewlines(existing));
  const entries = parseEntries(`${before}\n${after}`);
  return assembleDocument(before, renderIndex(entries, linkStyle, before, after, timeZone), after);
}

export function appendSave(existing: string, input: AppendSaveInput): string {
  const { before, after } = splitAndClean(normalizeNewlines(existing));
  const existingEntries = parseEntries(`${before}\n${after}`);
  const title = cleanTitle(input.title);
  const heading = disambiguateHeading(
    title,
    formatHeadingDate(input.savedAt, input.timeZone),
    existingEntries.map((entry) => entry.heading),
  );
  const meta: EntryMeta = {
    title,
    url: input.url.trim(),
    savedAt: input.savedAt.toISOString(),
    tags: normalizeTagList(input.tags),
    heading,
  };
  const entry = renderEntry(
    meta,
    input.note ? neutralizeScrapedMarkers(input.note) : undefined,
    neutralizeScrapedMarkers(input.body),
    input.timeZone,
  );
  const newAfter = after ? `${after}\n\n${entry}` : entry;
  const entries = parseEntries(`${before}\n${newAfter}`);
  const index = renderIndex(entries, input.linkStyle, before, newAfter, input.timeZone);
  return assembleDocument(before, index, newAfter);
}
