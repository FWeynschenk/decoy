// One drive: a car, the street, and everything on it that can be knocked about. The same input always gives the same drive.
import { clamp, rnd, wrap, type Pt } from './math.ts';
import { DT, HL, HW, drive, newCar, type Car, type Hit, type Input, type Tune } from './car.ts';
import { World, type ThingKind } from './world.ts';

/** r: size on the ground, m: weight against a car of 1, drag: how soon it stops, hop: how easily it jumps */
export const KIND: Record<ThingKind, { r: number; h: number; m: number; drag: number; hop: number }> = {
  sugar: { r: 1.0, h: 1.9, m: .05, drag: 26, hop: 1 }, bean: { r: .62, h: .7, m: .003, drag: 17, hop: 1.3 }, domino: { r: .95, h: 5, m: .05, drag: 24, hop: .7 },
  cork: { r: 1.15, h: 3.2, m: .06, drag: 11, hop: 1 }, cap: { r: 1.3, h: .4, m: .02, drag: 14, hop: .5 }, match: { r: .9, h: .6, m: .01, drag: 20, hop: .8 },
};
export interface Thing { kind: ThingKind; x: number; y: number; z: number; a: number; vx: number; vy: number; vz: number; w: number; /** how far it has tumbled or rolled */ roll: number; /** dominoes: how far it leans, and to which side */ tip: number; tipV: number; side: number; awake: boolean; n: number }
export interface Noise extends Hit { v: number }

export class Drive {
  world: World; tune: Tune; car: Car; things: Thing[]; hits: Hit[] = []; t = 0; steps = 0;
  constructor(world: World, tune: Tune) { this.world = world; this.tune = tune; this.car = newCar(...world.street.start); this.things = []; this.tidy(); }
  /** Puts everything back where it stood. */
  tidy() { this.things = this.world.street.things.map((p, n) => ({ kind: p.kind, x: p.x, y: p.y, z: (p.z ?? 0) + (p.z ? 0 : this.world.ground(p.x, p.y)), a: p.a, vx: 0, vy: 0, vz: 0, w: 0, roll: 0, tip: 0, tipV: 0, side: 0, awake: false, n })); }
  step(i: Input) { this.hits.length = 0; drive(this.car, i, this.tune, this.world, this.hits); this.touch(); this.move(); this.t += DT; this.steps++; }

  /** The car against the toys. */
  private touch() {
    const c = this.car, fx = Math.cos(c.a), fy = Math.sin(c.a);
    for (const o of this.things) {
      const k = KIND[o.kind], dx = o.x - c.x, dy = o.y - c.y; if (dx * dx + dy * dy > 30 || c.z > o.z + k.h || o.z > c.z + 2.6) continue;
      const u = dx * fx + dy * fy, v = -dx * fy + dy * fx, qx = clamp(u, -HL, HL), qy = clamp(v, -HW, HW); let ex = u - qx, ey = v - qy, d = Math.hypot(ex, ey), push: number; if (d > k.r) continue;
      if (d < .001) { const a = HL - Math.abs(u), b = HW - Math.abs(v); if (a < b) { ex = Math.sign(u) || 1; ey = 0; push = a + k.r; } else { ex = 0; ey = Math.sign(v) || 1; push = b + k.r; } } else { ex /= d; ey /= d; push = k.r - d; }
      const nx = fx * ex - fy * ey, ny = fy * ex + fx * ey, rx = fx * qx - fy * qy, ry = fy * qx + fx * qy, cvx = c.vx - c.w * ry, cvy = c.vy + c.w * rx, vn = (cvx - o.vx) * nx + (cvy - o.vy) * ny; o.x += nx * push; o.y += ny * push; o.awake = true; if (vn <= 0) continue;
      if (o.kind === 'domino' && !o.tip) this.topple(o, nx, ny, vn);
      const q = rnd(o.n * 3 + this.steps), e = 1.15 + q * .35; o.vx += nx * vn * e + cvx * .12; o.vy += ny * vn * e + cvy * .12; o.vz = Math.max(o.vz, Math.min(15, vn * (.12 + q * .4) * k.hop)); o.w = (q - .5) * vn * 1.4; c.vx -= nx * vn * k.m; c.vy -= ny * vn * k.m; if (vn > 3) this.hits.push({ x: o.x, y: o.y, pw: clamp(vn / 34, .08, 1), kind: o.kind });
    }
  }
  private topple(o: Thing, nx: number, ny: number, v: number) { o.side = nx * Math.cos(o.a) + ny * Math.sin(o.a) >= 0 ? 1 : -1; o.tip = .02; o.tipV = Math.min(9, 1.2 + v * .3); o.awake = true; }

  private move() {
    const W = this.world, T = this.things;
    for (const o of T) {
      if (!o.awake) continue; const k = KIND[o.kind];
      if (o.tip > 0 && o.tip < 1.5) {
        o.tipV += Math.sin(o.tip + .12) * 34 * DT; const was = o.tip; o.tip = Math.min(1.5, o.tip + o.tipV * DT); const reach = Math.sin(o.tip) * k.h, sx = Math.cos(o.a) * o.side, sy = Math.sin(o.a) * o.side;
        for (const q of T) if (q !== o && q.kind === 'domino' && !q.tip && Math.abs(q.z - o.z) < 1) { const dx = q.x - o.x, dy = q.y - o.y, d = dx * sx + dy * sy; if (d > .5 && d < reach + .35 && Math.abs(-dx * sy + dy * sx) < 1.8) { this.topple(q, sx, sy, 5.5); this.hits.push({ x: q.x, y: q.y, pw: .16, kind: 'click' }); } }
        if (o.tip > 1.2) for (const q of T) if (q !== o && q.kind === 'domino' && q.tip && Math.hypot(q.x - o.x, q.y - o.y) < 4.2 && (q.x - o.x) * sx + (q.y - o.y) * sy > .5) { o.tip = Math.min(o.tip, 1.24); o.tipV = 0; break; }
        if (o.tip >= 1.5 && was < 1.5) this.hits.push({ x: o.x, y: o.y, pw: .22, kind: 'click' });
      }
      const g = W.ground(o.x, o.y); o.vz -= 46 * DT; o.z += o.vz * DT; let flying = true; if (o.z <= g) { o.z = g; if (o.vz < -7) { o.vz *= -.34; if (o.kind !== 'bean') this.hits.push({ x: o.x, y: o.y, pw: .1, kind: o.kind }); } else { o.vz = 0; flying = false; } }
      const s = Math.hypot(o.vx, o.vy); if (!flying && s > 0) { const n = Math.max(0, s - k.drag * DT); o.vx *= n / s; o.vy *= n / s; o.w *= 1 - 4 * DT; }
      o.x += o.vx * DT; o.y += o.vy * DT; o.a = wrap(o.a + o.w * DT); o.roll += (flying ? Math.max(s, 6) : s) * DT / (k.r * 1.1); if (!flying && s < 4 && o.kind === 'sugar') { const f = Math.round(o.roll / (Math.PI / 2)) * Math.PI / 2; o.roll += (f - o.roll) * .25; }
      const d = W.at(o.x, o.y); if (d < k.r) { const [nx, ny] = W.normal(o.x, o.y), vn = o.vx * nx + o.vy * ny; o.x += nx * (k.r - d); o.y += ny * (k.r - d); if (vn < 0) { o.vx -= nx * vn * 1.45; o.vy -= ny * vn * 1.45; } }
      if (s > .8) for (const q of T) { if (q === o) continue; const R = k.r + KIND[q.kind].r, dx = q.x - o.x, dy = q.y - o.y; if (dx > R || dx < -R || dy > R || dy < -R || Math.abs(q.z - o.z) > 1.7) continue; const l = Math.hypot(dx, dy) || .01; if (l >= R) continue; const nx = dx / l, ny = dy / l, vn = (o.vx - q.vx) * nx + (o.vy - q.vy) * ny, p = (R - l) / 2; o.x -= nx * p; o.y -= ny * p; q.x += nx * p; q.y += ny * p; if (vn > 0) { const mo = k.m, mq = KIND[q.kind].m, j = vn * 1.3 / (mo + mq); o.vx -= nx * j * mq; o.vy -= ny * j * mq; q.vx += nx * j * mo; q.vy += ny * j * mo; if (q.kind === 'domino' && !q.tip && vn > 3 && o.kind !== 'bean') this.topple(q, nx, ny, vn * .5); if (vn > 6) { q.awake = true; this.hits.push({ x: q.x, y: q.y, pw: clamp(vn / 60, .05, .4), kind: q.kind }); } } q.awake = true; }
      if (!flying && s < .05 && (!o.tip || o.tip >= 1.5 || o.tipV === 0)) o.awake = false; else if (o.kind === 'sugar') for (const q of T) if (!q.awake && q.z > o.z + 1 && Math.hypot(q.x - o.x, q.y - o.y) < 2.4) q.awake = true;
    }
  }
}

/** The computer driver. It holds the same wheel and buttons as a player and follows the middle of the street. */
export function driver(line: Pt[], slides = true) {
  const p: Pt[] = [], n = line.length; for (let i = 0; i < n; i++) for (let k = 0; k < 10; k++) { const u = k / 10, [a, b, c, d] = [line[(i + n - 1) % n], line[i], line[(i + 1) % n], line[(i + 2) % n]], f = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); p.push([f(0), f(1)]); }
  let at = 0, laps = 0, stuck = 0, hold = 0;
  const go = (d: Drive): Input => {
    const c = d.car, sp = Math.hypot(c.vx, c.vy); if (!d.steps) { at = laps = stuck = hold = 0; let b = 1e9; p.forEach((q, i) => { const e = Math.hypot(q[0] - c.x, q[1] - c.y); if (e < b) { b = e; at = i; } }); }
    for (let k = 0; k < 14; k++) { const j = (at + 1) % p.length; if (Math.hypot(p[j][0] - c.x, p[j][1] - c.y) < Math.hypot(p[at][0] - c.x, p[at][1] - c.y) + .4) { if (j < at) laps++; at = j; } else break; }
    const ahead = (dist: number) => { let j = at, l = 0; while (l < dist) { const q = (j + 1) % p.length; l += Math.hypot(p[q][0] - p[j][0], p[q][1] - p[j][1]); j = q; } return p[j]; }, turn = (q: Pt) => wrap(Math.atan2(q[1] - c.y, q[0] - c.x) - c.a);
    if (sp < 2 && d.t > 1) stuck++; else stuck = Math.max(0, stuck - 1); if (stuck > 25) hold = 50; if (hold > 0) { hold--; stuck = 0; return { steer: -Math.sign(turn(ahead(12))), gas: 0, brake: 1, slide: false }; }
    const near = turn(ahead(5 + sp * .3)), far = Math.abs(turn(ahead(8 + sp * .62))), v = Math.atan2(c.vy, c.vx), lead = sp > 5 ? wrap(Math.atan2(ahead(4 + sp * .34)[1] - c.y, ahead(4 + sp * .34)[0] - c.x) - v) : near;
    return { steer: clamp(lead * 2.6, -1, 1), gas: 1, brake: far > 1.0 && sp > 27 ? .7 : 0, slide: slides && Math.abs(lead) > .42 && sp > 16 && c.sl < .5 };
  };
  return Object.assign(go, { get laps() { return laps; } , count: () => laps });
}
