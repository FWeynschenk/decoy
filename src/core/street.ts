// The first street on the table: one loop to learn the car on. Nothing to win here.
import { box, disc, type Put, type Street } from './world.ts';
import { rnd, type Pt } from './math.ts';

const things: Put[] = [];
/** A row of dominoes along a curve, each facing the next. */
function dominoes(p: Pt[], gap = 2.7) { let L = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); for (; L < l; L += gap) things.push({ kind: 'domino', x: ax + (bx - ax) * L / l, y: ay + (by - ay) * L / l, a }); L -= l; } }
const arc = (x: number, y: number, r: number, a0: number, a1: number, n = 14): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
function heap(kind: 'bean' | 'sugar', x: number, y: number, r: number, n: number, seed: number) { for (let i = 0; i < n; i++) { // Sugar needs room of its own; beans may lie in each other's way.
  for (let k = 0; k < 40; k++) { const a = rnd(seed + i + k * 97) * 6.283, d = Math.sqrt(rnd(seed + i * 3 + 1 + k * 31)) * r, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (k < 39 && kind === 'sugar' && things.some(o => o.kind === 'sugar' && Math.hypot(o.x - px, o.y - py) < 2.5)) continue; things.push({ kind, x: px, y: py, a: rnd(seed + i * 7) * 6.283 }); break; }  } }

dominoes([[62, 119.6], [100, 119.6], [128, 119.6]]); dominoes(arc(178, 100, 19.5, 1.35, -.35));
heap('bean', 57.5, 82, 4.2, 70, 3); heap('bean', 106, 84, 2.6, 26, 90);
for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) things.push({ kind: 'sugar', x: 10.6 + j * 2.1, y: 66 + i * 2.1, a: 0 });
for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) things.push({ kind: 'sugar', x: 197, y: 14 + j * 2.15 + i * 1.07, a: 0, z: i * 1.9 }); heap('sugar', 151, 90, 4.5, 9, 41);
for (const [x, y] of [[119, 79], [119, 84.5], [147, 107], [76.5, 90], [147.5, 77.5]]) things.push({ kind: 'cork', x, y, a: 0 });
for (const [x, y] of [[22, 118], [98, 33], [163, 80], [184, 28], [64, 38], [148, 114], [30, 44]]) things.push({ kind: 'cap', x, y, a: x });
for (const [x, y, a] of [[120, 14, .3], [140, 21, -.4], [160, 13, .15], [109, 60, 1.2], [13, 88, 1.5], [195, 72, 1.7]]) things.push({ kind: 'match', x, y, a });

export const STREET: Street = {
  name: 'Via Sette', w: 210, h: 132,
  solids: [
    box('books', 150, 0, 112, 18, 8, .005), box('matchbox', 78, 19.5, 34, 23, 5.5, -.03), box('matchbox2', 37, 16, 40, 28, 5, .02), box('book3', 2, 22, 14, 36, 6, -.02),
    box('bank', 0, 60, 14, 38, 7), box('book', 0, 104, 13, 46, 5, .02), box('paper', 64, 131, 134, 16, 5, .004), box('book2', 172, 131.5, 76, 16, 6, -.006),
    box('tide', 208, 32, 14, 46, 7, .01), box('ruler', 208, 98, 13, 60, 4), box('cigs', 129, 50, 32, 47, 8, .03), box('cigs2', 168, 50, 29, 47, 7, -.02),
    disc('ashtray', 170, 97, 9.6, 5), disc('cup', 80, 57, 12.6, 12), box('matchbox3', 36, 68, 24, 39, 5.5, .02), box('cards2', 49, 97, 48, 18, 5, 0), box('tin', 98, 97, 35, 18, 5, -.02),
  ],
  ramps: [{ x: 191.5, y: 53, len: 30, w: 15, h: 2.3, rot: Math.PI / 2 }],
  cloths: [{ x: 196, y: 53, w: 28, d: 17, grip: .55 }],
  things, start: [44, 114, 0],
  line: [[30, 114], [90, 113], [140, 113], [172, 114.5], [186, 107], [192, 92], [192, 60], [192, 32], [186, 20.5], [172, 17], [140, 17.5], [118, 17.5], [106, 24], [103.5, 40], [102.5, 60], [96, 74], [82, 79], [66, 74.5], [58.5, 62], [57, 50], [49, 40.5], [34, 38.5], [21, 41], [16, 52], [15.5, 90], [18.5, 108]],
};
