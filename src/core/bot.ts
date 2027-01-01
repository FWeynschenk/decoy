// The computer player. It gets the same steering, slide and brake as a person and follows a list of places, one list per car.
import type { Input } from './car.ts';
import { DT } from './car.ts';
import { CREW, Job, type Ev, type Snap, type Tape } from './job.ts';
import type { TrickId } from './crew.ts';
import { Nav } from './nav.ts';
import { World } from './world.ts';
import { clamp, rnd, wrap } from './math.ts';

/** Places to pass, per car. A third number means: straight at it, whatever lies in between. That is how it jumps. A fourth: do the trick there. */
export type Plan = number[][][];
/** `clumsy` 0 to 1: reacts late, steers in jerks and sometimes slides at the wrong moment, like somebody new to it. */
export function bot(plan: Plan, clumsy = 0, seed = 1) {
  const late: Input[] = [], lag = Math.round(clumsy * 9); let at = 0, does = false; const think = (s: Job): Input => {
    const w = s.player, c = w.c, p = plan[w.i] ?? []; if (s.n === 0) at = 0; does = false; while (at < p.length && Math.hypot(p[at][0] - c.x, p[at][1] - c.y) < (p[at][3] ? 4.5 : 8)) { does ||= !!p[at][3]; at++; } const m = s.money;
    const g: number[] = !w.bag && m.on < 0 && Math.hypot(c.x - m.x, c.y - m.y) < 45 ? [m.x, m.y] : p[at] ?? [s.town.boat[0], s.town.boat[1]]; const i = s.pilot(c, g[0], g[1]), sp = Math.hypot(c.vx, c.vy); if (g[2]) { i.steer = clamp(wrap(Math.atan2(g[1] - c.y, g[0] - c.x) - Math.atan2(c.vy, c.vx)) * 2.6, -1, 1); i.brake = 0; } if (Math.abs(i.steer) > .9 && sp > 20 && c.sl < .4) { i.slide = true; i.brake = 0; } i.trick = does; return i;
  };
  return (s: Job): Input => {
    const i = think(s); if (!clumsy) return i; if (s.n === 0) late.length = 0; const k = Math.floor(s.n / 11) + seed * 131 + s.me * 977, off = (rnd(k) - .5) * clumsy * .9; i.steer = Math.abs(i.steer + off) < .25 ? 0 : Math.sign(i.steer + off); if (rnd(k * 3 + 1) < clumsy * .12) i.slide = !i.slide; late.push(i); return late.length > lag ? late[late.length - 1 - lag] : { steer: 0, gas: 1, brake: 0, slide: false };
  };
}
export function play(world: World, nav: Nav, plan: Plan, n = CREW, clumsy = 0, seed = 1, crew = [0, 1, 2, 3, 4], tricks: TrickId[] = []) { const tapes: Tape[] = [], jobs: Job[] = []; for (let k = 0; k < n; k++) { const s = new Job(world, nav, tapes, k, crew, tricks), b = bot(plan, clumsy, seed); while (s.alive) s.step(b(s)); jobs.push(s); if (s.won) break; tapes.push(s.tape()); } return jobs; }

/** What stopped the money last time: when, where and which police car. */
export interface Why { t: number; x: number; y: number; cop: number; type: string; bag: number }
export function reason(j: Job): Why | null {
  let e: Ev | null = null, bag = 0; for (const v of j.evs) { if (v.type === 'pick') bag = v.car; if ((v.type === 'crash' || v.type === 'caught' || v.type === 'sunk') && v.car === bag) e = v; } /* flat tyres are why it was too slow, or too slow for a jump */ if (!e || e.type === 'sunk') { const f = j.evs.find(v => v.type === 'flat' && v.car === bag); if (!f && e) return { t: e.t, x: e.x, y: e.y, cop: e.cop, type: e.type as Why['type'], bag }; return f ? { t: f.t, x: f.x, y: f.y, cop: -1, type: 'flat', bag } : null; }
  const f = j.frames[Math.min(j.frames.length - 1, Math.round(e.t / DT))]; let cop = e.cop; if (e.type === 'caught') { let d = 1e9; f.cops.forEach((c, i) => { const k = Math.hypot(c.x - e!.x, c.y - e!.y); if (!c.st && k < d) { d = k; cop = i; } }); } return { t: e.t, x: e.x, y: e.y, cop, type: e.type, bag };
}
/** Somebody who reads the notes: car 1 takes the road given, every next car does what the note says and rams what stopped the money. */
export function reader(route: number[][], clumsy = 0, seed = 1) {
  let why: Why | null = null; const plan: Plan = [route], base = bot(plan, clumsy, seed);
  return { next(prev: Job | null) { why = prev ? reason(prev) : null; }, drive(s: Job): Input { const c = s.player.c, m = s.money, p = why && s.cops[why.cop]; plan[s.me] = s.me === 0 ? route : why?.type === 'flat' && s.pins.some(q => !q.gone && Math.hypot(q.x - why!.x, q.y - why!.y) < 14) ? [[why.x, why.y]] : m.on < 0 ? [[m.x, m.y]] : p && !p.st ? [Math.hypot(p.c.x - c.x, p.c.y - c.y) < 34 && s.nav.clear(c.x, c.y, p.c.x, p.c.y, 1.4) ? [p.c.x + p.c.vx * .25, p.c.y + p.c.vy * .25, 1] : [p.c.x, p.c.y]] : []; return base(s); } };
}
export function follow(world: World, nav: Nav, route: number[][], crew = [0, 1, 2, 3, 4], clumsy = 0, seed = 1, tricks: TrickId[] = []) { const r = reader(route, clumsy, seed), tapes: Tape[] = [], jobs: Job[] = []; for (let k = 0; k < CREW; k++) { const s = new Job(world, nav, tapes, k, crew, tricks); r.next(jobs.at(-1) ?? null); while (s.alive) s.step(r.drive(s)); jobs.push(s); if (s.won) break; tapes.push(s.tape()); } return jobs; }
