import { box, round, shape, type Pt, type Solid, type Town } from './map.ts';
const PI = Math.PI;
/** Deterministic pseudo random, for looks only. */
export const rnd = (n: number) => { let h = Math.imul(n | 0, 374761393) + 668265263; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
type R4 = [number, number, number, number];
const span = ([x0, y0, x1, y1]: R4, h: number, kind = 'block', r = 3) => box((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, h, kind, r);

// 1. Supergraphic: a wide modernist grid with a round plaza to slide around.
export const SUPER: Town = (() => {
  const s: Solid[] = [];
  const cols: Pt[] = [[14, 48], [62, 96], [110, 144]], rows: Pt[] = [[17, 41], [55, 79], [93, 117]];
  const H = [[13, 7, 16], [9, 0, 11], [6, 15, 8]];
  rows.forEach(([y0, y1], j) => cols.forEach(([x0, x1], i) => { if (i === 1 && j === 1) { s.push(round(79, 67, 8.5, 1, 'plaza')); return; } s.push(span([x0, y0, x1, y1], H[j][i], 'block', 5)); }));
  s.push(span([198, 17, 222, 41], 10, 'block', 5), span([198, 55, 222, 79], 6, 'block', 5), span([198, 93, 222, 117], 14, 'block', 5));
  for (const [x0, x1, h] of [[-4, 48, 9], [62, 96, 6], [110, 146, 12], [198, 226, 7]]) s.push(span([x0, -26, x1, 3], h, 'edge', 4));
  for (const [x0, x1, h] of [[-4, 48, 5], [62, 96, 8], [110, 146, 4], [198, 226, 6]]) s.push(span([x0, 131, x1, 158], h, 'edge', 4));
  s.push(span([-30, 14, 0, 53], 8, 'edge', 4), span([-30, 57, 0, 77], 12, 'bank', 2), span([-30, 81, 0, 120], 6, 'edge', 4));
  return { name: 'Supergraphic', w: 250, h: 134, solids: s, water: [{ poly: [[160, -40], [182, -40], [182, 180], [160, 180]], r: 0 }, { poly: [[240, -40], [300, -40], [300, 180], [240, 180]], r: 0 }],
    bridges: [{ x: 171, y: 48, w: 38, d: 13, rot: 0 }, { x: 171, y: 124, w: 38, d: 13, rot: 0 }], bank: [2, 67], exit: [234, 67], exitR: 9,
    starts: [[7, 70, -PI / 2], [103, 128, -PI / 2], [151, 128, -PI / 2], [7, 124, 0], [151, 128, -PI / 2]],
    cops: [{ x: 171, y: 45, a: PI / 2, post: 1 }, { x: 171, y: 51.4, a: PI / 2, post: 1 }, { x: 171, y: 121, a: PI / 2, post: 1 }, { x: 171, y: 127.4, a: PI / 2, post: 1 }, { x: 7, y: 10, a: PI, wait: .4 }, { x: 55, y: 86, a: 0, wait: 5.2 }, { x: 228, y: 120, a: PI, wait: 4 }],
    plans: [[[7, 48], [55, 48], [103, 48], [171, 48]], [[103, 86], [103, 48], [171, 48]], [[7, 124]], [[55, 124], [55, 86], [103, 86], [151, 86]], [[151, 86]]] };
})();

// 2. The plan on the table: whatever was lying around, never quite straight.
export const TABLE: Town = (() => {
  const s: Solid[] = [];
  const o = (x: number, y: number, w: number, d: number, h: number, kind: string, rot: number) => s.push(box(x, y, w, d, h, kind, .6, rot));
  o(31, 28, 33, 21, 11, 'cigs', .05); o(77, 27, 32, 22, 6, 'matchbox', -.07); o(120, 26, 22, 24, 9, 'cards', .1);
  o(33, 66, 24, 17, 5.5, 'matchbox2', -.12); s.push(round(73, 65, 11.5, 20, 'glass')); o(113, 67, 30, 18, 12, 'cigs2', .04);
  o(28, 103, 28, 19, 7, 'cards2', .08); o(69, 103, 34, 17, 8, 'tin', -.05); o(112, 104, 25, 20, 9, 'dice', 0);
  o(188, 27, 20, 25, 10, 'cigs3', -.06); s.push(round(191, 66, 9.5, 5, 'ashtray')); o(187, 103, 24, 21, 6, 'matchbox3', .1);
  o(-7, 66, 13, 30, 9, 'bank', 0); o(-4, 24, 8, 34, 5, 'ruler', .02); o(-5, 108, 9, 32, 7, 'book', -.03);
  o(60, -8, 118, 16, 8, 'books', .01); o(190, -8, 40, 15, 6, 'book2', -.02); o(62, 141, 120, 16, 7, 'paper', -.01); o(192, 141, 44, 16, 7, 'book3', .02);
  return { name: 'The plan', w: 232, h: 132, solids: s, water: [{ poly: [[142, -40], [162, -40], [157, 20], [160, 60], [167, 100], [164, 180], [144, 180], [147, 100], [140, 60], [137, 20]], r: 1 }, { poly: [[222, -40], [280, -40], [280, 180], [219, 180], [221, 90], [218, 50]], r: 0 }],
    bridges: [{ x: 149, y: 46, w: 42, d: 12, rot: .06 }, { x: 156, y: 86, w: 42, d: 12, rot: -.05 }], bank: [2, 66], exit: [213, 66], exitR: 8,
    starts: [[8, 72, -PI / 2], [93, 125, -PI / 2], [54, 2.5, PI / 2], [8, 124, 0], [132, 124, -PI / 2]],
    cops: [{ x: 149.5, y: 43, a: PI / 2, post: 1 }, { x: 149, y: 49.3, a: PI / 2, post: 1 }, { x: 156.5, y: 83, a: PI / 2, post: 1 }, { x: 156, y: 89.3, a: PI / 2, post: 1 }, { x: 132, y: 9, a: 0, wait: 3.3 }, { x: 8, y: 9, a: PI, wait: 5 }, { x: 208, y: 115, a: PI, wait: 3.6 }],
    plans: [[[8, 47], [54, 46], [95, 46], [149, 46]], [[93, 86], [95, 46], [149, 46]], [[132, 85]], [[50, 122], [50, 86], [92, 86], [132, 86]], [[132, 86]]] };
})();

// 3. Heat: a dense downtown cut by a slanting river.
export const HEAT: Town = (() => {
  const s: Solid[] = []; let k = 0;
  const X: Pt[] = [[13, 35], [48, 70], [83, 105], [118, 140]], Y: Pt[] = [[13, 33], [46, 66], [79, 99], [112, 132]];
  const cut = (y: number) => 172 - y * .16;
  for (const [y0, y1] of Y) { for (const [x0, x1] of X) { k++; if (k === 6) { s.push(round(59, 56, 6.5, 2, 'fountain')); continue; } if (k === 11) { s.push(box(94, 82.5, 21, 7, 9, 'block', 1), box(94, 95.5, 21, 7, 17, 'block', 1)); continue; } s.push(span([x0, y0, x1, y1], 7 + rnd(k * 7) * 26, 'block', 1.5)); }
    s.push(span([206, y0, 236, y1], 8 + rnd(k * 31) * 16, y0 === 46 ? 'tanks' : 'block', 1.5)); }
  for (let i = 0; i < 8; i++) { const x0 = 13 + i * 35; if (x0 > 130 && x0 < 200) continue; s.push(span([x0, -24, x0 + 22, 1], 10 + rnd(i + 90) * 20, 'edge', 1.5), span([x0, 145, x0 + 22, 170], 6 + rnd(i + 70) * 10, 'edge', 1.5)); }
  s.push(span([-26, 13, 0, 33], 14, 'edge', 1.5), span([-26, 46, 0, 66], 10, 'edge', 1.5), span([-26, 69, 0, 99], 18, 'bank', 1), span([-26, 112, 0, 132], 9, 'edge', 1.5));
  return { name: 'Heat', w: 262, h: 145, solids: s, water: [{ poly: [[160, -40], [184, -40], [cut(180) + 14, 180], [cut(180) - 12, 180]], r: 0 }, { poly: [[250, -40], [320, -40], [320, 190], [250, 190]], r: 0 }],
    bridges: [{ x: 168, y: 39.5, w: 48, d: 12.5, rot: 0 }, { x: 156.6, y: 105.5, w: 48, d: 12.5, rot: 0 }], bank: [2, 84], exit: [244, 72], exitR: 9,
    starts: [[6.5, 88, -PI / 2], [111, 139, -PI / 2], [76, 139, -PI / 2], [6.5, 138, 0], [41, 6, PI / 2]],
    cops: [{ x: 168, y: 36.4, a: PI / 2, post: 1 }, { x: 168, y: 42.8, a: PI / 2, post: 1 }, { x: 156.6, y: 102.4, a: PI / 2, post: 1 }, { x: 156.6, y: 108.8, a: PI / 2, post: 1 }, { x: 76, y: 6.5, a: PI, wait: 3.4 }, { x: 146, y: 105.5, a: PI / 2, wait: 3.3 }, { x: 242, y: 130, a: PI, wait: 4.7 }],
    plans: [[[6.5, 72], [41, 72], [76, 72], [76, 40], [111, 39.5], [168, 39.5]], [[111, 105], [111, 72], [113, 42], [168, 39.5]], [[41, 72.5], [198, 72]], [[41, 138], [41, 105], [76, 105], [76, 72], [111, 72]], [[76, 105], [111, 105]]] };
})();

// 4. Paperback: a resort above the sea, with a harbour at the end of the road.
export const COAST: Town = (() => {
  const s: Solid[] = []; const v = (x: number, y: number, w: number, d: number, h: number, rot: number, kind = 'house') => s.push(box(x, y, w, d, h, kind, 2, rot));
  v(24, 24, 22, 20, 9, .06); v(57, 22, 26, 18, 7, -.04); v(92, 24, 24, 21, 12, .05, 'hotel'); v(126, 22, 24, 19, 8, -.05);
  v(25, 61, 22, 24, 7, 0); s.push(shape([[45, 52], [70, 49], [71, 71], [46, 73]], 8, 'house', 2)); s.push(round(94, 61, 9, 1, 'garden')); v(127, 60, 23, 25, 10, .04);
  v(26, 97, 24, 17, 6, .03); v(60, 98, 27, 17, 9, -.03, 'hotel'); v(94, 97, 22, 18, 7, .05); v(127, 98, 23, 17, 6, -.02);
  v(194, 24, 22, 22, 7, .05); v(193, 61, 22, 24, 9, -.03); v(194, 98, 23, 18, 7, .03);
  for (let i = 0; i < 7; i++) { if (i === 4) continue; v(20 + i * 35, -9, 29, 20, 6 + rnd(i + 5) * 7, (rnd(i) - .5) * .08, 'edge'); }
  v(-10, 24, 18, 34, 8, 0, 'edge'); v(-10, 61, 18, 26, 11, 0, 'bank'); v(-10, 98, 18, 30, 7, 0, 'edge');
  return { name: 'Paperback', w: 240, h: 126, solids: s, water: [{ poly: [[146, -40], [168, -40], [172, 40], [170, 90], [178, 116], [240, 118], [240, 220], [-60, 220], [-60, 121], [140, 119], [150, 90], [148, 40]], r: 0 }, { poly: [[224, -40], [320, -40], [320, 220], [224, 220]], r: 0 }],
    bridges: [{ x: 160, y: 41, w: 48, d: 12.5, rot: 0 }, { x: 160, y: 81, w: 48, d: 12.5, rot: 0 }], bank: [2, 61], exit: [214, 62], exitR: 9,
    starts: [[6, 66, -PI / 2], [110, 113, -PI / 2], [77, 120, -PI / 2], [6, 113, 0], [143, 112, -PI / 2]],
    cops: [{ x: 160, y: 37.8, a: PI / 2, post: 1 }, { x: 160, y: 44.2, a: PI / 2, post: 1 }, { x: 160, y: 77.8, a: PI / 2, post: 1 }, { x: 160, y: 84.2, a: PI / 2, post: 1 }, { x: 143, y: 82, a: 0, wait: 1.5 }, { x: 110, y: 6, a: PI / 2, wait: 3.7 }, { x: 209, y: 112, a: PI, wait: 4.9 }],
    plans: [[[6, 42], [40, 40], [109, 40], [160, 41]], [[110, 81], [112, 41], [160, 41]], [[110, 112], [143, 41], [77, 82]], [[42, 111], [42, 82], [77, 82], [110, 81]], [[143, 81]]] };
})();
