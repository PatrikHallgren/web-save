import { createQueue } from './queue';

const enqueue = createQueue();

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && (error as { name: string }).name === 'NotFoundError';
}

async function readTextFile(dir: FileSystemDirectoryHandle, filename: string): Promise<string> {
  try {
    const handle = await dir.getFileHandle(filename);
    const file = await handle.getFile();
    return file.text();
  } catch (error) {
    if (isNotFound(error)) return '';
    throw error;
  }
}

async function writeTextFile(dir: FileSystemDirectoryHandle, filename: string, contents: string): Promise<void> {
  const handle = await dir.getFileHandle(filename, { create: true });
  const writable = await handle.createWritable({ keepExistingData: false });
  try {
    await writable.write(contents);
    await writable.close();
  } catch (error) {
    try {
      await writable.abort();
    } catch {
      // The original file is kept when abort succeeds; ignore a second failure.
    }
    throw error;
  }
}

export function saveMarkdown(
  dir: FileSystemDirectoryHandle,
  filename: string,
  produce: (existing: string) => string,
): Promise<void> {
  return enqueue(async () => {
    const existing = await readTextFile(dir, filename);
    const next = produce(existing);
    await writeTextFile(dir, filename, next);
  });
}
