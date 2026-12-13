export function markdownLabel(text: string): string {
  return text.replace(/([\\[\]])/g, '\\$1');
}

export function markdownDestination(url: string): string {
  const inner = url.replaceAll('<', '%3C').replaceAll('>', '%3E').replace(/[\r\n]/g, '');
  return `<${inner}>`;
}
