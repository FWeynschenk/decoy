// A town is a list of solid shapes plus water with bridges over it. Metres. x runs east, y runs south.
export type Pt = [number, number];
export interface Solid { poly: Pt[]; r: number; h: number; kind: string; id: number; c: Pt; rot: number; w: number; d: number }
export interface Bridge { x: number; y: number; w: number; d: number; rot: number }
export interface CopDef { x: number; y: number; a: number; post?: number; wait?: number }
export interface Town {
  name: string; w: number; h: number; solids: Solid[]; water: { poly: Pt[]; r: number }[]; bridges: Bridge[];
  bank: Pt; exit: Pt; exitR: number; starts: [number, number, number][]; cops: CopDef[];
  /** Routes for the demo driver, one per car. */ plans: Pt[][];
}
let ids = 0;
export function box(x: number, y: number, w: number, d: number, h: number, kind = 'block', r = 0, rot = 0): Solid {
  const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2 - r, hd = d / 2 - r;
  const poly = ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] as Pt[]).map(([a, b]) => [x + a * c - b * s, y + a * s + b * c] as Pt);
  return { poly, r, h, kind, id: ids++, c: [x, y], rot, w, d };
}
export function shape(poly: Pt[], h: number, kind = 'block', r = 0): Solid {
  let x = 0, y = 0; for (const p of poly) { x += p[0]; y += p[1]; }
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  return { poly, r, h, kind, id: ids++, c: [x / poly.length, y / poly.length], rot: 0, w: Math.max(...xs) - Math.min(...xs) + 2 * r, d: Math.max(...ys) - Math.min(...ys) + 2 * r };
}
export const round = (x: number, y: number, r: number, h: number, kind = 'round'): Solid => ({ ...shape([[x - .01, y - .01], [x + .01, y - .01], [x, y + .01]], h, kind, r), c: [x, y], w: r * 2, d: r * 2 });

export function sdPoly(p: Pt[], x: number, y: number) {
  let d = 1e9, s = 1;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ex = p[j][0] - p[i][0], ey = p[j][1] - p[i][1], wx = x - p[i][0], wy = y - p[i][1];
    const k = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    const bx = wx - ex * k, by = wy - ey * k; d = Math.min(d, bx * bx + by * by);
    const a = y >= p[i][1], b = y < p[j][1], c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
}
function sdBridge(b: Bridge, x: number, y: number) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dy = y - b.y;
  const qx = Math.abs(dx * c + dy * s) - b.w / 2, qy = Math.abs(-dx * s + dy * c) - b.d / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(0, Math.max(qx, qy));
}
/** Signed distance to the nearest wall or water, baked on a 1 m grid. Smooth, so a car slides along a rounded corner. */
export class Field {
  gw: number; gh: number; d: Float64Array; nav: Uint8Array; nw: number; nh: number; NC = 3;
  private flows = new Map<number, Int16Array>();
  town: Town;
  constructor(town: Town) {
    this.town = town;
    const gw = this.gw = town.w + 1, gh = this.gh = town.h + 1; this.d = new Float64Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      let d = Math.min(i + 3, j + 3, town.w + 3 - i, town.h + 3 - j);
      for (const s of town.solids) { if (Math.abs(i - s.c[0]) - s.w > 20 || Math.abs(j - s.c[1]) - s.d > 20) continue; d = Math.min(d, sdPoly(s.poly, i, j) - s.r); }
      for (const w of town.water) { let q = sdPoly(w.poly, i, j) - w.r; for (const b of town.bridges) q = Math.max(q, -sdBridge(b, i, j)); d = Math.min(d, q); }
      this.d[j * gw + i] = d;
    }
    const nw = this.nw = Math.ceil(town.w / this.NC), nh = this.nh = Math.ceil(town.h / this.NC); this.nav = new Uint8Array(nw * nh);
    for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) this.nav[j * nw + i] = this.at((i + .5) * this.NC, (j + .5) * this.NC) > 2.1 ? 1 : 0;
  }
  at(x: number, y: number) {
    x = Math.max(0, Math.min(this.gw - 1.001, x)); y = Math.max(0, Math.min(this.gh - 1.001, y));
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * this.gw + i, d = this.d;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + this.gw] * (1 - u) + d[k + this.gw + 1] * u) * v;
  }
  normal(x: number, y: number): Pt { const e = .6, a = this.at(x + e, y) - this.at(x - e, y), b = this.at(x, y + e) - this.at(x, y - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
  clear(x0: number, y0: number, x1: number, y1: number, m = 1.9) {
    const L = Math.hypot(x1 - x0, y1 - y0); let s = 2; if (L < 2) return true;
    while (s < L) { const d = this.at(x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L); if (d < m) return false; s += Math.max(1, d - m + .5); } return true;
  }
  private cell(x: number, y: number) {
    let i = Math.max(0, Math.min(this.nw - 1, Math.floor(x / this.NC))), j = Math.max(0, Math.min(this.nh - 1, Math.floor(y / this.NC)));
    if (!this.nav[j * this.nw + i]) { let b = 1e9, bi = i, bj = j; for (let q = -3; q < 4; q++) for (let p = -3; p < 4; p++) { const a = i + p, c = j + q; if (a < 0 || c < 0 || a >= this.nw || c >= this.nh || !this.nav[c * this.nw + a]) continue; const e = p * p + q * q; if (e < b) { b = e; bi = a; bj = c; } } i = bi; j = bj; }
    return j * this.nw + i;
  }
  flow(x: number, y: number) {
    const k = this.cell(x, y); let f = this.flows.get(k); if (f) return f;
    f = new Int16Array(this.nw * this.nh).fill(30000); f[k] = 0; const q = [k];
    for (let h = 0; h < q.length; h++) { const c = q[h], cx = c % this.nw, cy = (c / this.nw) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = cx + a, j = cy + b; if (i < 0 || j < 0 || i >= this.nw || j >= this.nh) continue; const n = j * this.nw + i; if (this.nav[n] && f[n] > f[c] + 1) { f[n] = f[c] + 1; q.push(n); } } }
    if (this.flows.size > 900) this.flows.clear(); this.flows.set(k, f); return f;
  }
  dist(x0: number, y0: number, x1: number, y1: number) { return this.flow(x1, y1)[this.cell(x0, y0)] * this.NC; }
  /** Heading that leads from one point to another around the houses. */
  toward(x: number, y: number, tx: number, ty: number) {
    if (this.clear(x, y, tx, ty)) return Math.atan2(ty - y, tx - x);
    const f = this.flow(tx, ty), nw = this.nw; let k = this.cell(x, y), gx = tx, gy = ty;
    for (let s = 0; s < 16; s++) {
      const i = k % nw, j = (k / nw) | 0; let b = f[k], bk = k;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const a = i + p, c = j + q; if (a < 0 || c < 0 || a >= nw || c >= this.nh) continue; if (p && q && (!this.nav[j * nw + a] || !this.nav[c * nw + i])) continue; const v = f[c * nw + a]; if (v < b) { b = v; bk = c * nw + a; } }
      if (bk === k) break; k = bk; const px = (k % nw + .5) * this.NC, py = (((k / nw) | 0) + .5) * this.NC;
      if (s < 2 || this.clear(x, y, px, py)) { gx = px; gy = py; } else break;
    }
    return Math.atan2(gy - y, gx - x);
  }
}
