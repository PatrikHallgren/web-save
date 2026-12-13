interface FileSystemHandle {
  queryPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>;
  requestPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>;
}

interface Window {
  showDirectoryPicker(options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: FileSystemHandle | string;
  }): Promise<FileSystemDirectoryHandle>;
}

declare module 'turndown-plugin-gfm' {
  import type TurndownService from 'turndown';

  export const gfm: TurndownService.Plugin;
}

declare module '@mozilla/readability' {
  export interface ReadabilityArticle {
    title: string | null;
    content: string | null;
    textContent: string | null;
    length: number | null;
    excerpt: string | null;
    byline: string | null;
    dir: string | null;
    siteName: string | null;
    lang: string | null;
    publishedTime: string | null;
  }

  export class Readability {
    constructor(doc: Document, options?: { charThreshold?: number; keepClasses?: boolean });
    parse(): ReadabilityArticle | null;
  }
}
