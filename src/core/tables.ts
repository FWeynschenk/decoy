// The other tables. A table is what lies there; a job on it says where the money is, where the boat waits and where the police stand.
import { bank, box, disc, type CopPut, type Put, type Ramp, type River, type Solid, type Town } from './world.ts';
import { arc, litter } from './litter.ts';
import { TOWN } from './town.ts';
import type { Pt } from './math.ts';

const PI = Math.PI, W = 220, H = 132;
/** Two cars across a road, with a gap that only fits a car on two wheels. `a` is the way the road runs. */
const block = (x: number, y: number, a: number, post: number): CopPut[] => [-4.7, 4.7].map(o => ({ x: x - Math.sin(a) * o, y: y + Math.cos(a) * o, a: a + PI / 2, post }));
type Spec = Pick<Town, 'id' | 'name' | 'line' | 'pay' | 'boat' | 'starts' | 'cops' | 'sea'> & { bank: Solid; more?: Solid[]; ramps?: Ramp[]; notes: Town['notes'] };
const job = (t: Pick<Town, 'look' | 'river' | 'ramps' | 'lanes' | 'notes'> & { solids: Solid[]; things: Put[] }, s: Spec): Town => { const { bank: b, more = [], ...rest } = s, solids = [b, ...t.solids, ...more]; return { ...t, ...rest, w: W, h: H, solids, notes: [...t.notes, ...s.notes], things: t.things.filter(o => solids.every(q => Math.hypot(q.x - o.x, q.y - o.y) > 0)) }; };
/** Low rails along both sides of a bridge. */
const rails = (r: Ramp): Solid[] => [-1, 1].map(s => box('rail', r.x - Math.sin(r.rot) * s * (r.w / 2 + .8), r.y + Math.cos(r.rot) * s * (r.w / 2 + .8), r.len - 13, 1.4, 1.5, r.rot, .5));

/** Something low along the water, so nobody drives in by accident. It leaves the crossings open. */
function quay(kind: string, r: River, runs: Pt[]): Solid[] {
  const o: Solid[] = []; for (const [a, b] of runs) for (const s of [0, 1] as const) { const n = Math.max(1, Math.round((b - a) / 15)), at = (k: number): Pt => { const v = a + (b - a) * k / n, w = bank(r, v)[s] + (s ? 1 : -1); return r.turn ? [v, w] : [w, v]; }; for (let k = 0; k < n; k++) { const [x0, y0] = at(k), [x1, y1] = at(k + 1); o.push(box(kind, (x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) + .3, 2, 2, Math.atan2(y1 - y0, x1 - x0), .5)); } } return o;
}

// ---------- the bar: red wine right across the marble ----------
const wine: River = { left: [[84, -40], [90, 12], [101, 46], [113, 82], [121, 118], [124, 180]], right: [[100, -40], [105.5, 12], [118, 46], [130, 82], [139, 118], [143, 180]] };
const knife: Ramp = { x: 111.5, y: 52, len: 42, w: 15, h: .8, rot: 0, flat: 12 }, card: Ramp = { x: 128, y: 108, len: 42, w: 15, h: .8, rot: 0, flat: 12 }, tray: Ramp = { x: 81.5, y: 13, len: 15, w: 13, h: 3.4, rot: 0, cut: true };
const L1 = litter(); L1.dominoes(arc(30, 38, 21, .25, 1.75, 14)); L1.dominoes([[166, 57.5], [200, 57.5]]); L1.dominoes([[60, 117], [92, 117]]); L1.heap('bean', 92, 70, 4, 46, 5); L1.heap('bean', 150, 58, 2.6, 22, 77); L1.heap('sugar', 178, 104, 4, 9, 33); L1.heap('sugar', 58, 13, 3.4, 7, 12); L1.wall(146, 119, 5, 4); L1.wall(36, 84, 4, 3);
L1.put('cork', [[14, 58], [88, 42], [141, 80], [172, 13], [207, 62], [97, 118]]); L1.put('cap', [[70, 57], [20, 116], [134, 20], [164, 88], [208, 112], [52, 90]]); L1.put('match', [[80, 90, .6], [160, 20, 2.2], [200, 96, 1.2]]);
const CAFE = {
  look: 'cafe' as const, river: wine, ramps: [knife, card, tray], things: L1.things,
  solids: [
    box('menu', 44, -4.5, 78, 17, 3, .004), box('news', 170, -5, 96, 17, 4, -.004), box('news2', 54, 136.6, 96, 17, 4, .004), box('menu2', 182, 136.6, 66, 17, 3, -.006),
    disc('cup', 30, 38, 14, 12), disc('sugarbowl', 66, 34, 10, 9), disc('plate', 70, 84, 17, 6), box('napkins', 28, 100, 26, 18, 9, .04), disc('coaster', 38, 69, 7.5, 3), box('cigs2', 97.6, 97, 15, 22, 6, .08),
    disc('ashtray', 146, 36, 12, 5), box('bottle', 185, 32, 49, 14, 12, .02, 6.8), disc('cup', 180, 82, 15, 12), disc('coaster', 153, 78, 8, 3), box('cards2', 160, 96, 20, 9, 3, -.05), box('matchbox', 200, 108, 19, 14, 5, .05),
    ...rails(knife), ...rails(card), ...quay('straw', wine, [[20.6, 43.6], [60.4, 99.6], [116.4, 128]]),
  ],
  lanes: [[8, 13, 70, 13], [118, 13, 214, 13], [10, 57, 92, 55], [130, 53, 214, 56], [12, 119, 108, 115], [148, 111, 180, 116], [49, 18, 51, 110], [131, 20, 142, 100], [208, 20, 210, 116], [166, 50, 168, 112], [12, 20, 12, 112]] as [number, number, number, number][],
  notes: [['Corso Vino', 58, 60, 60, -.02, false], ['Lungo', 193, 60, 60, .02, false], ['Zucchero', 26, 14.5, 56, 0, false]] as Town['notes'],
};
export const CAFE1 = job(CAFE, {
  id: 'cafe1', name: 'Last round at Lina\'s', line: 'The till is full. So is the floor.', pay: 80, sea: 1, bank: box('till', 0, 80, 15, 34, 9), boat: [212, 14, 8.5],
  starts: [[17, 80, 0], [56, 57, 0], [213, 112, -PI / 2], [40, 13, 0], [84, 112, 0]],
  cops: [...block(110.5, 52, 0, 1), ...block(127, 108, 0, 2), { x: 68, y: 13, a: PI / 2, post: 3 }, { x: 142, y: 60, a: PI / 2, wait: 3.6 }, { x: 168, y: 66, a: -PI / 2, wait: 3.2 }, { x: 213, y: 42, a: PI / 2, wait: 3.6 }],
  notes: [['till', 20, 70, 84, -.12, true], ['boat!', 192, 8, 78, -.03, true], ['fly?', 62, 22, 80, -.08, true], ['police?', 138, 45, 56, .06, true]],
});
export const CAFE2 = job(CAFE, {
  id: 'cafe2', name: 'The wrong table', line: 'From the back room to the door, against the traffic.', pay: 100, sea: -1, bank: box('till', 221, 84, 15, 30, 9), boat: [8, 116, 8.5],
  starts: [[204, 84, PI], [100, 74, PI * .55], [14, 70, PI / 2], [190, 13, PI], [160, 118, PI]],
  cops: [...block(110.5, 52, 0, 1), ...block(127, 108, 0, 2), { x: 100, y: 116, a: PI, wait: 3.4 }, { x: 50, y: 56, a: 0, wait: 3 }, { x: 8, y: 92, a: PI / 2, wait: 4 }, { x: 49, y: 100, a: PI / 2, wait: 5 }],
  notes: [['till', 200, 73, 84, .1, true], ['boat!', 22, 106, 78, -.03, true], ['police?', 138, 45, 56, .06, true], ['police?', 112, 99, 56, -.05, true]],
});

// ---------- the workbench: an open zip from side to side ----------
const zip: River = { turn: true, left: [[66, -40], [66, 20], [58, 44], [56, 90], [59, 150], [57.5, 200], [58, 270]], right: [[66, -40], [66, 20], [74, 44], [73, 90], [76, 150], [71.5, 200], [72, 270]] };
const steel = (x: number): Ramp => ({ x, y: 66, len: 40, w: 15, h: .8, rot: PI / 2, flat: 11 }), plank: Ramp = { x: 200, y: 47, len: 15, w: 13, h: 3.3, rot: PI / 2, cut: true }, s1 = steel(74), s2 = steel(150);
const L2 = litter(); L2.dominoes([[98, 50.5], [126, 50.5]]); L2.dominoes(arc(52, 28, 21, .4, 1.75, 13)); L2.dominoes([[176, 118], [176, 96]]); L2.dominoes([[60, 81.5], [30, 81.5]]); L2.heap('bean', 108, 82, 3.6, 44, 9); L2.heap('bean', 178, 13, 2.8, 24, 60); L2.heap('sugar', 136, 82, 4, 8, 21); L2.heap('sugar', 26, 50, 3, 6, 71); L2.wall(100, 119, 5, 4); L2.wall(166, 50, 4, 3);
L2.put('cork', [[70, 13], [114, 13], [66, 118], [140, 119], [208, 84], [14, 96]]); L2.put('cap', [[34, 52], [86, 48], [140, 13], [60, 90], [120, 118], [172, 84], [206, 100]]); L2.put('match', [[110, 48, .3], [90, 84, 1.9], [160, 118, .4], [210, 30, 1.3]]);
const BENCH = {
  look: 'bench' as const, river: zip, ramps: [s1, s2, plank], things: L2.things,
  solids: [
    box('toolbox', 60, -5, 120, 17, 9, .003), box('saw', 176, -4.5, 84, 16, 3, -.004), box('level', 70, 136.6, 120, 17, 6, -.003), box('sand', 184, 136.6, 64, 17, 3, .006),
    disc('paint', 50, 28, 14, 14), disc('tape', 93, 30, 12, 6), box('wood', 131, 30, 32, 21, 8, .03), box('screws', 173, 30, 22, 26, 6, -.03),
    box('battery', 42, 102, 36, 18, 9, .02), disc('spool', 87, 101, 12, 9), box('sandblock', 126, 101, 34, 19, 7, -.04), box('padlock', 158, 104.5, 15, 16, 5), disc('shackle', 158, 95, 6, 3), disc('paint', 193, 101, 11, 14),
    ...rails(s1), ...rails(s2), ...quay('teeth', zip, [[30, 65.6], [82.4, 141.6], [158.4, 192.4], [207.6, 219]]), box('slider', 24, 66, 14, 13, 3.4),
  ],
  lanes: [[8, 13, 214, 13], [8, 49, 190, 48], [10, 83, 214, 83], [10, 120, 214, 120], [28, 18, 27, 46], [74, 18, 74, 46], [110, 18, 110, 46], [153, 18, 153, 46], [192, 18, 196, 38], [68, 86, 67, 116], [104, 86, 104, 116], [146, 86, 145, 116], [176, 86, 176, 116], [209, 86, 209, 116], [12, 86, 12, 116]] as [number, number, number, number][],
  notes: [['Zip Street', 118, 44, 58, 0, false], ['Lower Pocket', 38, 87.5, 58, 0, false], ['Hem', 100, 123.5, 58, 0, false]] as Town['notes'],
};
export const BENCH1 = job(BENCH, {
  id: 'bench1', name: 'The lock on the bench', line: 'Mind the gap. It has teeth.', pay: 80, sea: 1, bank: box('till', 0, 22, 15, 32, 9), boat: [212, 116, 8.5],
  starts: [[17, 13, 0], [96, 83, PI], [208, 86, PI / 2], [110, 18, PI / 2], [140, 120, PI]],
  cops: [...block(74, 66, PI / 2, 1), ...block(150, 66, PI / 2, 2), ...block(8.5, 66, PI / 2, 4), { x: 200, y: 36, a: 0, post: 3 }, { x: 104, y: 100, a: PI / 2, wait: 4 }, { x: 176, y: 90, a: -PI / 2, wait: 4.2 }, { x: 208, y: 104, a: -PI / 2, wait: 5 }],
  notes: [['the lock', 24, 22.5, 70, -.1, true], ['boat!', 194, 109, 78, -.03, true], ['fly?', 186, 41, 76, -.08, true], ['police?', 90, 56, 56, .06, true]],
});
export const BENCH2 = job(BENCH, {
  id: 'bench2', name: 'Up the trouser leg', line: 'Everything that can go wrong is already there.', pay: 100, sea: 1, bank: box('till', 0, 104, 15, 34, 9), boat: [212, 13, 8.5],
  ramps: [s1, s2], more: quay('teeth', zip, [[190, 210]]),
  starts: [[15, 100, -PI / 2], [40, 49, 0], [212, 40, -PI / 2], [68, 112, -PI / 2], [150, 13, PI]],
  cops: [...block(74, 66, PI / 2, 1), ...block(150, 66, PI / 2, 2), ...block(8.5, 66, PI / 2, 4), { x: 110, y: 30, a: -PI / 2, wait: 3 }, { x: 153, y: 28, a: PI / 2, wait: 3.4 }, { x: 190, y: 14, a: PI, wait: 3.6 }, { x: 208, y: 52, a: -PI / 2, wait: 4.4 }],
  notes: [['the lock', 27, 93, 70, -.1, true], ['boat!', 193, 7, 78, -.03, true], ['police?', 90, 78, 56, .06, true], ['police?', 166, 56, 56, -.05, true]],
});
export const JOBS: Record<string, Town> = Object.fromEntries([TOWN, CAFE1, CAFE2, BENCH1, BENCH2].map(t => [t.id, t]));
/** Three nights. On the first there is no choice; that is where the idea is learned. */
export const NIGHTS: string[][] = [['via'], ['cafe1', 'bench1'], ['cafe2', 'bench2']];
