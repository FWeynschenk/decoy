// Puts a table together: roadblocks, bridge rails, and something low along the water.
import { bank, box, type CopPut, type Put, type Ramp, type River, type Solid, type Town } from './world.ts';
import type { Pt } from './math.ts';

export const PI = Math.PI, W = 220, H = 132;
/** Two cars across a road, with a gap that only fits a car on two wheels. `a` is the way the road runs. */
export const block = (x: number, y: number, a: number, post: number): CopPut[] => [-4.7, 4.7].map(o => ({ x: x - Math.sin(a) * o, y: y + Math.cos(a) * o, a: a + PI / 2, post }));
type Spec = Pick<Town, 'id' | 'name' | 'line' | 'pay' | 'boat' | 'starts' | 'cops' | 'sea' | 'warn' | 'pins' | 'heli'> & { bank: Solid; more?: Solid[]; ramps?: Ramp[]; notes: Town['notes'] };
export const job = (t: Pick<Town, 'look' | 'river' | 'ramps' | 'lanes' | 'notes'> & { solids: Solid[]; things: Put[] }, s: Spec): Town => { const { bank: b, more = [], ...rest } = s, solids = [b, ...t.solids, ...more]; return { ...t, ...rest, w: W, h: H, solids, notes: [...t.notes, ...s.notes], things: t.things.filter(o => solids.every(q => Math.hypot(q.x - o.x, q.y - o.y) > 0)) }; };
/** Low rails along both sides of a bridge. */
export const rails = (r: Ramp): Solid[] => [-1, 1].map(s => box('rail', r.x - Math.sin(r.rot) * s * (r.w / 2 + .8), r.y + Math.cos(r.rot) * s * (r.w / 2 + .8), r.len - 13, 1.4, 1.5, r.rot, .5));

/** Something low along the water, so nobody drives in by accident. It leaves the crossings open. */
export function quay(kind: string, r: River, runs: Pt[]): Solid[] {
  const o: Solid[] = []; for (const [a, b] of runs) for (const s of [0, 1] as const) { const n = Math.max(1, Math.round((b - a) / 15)), at = (k: number): Pt => { const v = a + (b - a) * k / n, w = bank(r, v)[s] + (s ? 1 : -1); return r.turn ? [v, w] : [w, v]; }; for (let k = 0; k < n; k++) { const [x0, y0] = at(k), [x1, y1] = at(k + 1); o.push(box(kind, (x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) + .3, 2, 2, Math.atan2(y1 - y0, x1 - x0), .5)); } } return o;
}
