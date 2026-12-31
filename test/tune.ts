// Searches patrol positions and routes for a demo that tells the story: 1 is stopped at the bridge, 2 opens it, 3 takes the last police car.
import { Field, type Pt, type Town } from '../styles/map.ts'; import { Sim, demo, alive, LEN, type Snap } from '../styles/sim.ts'; import * as T from '../styles/towns.ts';
const PI = Math.PI, G: any = { SUPER: { x: [7, 55, 103, 151], y: [10, 48, 86, 124], far: [[190, 86], [190, 10], [190, 124], [228, 20], [228, 120], [210, 86]] }, TABLE: { x: [8, 54, 95, 132], y: [9, 46, 85, 122], far: [[172, 86], [172, 122], [172, 9], [208, 20], [208, 115]] }, HEAT: { x: [6.5, 41, 76, 111, 146], y: [6.5, 39.5, 72.5, 105.5, 138], far: [[198, 72], [198, 6], [198, 105], [242, 15], [242, 130]] }, COAST: { x: [6, 40, 77, 110, 143], y: [6, 41, 82, 112], far: [[178, 81], [178, 6], [209, 15], [209, 112]] } };
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <X,>(a: X[]) => a[Math.floor(R() * a.length)];
for (const k of (process.argv[2] ? [process.argv[2]] : ['SUPER', 'TABLE', 'HEAT', 'COAST'])) {
  const base = (T as any)[k] as Town, f = new Field(base), g = G[k]; const rej: any = {}, no = (w: string) => { rej[w] = (rej[w] ?? 0) + 1; }; let best = -1e9, end = Date.now() + 20000, n = 0;
  while (Date.now() < end) { n++;
    const spot = (): [number, number] => [pick(g.x), pick(g.y)]; const c = base.cops.slice(0, 4);
    const pa = spot(), pb = spot(), pc = pick(g.far) as Pt; c.push({ x: pa[0], y: pa[1], a: pick([0, PI, PI / 2, -PI / 2]), wait: +(R() * 4 + .4).toFixed(1) }, { x: pb[0], y: pb[1], a: pick([0, PI, PI / 2]), wait: +(R() * 5 + .4).toFixed(1) }, { x: pc[0], y: pc[1], a: PI, wait: +(R() * 6 + 1).toFixed(1) });
    if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 30) continue; if ([pa, pb].some(p => base.starts.some(s => Math.hypot(s[0] - p[0], s[1] - p[1]) < 28))) continue;
    const plans = base.plans.slice(); plans[2] = Array.from({ length: 1 + Math.floor(R() * 3) }, spot).concat(R() < .6 ? [pick(g.far) as Pt] : []);
    const starts = base.starts.slice(); const s2 = pick([[g.x[1], 2.5, PI / 2], [g.x[2], 2.5, PI / 2], [g.x[2], base.h - 6, -PI / 2], [g.x[3], base.h - 6, -PI / 2]]) as [number, number, number]; if (Math.hypot(s2[0] - starts[1][0], s2[1] - starts[1][1]) < 12) continue; starts[2] = s2;
    if ([pa, pb].some(p => Math.hypot(s2[0] - p[0], s2[1] - p[1]) < 28)) continue;
    const town = { ...base, cops: c, plans, starts }, tapes: Snap[][] = [], d = demo(town), run = (m: number) => { const s = new Sim(town, f, tapes, m); while (s.t < LEN && !s.won && alive(s)) s.step(d); tapes.push(s.tape()); return s; };
    const a = run(0), ca = a.evs.find(e => e.type === 'crash'); if (!ca || ca.cop > 1) { no('car1'); continue; }
    const b = run(1), cb = b.evs.filter(e => e.type === 'crash' && e.car === 1)[0]; if (!cb || cb.cop > 1) { no('car2 no ram'); continue; } if (b.won) { no('car2 won'); continue; } const e1 = b.evs.find(e => (e.type === 'caught' || e.type === 'crash') && e.car === 0); if (!e1 || e1.x < cb.x + 6) { no('car1 not over'); continue; }
    const s = run(2); if (!s.won || !s.cars[0].bag) { no('car3 no win'); continue; } const c3 = s.evs.find(e => e.type === 'crash' && e.car === 2); let close = 0; for (const q of s.frames) for (const p of q.cops) if (!p.st && p.on && Math.hypot(p.x - q.cars[0].x, p.y - q.cars[0].y) < 14) close++;
    const score = (c3 ? 40 + (c3.t > cb.t ? 20 : 0) : 0) + Math.min(100, close) * .4 - Math.abs(s.t - 11) * 5 + s.evs.filter(e => e.type === 'crash').length * 5;
    if (score > best) { best = score; console.log(k, n, score.toFixed(0), 't' + s.t.toFixed(1), JSON.stringify({ patrol: c.slice(4).map(p => ({ ...p, a: +p.a.toFixed(4) })), s2: [s2[0], s2[1], +s2[2].toFixed(4)], plan: plans[2] }), s.evs.filter(e => e.type !== 'wall').map(e => `${e.t.toFixed(1)}${e.type}c${e.car + 1}p${e.cop}`).join(' ')); }
  } console.log(k, 'tried', n, JSON.stringify(rej));
}
