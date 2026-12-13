const INDEX_START_RE = /<!--\s*WEB-SAVE-INDEX-START\s*-->/g;
const INDEX_END_RE = /<!--\s*WEB-SAVE-INDEX-END\s*-->/g;
const ENTRY_RE = /<!--\s*WEB-SAVE-ENTRY:/g;

export const INDEX_START = '<!-- WEB-SAVE-INDEX-START -->';
export const INDEX_END = '<!-- WEB-SAVE-INDEX-END -->';

export function neutralizeIndexMarkers(text: string): string {
  return text
    .replace(INDEX_START_RE, '<!-\u200b- WEB-SAVE-INDEX-START -->')
    .replace(INDEX_END_RE, '<!-\u200b- WEB-SAVE-INDEX-END -->');
}

export function neutralizeScrapedMarkers(text: string): string {
  return neutralizeIndexMarkers(text).replace(ENTRY_RE, '<!-\u200b- WEB-SAVE-ENTRY:');
}
