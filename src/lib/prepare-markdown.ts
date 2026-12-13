import { escapeHashWords } from './escape-hash';
import { demoteMarkdownHeadings } from './headings';
import { neutralizeScrapedMarkers } from './markers';

export function prepareExtractedMarkdown(markdown: string): string {
  return neutralizeScrapedMarkers(escapeHashWords(demoteMarkdownHeadings(markdown))).trim();
}
