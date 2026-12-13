function partMap(date: Date, timeZone: string | undefined, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const format = new Intl.DateTimeFormat('en-US', { ...options, timeZone });
  const out: Record<string, string> = {};
  for (const part of format.formatToParts(date)) {
    if (part.type !== 'literal') out[part.type] = part.value;
  }
  return out;
}

export function formatHeadingDate(date: Date, timeZone?: string): string {
  const parts = partMap(date, timeZone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatSaved(date: Date, timeZone?: string): string {
  const parts = partMap(date, timeZone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  });
  const hour = (parts.hour ?? '00').padStart(2, '0');
  const minute = (parts.minute ?? '00').padStart(2, '0');
  const zone = parts.timeZoneName ?? '';
  return `${parts.year}-${parts.month}-${parts.day} ${hour}:${minute}${zone ? ` ${zone}` : ''}`;
}
