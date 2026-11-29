import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const docs = fileURLToPath(new URL('../docs', import.meta.url));

export default defineConfig({
  base: './',
  define: { 'import.meta.env.THESIS_DOCS': JSON.stringify(docs) },
  server: { fs: { allow: ['.', docs] } },
  build: {
    outDir: '../docs/exhibit',
    emptyOutDir: true,
    target: 'es2020',
    license: { fileName: 'third-party-licenses.md' },
  },
});
