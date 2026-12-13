export type LinkStyle = 'github' | 'obsidian';

export type TaggingMode = 'single' | 'per-tag';

export interface Settings {
  filename: string;
  linkStyle: LinkStyle;
  taggingMode: TaggingMode;
  knownTags: string[];
}

export interface EntryMeta {
  title: string;
  url: string;
  savedAt: string;
  tags: string[];
  heading: string;
}

export interface ExtractedPage {
  title: string;
  url: string;
  pageMarkdown: string;
  selectionMarkdown: string;
  hasSelection: boolean;
}

export interface AppendSaveInput {
  title: string;
  url: string;
  savedAt: Date;
  tags: string[];
  note?: string;
  body: string;
  linkStyle: LinkStyle;
  timeZone?: string;
}
