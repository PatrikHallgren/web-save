import { escapeHashWords } from './escape-hash';
import { demoteMarkdownHeadings } from './headings';
import { linkifyImages } from './images';
import { neutralizeScrapedMarkers } from './markers';

export function prepareExtractedMarkdown(markdown: string): string {
  return neutralizeScrapedMarkers(linkifyImages(escapeHashWords(demoteMarkdownHeadings(markdown)))).trim();
}
