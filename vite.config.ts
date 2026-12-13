import { defineConfig, type Plugin } from 'vitest/config';
import { resolve } from 'node:path';

function extensionHtml(): Plugin {
  return {
    name: 'extension-html',
    transformIndexHtml(html) {
      return html.replace(/ crossorigin/g, '').replace(/\s*<link rel="modulepreload"[^>]*>/g, '');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [extensionHtml()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'chrome114',
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup.html'),
        options: resolve(__dirname, 'options.html'),
      },
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
