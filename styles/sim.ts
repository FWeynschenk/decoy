// The chase itself. Fixed steps, no random numbers and no clock, so the same input always gives the same run.
import { Field, type Town, type Pt } from './map.ts';
export const DT = 1 / 60, LEN = 15, CREW = 5;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export interface Input { steer: number; slide: boolean; brake: boolean }
export const NONE: Input = { steer: 0, slide: false, brake: false };
export type St = 0 | 1 | 2 | 3; // driving, wrecked, caught, away
export interface Body { x: number; y: number; a: number; vx: number; vy: number; w: number; sl: number; slip: number; z: number; vz: number; roll: number; rv: number; pitch: number; steer: number; st: St; bust: number; stT: number }
export interface Car extends Body { i: number; live: boolean; tape: Snap[] | null; auto: boolean; bag: boolean }
export interface Cop extends Body { i: number; post: boolean; wait: number; on: boolean; goal: number }
/** What a frame of the recording keeps of one car. */
export interface Snap { x: number; y: number; a: number; z: number; roll: number; pitch: number; sp: number; slip: number; steer: number; st: St; bust: number; on: boolean; bag: boolean; hand: boolean }
export interface Frame { t: number; cars: Snap[]; cops: Snap[]; bag: { x: number; y: number; on: number } }
export interface Ev { t: number; type: 'crash' | 'caught' | 'pick' | 'away' | 'win' | 'wall'; x: number; y: number; car: number; cop: number; pw: number }
const body = (x: number, y: number, a: number): Body => ({ x, y, a, vx: 0, vy: 0, w: 0, sl: 0, slip: 0, z: 0, vz: 0, roll: 0, rv: 0, pitch: 0, steer: 0, st: 0, bust: 0, stT: 0 });
const snap = (c: Body, on: boolean, bag: boolean, hand = false): Snap => ({ x: c.x, y: c.y, a: c.a, z: c.z, roll: c.roll, pitch: c.pitch, sp: Math.hypot(c.vx, c.vy), slip: c.slip, steer: c.steer, st: c.st, bust: c.bust, on, bag, hand });

export class Sim {
  town: Town; field: Field; t = 0; cars: Car[] = []; cops: Cop[] = []; frames: Frame[] = []; evs: Ev[] = []; won = false; me: number;
  bag: { x: number; y: number; on: number };
  constructor(town: Town, field: Field, tapes: Snap[][], me: number) {
    this.town = town; this.field = field; this.me = me;
    const mk = (i: number, live: boolean): Car => ({ ...body(...town.starts[i]), i, live, tape: live ? null : tapes[i], auto: false, bag: false });
    for (let i = 0; i < me; i++) this.cars.push(mk(i, false)); this.cars.push(mk(me, true));
    this.cops = town.cops.map((c, i) => ({ ...body(c.x, c.y, c.a), i, post: !!c.post, wait: c.wait ?? 0, on: false, goal: -1 }));
    this.cars[0].bag = true; this.bag = { x: this.cars[0].x, y: this.cars[0].y, on: 0 }; this.record();
  }
  get player() { return this.cars[this.me]; }
  private ev(type: Ev['type'], x: number, y: number, car = -1, cop = -1, pw = 1) { this.evs.push({ t: this.t, type, x, y, car, cop, pw }); }
  private record() { this.frames.push({ t: this.t, cars: this.cars.map(c => snap(c, true, c.bag, c.sl > .4)), cops: this.cops.map(c => snap(c, c.on, false, c.sl > .4)), bag: { ...this.bag } }); }

  drive(c: Body, inp: Input, top: number) {
    const dt = DT; let fx = Math.cos(c.a), fy = Math.sin(c.a), vf = c.vx * fx + c.vy * fy, vl = -c.vx * fy + c.vy * fx;
    const sp = Math.abs(vf), slip = Math.atan2(vl, Math.max(5, sp));
    if (inp.slide && vf > 9) c.sl = Math.min(1, c.sl + dt * 9); else c.sl = Math.max(0, c.sl - dt * (Math.abs(slip) < .16 ? 3.4 : 1.1));
    const mix = (a: number, b: number) => a + (b - a) * c.sl;
    let yaw = inp.steer * Math.min(1, sp / 11) * mix(2.45, 3.45) * (vf < -1 ? -1 : 1); if (Math.abs(inp.steer) < .15) yaw += slip * 3.2 * c.sl;
    c.steer += (inp.steer - c.steer) * Math.min(1, dt * 14); c.w += (yaw - c.w) * Math.min(1, dt * mix(12, 8)); c.a += c.w * dt;
    fx = Math.cos(c.a); fy = Math.sin(c.a); vf = c.vx * fx + c.vy * fy; vl = -c.vx * fy + c.vy * fx;
    const keep = Math.exp(-mix(9, 2.3) * dt), lost = Math.abs(vl) * (1 - keep); vl *= keep; if (vf > 3) vf = Math.min(Math.max(vf, top), vf + lost * .5);
    if (inp.brake) vf += (vf > 1 ? -36 : vf > -11 ? -15 : 0) * dt; else vf += (inp.slide && vf > 12 ? -5 : 22 * (1 - vf / top) + (vf < 10 ? 6 : 0)) * dt;
    c.vx = fx * vf - fy * vl; c.vy = fy * vf + fx * vl; c.slip = vl; c.pitch += ((inp.brake && vf > 2 ? -.05 : inp.slide ? -.02 : .03 * (1 - vf / top)) - c.pitch) * .12; c.roll += (cl(c.w * vf * .0022, -.13, .13) - c.roll) * .14;
    this.move(c);
  }
  private move(c: Body) {
    c.x += c.vx * DT; c.y += c.vy * DT; const fx = Math.cos(c.a), fy = Math.sin(c.a);
    for (const o of [1.35, -1.35]) {
      const px = c.x + fx * o, py = c.y + fy * o, d = this.field.at(px, py); if (d >= 1.25) continue;
      const [nx, ny] = this.field.normal(px, py), v = c.vx * nx + c.vy * ny; c.x += nx * (1.25 - d); c.y += ny * (1.25 - d);
      if (v < 0) { if (v < -9 && c.st === 0) this.ev('wall', px, py, (c as Car).i, -1, -v / 30); c.vx -= nx * v * 1.25; c.vy -= ny * v * 1.25; const side = fx * ny - fy * nx; if (c.st === 0) c.w += side * o * Math.min(6, -v) * .16; c.vx *= .985; c.vy *= .985; }
    }
  }
  private tumble(c: Body) {
    const k = c.z > .02 ? .995 : .955; c.vx *= k; c.vy *= k; c.w *= c.z > .02 ? .998 : .94; c.a += c.w * DT; c.vz -= 24 * DT; c.z += c.vz * DT; c.roll += c.rv * DT;
    if (c.z <= 0) { c.z = 0; if (c.vz < -4) { c.vz *= -.32; c.rv *= .6; } else { c.vz = 0; const f = Math.round(c.roll / Math.PI) * Math.PI; c.roll += (f - c.roll) * .18; c.rv *= .7; } } c.pitch *= .95; this.move(c);
  }
  private stop(c: Car, st: St) { if (c.st) return; c.st = st; c.stT = this.t; if (c.bag && st !== 3) { c.bag = false; this.bag = { x: c.x, y: c.y, on: -1 }; } }
  private smash(a: Body, dx: number, dy: number, pw: number, side: number) { a.vx += dx * pw; a.vy += dy * pw; a.w = side * (3 + pw * .28); a.vz = 3 + pw * .3; a.rv = side * (pw > 13 ? 9.4 : 2.5); }
  private crash(c: Car, p: Cop) {
    const dx = p.x - c.x, dy = p.y - c.y, L = Math.hypot(dx, dy) || 1, nx = dx / L, ny = dy / L, v = (c.vx - p.vx) * nx + (c.vy - p.vy) * ny, side = Math.sign(-c.vx * ny + c.vy * nx) || 1;
    this.ev('crash', (c.x + p.x) / 2, (c.y + p.y) / 2, c.i, p.i, cl(v / 28, .5, 1.5)); this.stop(c, 1); p.st = 1; p.stT = this.t;
    c.vx *= .45; c.vy *= .45; this.smash(c, -nx, -ny, v * .12, -side); this.smash(p, nx, ny, v * .72, side);
    // One good ram opens the whole road.
    if (p.post) for (const q of this.cops) if (q !== p && q.post && !q.st) { const ex = q.x - p.x, ey = q.y - p.y, d = Math.hypot(ex, ey); if (d < 10) { q.st = 1; q.stT = this.t; const sx = nx * .8 + ex / d * .6, sy = ny * .8 + ey / d * .6; this.smash(q, sx, sy, v * .5, -side); } }
  }
  step(input: (c: Car, s: Sim) => Input) {
    this.t += DT; const { exit, exitR } = this.town;
    for (const c of this.cars) {
      if (c.st === 1) { this.tumble(c); continue; }
      if (c.st === 2) { c.vx *= .9; c.vy *= .9; this.move(c); continue; }
      if (c.st === 3) { c.vx *= .93; c.vy *= .93; c.x += c.vx * DT; c.y += c.vy * DT; continue; }
      if (c.tape && !c.auto) { const f = Math.round(this.t * 60), q = c.tape[Math.min(f, c.tape.length - 1)]; c.vx = (q.x - c.x) / DT; c.vy = (q.y - c.y) / DT; c.w = wrap(q.a - c.a) / DT; c.x = q.x; c.y = q.y; c.a = q.a; c.roll = q.roll; c.pitch = q.pitch; c.steer = q.steer; c.slip = q.slip; c.sl = q.hand ? .6 : 0; if (f >= c.tape.length - 1) { c.auto = true; const s = Math.max(12, Math.hypot(c.vx, c.vy)); c.vx = Math.cos(c.a) * s; c.vy = Math.sin(c.a) * s; } }
      else if (c.auto) this.drive(c, this.pilot(c, exit[0], exit[1]), c.bag ? 28 : 31);
      else {
        this.drive(c, input(c, this), c.bag ? 28 : 31);
        for (const o of this.cars) if (o !== c && !o.st) { const dx = c.x - o.x, dy = c.y - o.y, d = Math.hypot(dx, dy); if (d < 3 && d > .01) { c.x += dx / d * (3 - d) * .4; c.y += dy / d * (3 - d) * .4; } }
      }
      for (const o of [...this.cars, ...this.cops]) if (o !== c && o.st === 1 && this.t - o.stT > .25) { const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy); if (d < 3.1 && d > .01) { const s = Math.hypot(c.vx, c.vy); o.vx += dx / d * s * .3; o.vy += dy / d * s * .3; o.w += s * .05; } }
      if (!c.bag && this.bag.on === -1 && Math.hypot(c.x - this.bag.x, c.y - this.bag.y) < 5) { c.bag = true; this.bag.on = c.i; this.ev('pick', this.bag.x, this.bag.y, c.i); }
      if (c.bag) { this.bag.x = c.x; this.bag.y = c.y; }
      if (Math.hypot(c.x - exit[0], c.y - exit[1]) < exitR) { this.stop(c, 3); this.ev(c.bag ? 'win' : 'away', c.x, c.y, c.i); if (c.bag) this.won = true; }
    }
    for (const p of this.cops) {
      if (p.st === 1) { this.tumble(p); for (const q of this.cops) if (q !== p && q.st !== 1 && this.t - p.stT < 1) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), s = Math.hypot(p.vx, p.vy); if (d < 3.6 && s > 7) { q.st = 1; q.stT = this.t; this.ev('crash', (p.x + q.x) / 2, (p.y + q.y) / 2, -1, q.i, .7); this.smash(q, dx / d, dy / d, s * .75, -Math.sign(p.w) || 1); p.vx *= .5; p.vy *= .5; } } continue; }
      if (!p.post && this.t > p.wait) {
        let b: Car | null = null, bd = 1e9; for (const c of this.cars) if (!c.st) { const d = this.field.dist(p.x, p.y, c.x, c.y) + (p.goal === c.i ? -4 : 0); if (d < bd) { bd = d; b = c; } }
        p.goal = b ? b.i : -1; p.on = !!b;
        if (b) { const L = Math.min(.55, Math.hypot(b.x - p.x, b.y - p.y) / 45); this.drive(p, this.pilot(p, b.x + b.vx * L, b.y + b.vy * L), 28.8); } else { p.vx *= .95; p.vy *= .95; this.move(p); }
      }
      for (const c of this.cars) {
        if (c.st) continue; const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy); if (d > 4.1) continue;
        // The front of the car decides: hit them nose first at speed and both are wrecked.
        const nose = Math.abs(wrap(Math.atan2(dy, dx) - c.a)) < .8, v = ((c.vx - p.vx) * dx + (c.vy - p.vy) * dy) / (d || 1);
        if (p.post ? Math.hypot(c.vx, c.vy) > 12 && v > 2 : nose && v > 13) { this.crash(c, p); break; }
        c.bust += DT * (p.post ? 1.2 : 2.1); if (!c.tape || c.auto) { c.vx *= .975; c.vy *= .975; }
        if (d < 3 && d > .01 && !p.post) { p.x += dx / d * (3 - d) * .5; p.y += dy / d * (3 - d) * .5; } else if (p.post && d < 3 && c.live) { c.x -= dx / d * (3 - d); c.y -= dy / d * (3 - d); }
        if (c.bust > 1) { this.ev('caught', c.x, c.y, c.i, p.i); this.stop(c, 2); }
      }
    }
    for (const c of this.cars) if (!c.st) c.bust = Math.max(0, c.bust - DT * .5);
    for (let i = 0; i < this.cops.length; i++) for (let j = i + 1; j < this.cops.length; j++) { const a = this.cops[i], b = this.cops[j]; if (a.st || b.st || (a.post && b.post)) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < 3.6) { const k = (3.6 - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
    this.record();
  }
  pilot(c: Body, x: number, y: number): Input { const e = wrap(this.field.toward(c.x, c.y, x, y) - c.a), s = Math.hypot(c.vx, c.vy); return { steer: cl(e * 2.8, -1, 1), slide: Math.abs(e) > .62 && s > 17, brake: false }; }
  /** The recorded path of the car that was just driven. */
  tape(): Snap[] { const i = this.me, out: Snap[] = []; for (const f of this.frames) { if (f.cars[i].st) break; out.push(f.cars[i]); } return out; }
}
/** The demo driver. It only gets the same steer, slide and brake as a player. */
export function demo(town: Town) {
  const at = [0, 0, 0, 0, 0];
  return (c: Car, s: Sim): Input => {
    const pl = town.plans[c.i] ?? []; if (s.t < DT * 2) at[c.i] = 0;
    while (at[c.i] < pl.length && Math.hypot(pl[at[c.i]][0] - c.x, pl[at[c.i]][1] - c.y) < 9) at[c.i]++;
    let g: Pt | undefined = c.bag ? (c.i === 0 ? pl[at[c.i]] : undefined) : s.bag.on === -1 && Math.hypot(c.x - s.bag.x, c.y - s.bag.y) < 40 ? [s.bag.x, s.bag.y] : pl[at[c.i]];
    if (!g) g = town.exit; return s.pilot(c, g[0], g[1]);
  };
}
export function runCrew(town: Town, field: Field, n = CREW) {
  const tapes: Snap[][] = [], sims: Sim[] = [], d = demo(town);
  for (let k = 0; k < n; k++) { const s = new Sim(town, field, tapes, k); while (s.t < LEN && !s.won && alive(s)) s.step(d); sims.push(s); if (s.won) break; tapes.push(s.tape()); }
  return sims;
}
export const alive = (s: Sim) => { const p = s.player; if (!p.st) return true; return s.cars.some(c => c.bag && !c.st) && s.t < p.stT + 9; };
