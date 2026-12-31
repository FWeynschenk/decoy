// The table as the car feels it: solid things, slopes and slippery cloth. Units are toy metres; x runs east, y runs south.
import { clamp, smooth, type Pt } from './math.ts';

export interface Solid { kind: string; x: number; y: number; w: number; d: number; h: number; rot: number; round: boolean; poly: Pt[]; r: number }
/** A ruler to drive on; `len` runs along `rot`. Plain: laid over a pencil, up and down again. `flat`: a bridge, level for that far from the middle. `cut`: a jump, up and then nothing. */
export interface Ramp { x: number; y: number; len: number; w: number; h: number; rot: number; flat?: number; cut?: boolean }
/** The river: its two banks as x for every y. `turn`: it runs from west to east, and the banks are y for every x. */
export interface River { left: Pt[]; right: Pt[]; turn?: boolean }
/** What a trick leaves on the table, from the moment `t` on. `gone`: when somebody knocked it away. */
export interface Drop extends Ramp { t: number; by: number; gone: number }
export interface Spill { x: number; y: number; r: number; t: number }
export type ThingKind = 'sugar' | 'bean' | 'domino' | 'cork' | 'cap' | 'match';
export interface Put { kind: ThingKind; x: number; y: number; a: number; z?: number }
export interface CopPut { x: number; y: number; a: number; /** stands across the road; all with the same number go when one is rammed */ post?: number; /** seconds until it wakes up */ wait?: number; /** the inspector: he follows no decoy, and waits where the money was stopped last time */ chief?: boolean }
export type Look = 'map' | 'cafe' | 'bench' | 'kitchen' | 'felt' | 'piano' | 'desk';
/** Drawing pins across a road that runs along `a`. The first car over them takes them along, in its tyres. */
export interface Pins { x: number; y: number; a: number }
export interface Town {
  id: string; look: Look; /** what the job brings in, in thousands */ pay: number; /** one line for the card */ line: string; /** the sea, with the boat on it, lies on this side */ sea: 1 | -1; /** dashed lines down the middle of the streets */ lanes: [number, number, number, number][];
  name: string; w: number; h: number; solids: Solid[]; ramps: Ramp[]; river: River; things: Put[]; boat: [number, number, number]; starts: [number, number, number][]; cops: CopPut[]; pins?: Pins[]; /** where the helicopter comes from */ heli?: Pt; /** what is new about the police here */ warn?: string;
  /** What is written on the map: text, place, size, angle and whether it is red. */ notes: [string, number, number, number, number, boolean][];
}

export function box(kind: string, x: number, y: number, w: number, d: number, h: number, rot = 0, r = .6): Solid {
  const c = Math.cos(rot), s = Math.sin(rot), a = w / 2 - r, b = d / 2 - r;
  return { kind, x, y, w, d, h, rot, r, round: false, poly: ([[-a, -b], [a, -b], [a, b], [-a, b]] as Pt[]).map(([p, q]) => [x + p * c - q * s, y + p * s + q * c] as Pt) };
}
export const disc = (kind: string, x: number, y: number, r: number, h: number): Solid => ({ kind, x, y, w: r * 2, d: r * 2, h, rot: 0, r, round: true, poly: [] });

/** Distance from a point to a solid; negative inside. */
export function distTo(s: Solid, x: number, y: number) {
  if (s.round) return Math.hypot(x - s.x, y - s.y) - s.r;
  const c = Math.cos(s.rot), k = Math.sin(s.rot), dx = x - s.x, dy = y - s.y, qx = Math.abs(dx * c + dy * k) - s.w / 2 + s.r, qy = Math.abs(-dx * k + dy * c) - s.d / 2 + s.r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(0, Math.max(qx, qy)) - s.r;
}

const along = (p: Pt[], y: number) => { for (let i = 0; i < p.length - 1; i++) if (y <= p[i + 1][1]) return p[i][0] + (p[i + 1][0] - p[i][0]) * smooth(p[i][1], p[i + 1][1], y); return p[p.length - 1][0]; };
export const bank = (r: River, y: number): Pt => [along(r.left, y), along(r.right, y)];

/** Low things a car can fly over. */
const LOW = 2.4;
export class World {
  town: Town; drops: Drop[] = []; spills: Spill[] = []; private gw: number; private gh: number; private d: Float64Array; private hi: Float64Array; private near: Int16Array;
  constructor(town: Town) {
    this.town = town; const gw = this.gw = town.w + 1, gh = this.gh = town.h + 1; this.d = new Float64Array(gw * gh); this.hi = new Float64Array(gw * gh); this.near = new Int16Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let d = Math.min(i, j, town.w - i, town.h - j), n = -1, e = d; town.solids.forEach((s, k) => { const q = distTo(s, i, j); if (q < d) { d = q; n = k; } if (s.h > LOW) e = Math.min(e, q); }); this.hi[j * gw + i] = e; this.d[j * gw + i] = d; this.near[j * gw + i] = n; }
  }
  /** The same table for one run, with room for what the tricks leave behind. */
  fresh(): World { const w = Object.create(this) as World; w.drops = []; w.spills = []; return w; }
  /** Distance to the nearest solid, smooth enough to slide along. High up, only tall things count. */
  at(x: number, y: number, z = 0) {
    x = clamp(x, 0, this.gw - 1.001); y = clamp(y, 0, this.gh - 1.001); const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * this.gw + i, d = z > LOW ? this.hi : this.d;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + this.gw] * (1 - u) + d[k + this.gw + 1] * u) * v;
  }
  normal(x: number, y: number, z = 0): Pt { const e = .5, a = this.at(x + e, y, z) - this.at(x - e, y, z), b = this.at(x, y + e, z) - this.at(x, y - e, z), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
  solidAt(x: number, y: number): Solid | null { const n = this.near[clamp(Math.round(y), 0, this.gh - 1) * this.gw + clamp(Math.round(x), 0, this.gw - 1)]; return n < 0 ? null : this.town.solids[n]; }
  ground(x: number, y: number) { let h = this.rise(this.town.ramps, x, y); for (const r of this.drops) if (!r.gone) h = Math.max(h, this.rise([r], x, y)); return h; }
  private rise(list: Ramp[], x: number, y: number) {
    let h = 0; for (const r of list) { const c = Math.cos(r.rot), s = Math.sin(r.rot), dx = x - r.x, dy = y - r.y, u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c), e = Math.abs(u), l = r.len / 2; if (e > l || v > r.w / 2 + 1) continue; h = Math.max(h, r.h * (r.cut ? u / r.len + .5 : Math.min(1, (l - e) / (l - (r.flat ?? 0)))) * (1 - smooth(r.w / 2, r.w / 2 + 1, v))); } return h;
  }
  /** Is this place in the river, and not on a bridge? */
  wet(x: number, y: number) { const r = this.town.river, [a, b] = r.turn ? bank(r, x) : bank(r, y), p = r.turn ? y : x; return p > a && p < b && this.rise(this.town.ramps, x, y) < .05; }
  /** Which bank of the river: below 0 or above. */
  side(x: number, y: number) { const r = this.town.river, [a, b] = r.turn ? bank(r, x) : bank(r, y); return (r.turn ? y : x) - (a + b) / 2; }
  grip(x: number, y: number) { for (const s of this.spills) if ((x - s.x) ** 2 + (y - s.y) ** 2 < s.r * s.r) return .4; return 1; }
}
