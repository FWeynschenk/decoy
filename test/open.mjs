// Opens the built page in every way a viewer might, and checks that it starts. Run after `npm run build`.
import { readFileSync } from 'node:fs';
const { chromium } = await import((process.env.PW ?? '/opt/node-tools/node_modules/playwright') + '/index.mjs');
const file = new URL('../dist/index.html', import.meta.url), html = readFileSync(file, 'utf8'), b = await chromium.launch(); let bad = 0;
const script = html.match(/<script type="module"[^>]*>([\s\S]*?)<\/script>/), bare = html.replace(script[0], () => '');
const go = async (name, open, sel = '#hud[data-mode=title] #title button kbd', page = {}) => { const p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); if (page.init) await p.addInitScript(page.init); await open(p); let ok = false; for (let i = 0; i < 40 && !ok; i++) { await p.waitForTimeout(500); for (const f of p.frames()) ok ||= await f.evaluate(s => !!document.querySelector(s), sel).catch(() => false); } await p.waitForTimeout(3000); if (process.argv[2]) await p.screenshot({ path: process.argv[2] + name.replace(/\W+/g, '-') + '.png', timeout: 60000 }).catch(() => {}); if (!page.init && errs.length) ok = false; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, errs.join(' | ')); await p.close(); };
const frame = (box) => async p => { await p.setContent(`<iframe id=f ${box} width=640 height=360></iframe>`); await p.evaluate(h => { document.getElementById('f').srcdoc = h; }, html); };
await Promise.all([
  go('from disk', p => p.goto(file.href)),
  go('in a sandboxed frame', frame('sandbox="allow-scripts"')),
  go('script run at once, where it stands', p => p.setContent(html.replace(script[0], () => `<script>(async()=>{${script[1]}})()</script>`))),
  go('script run at once, in the head', p => p.setContent(bare.replace('</head>', () => `<script>(async()=>{${script[1]}})()</script></head>`))),
  go('script alone, on an empty page', async p => { await p.setContent('<body></body>'); await p.addScriptTag({ content: script[1], type: 'module' }); }),
  go('without WebGL it says so', p => p.goto(file.href), '#paper h2', { init: () => { HTMLCanvasElement.prototype.getContext = () => null; } }),
]);
// Every font in the built page must be one the browser accepts: a compressor once broke the title, and only the built page showed it.
{ const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.goto(file.href); await p.waitForSelector('#title h1', { state: 'attached' });
  const fonts = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap(m => [...m[1].matchAll(/[{;\s]font:\s*([^;}]+)/g)].map(q => q[1].replace(/\s*!important/, '').trim()));
  const [wrong, size, family] = await p.evaluate(l => { const c = getComputedStyle(document.querySelector('#title h1')); return [l.filter(f => !CSS.supports('font', f)), parseFloat(c.fontSize), c.fontFamily]; }, fonts), ok = fonts.length > 20 && !wrong.length && size > 150 && /Anybody/.test(family); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${fonts.length} fonts, title ${Math.round(size)} px in ${family}`, wrong.join(' | ')); await p.close(); }
await b.close(); process.exit(bad ? 1 : 0);
