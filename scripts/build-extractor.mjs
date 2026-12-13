import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['src/content/extract.ts'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome114',
  outfile: 'dist/extractor.js',
  legalComments: 'none',
});
