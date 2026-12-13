export function cleanTitle(title: string): string {
  let text = title.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  text = text.replace(/^#+\s*/, '');
  text = text.replace(/#/g, '');
  text = text.replace(/[<>]/g, '');
  text = text.replace(/\s+/g, ' ').trim();
  const chars = [...text];
  if (chars.length > 180) text = chars.slice(0, 180).join('').trim();
  return text || 'Untitled';
}

export function disambiguateHeading(title: string, date: string, existingHeadings: string[]): string {
  const base = `${title} (${date})`;
  if (!existingHeadings.includes(base)) return base;
  let n = 2;
  while (existingHeadings.includes(`${title} (${date}, ${n})`)) n += 1;
  return `${title} (${date}, ${n})`;
}
