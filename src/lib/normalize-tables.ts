const TABLE_DISPLAYS = new Set([
  'table',
  'inline-table',
  'table-row',
  'table-cell',
  'table-header-group',
  'table-row-group',
  'table-footer-group',
  'table-caption',
]);

export const TABLE_DISPLAY_MARK = 'data-ws-table-display';

function elementChildren(node: Element): Element[] {
  const children = node.children;
  if (children && typeof children.length === 'number') return Array.from(children);
  return [...node.childNodes].filter((child): child is Element => child.nodeType === 1);
}

function roleOf(element: Element): string {
  return (element.getAttribute('role') ?? '').toLowerCase();
}

function displayOf(element: Element): string {
  const marked = (element.getAttribute(TABLE_DISPLAY_MARK) ?? '').toLowerCase();
  if (marked) return marked === 'inline-table' ? 'table' : marked;
  const inline = (element.getAttribute('style') ?? '').match(/display\s*:\s*([a-z-]+)/i)?.[1]?.toLowerCase() ?? '';
  return inline === 'inline-table' ? 'table' : inline;
}

function isRow(element: Element): boolean {
  return element.tagName === 'TR' || roleOf(element) === 'row' || displayOf(element) === 'table-row';
}

function isCell(element: Element): boolean {
  const role = roleOf(element);
  return (
    element.tagName === 'TD' ||
    element.tagName === 'TH' ||
    role === 'cell' ||
    role === 'gridcell' ||
    role === 'columnheader' ||
    role === 'rowheader' ||
    displayOf(element) === 'table-cell'
  );
}

function isRowGroup(element: Element): boolean {
  const role = roleOf(element);
  const display = displayOf(element);
  return (
    role === 'rowgroup' ||
    display === 'table-row-group' ||
    display === 'table-header-group' ||
    display === 'table-footer-group' ||
    element.tagName === 'THEAD' ||
    element.tagName === 'TBODY' ||
    element.tagName === 'TFOOT'
  );
}

function isTableRoot(element: Element): boolean {
  const role = roleOf(element);
  return element.tagName !== 'TABLE' && (role === 'table' || role === 'grid' || displayOf(element) === 'table');
}

export function markTableDisplays(root: ParentNode, styleOf: (element: Element) => { display: string } | null): Element[] {
  const marked: Element[] = [];
  root.querySelectorAll('*').forEach((element) => {
    const tag = element.tagName;
    if (tag === 'TABLE' || tag === 'THEAD' || tag === 'TBODY' || tag === 'TFOOT' || tag === 'TR' || tag === 'TD' || tag === 'TH' || tag === 'CAPTION') {
      return;
    }
    const display = (styleOf(element)?.display ?? '').toLowerCase();
    const normalized = display === 'inline-table' ? 'table' : display;
    if (!TABLE_DISPLAYS.has(normalized)) return;
    element.setAttribute(TABLE_DISPLAY_MARK, normalized);
    marked.push(element);
  });
  return marked;
}

export function clearTableDisplayMarks(elements: Element[]): void {
  for (const element of elements) element.removeAttribute(TABLE_DISPLAY_MARK);
}

function collectRows(root: Element): Element[] {
  const rows: Element[] = [];
  const visit = (node: Element) => {
    for (const child of elementChildren(node)) {
      if (isRow(child)) rows.push(child);
      else if (isRowGroup(child) || (!isCell(child) && !isTableRoot(child))) visit(child);
    }
  };
  visit(root);
  return rows;
}

function cellsOf(row: Element): Element[] {
  const direct = elementChildren(row);
  const explicit = direct.filter(isCell);
  if (explicit.length > 0) return explicit;
  if (!isRow(row)) return [];
  return direct.filter((child) => child.tagName !== 'SCRIPT' && child.tagName !== 'STYLE');
}

function buildSemanticTable(source: Element): HTMLTableElement | null {
  const doc = source.ownerDocument;
  if (!doc) return null;
  const matrix = collectRows(source).map(cellsOf).filter((row) => row.length > 0);
  const width = matrix.reduce((max, row) => Math.max(max, row.length), 0);
  if (matrix.length === 0 || width < 2) return null;
  const table = doc.createElement('table');
  const thead = doc.createElement('thead');
  const tbody = doc.createElement('tbody');
  matrix.forEach((cells, rowIndex) => {
    const tr = doc.createElement('tr');
    for (let column = 0; column < width; column += 1) {
      const sourceCell = cells[column];
      const cell = doc.createElement(rowIndex === 0 ? 'th' : 'td');
      if (sourceCell) cell.innerHTML = (sourceCell as HTMLElement).innerHTML || sourceCell.textContent || '';
      tr.appendChild(cell);
    }
    (rowIndex === 0 ? thead : tbody).appendChild(tr);
  });
  table.append(thead, tbody);
  return table;
}

function replaceElement(target: Element, next: Element): void {
  if (typeof target.replaceWith === 'function') target.replaceWith(next);
  else target.parentNode?.replaceChild(next, target);
}

function ensureHeaderRow(table: Element): void {
  const doc = table.ownerDocument;
  if (!doc) return;
  const thead = elementChildren(table).find((child) => child.tagName === 'THEAD');
  if (thead) {
    elementChildren(thead).forEach((row) => {
      if (row.tagName !== 'TR') return;
      elementChildren(row).forEach((cell) => {
        if (cell.tagName !== 'TD') return;
        const header = doc.createElement('th');
        header.innerHTML = (cell as HTMLElement).innerHTML;
        replaceElement(cell, header);
      });
    });
    return;
  }
  const rows = collectRows(table).filter((row) => row.tagName === 'TR');
  const width = rows.reduce((max, row) => Math.max(max, cellsOf(row).length), 0);
  if (rows.length < 2 || width < 2) return;
  const headerRow = rows[0];
  if (!headerRow) return;
  elementChildren(headerRow).forEach((cell) => {
    if (cell.tagName !== 'TD') return;
    const header = doc.createElement('th');
    header.innerHTML = (cell as HTMLElement).innerHTML;
    replaceElement(cell, header);
  });
  const newHead = doc.createElement('thead');
  newHead.appendChild(headerRow);
  table.insertBefore(newHead, table.firstChild);
}

export function normalizeDataTables(root: ParentNode): void {
  const candidates = Array.from(root.querySelectorAll('[role="table"], [role="grid"], [data-ws-table-display="table"]')).reverse();
  for (const candidate of candidates) {
    if (candidate.nodeType !== 1 || candidate.tagName === 'TABLE' || candidate.closest('table')) continue;
    const table = buildSemanticTable(candidate);
    if (table) replaceElement(candidate, table);
  }
  Array.from(root.querySelectorAll('table')).forEach((table) => ensureHeaderRow(table));
  root.querySelectorAll(`[${TABLE_DISPLAY_MARK}]`).forEach((element) => element.removeAttribute(TABLE_DISPLAY_MARK));
}
