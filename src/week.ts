// The week: the box of matches, the money, what the crew has learned, and the job on the table. No screen and no clock in here.
import { Job, CREW, type Tape } from './core/job.ts';
import { DRIVERS, TRICKS, type TrickId } from './core/crew.ts';
import { NIGHTS, JOBS } from './core/tables.ts';
import type { Input } from './core/car.ts';
import type { World } from './core/world.ts';
import type { Nav } from './core/nav.ts';

export const BOX = 40, CAR = 10, /** what a handful of matches costs, and how many are in it */ HANDFUL = { price: 20, n: 8 };
/** Goes up when the cars drive differently. Runs saved before that would come out wrong, so their job starts again and its matches come back. */
export const RIDE = 2;
export interface Won { job: string; cars: number; t: number; kept: number; drives: number }
export interface Week { v: 2; /** not a night of the week: one job by itself, or the job of the day */ kind?: 'one' | 'day'; day?: string; /** the handling its runs were driven with */ ride: number; night: number; matches: number; cash: number; tricks: TrickId[]; /** the job on the table, if one is chosen */ job: string | null; /** who sat in which car, also for cars that still have to drive */ crew: number[]; /** what the player did in each car that has driven */ tapes: string[]; drives: number; won: Won[]; over: '' | 'done' | 'empty' }
export const newWeek = (): Week => ({ v: 2, ride: RIDE, night: 0, matches: BOX, cash: 0, tricks: [], job: null, crew: [], tapes: [], drives: 0, won: [], over: '' });

/** Is this a week we can go on with? Saved games can be old or broken. */
export function readWeek(s: string | null): Week | null {
  try { const w = JSON.parse(s ?? '') as Week; if (w.v !== 2 || w.over || !(w.night < NIGHTS.length) || !(w.matches >= 0) || !Array.isArray(w.tapes) || !Array.isArray(w.crew) || !w.tricks.every(t => TRICKS.some(q => q.id === t)) || (w.job !== null && !JOBS[w.job])) return null; if (w.ride !== RIDE) { if (w.job) { w.matches += w.drives; w.drives = 0; w.tapes = []; } w.ride = RIDE; } return w; } catch { return null; }
}
/** The first night has no choices: everybody drives in the usual order. */
export const fixed = (w: Week) => !w.kind && w.night === 0;
export const roster = (w: Week) => DRIVERS.map((_, i) => i).filter(i => !DRIVERS[i].hired || w.tricks.includes(DRIVERS[i].trick!));
/** Who can still sit in car `k`. */
export const free = (w: Week, k: number) => roster(w).filter(i => !w.crew.slice(0, k).includes(i));
/** Puts somebody in car `k`: the one who sat there before, or the first who is free. */
export function seat(w: Week, k: number) { const f = free(w, k); if (!f.includes(w.crew[k])) w.crew[k] = f.includes(k) ? k : f[0]; return w.crew[k]; }
export function swap(w: Week, k: number, by: number) { const f = free(w, k), i = f.indexOf(w.crew[k]); w.crew[k] = f[(i + by + f.length) % f.length]; }

// ---------- jobs outside the week ----------
/** The smallest crew that has been shown to win each job with every trick known (test/few.test.ts). It earns the third stamp. */
export const FEW: Record<string, number> = { via: 1, cafe1: 1, bench1: 2, kitchen1: 1, felt1: 2, cafe2: 3, piano1: 1, bench2: 2, kitchen2: 2, felt2: 2, piano2: 2, desk: 2 };
/** How many of its three stamps a job has earned with this many cars: one for winning, the others for small crews. */
export const stamps = (job: string, cars: number) => Math.max(1, Math.min(3, FEW[job] + 3 - cars));
const EVERY = TRICKS.map(t => t.id);
/** One job, the whole crew, every trick, and nobody counts the matches. */
export const single = (job: string): Week => ({ ...newWeek(), kind: 'one', job, tricks: [...EVERY] });
/** Matches for the job of the day. */ export const TODAY = 12;
/** The same job and the same five drivers for everybody who plays on that day (`2027-01-31`). */
export function daily(day: string): Week {
  const [y, m, d] = day.split('-').map(Number), n = Math.round(Date.UTC(y, m - 1, d) / 864e5), ids = Object.keys(JOBS), deck = (k: number) => shuffle(ids, k * 71 + 5), round = Math.floor(n / ids.length); return { ...newWeek(), kind: 'day', day, job: deck(round)[n - round * ids.length], matches: TODAY, tricks: [...EVERY], crew: shuffle(DRIVERS.map((_, i) => i), n * 13 + 1).slice(0, CREW) };
}
/** Whole numbers only, so that every browser deals the same cards. */
function shuffle<T>(list: T[], seed: number): T[] { const o = [...list]; let z = seed * 7919 + 17; for (let i = o.length - 1; i > 0; i--) { for (let q = 0; q < 3; q++) z = Math.imul(z ^ (z >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; const k = (z >>> 3) % (i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o; }
export const share = (job: string, cars: number) => JOBS[job].pay - CAR * cars;
export function choose(w: Week, job: string) { w.job = job; w.crew = []; w.tapes = []; w.drives = 0; }
export function buy(w: Week, id: TrickId) { const t = TRICKS.find(q => q.id === id)!; if (w.tricks.includes(id) || w.cash < t.price) return false; w.cash -= t.price; w.tricks.push(id); return true; }
export function refill(w: Week) { if (w.cash < HANDFUL.price) return false; w.cash -= HANDFUL.price; w.matches += HANDFUL.n; return true; }
export function win(w: Week, cars: number, t: number) { const r: Won = { job: w.job!, cars, t, kept: share(w.job!, cars), drives: w.drives }; w.won.push(r); w.cash += r.kept; w.night++; w.job = null; w.crew = []; w.tapes = []; w.drives = 0; if (w.night >= NIGHTS.length) w.over = 'done'; return r; }

// ---------- what the player did, small enough to keep ----------
/** Steering in sixtieths and pedals in fifteenths, so that what is saved is exactly what was driven. */
export const round = (i: Input): Input => ({ steer: Math.round(i.steer * 60) / 60, gas: Math.round(i.gas * 15) / 15, brake: Math.round(i.brake * 15) / 15, slide: !!i.slide, trick: !!i.trick });
const one = (i: Input) => [Math.round(i.steer * 60), Math.round(i.gas * 15), Math.round(i.brake * 15), (i.slide ? 1 : 0) + (i.trick ? 2 : 0)].join(',');
export function pack(list: Input[]) { const o: string[] = []; for (let i = 0; i < list.length;) { const s = one(list[i]); let n = 1; while (i + n < list.length && one(list[i + n]) === s) n++; o.push(n > 1 ? `${s}*${n}` : s); i += n; } return o.join(' '); }
export function unpack(s: string): Input[] { const o: Input[] = []; for (const p of s.split(' ')) { if (!p) continue; const [a, n] = p.split('*'), [st, g, b, f] = a.split(',').map(Number), i = { steer: st / 60, gas: g / 15, brake: b / 15, slide: !!(f & 1), trick: !!(f & 2) }; for (let k = 0; k < +(n ?? 1); k++) o.push(i); } return o; }
/** Drives a saved run again. */
export function again(world: World, nav: Nav, tapes: Tape[], w: Week, k: number): Job { const j = new Job(world, nav, tapes, k, w.crew.slice(0, k + 1), w.tricks); for (const i of unpack(w.tapes[k])) { if (!j.alive) break; j.step(i); } return j; }
export { CREW };
