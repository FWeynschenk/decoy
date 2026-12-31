// Step 2: one car, one street, nothing to win. Is it fun to just drive?
import './page.css';
import * as THREE from 'three';
import { DT, TUNES, type Car } from './core/car.ts';
import { Drive, driver } from './core/drive.ts';
import { STREET } from './core/street.ts';
import { World } from './core/world.ts';
import { clamp, mix, wrap } from './core/math.ts';
import { CAMERAS, MOODS, Table } from './view/table.ts';
import { Sound } from './audio.ts';
import { Controls } from './input.ts';

// Some viewers run this before the page exists, or without it.
if (!document.getElementById('view') && document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
const part = (tag: string, id: string) => { let e = document.getElementById(id); if (!e) { e = document.createElement(tag); e.id = id; document.body.append(e); } return e; };
const view = part('canvas', 'view') as HTMLCanvasElement, hint = part('div', 'hint'), panel = part('aside', 'panel'), fps = part('div', 'fps'), q = new URLSearchParams(location.search), CAP = q.has('cap');
const gl = (() => { try { return new THREE.WebGLRenderer({ canvas: view, antialias: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAP }); } catch (e) { hint.textContent = 'This window cannot draw 3D (WebGL 2 is off). Open the file in Chrome, Edge or Firefox.'; throw e; } })(); gl.info.autoReset = false;
await Promise.all(['900 40px "Anybody Variable"', '400 40px "Caveat Brush"', '400 40px "Special Elite"'].map(f => document.fonts.load(f, 'DECOY 123').catch(() => [])));

// ---------- what the player can change ----------
const keep = { tune: 0, camera: 0, mood: 0, gas: 0, stick: 0, mute: 0 }; try { Object.assign(keep, JSON.parse(localStorage.getItem('decoy.drive') ?? '{}')); } catch { /* private window */ } for (const k of ['tune', 'camera', 'mood'] as const) if (q.has(k)) keep[k] = +q.get(k)!;
const world = new World(STREET), drive = new Drive(world, TUNES[keep.tune % TUNES.length]), table = new Table(gl, world), sound = new Sound(), ctl = new Controls(view), bot = driver(STREET.line); let playing = false;
const OPT: { key: string; code: string; name: string; id: keyof typeof keep; of: string[]; note?: (i: number) => string; pad?: boolean }[] = [
  { key: 'H', code: 'KeyH', name: 'Handling', id: 'tune', of: TUNES.map(t => t.name) }, { key: 'C', code: 'KeyC', name: 'Camera', id: 'camera', of: CAMERAS }, { key: 'G', code: 'KeyG', name: 'Gas', id: 'gas', of: ['by itself', 'I press it'] }, { key: 'L', code: 'KeyL', name: 'Light', id: 'mood', of: MOODS.map(m => m.name) }, { key: 'T', code: 'KeyT', name: 'Stick', id: 'stick', of: ['turns the wheel', 'points the way'], pad: true }, { key: 'M', code: 'KeyM', name: 'Sound', id: 'mute', of: ['on', 'off'] },
];
function apply() {
  drive.tune = TUNES[keep.tune % TUNES.length]; table.camera = keep.camera % CAMERAS.length; table.mood = keep.mood % MOODS.length; ctl.ownGas = !!keep.gas; ctl.point = !!keep.stick; sound.mute(!!keep.mute); try { localStorage.setItem('decoy.drive', JSON.stringify(keep)); } catch { /* private window */ }
  panel.innerHTML = '<h2>Try it like this</h2>'; for (const o of OPT) { if (o.pad && !ctl.hasPad) continue; const b = document.createElement('button'); b.innerHTML = `<kbd>${o.key}</kbd><span>${o.name}</span><b>${o.of[keep[o.id] % o.of.length]}</b>`; b.onclick = () => { turn(o); b.blur(); }; panel.append(b); } const r = document.createElement('button'); r.innerHTML = '<kbd>R</kbd><span>Tidy up</span><b>the table</b>'; r.onclick = () => { tidy(); r.blur(); }; panel.append(r); const p = document.createElement('p'); p.textContent = `${drive.tune.name}: ${drive.tune.note}.`; panel.append(p);
}
function turn(o: (typeof OPT)[number]) { keep[o.id] = (keep[o.id] + 1) % o.of.length; still = 0; apply(); }
function tidy() { drive.tidy(); table.wipe(); }
let said = ''; function tell() { const g = !!keep.gas, t = !playing ? '<kbd>A</kbd><kbd>D</kbd> <b>take the wheel</b>' : ctl.device === 'pad' ? `<kbd>stick</kbd> <b>steer</b><kbd>A</kbd> <b>slide</b>${g ? '<kbd>RT</kbd> <b>gas</b>' : ''}<kbd>B</kbd> <b>brake</b>` : ctl.device === 'mouse' ? '<kbd>point</kbd> <b>steer</b><kbd>left</kbd> <b>slide</b><kbd>right</kbd> <b>brake</b>' : `<kbd>A</kbd><kbd>D</kbd> <b>steer</b><kbd>Space</kbd> <b>slide</b>${g ? '<kbd>W</kbd> <b>gas</b>' : ''}<kbd>S</kbd> <b>brake</b>`; if (t !== said) hint.innerHTML = said = t; hint.classList.toggle('off', playing && (since > 9 || slides > 3)); }
addEventListener('keydown', e => { sound.wake(); if (e.repeat || e.ctrlKey || e.metaKey) return; const o = OPT.find(o => o.code === e.code); if (o) return turn(o); if (e.code === 'KeyR') return tidy(); if (e.code === 'KeyP') fps.style.display = fps.style.display === 'block' ? 'none' : 'block'; if (e.code === 'Escape') { playing = false; since = 0; } });
addEventListener('mousedown', () => sound.wake()); addEventListener('mousemove', () => { still = 0; });

// ---------- the clock ----------
let W = 0, H = 0, scale = +(q.get('q') ?? 1), acc = 0, last = 0, since = 0, slides = 0, was = false, still = 0, before: Car = { ...drive.car }, hist: number[] = [], busy: number[] = [], over = 0;
function size() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 1.5) * scale); gl.setSize(W, H, false); } addEventListener('resize', size); size(); apply();
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3(); const ground = (x: number, y: number): [number, number] | null => { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), table.cam); return ray.ray.intersectPlane(plane, spot) ? [spot.x, spot.z] : null; };
function step() {
  before = { ...drive.car }; const az = Math.atan2(table.cam.position.x - drive.car.x, table.cam.position.z - drive.car.y); drive.step(playing ? ctl.read(drive.car, az, ground) : bot(drive)); table.mark(drive); const on = drive.car.sl > .5 && Math.abs(drive.car.drift) > .25; if (on && !was && playing) slides++; was = on;
  for (const h of drive.hits) { sound.hit(h); if (h.pw > .25) ctl.rumble(h.pw, h.pw * .7, 90 + h.pw * 120); }
}
function tick(dt: number) {
  ctl.poll(); if (!playing && ctl.busy) { playing = true; since = slides = 0; sound.wake(); } for (const b of ctl.pressed) { if (b === 9 || b === 8) tidy(); if (b === 3) turn(OPT[1]); if (b === 12) turn(OPT[0]); }
  since += dt; still += dt; acc = Math.min(acc + dt, .1); while (acc >= DT) { acc -= DT; step(); } sound.tick(drive.car, drive.tune.top, dt); tell(); panel.classList.toggle('away', playing && still > 5);
}
/** The car as it is between two steps. */
function between(k: number): Car { const a = before, b = drive.car, o = { ...b }; for (const f of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'roll', 'pitch', 'wheel'] as const) o[f] = mix(a[f], b[f], k); o.a = a.a + wrap(b.a - a.a) * k; return o; }
function draw(dt: number) { gl.info.reset(); table.render(gl, drive, between(clamp(acc / DT)), dt, W, H); }
let pad = false; function loop(now: number) {
  requestAnimationFrame(loop); const gap = now - last; last = now; const dt = Math.min(.1, gap / 1000); if (dt <= 0) return; const t0 = performance.now(); tick(dt); draw(dt); busy.push(performance.now() - t0); hist.push(gap); if (ctl.hasPad !== pad) { pad = ctl.hasPad; apply(); }
  if (hist.length >= 90) { const avg = hist.reduce((a, b) => a + b) / hist.length; fps.textContent = `${(1000 / avg).toFixed(0)} fps   ${(busy.reduce((a, b) => a + b) / busy.length).toFixed(1)} ms script\n${gl.info.render.calls} draw calls, ${(gl.info.render.triangles / 1000).toFixed(0)}k triangles\n${view.width} x ${view.height}`; if (avg > 19.5 && scale > .5 && !q.has('q') && document.hasFocus()) { if (++over > 1) { scale *= .85; size(); over = 0; } } else over = 0; hist = []; busy = []; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.quiet(); });
(window as any).decoy = { drive, ctl, keep, get playing() { return playing; } }; // for looking inside while it runs
if (CAP) (window as any).cap = { drive, table, ctl, keep, apply, play: () => { playing = true; }, /** Test hook: n steps without a clock, then one picture. */ go(n: number) { const k = ctl.keys; void k; for (let i = 0; i < n; i++) { acc = 0; tick(DT); if (i < n - 1 && n - i < 90) { table.cam.updateMatrixWorld(); } if (i >= n - 60) draw0(DT); } draw(DT); return { t: drive.t, x: drive.car.x, y: drive.car.y, sp: Math.hypot(drive.car.vx, drive.car.vy), drift: drive.car.drift, calls: gl.info.render.calls, tris: gl.info.render.triangles }; } };
else requestAnimationFrame(loop);
/** Moves the camera and the dust along without drawing. */
function draw0(dt: number) { table.dry = true; draw(dt); table.dry = false; }
