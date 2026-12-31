import './page.css';
import * as THREE from 'three';
import { Field } from './map.ts';
import { CREW, DT, LEN, NONE, Sim, alive, demo, runCrew, type Input, type Snap } from './sim.ts';
import { cutFilm, el, filmRate, ioE, sample, type Look, type Shot, type View } from './common.ts';
import { looks } from './looks/index.ts';

// Some viewers run this before the page exists, or without it.
if (!document.getElementById('view') && document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
const part = (tag: string, id: string) => { let e = document.getElementById(id); if (!e) { e = document.createElement(tag); e.id = id; document.body.append(e); } return e; };
const canvas = part('canvas', 'view') as HTMLCanvasElement, hudRoot = part('div', 'hud'), bar = part('nav', 'bar'), moodBar = part('nav', 'moods'), fpsBox = part('div', 'fps');
const q = new URLSearchParams(location.search), CAP = q.has('cap');
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: CAP }); } catch (e) {
  hudRoot.innerHTML = '<p style="position:absolute;inset:0;margin:auto;height:5em;padding:0 2em;text-align:center;color:#fff;font:18px/1.5 system-ui">This window cannot draw 3D (WebGL 2 is off).<br>Download the file and open it in Chrome, Edge or Firefox.</p>'; throw e; } })();
renderer.info.autoReset = false;

// ---------- input: the keyboard and any gamepad ----------
const keys = new Set<string>(); let padSteer = 0, padSlide = false, padBrake = false, padGo = false;
const KEY = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], slide: ['Space', 'ShiftLeft'], brake: ['KeyS', 'ArrowDown'], up: ['KeyW', 'ArrowUp'] };
const held = (k: keyof typeof KEY) => KEY[k].some(c => keys.has(c));
function readPad() { const p = navigator.getGamepads?.().find(g => g?.connected); padSteer = 0; padSlide = padBrake = false; const was = padGo; padGo = false; if (!p) return false; const x = p.axes[0] ?? 0, d = (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0); padSteer = d || (Math.abs(x) > .14 ? Math.sign(x) * Math.pow((Math.abs(x) - .14) / .86, 1.3) : 0); padSlide = !!(p.buttons[0]?.pressed || p.buttons[5]?.pressed || p.buttons[7]?.pressed); padBrake = !!(p.buttons[1]?.pressed || p.buttons[6]?.pressed); padGo = !!(p.buttons[9]?.pressed || p.buttons[0]?.pressed); return padGo && !was; }
const human = (): Input => ({ steer: (held('right') ? 1 : 0) - (held('left') ? 1 : 0) || padSteer, slide: held('slide') || padSlide, brake: held('brake') || padBrake });
const anyDrive = () => held('left') || held('right') || held('slide') || held('up') || Math.abs(padSteer) > .4;

// ---------- the flow: drive, end, rewind, drive again, film ----------
interface Set_ { look: Look; field: Field; crew: Sim[] }
const sets = new Map<string, Set_>(); let cur: Set_, sim: Sim, tapes: Snap[][] = [], me = 0, mode: 'demo' | 'play' = 'demo', phase: View['phase'] = 'intro', pT = 0, acc = 0, real = 0, shots: Shot[] = [], ft = 0, msg = '', sub = '', slow = 0, focusCar = 0, held0 = 0, filmSim: Sim | null = null;
const TELL: [string, string][] = [['Car 1', 'You have the money. Get it to the boat.'], ['Car 2', 'Car 1 drives again, the way you drove it. Clear its road.'], ['Car 3', 'Police chase whoever is nearest. Be nearest.'], ['Car 4', 'If the money is in the street, pick it up.'], ['Car 5', 'Last driver.']];
function start(k: number) { me = k; if (k === 0) tapes = []; sim = new Sim(cur.look.town, cur.field, tapes, me); phase = 'intro'; pT = acc = slow = 0; [msg, sub] = TELL[k]; focusCar = me; filmSim = null; cur.look.reset(view(0, true)); }
function use(i: number, m: typeof mode = mode) {
  const look = looks[i]; if (cur) cur.look.leave(renderer); hudRoot.innerHTML = ''; hudRoot.className = look.id; let s = sets.get(look.id); if (!s) { const field = new Field(look.town); s = { look, field, crew: runCrew(look.town, field) }; sets.set(look.id, s); }
  cur = s; size(); look.enter(renderer, hudRoot); mode = m; tapes = []; start(0); buttons.forEach((b, j) => b.classList.toggle('on', i === j)); showMoods();
}
function showMoods() { const l = cur.look; moodBar.innerHTML = ''; moodBar.style.display = l.moods && !CAP ? '' : 'none'; if (l.moods) el('span', '', moodBar, 'Light <b>L</b>'); l.moods?.forEach((n, i) => { const b = el('button', i === l.mood ? 'on' : '', moodBar, n) as HTMLButtonElement; b.onclick = () => { l.mood = i; showMoods(); }; }); }
function film() { const c = cur.crew[cur.crew.length - 1]; sim = filmSim ?? (sim.won && phase !== 'intro' ? sim : c); if (!sim.won) sim = c; filmSim = sim; me = sim.me; shots = cutFilm(sim); phase = 'film'; pT = ft = 0; msg = sub = ''; cur.look.reset(view(0, true)); }
function endRun() { phase = 'end'; pT = 0; const p = sim.player; if (sim.won) { msg = 'Away'; sub = 'Now watch all of it at once.'; } else if (me + 1 >= CREW) { msg = 'Nobody left'; sub = 'New crew, same bank.'; } else { msg = p.st === 1 ? 'Wrecked' : p.st === 2 ? 'Caught' : 'Time'; sub = 'That run stays.'; } }
const driver = () => mode === 'demo' ? demo(cur.look.town) : null; let bot = null as ReturnType<typeof driver>;
function tick(dt: number) {
  real += dt; pT += dt; const pad = readPad(); if (mode === 'demo' && (pad || anyDrive()) && phase !== 'film') { play(); return; }
  if (phase === 'intro') { if (pT > (mode === 'demo' ? 1.5 : 2.2) || (mode === 'play' && pT > .45 && anyDrive())) { phase = 'run'; pT = 0; msg = sub = ''; bot = driver(); } }
  else if (phase === 'run' || phase === 'end') {
    const p = sim.player; if (p.st && slow === 0) slow = .0001; if (slow > 0 && slow < 1.1) slow += dt; const rate = phase === 'end' ? .3 : slow > 0 && slow < .85 ? .28 : 1; acc += dt * rate;
    while (acc >= DT) { acc -= DT; sim.step(phase === 'run' ? (bot ?? human) : () => NONE); if (phase === 'run' && (sim.won || sim.t >= LEN || !alive(sim))) { if (!sim.won || true) endRun(); break; } }
    if (p.st && slow > .85) { const b = sim.cars.find(c => c.bag); if (b && !b.st) focusCar = b.i; else if (sim.won) focusCar = sim.cars.find(c => c.bag)?.i ?? focusCar; }
    if (phase === 'end' && pT > (sim.won ? 1.3 : 1.25)) { if (sim.won) { filmSim = sim; film(); } else if (me + 1 >= CREW) start(0); else { tapes.push(sim.tape()); phase = 'rewind'; pT = 0; msg = sub = ''; } }
  } else if (phase === 'rewind') { if (pT > 1.15) start(me + 1); }
  else if (phase === 'film') { ft += dt * filmRate(shots, ft); if (ft > sim.t - .02) { phase = 'still'; pT = 0; } if (pT > .5 && mode === 'play' && keys.has('Enter')) { phase = 'still'; pT = 0; } }
  else if (phase === 'still') { if (mode === 'demo' ? pT > 6 : pT > 1.2 && (keys.has('Enter') || held('slide') || pad)) start(0); }
}
function view(dt: number, skip = false): View {
  const end = sim.frames.length / 60 - DT; let t = sim.t - DT + acc; if (phase === 'intro') t = 0; if (phase === 'rewind') t = end * (1 - ioE(pT / 1.1)); if (phase === 'film') t = ft; if (phase === 'still') t = sim.t;
  const f = sample(sim.frames, t); let shot: Shot | null = null; if (phase === 'film' || phase === 'still') shot = shots.find(s => t < s.t1) ?? shots[shots.length - 1];
  if (phase === 'rewind' && pT > .5) focusCar = me; const k = shot ? shot.car : focusCar, c = f.cars[Math.min(k, f.cars.length - 1)];
  return { phase, pT, real, t: Math.max(0, t), dt, f, sim, town: cur.look.town, me, demo: mode === 'demo', focus: { x: c.x, y: c.y, a: c.a, sp: c.sp, car: k }, shot, shotT: shot ? t - shot.t0 : 0, msg, sub, tapes, skip };
}
function play() { mode = 'play'; tapes = []; start(0); held0 = real; }

// ---------- page ----------
const buttons = looks.map((l, i) => { const b = el('button', '', bar, `<b>${i + 1}</b>${l.name}`) as HTMLButtonElement; b.onclick = () => { use(i, 'demo'); b.blur(); }; return b; }); el('i', '', bar);
const bDrive = el('button', 'go', bar, 'Drive') as HTMLButtonElement; bDrive.onclick = () => { play(); bDrive.blur(); }; const bDemo = el('button', '', bar, 'Watch the trick') as HTMLButtonElement; bDemo.onclick = () => { mode = 'demo'; start(0); bDemo.blur(); }; const bFilm = el('button', '', bar, 'The film') as HTMLButtonElement; bFilm.onclick = () => { film(); bFilm.blur(); };
addEventListener('keydown', e => { if (e.repeat) { if (KEY.slide.includes(e.code)) e.preventDefault(); return; } if (/^Digit[1-9]$/.test(e.code) && looks[+e.code[5] - 1]) return use(+e.code[5] - 1, 'demo'); if (e.code === 'KeyF') return film(); if (e.code === 'KeyL' && cur.look.moods) { cur.look.mood = ((cur.look.mood ?? 0) + 1) % cur.look.moods.length; bar.classList.remove('quiet'); moodBar.classList.remove('quiet'); held0 = real; return showMoods(); } if (e.code === 'Escape') { mode = 'demo'; return start(0); } if (e.code === 'KeyP') { fpsBox.style.display = fpsBox.style.display === 'block' ? 'none' : 'block'; return; } if (e.code === 'KeyR' && mode === 'play') return start(0); keys.add(e.code); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let scale = +(q.get('q') ?? 1), W = 0, H = 0; function size() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * scale); renderer.setSize(W, H, false); } addEventListener('resize', size);
let last = 0, busy: number[] = [], hist: number[] = [], still = 0;
function draw(dt: number, skip = false) { renderer.info.reset(); cur.look.draw(renderer, view(dt, skip), W, H); }
function loop(now: number) {
  requestAnimationFrame(loop); const gap = now - last; last = now; const dt = Math.min(.05, gap / 1000); if (dt <= 0) return; const t0 = performance.now(); tick(dt); draw(dt); busy.push(performance.now() - t0); hist.push(gap);
  if (hist.length >= 90) { const avg = hist.reduce((a, b) => a + b) / hist.length; fpsBox.textContent = `${(1000 / avg).toFixed(0)} fps   ${(busy.reduce((a, b) => a + b) / busy.length).toFixed(1)} ms script\n${renderer.info.render.calls} draw calls, ${(renderer.info.render.triangles / 1000).toFixed(0)}k triangles\n${canvas.width} x ${canvas.height}`; if (avg > 19.5 && scale > .55 && !q.has('q') && document.hasFocus()) { if (++still > 1) { scale *= .85; size(); still = 0; } } else still = 0; hist = []; busy = []; }
}
addEventListener('mousemove', () => { bar.classList.remove('quiet'); moodBar.classList.remove('quiet'); held0 = real; }); setInterval(() => { for (const b of [bar, moodBar]) b.classList.toggle('quiet', mode === 'play' && real - held0 > 2.5); }, 400);
await Promise.all(['900 40px "Anybody Variable"', '400 40px Monoton', '400 40px "Caveat Brush"', '400 40px "Special Elite"', '400 40px Shrikhand'].map(f => document.fonts.load(f, 'DECOY 123').catch(() => [])));
const want = looks.findIndex(l => l.id === (q.get('look') ?? location.hash.slice(1))), at = want < 0 ? looks.findIndex(l => l.id === 'table') : want; if (q.has('mood')) looks[at].mood = +q.get('mood')!; use(at);
if (CAP) { bar.style.display = 'none'; document.fonts.ready.then(() => { (window as any).cap = {
  /** Test hook: run the flow without a clock and draw one picture at the end. */
  go(n: number, step = 1 / 60) { for (let i = 0; i < n; i++) { tick(step); draw(step, i < n - 1); } return { phase, me, t: sim.t, pT, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
  until(p: string, k: number, t: number, max = 4000) { let n = 0; while (n++ < max && !(phase === p && me >= k && (p === 'film' ? ft : p === 'run' ? sim.t : pT) >= t)) { tick(1 / 60); draw(1 / 60, true); } draw(0); return { phase, me, t: sim.t, n, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }, film, play, use, keys }; }); }
else requestAnimationFrame(loop);
