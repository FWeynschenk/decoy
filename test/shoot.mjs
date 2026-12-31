// Pictures of the real game without waiting for the clock. node test/shoot.mjs out.png "js to prepare" "secs|stop condition" ... ; each step gives one picture.
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const [out, ...steps] = process.argv.slice(2), W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', e => console.log('ERROR', e.message)); p.on('console', m => { if (m.type() === 'error' || m.text().includes('THREE.')) console.log(m.text().slice(0, 1500)); });
await p.goto((process.env.URL ?? 'http://localhost:5173/') + '?cap&q=' + (process.env.Q ?? 1)); await p.waitForFunction('window.cap', null, { timeout: 60000 }); let n = 0;
for (const s of steps) { if (s.startsWith('!')) { await p.evaluate(s.slice(1)); continue; } const [secs, stop] = s.split('|'), t = Date.now(), r = await p.evaluate(([a, b]) => cap.run(a, b), [+secs, stop]); await p.waitForTimeout(400); const f = out.replace('.png', `_${n++}.png`); await p.screenshot({ path: f }); console.log(f.split('/').pop(), Date.now() - t, 'ms', JSON.stringify(r)); }
await b.close();
