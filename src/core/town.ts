// The first job: a cash box, a necktie to cross, and a paper boat that leaves after fifteen seconds.
import { bank, box, disc, type Put, type River, type Solid, type Town } from './world.ts';
import { rnd, type Pt } from './math.ts';

const things: Put[] = [], solids: Solid[] = [], PI = Math.PI;
/** A row of dominoes along a line, each facing the next. */
function dominoes(p: Pt[], gap = 2.7) { let L = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); for (; L < l; L += gap) things.push({ kind: 'domino', x: ax + (bx - ax) * L / l, y: ay + (by - ay) * L / l, a }); L -= l; } }
const arc = (x: number, y: number, r: number, a0: number, a1: number, n = 14): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
function heap(kind: 'bean' | 'sugar', x: number, y: number, r: number, n: number, seed: number) { for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) { const a = rnd(seed + i + k * 97) * 6.283, d = Math.sqrt(rnd(seed + i * 3 + 1 + k * 31)) * r, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (k < 39 && kind === 'sugar' && things.some(o => o.kind === 'sugar' && Math.hypot(o.x - px, o.y - py) < 2.5)) continue; things.push({ kind, x: px, y: py, a: rnd(seed + i * 7) * 6.283 }); break; } }

// ---------- town ----------
const river: River = { left: [[142, -40], [140, 12], [141, 56], [143, 108], [142, 180]], right: [[158, -40], [156, 12], [157, 56], [159, 108], [160, 180]] };
solids.push(
  // the rim: things that lie around the map
  box('books', 58, -4.5, 124, 17, 8, .004), box('book3', 192, -4.5, 58, 17, 6, -.01), box('ruler', 1, 30, 13, 56, 4, .01), box('bank', 0, 84, 15, 36, 7), box('book', 0, 121, 14, 32, 5, -.01), box('paper', 60, 125, 128, 17, 5, .004), box('book2', 192, 125.5, 62, 17, 6, -.006),
  // west of the river
  box('matchbox', 38, 30, 31, 24, 5.5, -.03), box('matchbox2', 90, 32, 41, 26, 5, .025), disc('cup', 50, 67, 14, 12), box('cards2', 46, 97.5, 39, 11, 4, .02), box('cigs', 86, 76, 20, 30, 8, .02), box('tin', 117.5, 75, 16.5, 34, 5, -.02),
  // east of it
  box('cards', 187, 36, 22, 29, 5, .03), disc('ashtray', 187, 84, 12, 5),
);
/** Pencils along the water, and matches along the bridges, so nobody drives in by accident. */
function quay(side: 0 | 1, y0: number, y1: number) { const o = side ? 1.1 : -1.1, x0 = bank(river, y0)[side] + o, x1 = bank(river, y1)[side] + o, l = Math.hypot(x1 - x0, y1 - y0); solids.push(box('pencil', (x0 + x1) / 2, (y0 + y1) / 2, l, 2.2, 2.2, Math.atan2(y1 - y0, x1 - x0), .5)); }
for (const s of [0, 1] as const) { quay(s, 20, 46.6); quay(s, 61.4, 100.6); }
for (const [x, y] of [[149, 46.4], [149, 61.6], [151, 100.4], [151, 115.6]]) solids.push(box('rail', x, y, 21, 1.4, 1.5, 0, .5));

// ---------- things to hit ----------
dominoes([[31, 113.8], [60, 113.8]]); dominoes(arc(199, 98, 12, 1.5, .05, 10)); dominoes([[70, 6.8], [106, 6.8]]); dominoes([[27, 44.6], [50, 44.2]]);
heap('bean', 70, 51, 3.4, 40, 3); heap('bean', 101, 96, 2.4, 20, 90); heap('sugar', 168, 34, 4, 8, 41); heap('sugar', 24, 53, 3, 5, 17);
for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) things.push({ kind: 'sugar', x: 114 + j * 2.15 + i * 1.07, y: 96.5, a: 0, z: i * 1.9 });
for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) things.push({ kind: 'sugar', x: 209 + j * 2.1, y: 62 + i * 2.1, a: 0 });
for (const [x, y] of [[69, 99], [71, 64], [128, 61], [175, 53.5], [203, 72]]) things.push({ kind: 'cork', x, y, a: 0 });
for (const [x, y] of [[28, 108], [106, 54], [62, 24], [171, 70], [180, 13], [131, 38]]) things.push({ kind: 'cap', x, y, a: x });
for (const [x, y, a] of [[101, 70, 1.4], [61, 36, 1.1], [44, 13, .2], [190, 60, -.3]]) things.push({ kind: 'match', x, y, a });

export const TOWN: Town = {
  name: 'The Via Sette job', w: 220, h: 132, solids, river, things,
  ramps: [{ x: 149, y: 54, len: 34, w: 14, h: .8, rot: 0, flat: 9 }, { x: 151, y: 108, len: 34, w: 14, h: .8, rot: 0, flat: 9 }, { x: 132.5, y: 12.5, len: 15, w: 13, h: 3.3, rot: 0, cut: true }],
  boat: [212, 14, 8.5],
  starts: [[17, 87, 0], [132, 88, -PI / 2], [206, 104, -PI / 2], [30, 12.5, 0], [92, 108, 0]],
  cops: [
    { x: 149, y: 50.4, a: PI / 2, post: 1 }, { x: 149, y: 57.6, a: PI / 2, post: 1 }, { x: 151, y: 104.4, a: PI / 2, post: 2 }, { x: 151, y: 111.6, a: PI / 2, post: 2 }, { x: 122.5, y: 12.5, a: PI / 2, post: 3 },
    { x: 119, y: 32, a: PI / 2, wait: 4.4 }, { x: 167, y: 88, a: -PI / 2, wait: 3.2 }, { x: 206, y: 40, a: PI / 2, wait: 4 },
  ],
  notes: [
    ['Calle Mayor', 96, 50.4, 64, .02, false], ['Rue du Port', 86, 110, 66, .01, false], ['Via Sette', 84, 14.4, 62, 0, false], ['Kade', 166, 76, 62, PI / 2, false],
    ['bank', 19, 77, 88, -.12, true], ['boat, 15 s!', 188, 7.5, 78, -.03, true], ['jump?', 118, 21, 84, -.08, true], ['police?', 171, 47, 60, .06, true], ['police?', 172, 114, 60, -.05, true],
  ],
};

/** The plan the computer drives, for the title and the tests: over the jump, with everybody else out of the way. */
export const SHOW: number[][][] = [[[17, 50], [18, 16], [40, 12.5], [108, 12.5], [168, 12.5, 1]], [[20, 104], [30, 109], [140, 108]], [[206, 70], [206, 48]], [[108, 12.5], [168, 12.5, 1]], [[101, 90], [101, 60], [130, 54]]];
