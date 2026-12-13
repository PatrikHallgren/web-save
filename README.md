# Web Save

Web Save is a Manifest V3 Chrome extension. It extracts readable text from the active tab and appends it to a Markdown file in a folder you choose.

## Build

```bash
npm install
npm test
npm run build
```

`npm run build` writes an unpacked extension to `dist/`.

## Load the extension

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked**.
4. Select the `dist/` folder.

The extension asks only for `activeTab`, `scripting`, and `storage`.

## Choose a folder

Open the extension, then **Settings**, and choose a save folder. You can also choose the folder from the popup the first time you save.

Chrome does not allow the File System Access API to write directly to **Desktop**, **Documents**, or **Downloads**. Create a subfolder, such as `Downloads/Web Saves`, and choose that. The folder handle is stored in IndexedDB. After a browser restart, use **Allow access** (a click is required) so Chrome can grant read/write permission again.

File reads and writes happen in the popup or Settings page, one save at a time, so two quick saves cannot overwrite each other.

## Tagging

- **Single file** (default): every page is appended to the default file, `web-saves.md`, unless you change that name in Settings. Tags are written on the entry and grouped in the index.
- **Separate file per tag**: the first tag selects `<tag>.md` in the chosen folder. Further tags stay on the entry. Pages with no tags use the default file. Each file keeps its own index.

The popup suggests tags you have used before.

## What gets saved

Each entry has a `##` heading such as `## Page Title (2026-12-12)`. Saving the same title again on the same day produces `## Page Title (2026-12-12, 2)`. The entry also stores a hidden `<!-- WEB-SAVE-ENTRY: ... -->` comment, the source link, the saved time, tags, an optional note, and the extracted article. A horizontal rule separates each saved page.

If text is selected on the page, the popup defaults to that selection and can switch to the full page. Article text comes from Readability after hidden elements are removed. On app-style pages such as a GitHub pull request, a short or unrelated Readability result is replaced with the visible main content, without the nav, sidebar, or comment editor. Data tables become GitHub-flavored Markdown tables, including tables that have no `<thead>` and GitBook-style `div` tables. Headings inside the extracted page are demoted so the entry title stays the only `##` heading. Stray `#word` tokens in the extract are escaped so they are not treated as tags. Pictures are saved as ordinary links, not embedded images.

## Index

Every save rebuilds the index between `<!-- WEB-SAVE-INDEX-START -->` and `<!-- WEB-SAVE-INDEX-END -->`. The index lists each page’s name, original URL, in-file section link, tags, and saved date, plus a **By tag** section. Every tag entry has the same kind of section link as the main index. Horizontal rules separate the main index, the tag groups, and the saved pages. Text you put above or below the index markers is left in place. Marker text that arrived inside a scraped page is neutralized so it cannot break the index.

**Section link style**

- **GitHub / VS Code** (default): `#page-title-2026-12-12`. Punctuation is removed the way GitHub does, and repeated hyphens are collapsed so a title such as `A | B` still lands on the heading.
- **Obsidian**: each saved heading gets a hidden block id such as `^ws-1a2b3c4d`. The index links to that id with `[[#^ws-1a2b3c4d|section]]`, so characters like `#`, commas, and pipes in the page title do not break the jump. Older saves pick up a block id the next time the index is rebuilt.

## Develop

- `npm test` runs the unit tests (index rebuilds, heading disambiguation, anchors, filenames, `#word` escaping, and tag routing).
- `npm run build` refreshes the icons, bundles the popup and Settings page, and bundles the page extractor.
- Extraction libraries are bundled locally. The extension does not load remote code.
