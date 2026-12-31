// Finds the way through town, for the police and for crew cars that drive on by themselves. Nobody jumps the river on purpose.
import type { Pt } from './math.ts';
import type { World } from './world.ts';

export class Nav {
  private C = 3; private nw: number; private nh: number; private ok: Uint8Array; private flows = new Map<number, Int16Array>(); private world: World;
  constructor(world: World) {
    this.world = world; const { w, h, ramps } = world.town, C = this.C, nw = this.nw = Math.ceil(w / C), nh = this.nh = Math.ceil(h / C); this.ok = new Uint8Array(nw * nh);
    for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { const x = (i + .5) * C, y = (j + .5) * C; this.ok[j * nw + i] = world.at(x, y) > 2.1 && !world.wet(x, y) && !ramps.some(r => r.cut && Math.abs(x - r.x) < r.len / 2 + 1 && Math.abs(y - r.y) < r.w / 2 + 1) ? 1 : 0; }
  }
  private free(x: number, y: number) { const { nw, nh, C } = this, i = Math.floor(x / C), j = Math.floor(y / C); return i >= 0 && j >= 0 && i < nw && j < nh && !!this.ok[j * nw + i]; }
  /** Can a car drive straight from one place to the other? */
  clear(x0: number, y0: number, x1: number, y1: number, m = 2) { const L = Math.hypot(x1 - x0, y1 - y0); let s = 2; while (s < L) { const x = x0 + (x1 - x0) * s / L, y = y0 + (y1 - y0) * s / L, d = this.world.at(x, y); if (d < m || this.world.wet(x, y)) return false; s += Math.min(5, Math.max(1, d - m + .5)); } return true; }
  private cell(x: number, y: number) {
    const { nw, nh, C, ok } = this; let i = Math.max(0, Math.min(nw - 1, Math.floor(x / C))), j = Math.max(0, Math.min(nh - 1, Math.floor(y / C)));
    if (!ok[j * nw + i]) { let b = 1e9, bi = i, bj = j; for (let q = -5; q < 6; q++) for (let p = -5; p < 6; p++) { const a = i + p, c = j + q; if (a < 0 || c < 0 || a >= nw || c >= nh || !ok[c * nw + a]) continue; const e = p * p + q * q; if (e < b) { b = e; bi = a; bj = c; } } i = bi; j = bj; } return j * nw + i;
  }
  private flow(k: number) {
    let f = this.flows.get(k); if (f) return f; const { nw, nh, ok } = this; f = new Int16Array(nw * nh).fill(30000); f[k] = 0; const q = [k];
    for (let h = 0; h < q.length; h++) { const c = q[h], x = c % nw, y = (c / nw) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = x + a, j = y + b, n = j * nw + i; if (i < 0 || j < 0 || i >= nw || j >= nh || !ok[n] || f[n] <= f[c] + 1) continue; f[n] = f[c] + 1; q.push(n); } }
    if (this.flows.size > 1500) this.flows.clear(); this.flows.set(k, f); return f;
  }
  /** Length of the road between two places. */
  dist(x0: number, y0: number, x1: number, y1: number) { return this.flow(this.cell(x1, y1))[this.cell(x0, y0)] * this.C; }
  /** The next place to steer for on the way. */
  next(x: number, y: number, tx: number, ty: number): Pt {
    if (this.clear(x, y, tx, ty)) return [tx, ty]; const { nw, nh, ok, C } = this, f = this.flow(this.cell(tx, ty)); let k = this.cell(x, y), g: Pt = [tx, ty];
    for (let s = 0; s < 14; s++) {
      const i = k % nw, j = (k / nw) | 0; let b = f[k], bk = k;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const a = i + p, c = j + q; if (a < 0 || c < 0 || a >= nw || c >= nh || (p && q && (!ok[j * nw + a] || !ok[c * nw + i]))) continue; const v = f[c * nw + a]; if (v < b) { b = v; bk = c * nw + a; } }
      if (bk === k) break; k = bk; const px = (k % nw + .5) * C, py = (((k / nw) | 0) + .5) * C; if (s < 2 || this.clear(x, y, px, py)) g = [px, py]; else break;
    } return g;
  }
  isRoad(x: number, y: number) { return this.free(x, y); }
}
