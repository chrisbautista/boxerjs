import { defineConfig } from 'vite';

// `pnpm build` runs three builds: an ES module, a script-tag file with the CSS, and the demo.
const library = (entry, format, fileName) => ({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: format === 'es',
    lib: { entry, formats: [format], name: 'boxerGlobal', fileName: () => fileName, cssFileName: 'boxer' },
    // Keep the version and licence header from src/boxer.js, which minifying would remove.
    rolldownOptions: { output: { comments: { legal: true } } },
  },
});

const demo = {
  root: 'demo',
  base: './',
  build: {
    outDir: '../dist-demo',
    emptyOutDir: true,
    rolldownOptions: { input: ['demo/index.html', 'demo/page.html'] },
  },
};

export default defineConfig(({ mode }) => {
  if (mode === 'module') return library('src/boxer.js', 'es', 'boxer.js');
  if (mode === 'script') return library('src/global.js', 'iife', 'boxer.global.js');
  return demo;
});
