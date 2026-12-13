import { describe, expect, it } from 'vitest';
import { createQueue } from '../src/lib/queue';
import { saveMarkdown } from '../src/lib/save-file';

describe('serialized markdown writes', () => {
  it('runs queued tasks one at a time', async () => {
    const enqueue = createQueue();
    let active = 0;
    let maxActive = 0;
    const task = () =>
      enqueue(async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await new Promise((resolve) => setTimeout(resolve, 20));
        active -= 1;
      });
    await Promise.all([task(), task(), task()]);
    expect(maxActive).toBe(1);
  });

  it('applies overlapping saves without dropping either write', async () => {
    const files = new Map<string, string>();
    const dir = {
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (!files.has(name) && !options?.create) {
          const error = new Error('missing');
          error.name = 'NotFoundError';
          throw error;
        }
        if (!files.has(name)) files.set(name, '');
        return {
          async getFile() {
            return { text: async () => files.get(name) ?? '' };
          },
          async createWritable() {
            let next = '';
            return {
              async write(data: string) {
                next = data;
              },
              async close() {
                files.set(name, next);
              },
              async abort() {
                next = files.get(name) ?? '';
              },
            };
          },
        };
      },
    } as unknown as FileSystemDirectoryHandle;

    await Promise.all([
      saveMarkdown(dir, 'log.md', (existing) => `${existing}A`),
      saveMarkdown(dir, 'log.md', (existing) => `${existing}B`),
    ]);

    const text = files.get('log.md') ?? '';
    expect(text === 'AB' || text === 'BA').toBe(true);
  });
});
