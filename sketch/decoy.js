{
const W = 1280, H = 720, TAU = Math.PI * 2, LEN = 15, N = 5;
const cv = document.getElementById('decoy'), R = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const C = { ground: '#f2a71b', ink: '#17130f', red: '#e2321b', cream: '#fbeccb', water: '#1f7f86', street: '#f6b936' };
// ---------- town ----------
const RIV = [910, 1010], BR = [[190, 'north'], [530, 'south']], EXIT = [1205, 360], BANK = [62, 360];
const blocks = []; for (const [x0, x1] of [[98, 292], [368, 562], [638, 832]]) for (const [y0, y1] of [[-20, 14], [88, 152], [228, 322], [398, 492], [568, 632], [706, 760]]) blocks.push([x0, y0, x1, y1]);
blocks.splice(blocks.findIndex(b => b[0] === 368 && b[1] === 228), 1); // the square
blocks.push([1090, 88, 1180, 152], [1090, 568, 1180, 632], [1090, 228, 1150, 312], [1090, 408, 1150, 492]);
const walls = [...blocks, [RIV[0], -20, RIV[1], 152], [RIV[0], 228, RIV[1], 492], [RIV[0], 568, RIV[1], 760], [-40, -40, 22, 760], [1250, -40, 1330, 760], [-40, -40, 1330, 12], [-40, 708, 1330, 760]];
const inside = (x, y, m = 0) => walls.some(b => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m);
const CS = 20, GW = W / CS, GH = H / CS, open = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) open[j * GW + i] = inside(i * CS + 10, j * CS + 10, 15) ? 0 : 1;
const fields = new Map();
function field(x, y) { const i = cl(x / CS | 0, 0, GW - 1), j = cl(y / CS | 0, 0, GH - 1), k = j * GW + i; let f = fields.get(k); if (f) return f; f = new Int16Array(GW * GH).fill(9999); const q = [k]; f[k] = 0; for (let h = 0; h < q.length; h++) { const c = q[h], cx = c % GW, cy = c / GW | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + a, ny = cy + b; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const n = ny * GW + nx; if (open[n] && f[n] > f[c] + 1) { f[n] = f[c] + 1; q.push(n); } } } if (fields.size > 700) fields.clear(); fields.set(k, f); return f; }
function clear(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14); for (let i = 1; i <= n; i++) if (inside(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 14)) return false; return true; }
function toward(c, x, y) { if (clear(c.x, c.y, x, y)) return Math.atan2(y - c.y, x - c.x); const f = field(x, y); let i = cl(c.x / CS | 0, 0, GW - 1), j = cl(c.y / CS | 0, 0, GH - 1), tx = c.x, ty = c.y; for (let s = 0; s < 9; s++) { let b = f[j * GW + i], bi = i, bj = j; for (let a = -1; a < 2; a++) for (let d = -1; d < 2; d++) { const nx = i + a, ny = j + d; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; if (a && d && (!open[j * GW + nx] || !open[ny * GW + i])) continue; const v = f[ny * GW + nx]; if (v < b) { b = v; bi = nx; bj = ny; } } if (bi === i && bj === j) break; i = bi; j = bj; const px = i * CS + 10, py = j * CS + 10; if (s < 2 || clear(c.x, c.y, px, py)) { tx = px; ty = py; } else break; } return Math.atan2(ty - c.y, tx - c.x); }
// ---------- cars ----------
const START = [[62, 330, -Math.PI / 2], [62, 665, 0], [330, 50, Math.PI / 2], [600, 665, -Math.PI / 2], [330, 665, 0]];
const mk = (x, y, a) => ({ x, y, a, vx: 0, vy: 0, out: 0, bust: 0, spin: 0 });
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
function drive(c, steer, brake, dt, top) {
  const fx = Math.cos(c.a), fy = Math.sin(c.a), v = c.vx * fx + c.vy * fy, s = -c.vx * fy + c.vy * fx;
  c.a += steer * dt * 4.3 * cl(Math.abs(v) / 130, .5, 1) * (brake ? 1.35 : 1); const nv = v + (brake ? -560 * (v > 60 ? 1 : 0) : 520) * dt, ns = s * Math.pow(brake ? .12 : .0016, dt), q = Math.min(nv, top);
  const gx = Math.cos(c.a), gy = Math.sin(c.a); c.slip = Math.abs(ns); c.vx = fx * q - fy * ns; c.vy = fy * q + fx * ns; const k = Math.min(1, dt * (brake ? 3 : 7)), sp = c.vx * gx + c.vy * gy; c.vx += (gx * sp - c.vx) * k; c.vy += (gy * sp - c.vy) * k; move(c, dt);
}
function move(c, dt) { c.x += c.vx * dt; c.y += c.vy * dt; const m = 11; for (const b of walls) if (c.x > b[0] - m && c.x < b[2] + m && c.y > b[1] - m && c.y < b[3] + m) { const l = c.x - b[0] + m, r = b[2] + m - c.x, t = c.y - b[1] + m, d = b[3] + m - c.y, k = Math.min(l, r, t, d); if (k === l) { c.x -= l; if (c.vx > 0) c.vx *= -.15; } else if (k === r) { c.x += r; if (c.vx < 0) c.vx *= -.15; } else if (k === t) { c.y -= t; if (c.vy > 0) c.vy *= -.15; } else { c.y += d; if (c.vy < 0) c.vy *= -.15; } } }
const autoSteer = (c, x, y) => cl(wrapA(toward(c, x, y) - c.a) * 3.2, -1, 1);
// ---------- round ----------
let mode = 'demo', tapes = [], me, t, cars, cops, bag, marks, wrecks, phase = 'intro', pT = 0, msg = '', sub = '', film = null, filmT = 0, keys = {}, touch = 0, tries = 0, jit = 0, frames, bursts = [], T = 0, outs = [];
const WAIT = 1.1;
function setup() {
  t = 0; cars = [...tapes.map((tp, i) => ({ ...mk(...START[i]), tape: tp, i })), { ...mk(...START[me]), i: me, live: 1 }]; cops = [];
  for (const [y] of BR) { cops.push({ ...mk(960, y - 17, Math.PI / 2), post: 1 }, { ...mk(960, y + 19, Math.PI / 2), post: 1 }); }
  cops.push({ ...mk(790, 360, Math.PI), wait: .7 }, { ...mk(600, 50, Math.PI), wait: 1.8 }, { ...mk(870, 665, Math.PI), wait: 3 });
  bag = { x: BANK[0], y: BANK[1] - 30, on: 0 }; cars[0].bag = 1; marks = []; wrecks = []; bursts = []; frames = []; outs = [];
}
function begin(k) { me = k; if (k === 0) { tapes = []; tries++; } setup(); phase = 'intro'; pT = 0; [msg, sub] = [['Car 1', 'You have the money. Get it to the boat'], ['Car 2', 'Car 1 is driving again, just as you drove it. Clear its way'], ['Car 3', 'Police go after the nearest car. Lure them, or ram them'], ['Car 4', 'If the money is lying in the street, pick it up'], ['Car 5', 'Last driver. Make it count']][k]; }
function knock(c, why) { if (c.out) return; c.out = 1; c.outT = t; c.why = why; if (c.live || c.auto || c.tape) outs.push({ i: c.i, x: c.x, y: c.y, why }); if (c.bag) { c.bag = 0; bag.on = -1; bag.x = c.x; bag.y = c.y; } }
function crash(a, b) { bursts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0, s: R(0, 9) }); knock(a, 'ram'); for (const [c, d] of [[a, b], [b, a]]) { c.wreck = 1; c.out = 1; const dx = c.x - d.x, dy = c.y - d.y, L = Math.hypot(dx, dy) || 1; c.kx = dx / L * 190 + (d.vx || 0) * .35; c.ky = dy / L * 190 + (d.vy || 0) * .35; c.kw = R(-9, 9); } Snd.hiss(1800, 120, .5, .8, .6); Snd.tone(110, 35, .45, .8, 'triangle'); }
function sim(dt, input) {
  t += dt;
  for (const c of cars) {
    c.px = c.x; c.py = c.y;
    if (c.wreck) { c.x += c.kx * dt; c.y += c.ky * dt; c.a += c.kw * dt; const k = Math.pow(.03, dt); c.kx *= k; c.ky *= k; c.kw *= k; continue; }
    if (c.out || c.home) continue;
    if (c.tape && !c.auto) { const f = Math.min(c.tape.p.length - 1, Math.round(t * 60)), q = c.tape.p[f]; c.vx = (q[0] - c.x) / dt; c.vy = (q[1] - c.y) / dt; [c.x, c.y, c.a, c.slip] = q; if (f >= c.tape.p.length - 1) { c.auto = 1; const sp = 200; c.vx = Math.cos(c.a) * sp; c.vy = Math.sin(c.a) * sp; } }
    else if (c.auto) drive(c, autoSteer(c, EXIT[0], EXIT[1]), false, dt, 300);
    else { const [s, b] = input(c); drive(c, s, b, dt, c.bag ? 300 : 335); }
    if (c.slip > 70) marks.push([c.px, c.py, c.x, c.y]);
    if (!c.bag && bag.on === -1 && Math.hypot(c.x - bag.x, c.y - bag.y) < 30) { c.bag = 1; bag.on = c.i; Snd.tone(500, 900, .15, .3, 'square'); }
    if (c.bag) { bag.x = c.x; bag.y = c.y; if (Math.hypot(c.x - EXIT[0], c.y - EXIT[1]) < 48) { c.home = 1; bag.on = 9; } } else if (Math.hypot(c.x - EXIT[0], c.y - EXIT[1]) < 40) c.home = 1;
  }
  for (const p of cops) {
    if (p.wreck) { p.x += p.kx * dt; p.y += p.ky * dt; p.a += p.kw * dt; const k = Math.pow(.03, dt); p.kx *= k; p.ky *= k; p.kw *= k; continue; }
    if (!p.post && t > p.wait) { let b = null, bd = 1e9; for (const c of cars) if (!c.out && !c.home) { const d = field(c.x, c.y)[cl(p.y / CS | 0, 0, GH - 1) * GW + cl(p.x / CS | 0, 0, GW - 1)]; if (d < bd) { bd = d; b = c; } } p.goal = b; if (b) { const L = Math.min(.45, Math.hypot(b.x - p.x, b.y - p.y) / 500); drive(p, autoSteer(p, b.x + b.vx * L, b.y + b.vy * L), false, dt, 312); } else { p.vx *= .95; p.vy *= .95; } if (p.slip > 90) marks.push([p.x - p.vx * dt, p.y - p.vy * dt, p.x, p.y]); }
    for (const c of cars) { if (c.out || c.home) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < 27) { const v = Math.hypot(c.vx, c.vy), nose = Math.abs(wrapA(Math.atan2(p.y - c.y, p.x - c.x) - c.a)) < .85; if (v > 190 && nose) { crash(c, p); break; } c.bust += dt * 2.6; if (!c.tape || c.auto) { c.vx *= Math.pow(.2, dt); c.vy *= Math.pow(.2, dt); } if (c.bust > 1) { knock(c, 'caught'); Snd.tone(300, 180, .4, .4, 'square'); } } }
  }
  for (const c of cars) if (!c.out) c.bust = Math.max(0, c.bust - dt * .5);
  for (let i = 0; i < cops.length; i++) for (let j = i + 1; j < cops.length; j++) { const a = cops[i], b = cops[j]; if (a.wreck || b.wreck || a.post || b.post) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < 30) { const k = (30 - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
  for (const b of bursts) b.t += dt; bursts = bursts.filter(b => b.t < .6);
  frames.push({ c: cars.map(c => [c.x, c.y, c.a, c.out, c.wreck, c.bag, c.home]), p: cops.map(c => [c.x, c.y, c.a, c.wreck, !c.post && t > c.wait]), b: [bag.x, bag.y, bag.on], m: marks.length, x: bursts.map(b => ({ ...b })) });
}
const tape = [];
function step(dt) {
  T += dt; jit = Math.floor(T * 8); if (mode === 'play') music();
  if (phase === 'intro') { pT += dt; if (pT > (mode === 'demo' ? 1.5 : 1.9) || (mode === 'play' && pT > .5 && (keys.l || keys.r || touch))) { phase = 'run'; tape.length = 0; acc = 0; } return; }
  if (phase === 'run') { const c = cars[cars.length - 1]; acc += dt; while (acc >= 1 / 60 && phase === 'run') { acc -= 1 / 60; sim(1 / 60, mode === 'demo' ? pilot : human); if (!c.out && !c.home) tape.push([c.x, c.y, c.a, c.slip]);
      if (bag.on === 9) { phase = 'won'; pT = 0; msg = 'The money is away'; sub = 'Now watch what happened, all at once'; Snd.tone(440, 880, .5, .3, 'triangle'); break; }
      const hope = cars.some(q => !q.out && !q.home); if ((c.out || c.home) && !(c.stop > 0)) c.stop = t; if (t > LEN || !hope || ((c.out || c.home) && t > c.stop + 1.3 && !cars.some(q => q.bag && !q.out && q !== c))) end(); } return; }
  pT += dt;
  if (phase === 'end' && pT > 1.9) { if (me + 1 < N) begin(me + 1); else begin(0); }
  if (phase === 'won' && pT > 1.6) { phase = 'film'; filmT = 0; film = frames; }
  if (phase === 'film') { const f = film[Math.min(film.length - 1, filmT * 60 | 0)]; filmT += dt * (f.x.length ? .3 : 1); if (filmT * 60 > film.length + 70) begin(0); }
}
let acc = 0;
function end() { const c = cars[cars.length - 1]; tapes.push({ p: tape.slice() }); phase = 'end'; pT = 0; msg = me + 1 >= N ? 'The money is gone' : c.why === 'ram' ? 'Smash. One police car less' : c.why === 'caught' ? 'Caught' : 'Time'; sub = me + 1 >= N ? 'New crew, same bank' : 'That run stays. Rewinding to the start'; }
const human = () => { const s = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) || touch; return [s, keys.b]; };
function pilot(c) { // the demo player
  if (c.bag) return [autoSteer(c, EXIT[0], EXIT[1]), false]; if (bag.on === -1) return [autoSteer(c, bag.x, bag.y), false];
  const north = cops.slice(0, 2), alive = north.filter(p => !p.wreck); let g; if (c.i === 1 || c.i === 2) g = alive[0]; if (!g) g = cops.filter(p => !p.wreck && !p.post).sort((a, b) => Math.hypot(a.x - bag.x, a.y - bag.y) - Math.hypot(b.x - bag.x, b.y - bag.y))[0] || cops.find(p => !p.wreck); if (!g) return [autoSteer(c, EXIT[0], EXIT[1]), false]; return [autoSteer(c, g.x, g.y), false];
}
// ---------- music: walking bass and brushes ----------
let nb = 0, bi = 0, line = [55, 65.4, 73.4, 77.8, 82.4, 98, 82.4, 73.4, 55, 65.4, 73.4, 82.4, 110, 98, 82.4, 61.7];
function music() { const now = Snd.t; if (!now) return; if (nb < now) nb = now + .05; while (nb < now + .12) { const at = nb - now, f = line[bi % 16]; if (window.active === 'decoy' && phase !== 'intro') { Snd.tone(f * 1.01, f, .3, .34, 'triangle', at); Snd.hiss(7000, 6000, .05, .1, .8, 'highpass', at); if (bi % 2) { Snd.hiss(7500, 6000, .04, .08, .8, 'highpass', at + .19); Snd.hiss(2200, 1500, .08, .12, .7, 'bandpass', at); } if (bi % 8 === 6) for (const k of [4, 4.76, 6]) Snd.tone(f * k, f * k, .18, .07, 'sawtooth', at + .19); } bi++; nb += .285; } }
// ---------- cut paper ----------
let town = [];
const jag = (pts, k, a = 3) => { let s = k * 7919 + 13; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - .5; }; const o = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 46)); for (let j = 0; j < n; j++) o.push([p[0] + (q[0] - p[0]) * j / n + r() * a * 2, p[1] + (q[1] - p[1]) * j / n + r() * a * 2]); } return o; };
const shape = (g, p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
const rect = b => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
function paintTown(v) {
  const c = document.createElement('canvas'); c.width = W * 1.5; c.height = H * 1.5; const g = c.getContext('2d'); g.scale(1.5, 1.5); g.fillStyle = C.ground; g.fillRect(0, 0, W, H);
  shape(g, jag([[RIV[0], -20], [RIV[1], -20], [RIV[1] + 6, H + 20], [RIV[0] - 8, H + 20]], 3 + v, 4), C.water); for (let i = 0; i < 12; i++) { const y = 30 + i * 62 + v * 3; if (Math.abs(y - 190) < 56 || Math.abs(y - 530) < 56) continue; shape(g, jag([[928 + i % 3 * 14, y], [968 + i % 3 * 10, y - 3], [972 + i % 3 * 8, y + 4], [930 + i % 3 * 14, y + 6]], i + v, 2), C.cream); }
  for (const [y] of BR) { shape(g, jag([[898, y - 46], [1022, y - 46], [1022, y + 46], [898, y + 46]], y + v, 2), C.ink); shape(g, jag([[894, y - 37], [1026, y - 37], [1026, y + 37], [894, y + 37]], y + 5 + v, 1.5), C.ground); }
  g.fillStyle = C.cream; for (const y of [50, 190, 360, 530, 670]) for (let x = 108; x < 890; x += 34) if (![62, 330, 600, 868].some(q => Math.abs(q - x) < 44)) g.fillRect(x, y - 1.6, 17, 3.2); for (const x of [330, 600, 868]) for (let y = 20; y < 710; y += 34) if (![50, 190, 360, 530, 670].some(q => Math.abs(q - y) < 42)) g.fillRect(x - 1.6, y, 3.2, 17);
  blocks.forEach((b, i) => { const j = i * 3 + v; shape(g, jag(rect([b[0] + 9, b[1] + 11, b[2] + 9, b[3] + 11]), j, 3), '#c9780f'); shape(g, jag(rect(b), j + 1, 3), C.ink); const w = b[2] - b[0], h = b[3] - b[1]; if (h < 50) return; let x = b[0] + 10, k = 0; while (x < b[2] - 24) { const ww = Math.min(b[2] - 10 - x, 26 + (i * 37 + k * 53) % 44); const col = [C.cream, C.red, '#3a332b', C.water, '#3a332b', C.ground][(i * 5 + k * 7) % 6]; const y0 = b[1] + 9, y1 = b[3] - 9; shape(g, jag([[x, y0], [x + ww, y0], [x + ww, y1], [x, y1]], j + k, 2), col); const ic = col === '#3a332b' ? C.cream : C.ink; if (k % 3 === 0) for (let q = y0 + 8; q < y1 - 8; q += 13) for (let z = x + 7; z < x + ww - 8; z += 12) { g.fillStyle = ic; g.fillRect(z, q, 5, 7); } else if (k % 3 === 1) shape(g, [[x + 4, y1 - 4], [x + ww / 2, y0 + 5], [x + ww - 4, y1 - 4]], ic); else { g.fillStyle = ic; g.beginPath(); g.arc(x + ww / 2, (y0 + y1) / 2, Math.min(ww, y1 - y0) * .28, 0, TAU); g.fill(); } x += ww + 5; k++; } });
  // square with trees, boat
  for (let i = 0; i < 6; i++) { const x = 395 + i % 3 * 70, y = 246 + (i / 3 | 0) * 58; shape(g, jag([...Array(9)].map((_, k) => [x + Math.cos(k / 9 * TAU) * 17 + 4, y + Math.sin(k / 9 * TAU) * 17 + 5]), i, 2), '#c9780f'); shape(g, jag([...Array(9)].map((_, k) => [x + Math.cos(k / 9 * TAU) * 16, y + Math.sin(k / 9 * TAU) * 16]), i + v, 2), C.water); }
  shape(g, jag([[1238, 235], [1300, 235], [1300, 485], [1238, 485]], 71 + v, 3), C.water); shape(g, jag([[1246, 290], [1268, 270], [1290, 290], [1290, 440], [1246, 440]], 72 + v, 2), C.ink); shape(g, jag([[1253, 330], [1284, 330], [1284, 400], [1253, 400]], 73 + v, 2), C.cream); shape(g, jag([[1258, 340], [1280, 340], [1280, 356], [1258, 356]], 74, 1), C.red);
  shape(g, jag([[24, 318], [44, 318], [44, 402], [24, 402]], 80 + v, 2), C.ink); g.save(); g.translate(39, 360); g.rotate(-Math.PI / 2); g.fillStyle = C.cream; g.font = '700 19px ' + F; g.textAlign = 'center'; g.fillText('BANK', 0, 0); g.restore(); return c;
}
const F = '"Londrina Solid", Impact, sans-serif';
function car(g, x, y, a, col, num, o = {}) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(1.3, 1.3); if (o.lights) { g.fillStyle = 'rgba(251,236,203,.55)'; g.beginPath(); g.moveTo(14, -6); g.lineTo(96, -34 + (jit % 2) * 4); g.lineTo(88, 0); g.lineTo(98, 32); g.lineTo(14, 6); g.fill(); }
  g.fillStyle = 'rgba(90,40,0,.45)'; g.fillRect(-14, -6, 32, 18); g.fillStyle = C.ink; for (const [q, w] of [[-12, -11], [7, -11], [-12, 7], [7, 7]]) g.fillRect(q, w, 7, 4); shape(g, [[-17, -8], [12, -9], [18, -5], [18, 5], [12, 9], [-17, 8]], col); shape(g, [[-9, -6], [5, -7], [5, 7], [-9, 6]], o.cop ? C.cream : C.ink); if (o.cop) { shape(g, [[-4, -5], [0, -5], [0, 0], [-4, 0]], jit % 2 ? C.red : C.water); shape(g, [[-4, 0], [0, 0], [0, 5], [-4, 5]], jit % 2 ? C.water : C.red); }
  g.restore(); if (num) { g.save(); g.translate(x, y); g.fillStyle = C.cream; g.font = '700 18px ' + F; g.textAlign = 'center'; g.fillText(num, Math.cos(a) * -2, 6); g.restore(); }
}
const star = (g, x, y, r, n, s, c) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = i / n / 2 * TAU + s, q = i % 2 ? r * .45 : r * (.75 + ((i * 37 + s * 100) % 10) / 22); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } shape(g, p, c); };
function scene(g, f) {
  g.drawImage(town[jit % 2], 0, 0, W, H); g.strokeStyle = 'rgba(23,19,15,.75)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < f.m; i++) { const m = marks[i]; if (!m) break; const a = Math.atan2(m[3] - m[1], m[2] - m[0]), sx = -Math.sin(a) * 6, sy = Math.cos(a) * 6; g.moveTo(m[0] + sx, m[1] + sy); g.lineTo(m[2] + sx, m[3] + sy); g.moveTo(m[0] - sx, m[1] - sy); g.lineTo(m[2] - sx, m[3] - sy); } g.stroke();
  const p = 40 + Math.sin(T * 5) * 5; g.strokeStyle = C.red; g.lineWidth = 6; g.setLineDash([14, 9]); g.lineDashOffset = -T * 30; g.beginPath(); g.arc(EXIT[0], EXIT[1], p, 0, TAU); g.stroke(); g.setLineDash([]);
  f.p.forEach(q => car(g, q[0], q[1], q[2], q[3] ? '#5b5148' : C.ink, '', { cop: !q[3], lights: q[4] && !q[3] }));
  f.c.forEach((q, i) => { if (q[6]) return; car(g, q[0], q[1], q[2], q[3] ? '#9c4a35' : C.red, i + 1, { lights: !q[3] }); if (q[3] && !q[4]) { g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.moveTo(q[0] - 15, q[1] - 15); g.lineTo(q[0] + 15, q[1] + 15); g.moveTo(q[0] + 15, q[1] - 15); g.lineTo(q[0] - 15, q[1] + 15); g.stroke(); } });
  if (f.b[2] !== 9) { const [x, y, on] = f.b, z = y - (on >= 0 ? 24 : 0) + Math.sin(T * 6) * 2; if (on < 0) star(g, x, y, 34 + Math.sin(T * 8) * 4, 9, 1, C.cream); g.fillStyle = C.ink; g.beginPath(); g.arc(x, z, 12, 0, TAU); g.fill(); g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(x, z, 9.5, 0, TAU); g.fill(); g.fillStyle = C.ink; g.font = '700 15px ' + F; g.textAlign = 'center'; g.fillText('$', x, z + 5); }
  for (const b of f.x) { const u = b.t / .6; star(g, b.x, b.y, 95 * (1 - Math.pow(1 - u, 4)) * (1 - u * .3), 11, b.s, C.ink); star(g, b.x, b.y, 72 * (1 - Math.pow(1 - u, 4)) * (1 - u * .5), 10, b.s + 1, C.red); star(g, b.x, b.y, 44 * (1 - u), 8, b.s + 2, C.cream); }
}
let cam = { x: 640, y: 360, z: 1 };
function draw(g) {
  if (!town.length) town = [paintTown(0), paintTown(1)];
  if (phase === 'film') { const f = film[Math.min(film.length - 1, filmT * 60 | 0)], hot = f.x[0], z = hot ? 2.7 : 2; const tx = hot ? hot.x : f.b[0], ty = hot ? hot.y : f.b[1], k = .09; cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (z - cam.z) * .06; const hw = 640 / cam.z, hh = 360 / cam.z, x = cl(cam.x, hw, W - hw), y = cl(cam.y, hh, H - hh); g.save(); g.scale(cam.z, cam.z); g.translate(hw - x, hh - y); scene(g, f); g.restore(); g.fillStyle = C.ink; g.fillRect(0, 0, W, 70); g.fillRect(0, H - 70, W, 70); g.fillStyle = C.cream; g.font = '700 30px ' + F; g.textAlign = 'center'; g.fillText('The film: every car you drove, together', 640, H - 25); return; }
  cam = { x: 62, y: 360, z: 1 };
  scene(g, frames.length ? frames[frames.length - 1] : { c: cars.map(c => [c.x, c.y, c.a, 0, 0, c.bag]), p: cops.map(c => [c.x, c.y, c.a, 0, 0]), b: [bag.x, bag.y, bag.on], m: 0, x: [] });
  // clock and crew
  g.fillStyle = C.ink; g.fillRect(0, 0, W, 34); g.fillStyle = C.cream; g.fillRect(250, 12, 780, 10); g.fillStyle = C.red; g.fillRect(250, 12, 780 * Math.min(1, t / LEN), 10);
  g.textAlign = 'left'; for (let i = 0; i < N; i++) { g.fillStyle = i === me ? C.red : i < me ? '#9c4a35' : '#4a4038'; g.fillRect(24 + i * 40, 7, 32, 20); g.fillStyle = C.cream; g.font = '700 17px ' + F; g.fillText(i + 1, 36 + i * 40, 23); } g.textAlign = 'right'; g.fillText(Math.max(0, LEN - t).toFixed(1) + ' s', W - 24, 24);
  const c = cars[cars.length - 1]; if (phase !== 'end' && phase !== 'won' && !c.out) { g.fillStyle = C.ink; const y = c.y - (c.bag ? 46 : 26) + Math.sin(T * 9) * 3; shape(g, [[c.x - 11, y - 14], [c.x + 11, y - 14], [c.x, y]], C.ink); }
  if (phase !== 'run') { const u = Math.min(1, pT * 5), x = 640 - (1 - u) * 900; shape(g, jag([[x - 430, 262], [x + 420, 244], [x + 436, 446], [x - 418, 462]], 5 + jit % 2, 6), C.ink); g.textAlign = 'center'; g.fillStyle = phase === 'won' ? C.ground : C.red; let fs = 92; do { g.font = `700 ${fs}px ` + F; fs -= 4; } while (g.measureText(msg).width > 760); g.fillText(msg, x, 358); g.fillStyle = C.cream; g.font = '700 30px ' + F; g.fillText(sub, x, 412); }
}
// ---------- input ----------
const KM = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'b', KeyS: 'b', ArrowDown: 'b' };
addEventListener('keydown', e => { if (mode === 'play' && window.active === 'decoy' && KM[e.code]) { keys[KM[e.code]] = 1; e.preventDefault(); } }); addEventListener('keyup', e => { if (KM[e.code]) keys[KM[e.code]] = 0; });
cv.addEventListener('pointerdown', e => { if (mode !== 'play') return; e.preventDefault(); const r = cv.getBoundingClientRect(); touch = e.clientX - r.left > r.width / 2 ? 1 : -1; if (phase === 'film' && filmT > 1) begin(0); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(n, () => touch = 0);
window.Decoy = { play() { mode = 'play'; window.active = 'decoy'; Snd.start(); begin(0); }, demo() { mode = 'demo'; keys = {}; begin(0); }, get s() { return { phase, me, t: +t.toFixed(1), bag: bag.on, outs: outs.map(o => o.i + o.why + o.x.toFixed()), wrecks: cops.filter(c => c.wreck).length }; }, step, draw };
begin(0); runner(cv, W, H, step, draw);
}
