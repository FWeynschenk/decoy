// The table as the car feels it: solid things, slopes and slippery cloth. Units are toy metres; x runs east, y runs south.
import { clamp, smooth, type Pt } from './math.ts';

export interface Solid { kind: string; x: number; y: number; w: number; d: number; h: number; rot: number; round: boolean; poly: Pt[]; r: number }
/** A ruler laid over a pencil: up, over the top, down. `len` runs along `rot`. */
export interface Ramp { x: number; y: number; len: number; w: number; h: number; rot: number }
export interface Cloth { x: number; y: number; w: number; d: number; grip: number }
export type ThingKind = 'sugar' | 'bean' | 'domino' | 'cork' | 'cap' | 'match';
export interface Put { kind: ThingKind; x: number; y: number; a: number; z?: number }
export interface Street { name: string; w: number; h: number; solids: Solid[]; ramps: Ramp[]; cloths: Cloth[]; things: Put[]; start: [number, number, number]; /** Middle of the street, for the computer driver. */ line: Pt[] }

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

export class World {
  street: Street; private gw: number; private gh: number; private d: Float64Array; private near: Int16Array; private S = 1;
  constructor(street: Street) {
    this.street = street; const gw = this.gw = street.w + 1, gh = this.gh = street.h + 1; this.d = new Float64Array(gw * gh); this.near = new Int16Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let d = Math.min(i + 2, j + 2, street.w + 2 - i, street.h + 2 - j), n = -1; street.solids.forEach((s, k) => { const q = distTo(s, i, j); if (q < d) { d = q; n = k; } }); this.d[j * gw + i] = d; this.near[j * gw + i] = n; }
  }
  /** Distance to the nearest solid, smooth enough to slide along. */
  at(x: number, y: number) {
    x = clamp(x, 0, this.gw - 1.001); y = clamp(y, 0, this.gh - 1.001); const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * this.gw + i, d = this.d;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + this.gw] * (1 - u) + d[k + this.gw + 1] * u) * v;
  }
  normal(x: number, y: number): Pt { const e = .5, a = this.at(x + e, y) - this.at(x - e, y), b = this.at(x, y + e) - this.at(x, y - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
  solidAt(x: number, y: number): Solid | null { const n = this.near[clamp(Math.round(y), 0, this.gh - 1) * this.gw + clamp(Math.round(x), 0, this.gw - 1)]; return n < 0 ? null : this.street.solids[n]; }
  ground(x: number, y: number) {
    let h = 0; for (const r of this.street.ramps) { const c = Math.cos(r.rot), s = Math.sin(r.rot), dx = x - r.x, dy = y - r.y, u = Math.abs(dx * c + dy * s), v = Math.abs(-dx * s + dy * c); if (u > r.len / 2 || v > r.w / 2 + 1) continue; h = Math.max(h, r.h * (1 - u / (r.len / 2)) * (1 - smooth(r.w / 2, r.w / 2 + 1, v))); } return h;
  }
  grip(x: number, y: number) { for (const r of this.street.ramps) { const c = Math.cos(r.rot), s = Math.sin(r.rot), dx = x - r.x, dy = y - r.y; if (Math.abs(dx * c + dy * s) < r.len / 2 && Math.abs(-dx * s + dy * c) < r.w / 2) return 1; } for (const q of this.street.cloths) if (Math.abs(x - q.x) < q.w / 2 && Math.abs(y - q.y) < q.d / 2) return q.grip; return 1; }
}
