import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Everything goes into one HTML file, so a build can be opened by double-clicking it.
export default defineConfig({ root: 'styles', plugins: [viteSingleFile()], build: { target: 'es2022',  outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5 } });
