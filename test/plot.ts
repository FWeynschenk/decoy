// node --experimental-strip-types test/plot.ts <out.json>: runs the demo crew in every town and prints what happens.
import { writeFileSync } from 'node:fs'; import { Field } from '../styles/map.ts'; import { runCrew } from '../styles/sim.ts'; import * as T from '../styles/towns.ts';
const out: any = {};
for (const k of ['SUPER', 'TABLE', 'HEAT', 'COAST'] as const) { const town = T[k], f = new Field(town), t0 = performance.now(), sims = runCrew(town, f);
  console.log(k, (performance.now() - t0).toFixed(0) + 'ms'); for (const s of sims) console.log('  car', s.me + 1, 'ends', s.t.toFixed(2), s.won ? 'WON' : '', s.evs.filter(e => e.type !== 'wall').map(e => `${e.t.toFixed(1)}:${e.type}${e.car >= 0 ? ' c' + (e.car + 1) : ''}${e.cop >= 0 ? ' p' + e.cop : ''}@${e.x.toFixed(0)},${e.y.toFixed(0)}`).join('  '));
  out[k] = { w: town.w, h: town.h, d: Array.from(f.d, v => +v.toFixed(1)), sims: sims.map(s => ({ fr: s.frames.map(q => [q.cars.map(c => [c.x, c.y]), q.cops.map(c => [c.x, c.y])]) })) }; }
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out));
