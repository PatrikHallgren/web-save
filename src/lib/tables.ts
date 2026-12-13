import TurndownService from 'turndown';

function elementChildren(node: Element): Element[] {
  const children = node.children;
  if (children && typeof children.length === 'number') return Array.from(children);
  return [...node.childNodes].filter((child): child is Element => child.nodeType === 1);
}

function directRows(table: Element): HTMLTableRowElement[] {
  const rows: HTMLTableRowElement[] = [];
  for (const child of elementChildren(table)) {
    const tag = child.tagName;
    if (tag === 'TR') {
      rows.push(child as HTMLTableRowElement);
      continue;
    }
    if (tag === 'THEAD' || tag === 'TBODY' || tag === 'TFOOT') {
      for (const row of elementChildren(child)) {
        if (row.tagName === 'TR') rows.push(row as HTMLTableRowElement);
      }
    }
  }
  return rows;
}

function expandCells(row: HTMLTableRowElement): Array<Element | null> {
  const cells: Array<Element | null> = [];
  for (const child of elementChildren(row)) {
    if (child.tagName !== 'TD' && child.tagName !== 'TH') continue;
    const span = Math.min(20, Math.max(1, Number(child.getAttribute('colspan')) || 1));
    cells.push(child);
    for (let extra = 1; extra < span; extra += 1) cells.push(null);
  }
  return cells;
}

function sanitizeCell(markdown: string): string {
  return markdown
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]*\n+[ \t]*/g, '<br>')
    .replace(/(?:<br>)+/g, '<br>')
    .replace(/^(?:<br>)+|(?:<br>)+$/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\\?\|/g, '\\|')
    .trim();
}

function cellMarkdown(cell: Element | null, service: TurndownService): string {
  if (!cell) return '';
  const clone = cell.cloneNode(true) as HTMLElement;
  for (const nested of Array.from(clone.querySelectorAll('table'))) {
    const rendered = renderMarkdownTable(nested, service).replace(/\n+/g, ' ').trim();
    const text = clone.ownerDocument.createTextNode(rendered);
    if (typeof nested.replaceWith === 'function') nested.replaceWith(text);
    else nested.parentNode?.replaceChild(text, nested);
  }
  return sanitizeCell(service.turndown(clone.innerHTML));
}

function captionOf(table: Element, service: TurndownService): string {
  const caption = elementChildren(table).find((child) => child.tagName === 'CAPTION');
  if (!caption) return '';
  return sanitizeCell(service.turndown((caption as HTMLElement).innerHTML)).replace(/<br>/g, ' ');
}

export function renderMarkdownTable(table: Element, service: TurndownService): string {
  const rows = directRows(table).map((row) => expandCells(row).map((cell) => cellMarkdown(cell, service)));
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (rows.length === 0 || width === 0) return '';
  const caption = captionOf(table, service);
  if (width < 2) {
    const blocks = rows.map((row) => row[0] ?? '').filter((cell) => cell.length > 0);
    const body = blocks.join('\n\n');
    return caption && body ? `${caption}\n\n${body}` : caption || body;
  }
  const padded = rows.map((row) => {
    const copy = row.slice();
    while (copy.length < width) copy.push('');
    return copy;
  });
  const line = (row: string[]) => `| ${row.join(' | ')} |`;
  const rule = `| ${padded[0].map(() => '---').join(' | ')} |`;
  const markdown = [line(padded[0]), rule, ...padded.slice(1).map(line)].join('\n');
  return caption ? `${caption}\n\n${markdown}` : markdown;
}

export function installTableRules(service: TurndownService): void {
  service.addRule('webSaveTable', {
    filter: (node) => node.nodeName === 'TABLE',
    replacement: (_content, node) => {
      const markdown = renderMarkdownTable(node as unknown as Element, service);
      return markdown ? `\n\n${markdown}\n\n` : '';
    },
  });
}
