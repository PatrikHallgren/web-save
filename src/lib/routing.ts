import { sanitizeDefaultFilename, sanitizeTagFilename } from './filename';
import { normalizeTagList } from './tags';
import type { TaggingMode } from './types';

export interface RouteInput {
  taggingMode: TaggingMode;
  defaultFilename: string;
  tags: string[];
}

export interface RouteResult {
  filename: string;
  routeTag: string | null;
}

export function resolveTargetFilename(input: RouteInput): RouteResult {
  const tags = normalizeTagList(input.tags);
  const fallback = sanitizeDefaultFilename(input.defaultFilename);
  if (input.taggingMode === 'per-tag' && tags[0]) {
    return { filename: sanitizeTagFilename(tags[0]), routeTag: tags[0] };
  }
  return { filename: fallback, routeTag: null };
}
