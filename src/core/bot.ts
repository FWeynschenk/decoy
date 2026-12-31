// The computer player. It gets the same steering, slide and brake as a person and follows a list of places, one list per car.
import type { Input } from './car.ts';
import { CREW, Job, type Snap } from './job.ts';
import { Nav } from './nav.ts';
import { World } from './world.ts';
import { clamp, rnd, wrap } from './math.ts';

/** Places to pass, per car. A third number means: straight at it, whatever lies in between. That is how it jumps. */
export type Plan = number[][][];
/** `clumsy` 0 to 1: reacts late, steers in jerks and sometimes slides at the wrong moment, like somebody new to it. */
export function bot(plan: Plan, clumsy = 0, seed = 1) {
  const late: Input[] = [], lag = Math.round(clumsy * 9); let at = 0; const think = (s: Job): Input => {
    const w = s.player, c = w.c, p = plan[w.i] ?? []; if (s.n === 0) at = 0; while (at < p.length && Math.hypot(p[at][0] - c.x, p[at][1] - c.y) < 8) at++; const m = s.money;
    const g: number[] = !w.bag && m.on < 0 && Math.hypot(c.x - m.x, c.y - m.y) < 45 ? [m.x, m.y] : p[at] ?? [s.town.boat[0], s.town.boat[1]]; const i = s.pilot(c, g[0], g[1]), sp = Math.hypot(c.vx, c.vy); if (g[2]) { i.steer = clamp(wrap(Math.atan2(g[1] - c.y, g[0] - c.x) - Math.atan2(c.vy, c.vx)) * 2.6, -1, 1); i.brake = 0; } if (Math.abs(i.steer) > .9 && sp > 17 && c.sl < .4) { i.slide = true; i.brake = 0; } return i;
  };
  return (s: Job): Input => {
    const i = think(s); if (!clumsy) return i; if (s.n === 0) late.length = 0; const k = Math.floor(s.n / 11) + seed * 131 + s.me * 977, off = (rnd(k) - .5) * clumsy * .9; i.steer = Math.abs(i.steer + off) < .25 ? 0 : Math.sign(i.steer + off); if (rnd(k * 3 + 1) < clumsy * .12) i.slide = !i.slide; late.push(i); return late.length > lag ? late[late.length - 1 - lag] : { steer: 0, gas: 1, brake: 0, slide: false };
  };
}
export function play(world: World, nav: Nav, plan: Plan, n = CREW, clumsy = 0, seed = 1) { const tapes: Snap[][] = [], jobs: Job[] = []; for (let k = 0; k < n; k++) { const s = new Job(world, nav, tapes, k), b = bot(plan, clumsy, seed); while (s.alive) s.step(b(s)); jobs.push(s); if (s.won) break; tapes.push(s.tape()); } return jobs; }
