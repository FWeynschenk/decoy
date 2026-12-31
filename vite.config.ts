import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
/** Moves the script to the end of the body. Some viewers run it at once, and in the head it would find no page. */
const scriptLast: Plugin = { name: 'script-last', enforce: 'post', generateBundle(_, bundle) {
  for (const f of Object.values(bundle)) if (f.type === 'asset' && f.fileName.endsWith('.html')) {
    const h = String(f.source), a = h.indexOf('<script type="module"'), b = h.indexOf('</script>', a) + 9, end = h.lastIndexOf('</body>');
    if (a < 0 || end < b) throw new Error('script-last: the page is not laid out as expected'); f.source = h.slice(0, a) + h.slice(b, end) + h.slice(a, b) + h.slice(end);
  } } };
// Everything goes into one HTML file, so a build can be opened by double-clicking it.
// STYLES=1 builds the page with the four art styles from step 1 instead.
const old = !!process.env.STYLES;
export default defineConfig({ root: old ? 'styles' : 'src', plugins: [viteSingleFile(), scriptLast], build: { target: 'es2022', outDir: old ? '../dist-styles' : '../dist', emptyOutDir: true, assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5 } });
