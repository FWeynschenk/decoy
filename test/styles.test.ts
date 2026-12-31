// Proves for every style scene that the job can be won, that it can be lost, and that a recorded run repeats exactly.
import assert from 'node:assert/strict'; import { Field } from '../styles/map.ts'; import { CREW, LEN, NONE, Sim, alive, demo, runCrew, type Input, type Snap } from '../styles/sim.ts'; import * as T from '../styles/towns.ts';
const same = (a: Sim, b: Sim) => JSON.stringify(a.frames) === JSON.stringify(b.frames);
for (const k of ['SUPER', 'TABLE', 'HEAT', 'COAST'] as const) {
  const town = T[k], field = new Field(town), a = runCrew(town, field), b = runCrew(town, new Field(town)), last = a[a.length - 1];
  assert(last.won && a.length <= CREW, `${k}: the demo driver must win`); assert(!a[0].won, `${k}: car 1 alone must not win`);
  assert(a.length === b.length && a.every((s, i) => same(s, b[i])), `${k}: two crews with the same input must be identical`);
  let checked = 0; a.slice(1).forEach(s => s.cars.slice(0, -1).forEach((_, i) => { const tape = a[i].tape(); for (let f = 1; f < Math.min(tape.length, s.frames.length); f++) { const c = s.frames[f].cars[i]; if (c.st) break; assert(c.x === tape[f].x && c.y === tape[f].y && c.a === tape[f].a, `${k}: car ${i + 1} left its tape at frame ${f}`); checked++; } }));
  const lose = (inp: () => Input) => { const tapes: Snap[][] = []; for (let m = 0; m < CREW; m++) { const s = new Sim(town, field, tapes, m); while (s.t < LEN && !s.won && alive(s)) s.step(inp); if (s.won) return false; tapes.push(s.tape()); } return true; };
  assert(lose(() => NONE), `${k}: five cars that never steer must lose`); assert(lose(() => ({ steer: 1, slide: false, brake: false })), `${k}: five cars in circles must lose`); void demo;
  console.log(`${k.padEnd(6)} won with ${a.length} cars in ${last.t.toFixed(2)} s; lost without steering; ${checked} recorded frames repeat exactly`);
}
