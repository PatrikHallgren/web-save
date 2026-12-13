import { sanitizeDefaultFilename } from './filename';
import { normalizeTagList } from './tags';
import type { Settings } from './types';

const KEY = 'settings';

export const DEFAULT_SETTINGS: Settings = {
  filename: 'web-saves.md',
  linkStyle: 'github',
  taggingMode: 'single',
  knownTags: [],
};

export function normalizeSettings(stored: Partial<Settings> | undefined): Settings {
  const filename =
    typeof stored?.filename === 'string' && stored.filename.trim()
      ? sanitizeDefaultFilename(stored.filename)
      : DEFAULT_SETTINGS.filename;
  const knownTags = Array.isArray(stored?.knownTags)
    ? normalizeTagList(stored.knownTags.filter((tag): tag is string => typeof tag === 'string'))
    : [];
  return {
    filename,
    linkStyle: stored?.linkStyle === 'obsidian' ? 'obsidian' : 'github',
    taggingMode: stored?.taggingMode === 'per-tag' ? 'per-tag' : 'single',
    knownTags,
  };
}

export async function loadSettings(): Promise<Settings> {
  const data = await chrome.storage.local.get(KEY);
  return normalizeSettings(data[KEY] as Partial<Settings> | undefined);
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const next = normalizeSettings(settings);
  await chrome.storage.local.set({ [KEY]: next });
  return next;
}

export async function rememberTags(tags: string[]): Promise<Settings> {
  const current = await loadSettings();
  return saveSettings({ ...current, knownTags: normalizeTagList([...current.knownTags, ...tags]) });
}
