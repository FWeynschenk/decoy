// Reading a run back: any moment of it, and the cutting of the film. Every shot lasts a whole number of beats, so the cuts fall on the music.
import { DT } from './car.ts';
import { clamp, mix, type Pt } from './math.ts';
import { St, type Ev, type Frame, type Job, type Snap } from './job.ts';
import type { World } from './world.ts';

export const BEAT = 60 / 128;
export interface Moment { A: Frame; B: Frame; u: number; t: number }
export function at(frames: Frame[], t: number): Moment { const k = clamp(t / DT, 0, frames.length - 1), i = Math.min(Math.floor(k), Math.max(0, frames.length - 2)); return { A: frames[i], B: frames[Math.min(i + 1, frames.length - 1)], u: k - i, t: k * DT }; }
export function between(a: Snap, b: Snap, u: number): Snap { const o = { ...(u < .5 ? a : b) }; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'roll', 'pitch', 'over', 'wheel', 'slip', 'bust'] as const) o[k] = mix(a[k], b[k], u); o.a = a.a + Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a)) * u; return o; }

export type ShotKind = 'split' | 'follow' | 'lead' | 'crash' | 'jump' | 'win';
/** `path` says which moment of the run belongs to which beat of the shot. */
export interface Shot { kind: ShotKind; car: number; beats: number; path: Pt[]; /** place it looks at, for shots that stand still */ x: number; y: number; from: number; n: number }
export const shotTime = (s: Shot, beat: number) => { const p = s.path; for (let i = 1; i < p.length; i++) if (beat <= p[i][0]) return mix(p[i - 1][1], p[i][1], (beat - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; };
export const filmBeats = (f: Shot[]) => f.reduce((a, s) => a + s.beats, 0);

/** Where a low camera can stand so that nothing gets between it and the car. Likes the front quarter best. */
export function standpoint(w: World, path: { x: number; y: number; a: number }[], dist: number, el: number, want: number, side: number): number {
  let best = -1e9, out = 0; const mid = path[path.length >> 1];
  for (let i = 0; i < 32; i++) { const az = i / 32 * Math.PI * 2, dx = Math.sin(az), dy = Math.cos(az); let sc = 0; for (const c of path) { let ok = 1; for (let u = .15; u <= 1.05; u += .09) { const x = c.x + dx * Math.cos(el) * dist * u, y = c.y + dy * Math.cos(el) * dist * u, z = 1.4 + Math.sin(el) * dist * u, s = w.at(x, y) < .9 ? w.solidAt(x, y) : null; if (s && z < s.h + 1) { ok = 0; break; } } sc += ok; }
    const rel = Math.atan2(Math.sin(Math.atan2(dy, dx) - mid.a), Math.cos(Math.atan2(dy, dx) - mid.a)), q = sc / path.length * 6 - Math.abs(Math.abs(rel) - want) * 1.1 + (Math.sign(rel) === side ? .35 : 0); if (q > best) { best = q; out = az; } } return out;
}

export function cutFilm(job: Job): Shot[] {
  const end = job.t, F = job.frames, out: Shot[] = [], n = job.cars.length, w = job.world, snap = (t: number, c: number) => { const m = at(F, t); return between(m.A.cars[c], m.B.cars[c], m.u); };
  const add = (kind: ShotKind, car: number, beats: number, path: Pt[], x = 0, y = 0) => { const t0 = path[0][1], t1 = path[path.length - 1][1], k = out.length, side = k % 2 ? 1 : -1, still = kind === 'crash' || kind === 'jump', P = [0, .25, .5, .75, 1].map(u => { const s = snap(mix(t0, t1, u), car); return still ? { x, y, a: s.a } : s; }); out.push({ kind, car, beats, path, x, y, n: k, from: kind === 'split' ? 0 : standpoint(w, P, kind === 'crash' ? 25 : 21, kind === 'crash' ? .34 : .3, kind === 'follow' ? 2.5 : kind === 'jump' ? 1.1 : .7, side) }); };
  add('split', 0, 4, [[0, 0], [4, Math.min(4 * BEAT, end * .3)]]);
  // the moments worth seeing, best first, then in order
  const air: { t: number; car: number; x: number; y: number; w: number }[] = []; for (let c = 0; c < n; c++) for (let i = 1; i < F.length; i++) if (F[i].cars[c].air > .3 && F[i - 1].cars[c].air <= .3) air.push({ t: F[i].t, car: c, x: F[i].cars[c].x, y: F[i].cars[c].y, w: F[i].cars[c].bag ? 9 : 5 });
  const list = [...job.evs.filter((e: Ev) => (e.type === 'crash' || e.type === 'caught' || e.type === 'pick') && e.car >= 0).map(e => ({ t: e.t, car: e.car, x: e.x, y: e.y, w: e.type === 'crash' ? (job.evs.some(o => o.type === 'open' && o.t === e.t) ? 7 : 6) : e.type === 'pick' ? 5 : 3, jump: false })), ...air.map(a => ({ ...a, jump: true }))].filter(e => e.t < end - 1.1 && e.t > 1.2).sort((a, b) => b.w - a.w || a.t - b.t), pick: typeof list = []; for (const e of list) if (pick.length < 4 && pick.every(p => Math.abs(p.t - e.t) > .8)) pick.push(e); pick.sort((a, b) => a.t - b.t);
  let t = out[0].path[1][1], alt = 0; for (const e of pick) {
    const gap = e.t - .45 - t; if (gap > .7) { const len = gap > 1.6 ? 4 : 2, m = Math.min(gap, len * BEAT * 1.05); add(alt++ % 2 ? 'follow' : 'lead', gap > 2.6 || alt % 2 ? 0 : e.car, len, [[0, e.t - .45 - m], [len, e.t - .45]]); }
    if (e.jump) add('jump', e.car, 4, [[0, e.t - .42], [4, e.t + .62]], e.x + 12, e.y); else add('crash', e.car, 4, [[0, e.t - .45], [1, e.t], [4, e.t + .42]], e.x, e.y); t = e.t + .5;
  }
  const c = Math.max(0, job.cars.findIndex(q => q.bag && q.st === St.away)), last = Math.max(t, end - 2.1); if (end - .5 - last > .5) add('lead', c, 4, [[0, last], [4, end - .5]]); add('win', c, 4, [[0, Math.max(last, end - .5)], [2, end - .12], [4, end]]);
  // whole bars only: the last shot takes what is left
  const over = filmBeats(out) % 4; if (over) { const s = out[out.length - 1], p = s.path[s.path.length - 1]; s.beats += 4 - over; s.path.push([s.beats, p[1]]); } return out;
}
