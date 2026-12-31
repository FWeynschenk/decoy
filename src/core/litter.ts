// Puts loose things on a table: rows of dominoes, heaps of beans and sugar.
import type { Put, ThingKind } from './world.ts';
import { rnd, type Pt } from './math.ts';

export const arc = (x: number, y: number, r: number, a0: number, a1: number, n = 14): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
export function litter() {
  const things: Put[] = [];
  /** A row of dominoes along a line, each facing the next. */
  function dominoes(p: Pt[], gap = 2.7) { let L = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); for (; L < l; L += gap) things.push({ kind: 'domino', x: ax + (bx - ax) * L / l, y: ay + (by - ay) * L / l, a }); L -= l; } }
  function heap(kind: 'bean' | 'sugar', x: number, y: number, r: number, n: number, seed: number) { for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) { const a = rnd(seed + i + k * 97) * 6.283, d = Math.sqrt(rnd(seed + i * 3 + 1 + k * 31)) * r, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (k < 39 && kind === 'sugar' && things.some(o => o.kind === 'sugar' && Math.hypot(o.x - px, o.y - py) < 2.5)) continue; things.push({ kind, x: px, y: py, a: rnd(seed + i * 7) * 6.283 }); break; } }
  /** Cubes stacked into a little wall. */
  function wall(x: number, y: number, n: number, high: number) { for (let i = 0; i < high; i++) for (let j = 0; j < n - i; j++) things.push({ kind: 'sugar', x: x + j * 2.15 + i * 1.07, y, a: 0, z: i * 1.9 }); }
  const put = (kind: ThingKind, list: number[][]) => { for (const [x, y, a] of list) things.push({ kind, x, y, a: a ?? x }); };
  return { things, dominoes, heap, wall, put };
}
