// One run of the job: the crew, the police, the money and the clock. Fixed steps, no random numbers and no real time, so the same
// input always gives the same run. Everything on screen is drawn from the frames kept here, which makes rewind and film free.
import { clamp, mix, smooth, wrap, type Pt } from './math.ts';
import { COP, DT, HL, HW, drive, newCar, type Car, type Hit, type Input, type Tune } from './car.ts';
import { DRIVERS, type TrickId } from './crew.ts';
import { Nav } from './nav.ts';
import { Toys } from './toys.ts';
import type { Drop, Pins, Ramp, Town, World } from './world.ts';

export const CREW = 5, LEN = 15;
export const St = { go: 0, wreck: 1, caught: 2, away: 3, sunk: 4 } as const; export type St = (typeof St)[keyof typeof St];
/** One car, crew or police. */
export interface Who { i: number; cop: boolean; c: Car; st: St; stT: number; bust: number; /** tumbling speed, and how far over */ rv: number; over: number; tape: Snap[] | null; auto: boolean; bag: boolean; post: number; wait: number; on: boolean; goal: number; /** driver, and whether the trick is spent and was done in this very step */ drv: number; used: boolean; fired: boolean; /** seconds left: pouring, on two wheels, siren on, spinning */ pour: number; thin: number; loud: number; spin: number; lean: number; /** seconds left in which nothing stops it; pins in its tyres */ plow: number; flat: boolean; /** cannot pick the money up before this time */ slip: number; chief: boolean; /** the police know this one is crew */ known: boolean }
/** What a frame keeps of one car. */
export interface Snap { x: number; y: number; a: number; z: number; vx: number; vy: number; w: number; roll: number; pitch: number; over: number; wheel: number; sl: number; slip: number; air: number; brake: boolean; gas: number; st: St; bust: number; on: boolean; bag: boolean; auto: boolean; goal: number; /** the trick was done in this step */ trick: boolean; hw: number; lean: number; loud: boolean; spin: boolean; flat: boolean; plow: boolean }
/** A run as the next car sees it, and where the money was when it ended. */
export type Tape = Snap[] & { stop?: Pt };
export interface Bang { /** where it left the car, and where it comes to rest */ x0: number; y0: number; x: number; y: number; t: number; /** when it goes off */ at: number; by: number; done: boolean }
export interface Money { x: number; y: number; /** car that has it, or -1 when it lies in the street */ on: number; /** height, while somebody has thrown it */ z: number }
export interface Frame { t: number; cars: Snap[]; cops: Snap[]; toys: Float32Array; money: Money; /** the light of the helicopter, and which car it has */ heli: { x: number; y: number; on: number } | null }
export type EvType = 'crash' | 'caught' | 'pick' | 'away' | 'win' | 'sunk' | 'through' | 'open' | 'trick' | 'lift' | 'spin' | 'flat' | 'lit' | 'plow' | 'bang' | 'throw' | 'drop';
export interface Ev { t: number; type: EvType; x: number; y: number; car: number; cop: number; pw: number }
export interface Noise extends Hit { t: number; who: number }

const who = (i: number, cop: boolean, p: [number, number, number], drv = 0): Who => ({ i, cop, c: newCar(...p), st: St.go, stT: 0, bust: 0, rv: 0, over: 0, tape: null, auto: false, bag: false, post: 0, wait: 0, on: false, goal: -1, drv, used: false, fired: false, pour: 0, thin: 0, loud: 0, spin: 0, lean: 0, plow: 0, flat: false, slip: 0, chief: false, known: DRIVERS[drv].trick !== 'siren' });
const snap = (w: Who): Snap => { const c = w.c; return { x: c.x, y: c.y, a: c.a, z: c.z, vx: c.vx, vy: c.vy, w: c.w, roll: c.roll, pitch: c.pitch, over: w.over, wheel: c.wheel, sl: c.sl, slip: -c.vx * Math.sin(c.a) + c.vy * Math.cos(c.a), air: c.airT, brake: c.braking, gas: c.gasNow, st: w.st, bust: w.bust, on: w.on, bag: w.bag, auto: w.auto, goal: w.goal, trick: w.fired, hw: c.hw, lean: w.lean, loud: w.loud > 0, spin: w.spin > 0, flat: w.flat, plow: w.plow > 0 }; };
const speed = (c: Car) => Math.hypot(c.vx, c.vy);

export class Job {
  world: World; nav: Nav; town: Town; t = 0; n = 0; cars: Who[] = []; cops: Who[] = []; toys: Toys; frames: Frame[] = []; evs: Ev[] = []; noises: Noise[] = []; won = false; me: number; money: Money; /** who sits in which car */ crew: number[]; /** tricks the crew has paid for */ tricks: TrickId[]; pins: (Pins & { /** when a car took them along */ gone: number })[]; bangs: Bang[] = []; heli: { x: number; y: number; vx: number; vy: number; goal: number; on: number; seen: boolean } | null; /** where the inspector waits */ memo: Pt | null; private fly: { x0: number; y0: number; x1: number; y1: number; t: number; secs: number } | null = null; private hits: Hit[] = [];
  constructor(world: World, nav: Nav, tapes: Tape[], me: number, crew: number[] = [0, 1, 2, 3, 4], tricks: TrickId[] = []) {
    this.world = world = world.fresh(); this.crew = crew; this.tricks = tricks; this.nav = nav; const town = this.town = world.town; this.me = me; this.toys = new Toys(world);
    for (let i = 0; i <= me; i++) { const w = who(i, false, town.starts[i], crew[i]); if (i < me) w.tape = tapes[i]; this.cars.push(w); }
    this.cops = town.cops.map((p, i) => ({ ...who(i, true, [p.x, p.y, p.a]), post: p.post ?? 0, wait: p.wait ?? 0, on: !!p.post, chief: !!p.chief })); this.pins = (town.pins ?? []).map(p => ({ ...p, gone: 0 })); this.heli = town.heli ? { x: town.heli[0], y: town.heli[1], vx: 0, vy: 0, goal: -1, on: -1, seen: false } : null; this.memo = tapes[me - 1]?.stop ?? null; for (const w of [...this.cars, ...this.cops]) w.c.z = world.ground(w.c.x, w.c.y);
    this.cars[0].bag = true; this.money = { x: this.cars[0].c.x, y: this.cars[0].c.y, on: 0, z: 0 }; this.record();
  }
  get player() { return this.cars[this.me]; }
  private ev(type: EvType, x: number, y: number, car = -1, cop = -1, pw = 1) { this.evs.push({ t: this.t, type, x, y, car, cop, pw }); }
  private record() { this.frames.push({ t: this.t, cars: this.cars.map(snap), cops: this.cops.map(snap), toys: this.toys.snap(), money: { ...this.money }, heli: this.heli && { x: this.heli.x, y: this.heli.y, on: this.heli.on } }); }
  private heard(w: Who) { for (const h of this.hits) this.noises.push({ ...h, t: this.t, who: w.cop ? CREW + w.i : w.i }); this.hits.length = 0; }
  tune(w: Who): Tune { const t = DRIVERS[w.drv].tune; return this.worn(w, w.bag ? { ...t, top: t.top - 2 } : t); }
  /** What is left of a car with pins in its tyres. */
  private worn(w: Who, t: Tune): Tune { return w.flat ? { ...t, top: t.top * .64, gas: t.gas * .8, grip: t.grip * .8 } : t; }
  /** What this driver can still do, if anything. */
  trick(w: Who): TrickId | null { const k = DRIVERS[w.drv].trick; return k && !w.used && this.tricks.includes(k) && (k !== 'throw' || w.bag) ? k : null; }
  private get jumps(): Ramp[] { return [...this.town.ramps.filter(r => r.cut), ...this.world.drops.filter(r => !r.gone)]; }

  /** Steers for a place, around whatever stands in between. */
  pilot(c: Car, x: number, y: number, look = 0): Input {
    const [gx, gy] = this.nav.next(c.x, c.y, x, y), sp = speed(c), v = sp > 6 ? c.a + wrap(Math.atan2(c.vy, c.vx) - c.a) * .7 : c.a, e = wrap(Math.atan2(gy - c.y, gx - c.x) - v), far = Math.hypot(gx - c.x, gy - c.y);
    return { steer: clamp(e * 2.6, -1, 1), gas: 1, brake: Math.abs(e) > 1.1 && sp > 24 && far < 24 + look ? .8 : 0, slide: false };
  }
  /** A crew car on its own way to the boat. When it is lined up for a jump, it jumps. */
  private home(c: Car): Input {
    for (const r of this.jumps) { const k = Math.cos(r.rot), s = Math.sin(r.rot), dx = c.x - r.x, dy = c.y - r.y, u = dx * k + dy * s, v = -dx * s + dy * k; if (u < -34 || u > r.len / 2 + 20 || Math.abs(v) > r.w / 2 || Math.abs(wrap(c.a - r.rot)) > .7) continue; const e = wrap(Math.atan2(r.y + s * (u + 18) - c.y, r.x + k * (u + 18) - c.x) - Math.atan2(c.vy, c.vx)); return { steer: clamp(e * 2.6, -1, 1), gas: 1, brake: 0, slide: false }; }
    return this.pilot(c, this.town.boat[0], this.town.boat[1]);
  }
  /** A wreck: it slides, tumbles and comes to rest on its wheels or its roof. */
  private tumble(w: Who) {
    const c = w.c, W = this.world; if (W.wet(c.x, c.y) && c.z < .5) { c.vx *= .9; c.vy *= .9; c.w *= .92; c.x += c.vx * DT; c.y += c.vy * DT; c.a += c.w * DT; c.vz = 0; c.z = mix(c.z, -1, .05); return; } const g = W.ground(c.x, c.y), up = c.z > g + .03, k = up ? .996 : .95; c.vx *= k; c.vy *= k; c.w *= up ? .998 : .94; c.a = wrap(c.a + c.w * DT); c.vz -= 34 * DT; c.z += c.vz * DT; w.over += w.rv * DT; c.roll *= .9; c.pitch *= .9; c.gasNow = 0; c.braking = false; c.airT = 0;
    if (c.z <= g) { c.z = g; if (c.vz < -5) { this.noises.push({ x: c.x, y: c.y, pw: clamp(-c.vz / 26), kind: 'land', t: this.t, who: w.cop ? CREW + w.i : w.i }); c.vz *= -.36; w.rv *= .6; } else { c.vz = 0; w.over += (Math.round(w.over / Math.PI) * Math.PI - w.over) * .2; w.rv *= .7; } }
    c.x += c.vx * DT; c.y += c.vy * DT; for (const o of [2, -2]) { const x = c.x + Math.cos(c.a) * o, y = c.y + Math.sin(c.a) * o, d = W.at(x, y); if (d >= HW) continue; const [nx, ny] = W.normal(x, y), v = c.vx * nx + c.vy * ny; c.x += nx * (HW - d); c.y += ny * (HW - d); if (v < 0) { c.vx -= nx * v * 1.4; c.vy -= ny * v * 1.4; } }
  }
  /** The road nearest to a place. `far` makes some places count as further away. */
  private road(px: number, py: number, far = (_x: number, _y: number) => 0): Pt { let b = 1e9, o: Pt = [px, py]; const { w: tw, h: th } = this.town; for (let y = 8; y < th - 7; y += 3) for (let x = 8; x < tw - 5; x += 3) if (this.nav.isRoad(x, y)) { const d = Math.hypot(x - px, y - py) + far(x, y); if (d < b) { b = d; o = [x, y]; } } return o; }
  private stop(w: Who, st: St) {
    if (w.st) return; w.st = st; w.stT = this.t; w.plow = 0; if (!w.bag || st === St.away) return; w.bag = false; const m = this.money; m.on = -1; m.x = w.c.x; m.y = w.c.y;
    // Money that falls in the river is fished out on the near side.
    if (st === St.sunk || this.world.wet(m.x, m.y)) { const { starts } = this.town, home = this.world.side(starts[0][0], starts[0][1]); [m.x, m.y] = this.road(w.c.x, w.c.y, (x, y) => this.world.side(x, y) * home < 0 ? 9 : 0); }
  }
  private smash(w: Who, dx: number, dy: number, pw: number, side: number) { const c = w.c; c.vx += dx * pw; c.vy += dy * pw; c.w = side * (2.5 + pw * .22); c.vz = 5 + pw * .42; w.rv = side * (pw > 12 ? 10 : 3); }
  private crash(w: Who, p: Who, nx: number, ny: number, v: number) {
    const c = w.c, q = p.c, side = Math.sign(-c.vx * ny + c.vy * nx) || 1; this.ev('crash', (c.x + q.x) / 2, (c.y + q.y) / 2, w.i, p.i, clamp(v / 28, .5, 1.4)); this.stop(w, St.wreck); this.stop(p, St.wreck); c.vx *= .4; c.vy *= .4; this.smash(w, -nx, -ny, v * .1, -side); this.smash(p, nx, ny, v * .72, side);
    this.open(p, nx, ny, v, side, w.i);
  }
  /** One good ram opens the whole road. */
  private open(p: Who, nx: number, ny: number, v: number, side: number, by: number) {
    const q = p.c; if (p.post) { for (const o of this.cops) if (o !== p && o.post === p.post && !o.st) { const ex = o.c.x - q.x, ey = o.c.y - q.y, d = Math.hypot(ex, ey) || 1; this.stop(o, St.wreck); this.smash(o, nx * .8 + ex / d * .6, ny * .8 + ey / d * .6, v * .5, -side); } this.ev('open', q.x, q.y, by, p.i); }
  }
  /** Two cars touching: pushes them apart and says how fast they met. `ma` and `mb` are how easily each one moves. */
  private touch(a: Car, b: Car, ma: number, mb: number): { v: number; nx: number; ny: number } | null {
    const dx = b.x - a.x, dy = b.y - a.y; if (dx * dx + dy * dy > 49 || Math.abs(a.z - b.z) > 2.2) return null; let best = 1e9, A: Pt = [0, 0], B: Pt = [0, 0]; const HW = (a.hw + b.hw) / 2;
    for (const i of [HL - a.hw, 0, a.hw - HL]) for (const j of [HL - b.hw, 0, b.hw - HL]) { const p: Pt = [Math.cos(a.a) * i, Math.sin(a.a) * i], q: Pt = [Math.cos(b.a) * j, Math.sin(b.a) * j], d = Math.hypot(dx + q[0] - p[0], dy + q[1] - p[1]); if (d < best) { best = d; A = p; B = q; } } if (best >= HW * 2) return null;
    let nx = dx + B[0] - A[0], ny = dy + B[1] - A[1]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const lap = HW * 2 - best, m = ma + mb || 1, ra: Pt = [A[0] + nx * HW, A[1] + ny * HW], rb: Pt = [B[0] - nx * HW, B[1] - ny * HW];
    const v = (a.vx - a.w * ra[1] - b.vx + b.w * rb[1]) * nx + (a.vy + a.w * ra[0] - b.vy - b.w * rb[0]) * ny; if (ma + mb > 0) { a.x -= nx * lap * ma / m; a.y -= ny * lap * ma / m; b.x += nx * lap * mb / m; b.y += ny * lap * mb / m; }
    if (v > 0 && ma + mb > 0) { const ca = ra[0] * ny - ra[1] * nx, cb = rb[0] * ny - rb[1] * nx, j = v * 1.25 / (ma * (1 + ca * ca / 6) + mb * (1 + cb * cb / 6)); a.vx -= nx * j * ma; a.vy -= ny * j * ma; a.w -= ca * j * ma / 6; b.vx += nx * j * mb; b.vy += ny * j * mb; b.w += cb * j * mb / 6; } return { v, nx, ny };
  }

  step(input: Input) {
    this.t = ++this.n * DT; const { cars, cops, world: W } = this, [ex, ey, er] = this.town.boat; let does = -1; if (W.drops.length) for (const w of [...cars, ...cops]) this.kick(w);
    for (const w of cars) {
      const c = w.c;
      if (w.st === St.wreck) { this.tumble(w); continue; }
      if (w.st === St.sunk) { c.vx *= .9; c.vy *= .9; c.w *= .92; c.a += c.w * DT; c.x += c.vx * DT; c.y += c.vy * DT; c.z = mix(c.z, -.9, .07); c.gasNow = 0; continue; }
      if (w.st) { c.vx *= .93; c.vy *= .93; if (W.at(c.x + c.vx * DT, c.y + c.vy * DT) < HW + .2 && W.at(c.x + c.vx * DT, c.y + c.vy * DT) < W.at(c.x, c.y)) c.vx = c.vy = 0; c.x += c.vx * DT; c.y += c.vy * DT; c.gasNow = 0; c.braking = true; continue; }
      if (w.tape && !w.auto) {
        const q = w.tape[this.n]; if (q) { Object.assign(c, { x: q.x, y: q.y, a: q.a, z: q.z, vx: q.vx, vy: q.vy, w: q.w, roll: q.roll, pitch: q.pitch, wheel: q.wheel, sl: q.sl, airT: q.air, braking: q.brake, gasNow: q.gas, hw: q.hw }); w.lean = q.lean; this.prick(w); if (q.flat && !w.flat) this.free(w); if (q.trick) w.pour = -1; for (const r of W.drops) if (!r.gone && r.by !== w.i && speed(c) > 10) { const k = Math.cos(r.rot), s = Math.sin(r.rot), dx = c.x - r.x, dy = c.y - r.y, u = dx * k + dy * s; if (u > -r.len / 2 - 2 && u < 0 && Math.abs(-dx * s + dy * k) < r.w / 2 && Math.abs(wrap(c.a - r.rot)) < .6) { w.auto = true; c.vz = 0; c.hw = HW; w.lean = 0; this.ev('lift', c.x, c.y, w.i); break; } } }
        else this.free(w);
      }
      if (w.auto) drive(c, this.home(c), this.worn(w, { ...COP, gas: 35, top: w.bag ? 32.8 : 34.5 }), W, this.hits); else if (!w.tape) { if (input.trick && this.trick(w)) does = w.i; if (w.thin > 0) { w.thin -= DT; if (w.thin <= 0 && W.at(c.x, c.y) < HW + .15) w.thin = DT; } w.lean += ((w.thin > 0 ? 1 : 0) - w.lean) * .16; c.hw = mix(HW, .5, clamp(w.lean * 1.15)); drive(c, w.thin > 0 ? { ...input, steer: input.steer * .7, slide: false } : input, this.tune(w), W, this.hits); } this.heard(w); this.prick(w);
      if (c.z < .3 && W.wet(c.x, c.y)) { this.ev('sunk', c.x, c.y, w.i); this.stop(w, St.sunk); continue; }
      const m = this.money; if (!w.bag && m.on < 0 && !this.fly && this.t > w.slip && Math.hypot(c.x - m.x, c.y - m.y) < 5.4) { w.bag = true; m.on = w.i; this.ev('pick', m.x, m.y, w.i); } if (w.bag) { m.x = c.x; m.y = c.y; }
      /* nobody leaves empty-handed before the job has begun */ if (Math.hypot(c.x - ex, c.y - ey) < er && (w.bag || w.auto || this.t > 5)) { this.stop(w, St.away); this.ev(w.bag ? 'win' : 'away', c.x, c.y, w.i); if (w.bag) this.won = true; }
    }
    this.sky();
    for (const p of cops) {
      const q = p.c; if (p.st) { this.tumble(p); continue; } if (p.post) continue;
      if (p.spin > 0) { p.spin -= DT; q.w = (p.i % 2 ? 1 : -1) * 10 * clamp(p.spin / 1.6); this.tumble(p); continue; } if (W.spills.length && speed(q) > 9 && W.grip(q.x, q.y) < .9) { p.spin = 2.6; q.sl = 1; this.ev('spin', q.x, q.y, -1, p.i); continue; }
      if (p.chief) { this.wait(p); this.heard(p); continue; } const lit = this.heli && this.heli.on >= 0 ? cars[this.heli.on] : null; if (lit && Math.hypot(lit.c.x - q.x, lit.c.y - q.y) < 48) p.wait = Math.min(p.wait, this.t - DT);
      if (this.t > p.wait) {
        let b: Who | null = lit, bd = 1e9; if (!lit) for (const w of cars) if (!w.st && (w.known || w.bag)) { const d = (w.loud > 0 ? -999 : 0) + this.nav.dist(q.x, q.y, w.c.x, w.c.y) - (p.goal === w.i ? 5 : 0); if (d < bd) { bd = d; b = w; } } p.goal = b ? b.i : -1; p.on = true;
        if (b) { const L = Math.min(.6, Math.hypot(b.c.x - q.x, b.c.y - q.y) / 38); drive(q, this.pilot(q, b.c.x + b.c.vx * L, b.c.y + b.c.vy * L), COP, W, this.hits); this.heard(p); } else drive(q, { steer: 0, gas: 0, brake: speed(q) > 2 ? 1 : 0, slide: false }, COP, W, this.hits);
        if (q.z < .3 && W.wet(q.x, q.y)) this.stop(p, St.wreck);
      }
    }
    // ---- crew against police
    for (const w of cars) { if (w.st) continue; const c = w.c; let held = 0; for (const p of cops) {
      if (p.st || p.spin > 0) continue; const q = p.c, d = Math.hypot(q.x - c.x, q.y - c.y); if (d > 9) continue; const own = w.tape && !w.auto ? 0 : 1, sp = speed(c), hit = this.touch(c, q, own, p.post ? 0 : 1);
      if (hit && w.plow > 0 && Math.max(sp, hit.v) > 8) { const v = Math.max(sp, 18), side = p.i % 2 ? 1 : -1; this.ev('plow', q.x, q.y, w.i, p.i, .9); this.stop(p, St.wreck); this.smash(p, hit.nx, hit.ny, v * .8, side); this.open(p, hit.nx, hit.ny, v, side, w.i); if (w.bag) { const m = this.money; w.bag = false; m.on = -1; [m.x, m.y] = this.world.wet(c.x, c.y) || !this.nav.isRoad(c.x, c.y) ? this.road(c.x, c.y) : [c.x, c.y]; w.slip = this.t + 2.5; this.ev('drop', m.x, m.y, w.i); } continue; }
      if (hit) { const nose = Math.abs(wrap(Math.atan2(hit.ny, hit.nx) - c.a)) < .85; if (p.post ? sp > 11 && hit.v > 5 : nose && hit.v > 12) { this.crash(w, p, hit.nx, hit.ny, Math.max(hit.v, 14)); break; } if (hit.v > 3) this.noises.push({ x: (c.x + q.x) / 2, y: (c.y + q.y) / 2, pw: clamp(hit.v / 24, .1, 1), kind: 'tin', t: this.t, who: w.i }); }
      if (d < 5.6 && Math.abs(q.z - c.z) < 2 && w.plow <= 0 && (w.known || w.bag)) held = Math.max(held, p.post ? 1.3 : mix(2.3, .7, smooth(7, 23, sp)));
    }
      if (w.st) continue; w.bust = held ? w.bust + held * DT : Math.max(0, w.bust - DT * .7); if (w.bust > 1) { this.ev('caught', c.x, c.y, w.i); this.stop(w, St.caught); }
    }
    // ---- crew among themselves, police among themselves, and everybody against wrecks
    const all = [...cars, ...cops]; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if ((!a.cop && b.cop && !a.st && !b.st) || a.st === St.away || b.st === St.away || a.st === St.sunk || b.st === St.sunk) continue; if ((a.st === St.wreck && this.t - a.stT < .3) || (b.st === St.wreck && this.t - b.stT < .3)) { if (a.st && b.st) continue; }
      const free = (w: Who) => w.st === St.wreck ? 1 : w.post || (w.tape && !w.auto && !w.st) ? 0 : w.cop && this.t <= w.wait ? 0 : 1; let ma = free(a), mb = free(b); if (a.st === St.wreck && !b.st && mb) { ma = 1; mb = .1; } else if (b.st === St.wreck && !a.st && ma) { mb = 1; ma = .1; }
      const h = this.touch(a.c, b.c, ma, mb); /* a wreck in the way is shoved aside, not pushed along */ if (h && (a.st === St.wreck) !== (b.st === St.wreck)) { const k = a.st === St.wreck ? a.c : b.c, o = (k === a.c ? b : a).c, fx = Math.cos(o.a), fy = Math.sin(o.a), side = Math.sign(-fy * (k.x - o.x) + fx * (k.y - o.y)) || 1; if (speed(o) > 6) { k.vx -= fy * side * 1.6; k.vy += fx * side * 1.6; } } if (h && h.v > 6 && a.cop && b.cop) { const f = a.st ? a : b.st ? b : null, o = f === a ? b : a; if (f && !o.st && this.t - f.stT < 1 && h.v > 9) { this.ev('crash', (a.c.x + b.c.x) / 2, (a.c.y + b.c.y) / 2, -1, o.i, .7); this.stop(o, St.wreck); this.smash(o, f === a ? h.nx : -h.nx, f === a ? h.ny : -h.ny, h.v * .6, 1); } }
      if (h && h.v > 5) this.noises.push({ x: (a.c.x + b.c.x) / 2, y: (a.c.y + b.c.y) / 2, pw: clamp(h.v / 26, .1, 1), kind: 'tin', t: this.t, who: a.cop ? CREW + a.i : a.i });
    }
    for (const w of all) { w.c.x = clamp(w.c.x, HW, this.town.w - HW); w.c.y = clamp(w.c.y, HW, this.town.h - HW); }
    // ---- tricks, once everybody stands where this step leaves them
    for (const w of cars) { w.fired = false; if (w.st) { w.loud = w.pour = 0; continue; } if (w.pour === -1 || does === w.i) this.act(w); if (w.loud > 0) w.loud -= DT; if (w.plow > 0) w.plow -= DT; if (w.pour > 0) { w.pour -= DT; const x = w.c.x - Math.cos(w.c.a) * 4.4, y = w.c.y - Math.sin(w.c.a) * 4.4, l = W.spills.at(-1); if ((!l || Math.hypot(l.x - x, l.y - y) > 2.6) && !W.wet(x, y)) W.spills.push({ x, y, r: 3.7, t: this.t }); } }
    this.flight(); for (const b of this.bangs) if (!b.done && this.t >= b.at) this.boom(b);
    this.toys.step([...cars, ...cops].filter(w => speed(w.c) > .3).map(w => w.c), this.hits); this.heard(this.cars[this.me]); this.record();
  }
  /** The one thing this driver can do. */
  private act(w: Who) {
    const c = w.c, k = DRIVERS[w.drv].trick; w.pour = 0; if (k === 'throw' && !w.bag) return; w.used = w.fired = true; this.ev('trick', c.x, c.y, w.i);
    if (k === 'ramp') { const l = 11, f = HL + l / 2 + .4; this.world.drops.push({ x: c.x - Math.cos(c.a) * f, y: c.y - Math.sin(c.a) * f, len: l, w: 9.5, h: 3.8, rot: c.a, cut: true, t: this.t, by: w.i, gone: 0 } as Drop); }
    if (k === 'coffee') w.pour = .95; if (k === 'thin') w.thin = 2.2;
    if (k === 'plow') w.plow = 2.8; if (k === 'bang') { const kx = Math.cos(c.a), ky = Math.sin(c.a), x0 = c.x + kx * 3.4, y0 = c.y + ky * 3.4; let l = 0; while (l < 22 && this.world.at(x0 + kx * (l + 1), y0 + ky * (l + 1)) > 1.2 && !this.world.wet(x0 + kx * (l + 1), y0 + ky * (l + 1))) l++; this.bangs.push({ x0, y0, x: x0 + kx * l, y: y0 + ky * l, t: this.t, at: this.t + 1.4, by: w.i, done: false }); }
    if (k === 'throw') { const L = 40, m = this.money, tx = clamp(c.x + Math.cos(c.a) * L, 8, this.town.w - 8), ty = clamp(c.y + Math.sin(c.a) * L, 8, this.town.h - 8), [x1, y1] = this.nav.isRoad(tx, ty) ? [tx, ty] : this.road(tx, ty); w.bag = false; m.on = -1; this.fly = { x0: c.x, y0: c.y, x1, y1, t: this.t, secs: .95 }; this.ev('throw', x1, y1, w.i); }
    if (k === 'siren') { w.loud = 6; w.known = true; for (const p of this.cops) if (!p.st) { p.wait = Math.min(p.wait, this.t); if (p.post && Math.hypot(p.c.x - c.x, p.c.y - c.y) < 46) p.post = 0; } }
  }
  /** A car on a tape goes its own way from here. */
  private free(w: Who) { const c = w.c, s = Math.max(12, speed(c)); w.auto = true; c.vz = 0; c.vx = Math.cos(c.a) * s; c.vy = Math.sin(c.a) * s; c.st = c.w = c.sl = 0; c.hw = HW; w.lean = 0; this.ev('through', c.x, c.y, w.i); }
  /** Pins in the road: they go along with the first car that is not in the air. */
  private prick(w: Who) { const c = w.c; if (w.flat || c.z > this.world.ground(c.x, c.y) + .5) return; for (const p of this.pins) if (!p.gone) { const k = Math.cos(p.a), s = Math.sin(p.a), dx = c.x - p.x, dy = c.y - p.y; if (Math.abs(dx * k + dy * s) < 3.6 && Math.abs(-dx * s + dy * k) < 7.6) { p.gone = this.t; w.flat = true; this.ev('flat', c.x, c.y, w.i); return; } } }
  /** The helicopter hunts the car that is nearest to its light. Every police car goes for whoever is in it. */
  private sky() {
    const h = this.heli; if (!h) return; if (this.t < 1) { h.on = -1; return; } let b: Who | null = null, bd = 1e9; for (const w of this.cars) if (!w.st && (w.known || w.bag)) { const d = Math.hypot(w.c.x - h.x, w.c.y - h.y) - (w.loud > 0 ? 999 : 0) - (h.goal === w.i ? 9 : 0); if (d < bd) { bd = d; b = w; } } h.goal = b ? b.i : -1; let tx = 0, ty = 0; if (b) { const dx = b.c.x + b.c.vx * .35 - h.x, dy = b.c.y + b.c.vy * .35 - h.y, d = Math.hypot(dx, dy) || 1, v = Math.min(25, d * 2.4); tx = dx / d * v; ty = dy / d * v; }
    h.vx += clamp(tx - h.vx, -34 * DT, 34 * DT); h.vy += clamp(ty - h.vy, -34 * DT, 34 * DT); h.x += h.vx * DT; h.y += h.vy * DT; h.on = -1; let n = 9.5; for (const w of this.cars) if (!w.st && (w.known || w.bag)) { const d = Math.hypot(w.c.x - h.x, w.c.y - h.y); if (d < n) { n = d; h.on = w.i; } } if (h.on >= 0 && !h.seen) { h.seen = true; this.ev('lit', h.x, h.y, h.on); }
  }
  /** The inspector. He only wants the money, and he remembers where he nearly had it. */
  private wait(p: Who) {
    const q = p.c, m = this.money, b = m.on >= 0 && !this.cars[m.on].st ? this.cars[m.on] : null; p.on = true; p.goal = b ? b.i : -1; let to: Pt | null = this.memo; if (b && this.t > 1.5 && this.nav.dist(q.x, q.y, b.c.x, b.c.y) < 42) { const L = Math.min(.6, Math.hypot(b.c.x - q.x, b.c.y - q.y) / 38); to = [b.c.x + b.c.vx * L, b.c.y + b.c.vy * L]; } else if (to && Math.hypot(to[0] - q.x, to[1] - q.y) < 7) to = null;
    drive(q, to ? this.pilot(q, to[0], to[1]) : { steer: 0, gas: 0, brake: speed(q) > 1.5 ? 1 : 0, slide: false }, COP, this.world, this.hits); if (q.z < .3 && this.world.wet(q.x, q.y)) this.stop(p, St.wreck);
  }
  /** Money in the air. */
  private flight() { const f = this.fly, m = this.money; if (!f) return; const u = clamp((this.t - f.t) / f.secs); m.x = mix(f.x0, f.x1, u); m.y = mix(f.y0, f.y1, u); m.z = 2 + Math.sin(u * Math.PI) * 13 - 2 * u; if (u >= 1) { m.z = 0; this.fly = null; } }
  private boom(b: Bang) {
    b.done = true; this.ev('bang', b.x, b.y, b.by, -1, 1.4); for (const w of [...this.cops, ...this.cars]) { if (w.st) continue; const dx = w.c.x - b.x, dy = w.c.y - b.y, d = Math.hypot(dx, dy) || 1; if (d > (w.cop ? 15 : 7.5) || (w.tape && !w.auto)) continue; const side = w.i % 2 ? 1 : -1; this.stop(w, St.wreck); this.smash(w, dx / d, dy / d, 24 - d, side); if (w.cop) this.open(w, dx / d, dy / d, 18, side, b.by); else this.ev('crash', w.c.x, w.c.y, w.i, -1, 1); }
  }
  /** Whoever runs into the high end of a loose ramp sends it flying. */
  private kick(w: Who) { const c = w.c; if (w.st === St.away || w.st === St.sunk || speed(c) < 4 || c.z > 1.2) return; const s = speed(c), x = c.x + c.vx / s * HL, y = c.y + c.vy / s * HL; for (const r of this.world.drops) if (!r.gone && r.by !== w.i) { const k = Math.cos(r.rot), q = Math.sin(r.rot), dx = x - r.x, dy = y - r.y, u = dx * k + dy * q; if (u > r.len * .02 && u < r.len / 2 + .3 && Math.abs(-dx * q + dy * k) < r.w / 2 + .5 && Math.abs(wrap(Math.atan2(c.vy, c.vx) - r.rot)) > .9) { r.gone = this.t; this.noises.push({ x, y, pw: .5, kind: 'ruler', t: this.t, who: w.cop ? CREW + w.i : w.i }); } } }
  /** The run just driven, as the next car will see it. */
  tape(): Tape { const o: Tape = []; for (const f of this.frames) { if (f.cars[this.me].st) break; o.push(f.cars[this.me]); } o.stop = [this.money.x, this.money.y]; return o; }
  /** Is there anything left to wait for? */
  get alive() { return !this.won && this.t < LEN && (!this.player.st || (this.t < this.player.stT + 11 && this.cars.some(w => w.bag && !w.st))); }
}
