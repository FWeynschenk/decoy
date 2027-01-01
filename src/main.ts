// Decoy: the flow of a week. Pick a job, look at the map, drive, decide (again, or the next car), rewind, and when the money is on the boat, the film. Every drive burns a match.
import './page.css';
import * as THREE from 'three';
import { DT, type Input } from './core/car.ts';
import { CREW, Job, LEN, St, type Ev, type Snap, type Tape } from './core/job.ts';
import { BEAT, at, between, cutFilm, filmBeats, shotTime, type Shot } from './core/film.ts';
import { Nav } from './core/nav.ts';
import { SHOW } from './core/town.ts';
import { JOBS, NIGHTS } from './core/tables.ts';
import { DRIVERS, TRICKS } from './core/crew.ts';
import { World } from './core/world.ts';
import { bot, play, reader, reason, type Why } from './core/bot.ts';
import * as week from './week.ts';
import { clamp, mix, smooth } from './core/math.ts';
import { MOODS, Stage, type Eye, type Show } from './view/stage.ts';
import { Hud, euro, type Button, type Tag } from './hud.ts';
import { Sound } from './audio.ts';
import { Controls, KEYS, keyName, type Act } from './input.ts';
import { Recorder, give } from './video.ts';
import { Music } from './music.ts';

// Some viewers run this before the page exists, or without it.
if (!document.getElementById('view') && document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
const part = (tag: string, id: string) => { let e = document.getElementById(id); if (!e) { e = document.createElement(tag); e.id = id; document.body.append(e); } return e; };
const view = part('canvas', 'view') as HTMLCanvasElement, hudRoot = part('div', 'hud'), fps = part('div', 'fps'), q = new URLSearchParams(location.search), CAP = q.has('cap');
const gl = (() => { try { return new THREE.WebGLRenderer({ canvas: view, antialias: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAP }); } catch (e) { hudRoot.innerHTML = '<div id="paper" class="in mid"><h2>No 3D here</h2><p>This window cannot draw 3D (WebGL 2 is off). Open the file in Chrome, Edge or Firefox.</p></div>'; throw e; } })(); gl.info.autoReset = false;
await Promise.all(['900 40px "Anybody Variable"', '400 40px "Caveat Brush"', '400 40px "Special Elite"'].map(f => document.fonts.load(f, 'DECOY 123').catch(() => [])));

const keep = { light: 0, gas: 0, stick: 0, mute: 0, music: 1, /** loudness, 0 to 4 */ vol: 4, band: 4, /** numbers over the cars */ nums: 0, /** keys the player chose */ keys: {} as Partial<Record<Act, string[]>>, /** how many nights the player has ever seen, for the single jobs */ far: 0, endless: 0, best: {} as Record<string, { n: number; t: number }> }, store = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } }, load = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
{ let o: any = null; try { o = JSON.parse(load('decoy.set') ?? 'null'); } catch { /* broken */ } if (o) Object.assign(keep, o); if (!keep.best || typeof keep.best !== 'object') keep.best = {}; if (!keep.keys || typeof keep.keys !== 'object') keep.keys = {}; if (!keep.music) { keep.band = 0; keep.music = 1; } NIGHTS.forEach((ids, i) => { if (ids.some(id => keep.best[id])) keep.far = Math.max(keep.far, i); }); } const save = () => store('decoy.set', keep);
/** the best result of the job of the day */ let today: { n: number; t: number; used: number } | null = null, /** the week as it was just before a job was won, for somebody who wants to do better */ undo: week.Week | null = null, rec: Recorder | null = null;
let W1 = week.readWeek(load('decoy.week')) ?? week.newWeek(); let known = load('decoy.week'); const keepWeek = (w: week.Week | null) => { store('decoy.week', w); known = load('decoy.week'); }, saveWeek = () => W1.kind === 'day' ? store('decoy.day', { w: W1, best: today }) : W1.kind ? undefined : keepWeek(W1), endless = () => W1.kind === 'one' || (!W1.kind && !!keep.endless), begun = () => !W1.over && (W1.night > 0 || W1.drives > 0);
type Phase = 'title' | 'night' | 'album' | 'map' | 'brief' | 'run' | 'watch' | 'choose' | 'replay' | 'win' | 'rewind' | 'film' | 'still' | 'lost' | 'end';
let phase: Phase = 'title', pT = 0, job: Job, prev: Job | null = null, tapes: Tape[] = [], ends: (string | null)[] = [], T = 0, rate = 1, acc = 0, fresh = false, film: Shot[] = [], shotI = 0, beat = 0, from = 0, next = 0, evN = 0, paused = false, spoke = false, hintKeys = 0, demo: Job, auto: ReturnType<typeof bot> | null = null, why: Why | null = null, /** what stopped the money before this run */ was: Why | null = null, /** the part of the map on the screen */ eyeing = { x: 110, y: 64, z: 0 }, log: Input[] = [], held: Phase | null = null, last1: week.Won | null = null, spun = false;
const sound = new Sound(), ctl = new Controls(view), hud = new Hud(hudRoot, i => redo(i), by => change(by), code => press(code)), music = new Music(sound);

// ---------- the table ----------
let world: World, nav: Nav, stage: Stage, laid = '';
/** Lays the table for a job. Takes a moment, so it happens behind black. */
function lay(id: string) { if (laid === id) return; laid = id; const old = stage as Stage | undefined; old?.dispose(); world = new World(JOBS[id]); nav = new Nav(world); stage = new Stage(gl, world); light(); void music.song(JOBS[id].look); }
const TOWN = () => JOBS[laid], NIGHT = { map: 0, cafe: 1, bench: 2, kitchen: 2, felt: 1, piano: 0, desk: 0 }, light = () => { stage.mood = keep.light ? keep.light - 1 : NIGHT[TOWN().look]; };
/** Changes the table behind black, then goes on. */
function behind(id: string, then: () => void) { if (laid === id) return then(); hud.wipe(true); held = phase; const f = () => { lay(id); held = null; then(); hud.wipe(false); }; if (CAP) f(); else setTimeout(f, 260); }

// ---------- words ----------
const pad = () => ctl.device === 'pad', trickKey = () => pad() ? 'X' : ctl.device === 'mouse' ? 'wheel' : key('trick'), key = (a: Act) => keyName(ctl.map[a][0]);
const drive = () => { const g = !!keep.gas; return pad() ? `{stick} steer   {A} slide   ${g ? '{RT} gas   ' : ''}{B} brake` : ctl.device === 'mouse' ? '{point} steer   {left} slide   {right} brake' : `{${key('left')}} {${key('right')}} steer   {${key('slide')}} slide   ${g ? `{${key('up')}} gas   ` : ''}{${key('down')}} brake`; };
const hue = () => W1.crew.map(d => DRIVERS[d].color), color = (i: number) => DRIVERS[job.crew[i]]?.color ?? '#f4e9cd';
function advice(k: number): [string, string] {
  const alone = week.fixed(W1); if (k === 0) return alone ? ['Car 1 has the money. Drive it to the boat!', 'The clock starts when you do. Every drive burns a match.'] : ['Car 1 has the money. Drive it to the boat!', TOWN().warn ?? TOWN().line]; const w = why, first = k === 1; if (!w) return [`${first ? 'Car 1 does that again. ' : ''}You are car ${k + 1}. It was too slow: find car 1 a shorter road.`, '{R} drives the last car again.'];
  const again = first ? 'Car 1 does that again. You are car 2 now: ' : `Car ${k + 1}: `, s = w.t.toFixed(1); if (w.type === 'sunk') return [again + 'the money lies on the bank. Pick it up!', '{R} drives the last car again.'];
  if (w.type === 'flat') return [again + 'those pins stop the money. Drive over them first!', 'Pins only work once. They go along in your tyres.'];
  if (TOWN().cops[w.cop]?.chief) return [again + `the inspector got it at ${s} s. Ram him.`, 'He waits where the money was stopped last time. Send him to the wrong place!'];
  if (TOWN().cops[w.cop]?.post) return [again + `ram that roadblock before ${s} s.`, first && alone ? 'Your car will be a wreck. That is the plan.' : 'Or pick the money up and drive it there yourself.']; return [again + `ram that police car before ${s} s, or let it chase you instead.`, first && alone ? 'Your car may end up a wreck. That is the plan.' : 'Or pick the money up and drive it there yourself.'];
}

// ---------- the flow ----------
function go(p: Phase) { phase = p; pT = 0; hud.mode(p === 'album' ? 'night' : p); hud.panes([]); if (p !== 'still' && p !== 'lost' && p !== 'end') hud.paper(''); if (p !== 'brief') { hud.note(''); hud.who(-1, false, [], ['', '']); } (document.activeElement as HTMLElement)?.blur?.(); }
const out = () => !endless() && W1.matches <= 0;
function fresher() { W1 = week.newWeek(); saveWeek(); night(); }
/** Goes on with the week where it was left. */
function onward(): void { if (!W1.job) return night(); if (!W1.kind && W1.night > keep.far) { keep.far = W1.night; save(); } undo = null; const id = W1.job; behind(id, () => { tapes = []; ends = []; prev = null; for (let k = 0; k < W1.tapes.length; k++) { const j = week.again(world, nav, tapes, W1, k); note(j); } if (!tapes.length) return brief(0, true); if (out()) return end(); const k = tapes.length - 1, older = k ? before(k) : null; job = prev!; was = older ? reason(older) : null; stage.start(job, older); T = job.t; card(); }); }
/** Keeps what a finished run means for the next car. */
function note(j: Job) { prev = j; const me = j.player; ends[j.me] = me.st === St.away || !me.st ? 'ok' : `${me.stT.toFixed(1)}`; tapes[j.me] = j.tape(); }
/** The photos of the crew, taken the first time a page needs them: a saved week can open on any of them. */
function snaps(): void { if (!hud.photos.length) { hud.photos = stage.photos(); size(); } }
function night(): void {
  if (NIGHTS[W1.night].length === 1) { if (!W1.job) week.choose(W1, NIGHTS[W1.night][0]); return onward(); }
  if (W1.night > keep.far) { keep.far = W1.night; save(); } snaps(); go('night'); W1.job = null; undo = null; music.plan(4); hud.hush(); hud.night(W1, id => { sound.place(); week.choose(W1, id); saveWeek(); onward(); }, t => { if (t === 'matches' ? week.refill(W1) : week.buy(W1, t)) { sound.cash(); setTimeout(() => sound.stamp(), CAP ? 0 : 240); saveWeek(); night(); } else sound.click(); });
}
/** All jobs, one by one. */
function album() { W1 = week.single('via'); undo = null; snaps(); go('album'); music.plan(4); hud.hush(); hud.album(keep.far, keep.best, id => { sound.place(); W1 = week.single(id); onward(); }, title); }
// ---------- the job of the day ----------
const dayNow = () => { const d = new Date(), z = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }, dayName = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }); };
const result = (r: { n: number; t: number; used: number }) => `${crewLine(r.n)}, ${r.t.toFixed(1)} s, ${r.used} match${r.used === 1 ? '' : 'es'}`;
function daily(): void {
  const day = dayNow(); let w: week.Week | null = null, best: typeof today = null; try { const o = JSON.parse(load('decoy.day') ?? 'null'); if (o?.w?.day === day) { w = week.readWeek(JSON.stringify(o.w)); best = o.best ?? null; } } catch { /* broken */ }
  const play = () => { W1 = w ?? week.daily(day); today = best; hud.paper(''); onward(); }; if (!best && (!w || w.matches > 0)) return play(); sound.click();
  hud.paper(`<h2>${dayName(day)}</h2>${best ? `<p>Today you did it with <b>${result(best)}</b>.</p>` : '<p>It did not work today, and the matches are gone.</p>'}<p>Tomorrow there is another job.</p>`, [...(w && w.matches > 0 ? [{ key: 'Enter', text: `Do better: ${w.matches} match${w.matches === 1 ? '' : 'es'} left`, run: play }] : []), ...(best ? [copy(day, best)] : []), { key: 'Q', text: 'Back', run: () => hud.paper('') }], 'mid');
}
/** A few lines to send to somebody. */
const copy = (day: string, r: { n: number; t: number; used: number }): Button => ({ key: 'C', text: 'Copy the result', run: () => { const t = `Decoy, ${dayName(day)}\n${result(r)}\nflwe.nl/decoy`, old = () => { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }; try { navigator.clipboard.writeText(t).catch(old); } catch { old(); } sound.stamp(); const b = hudRoot.querySelector('#paper button[data-key="C"]'); if (b) b.lastChild!.textContent = 'Copied'; } });
function plan() { tapes = []; ends = []; prev = null; brief(0); }
/** Car `k` gets ready. With `look` the map comes first. */
function brief(k: number, look = false) {
  if (out()) return end(); tapes.length = ends.length = k; W1.tapes.length = k; if (k === 0) prev = null; why = prev ? reason(prev) : null; week.seat(W1, k); saveWeek(); snaps(); set(k); hud.aside(!week.fixed(W1)); hud.hush(); music.plan(k); if (look) map(); else ready();
}
/** The car stands there and waits until somebody steers. */
function ready() { fresh = false; go('brief'); hud.note(...advice(job.me)); sound.place(); }
/** The whole table at leisure. Nothing starts before the player says so. */
function map() {
  eyeing = { x: 110, y: 64, z: 0 }; ctl.look(); go('map'); sound.click(); const k = job.me, t = TOWN();
  hud.paper(`<div><h2>${k ? `Car ${k + 1} is next` : t.name}</h2><p>${k ? 'The dashed lines are what the other cars will do again.' : week.fixed(W1) ? 'Get the money from car 1 onto the boat in fifteen seconds. The other four cars help, one after another.' : t.warn ?? t.line}</p></div>`, [{ key: 'Enter', text: `Drive car ${k + 1}`, run: ready }], 'strip');
}
function set(k: number) { job = new Job(world, nav, tapes, k, W1.crew.slice(0, k + 1), W1.tricks); stage.start(job, prev); T = acc = evN = 0; rate = 1; spoke = spun = false; log = []; }
/** Somebody else drives this car. */
function change(by: number) { if ((phase !== 'brief' && phase !== 'map') || paused || week.fixed(W1) || W1.kind === 'day') return; week.swap(W1, job.me, by); set(job.me); sound.click(); if (phase === 'map') return; pT = Math.min(pT, .16); sound.place(); }
function start() { go('run'); W1.drives++; W1.matches = Math.max(0, W1.matches - (endless() ? 0 : 1)); saveWeek(); sound.spark(); music.run(); hintKeys++; ctl.trick(); }
/** Car `k` once more. */
function redo(k: number) { if (paused || !job || held || !['map', 'brief', 'run', 'watch', 'choose', 'replay', 'win', 'lost', 'rewind'].includes(phase) || k > job.me) return; if (k === job.me && phase === 'map') return ready(); if (k === job.me && phase === 'brief') return; back(k); }
function back(k: number) { if (phase === 'run' && !spoke && job.t < 1 && k === job.me) { W1.drives--; if (!endless()) W1.matches++; } if (out()) return end(); from = T; next = k; go('rewind'); music.rewind(from); sound.whirr(); hud.hush(); }
/** The run is over. */
function done() { was = why; note(job); W1.tapes[job.me] = week.pack(log); saveWeek(); if (out()) end(); else card(); }
/** The moment after a run. The table stands still until the player has decided. */
const card = () => { T = job.t; if (job.me + 1 < CREW) choose(); else lost(); };
const again1 = (k: number): Button => ({ key: 'R', text: `Drive car ${k} again`, run: () => back(k - 1) }), watchIt = (): Button => ({ key: 'V', text: 'Watch that again', run: replay });
/** What this run was good for: a heading and what stops the money now. */
function verdict(): [string, string] {
  const k = job.me + 1, now = reason(job), opened = job.evs.some(e => e.type === 'open' && e.car === job.me), pins = job.evs.some(e => e.type === 'flat' && e.car === job.me) && was?.type === 'flat', d = now && was ? now.t - was.t : 0, s = now ? now.t.toFixed(1) + '\u00a0s' : '';
  const end = !now ? 'Nobody stops the money now, but it is too slow for the boat.' : now.type === 'flat' ? `Drawing pins stop the money at ${s}.` : now.type === 'sunk' ? `The money car ends up in the river at ${s}.` : TOWN().cops[now.cop]?.chief ? `The inspector stops the money at ${s}.` : TOWN().cops[now.cop]?.post ? `A roadblock stops the money at ${s}.` : `The police stop the money at ${s}.`;
  if (k === 1) return [now ? 'Car 1 was stopped.' : 'Car 1 was too slow.', `${end} ${week.fixed(W1) ? 'But car 1 will drive exactly like this again, and car 2 can clear the way.' : ''}`];
  return [!now || d > .3 ? now ? `The money gets ${d.toFixed(1)} s further!` : 'The road is free!' : d < -.3 ? 'That made it worse.' : opened ? `Car ${k} opened a road.` : pins ? `Car ${k} took the pins.` : 'That did not help yet.', end];
}
function choose() { snaps(); go('choose'); music.plan(job.me + 1); hud.hush(); const k = job.me + 1, [h, p] = verdict(); hud.paper(`<h2>${h}</h2><p>${p}</p>`, [{ key: 'Enter', text: `On to car ${k + 1}`, run: () => back(k) }, again1(k), watchIt()]); const o = document.createElement('p'); o.className = 'last'; o.textContent = endless() ? 'Or click a number to go back further.' : 'Every drive burns a match. Watching is free.'; hudRoot.querySelector('#paper')!.append(o); }
/** The run once more, only to look at. */
function replay() { go('replay'); hud.hush(); T = evN = 0; stage.jump(); music.run(); sound.click(); }
function lost() { snaps(); go('lost'); music.plan(0); hud.hush(); const w = reason(job); hud.paper(`<h2>Not yet.</h2><p>Five cars, and the money is still ${w ? 'on this side of the plan' : 'on the road'}. Change one thing: click a number, or drive the last car again.</p>${says(job.crew[job.me], 'lost')}`, [again1(CREW), watchIt(), { key: 'N', text: 'A new plan', run: () => { from = T; back(0); } }]); }
function roll(j: Job) { film = cutFilm(j); shotI = 0; beat = 0; go('film'); music.film(filmBeats(film)); }
/** The money is on the boat: the night is over, and the books are done before the film starts. */
function won() { const n = job.cars.length, b = keep.best[laid]; last1 = null; if (!b || n < b.n || (n === b.n && job.t < b.t)) { keep.best[laid] = { n, t: job.t }; save(); } undo = structuredClone(W1); last1 = week.win(W1, n, job.t);
  if (W1.kind === 'day') { const used = week.TODAY - undo.matches; if (!today || n < today.n || (n === today.n && job.t < today.t)) today = { n, t: job.t, used }; store('decoy.day', { w: undo, best: today }); } else if (W1.kind) { /* nothing to keep but the best */ } else if (W1.over) keepWeek(null); else saveWeek(); prev = job; roll(job); }
/** Not good enough: the job goes back to just before it was won, and the last car but one drives again. */
function better() { if (!undo) return; W1 = undo; undo = null; saveWeek(); back(Math.max(0, job.me - 1)); }
/** Shows the film once more and saves it on the way. */
function shoot() { const w = last1!; sound.wake(); try { rec = new Recorder(view, sound.listen(), { name: JOBS[w.job].name, line: `${crewLine(w.cars)}, ${w.t.toFixed(1)} s` }); } catch { rec = null; return hud.call('This browser cannot save films.', '#ff7a4a', 2.5); } hudRoot.classList.add('rec'); roll(job); }
function cut(keepIt: boolean) { const r = rec; if (!r) return; rec = null; hudRoot.classList.remove('rec'); void r.stop().then(b => { if (keepIt && b.size) give(b, `decoy-${last1!.job}.${r.end}`); (window as any).decoy.film = { size: b.size, type: b.type }; }); }
/** A driver has the last word. */ const says = (d: number, what: 'won' | 'lost') => `<div class="said" style="--c:${DRIVERS[d].wax}"><img alt="" src="${hud.photos[d] ?? ''}"><p>&ldquo;${DRIVERS[d][what]}&rdquo;<small>${DRIVERS[d].name}</small></p></div>`;
const crewLine = (n: number) => `${n} car${n > 1 ? 's' : ''}`;
function still() { snaps();
  go('still'); T = job.t; sound.click(); music.outro(); if (rec) return; setTimeout(() => sound.stamp(), CAP ? 0 : 620); const w = last1!, b = keep.best[w.job], n = w.cars, left = undo && (endless() || undo.matches > 0), st = week.stamps(w.job, n), few = week.FEW[w.job];
  const film: Button[] = [{ key: 'F', text: 'The film again', run: () => roll(job) }, ...(Recorder.kind() ? [{ key: 'V', text: 'Save as a video', run: shoot }] : [])], more: Button[] = left ? [{ key: 'R', text: n > 1 ? `Try it with ${crewLine(n - 1)}` : 'Try it faster', run: better }] : [], away = `<p>Away in <b>${w.t.toFixed(1)} s</b>${W1.kind === 'one' ? '' : `, after <b>${w.drives} match${w.drives > 1 ? 'es' : ''}</b>`}.${b && (b.n < n || b.t < w.t - .01) ? `<br>Best ever: <b>${crewLine(b.n)}, ${b.t.toFixed(1)} s</b>.` : ''}</p>`, said = says(job.crew[job.evs.find(e => e.type === 'win')?.car ?? 0], 'won');
  if (W1.kind === 'one') return hud.paper(`<span class="stamp">IT WORKS</span><h2>${JOBS[w.job].name}</h2><p class="marks">${[1, 2, 3].map(k => `<i${k <= st ? ' class="on"' : ''}>${k <= st ? '&#10003;' : few + 3 - k}</i>`).join('')}</p><p>${st < 3 ? `Done with ${crewLine(n)}. The next stamp is for <b>${crewLine(few + 2 - st)}</b>.` : n < few ? 'Nobody thought that was possible.' : 'All three stamps are yours.'}</p>${away}${said}`, [{ key: 'Enter', text: 'All jobs', run: album }, ...more, ...film]);
  if (W1.kind === 'day') return hud.paper(`<span class="stamp">IT WORKS</span><h2>${dayName(W1.day!)}</h2><p>${JOBS[w.job].name}, with <b>${crewLine(n)}</b>.</p>${away}${today && (today.n < n || today.t < w.t - .01) ? `<p>Best today: <b>${result(today)}</b>.</p>` : ''}${said}`, [{ key: 'Enter', text: 'Title', run: title }, ...more, copy(W1.day!, today!), ...film]);
  hud.paper(`<span class="stamp">IT WORKS</span><h2>${JOBS[w.job].name}</h2><table><tr><td>In the bag</td><td>${euro(JOBS[w.job].pay)}</td></tr><tr class="min"><td>${crewLine(n)}, ten thousand each</td><td>&minus; ${euro(n * week.CAR)}</td></tr><tr class="sum"><td>Left for us</td><td>${euro(w.kept)}</td></tr></table>${away}${said}${left ? '<p class="last">Trying again puts tonight\u2019s money back.</p>' : ''}`, [{ key: 'Enter', text: W1.over ? 'Count the money' : `Night ${W1.night + 1}`, run: () => W1.over ? end() : night() }, ...more, ...film]);
}
/** The week is over: seven jobs done, or no matches left. */
function end() { snaps();
  if (W1.kind === 'day') { saveWeek(); go('end'); hud.hush(); sound.click(); music.plan(0); return hud.paper(`<h2>No matches left.</h2><p>${today ? `Today you did it with <b>${result(today)}</b>.` : 'It did not work today.'} Tomorrow there is another job.</p>`, [{ key: 'Enter', text: 'Title', run: title }, ...(today ? [copy(W1.day!, today)] : [])], 'mid'); }
  const empty = W1.over !== 'done'; if (empty) { W1.over = 'empty'; keepWeek(null); } go('end'); hud.hush(); sound.click(); if (empty) music.plan(0); const kept = W1.won.reduce((a, w) => a + w.kept, 0), rows = W1.won.map(w => `<tr><td>${JOBS[w.job].name}<small>${crewLine(w.cars)}, ${w.t.toFixed(1)} s</small></td><td>${euro(w.kept)}</td></tr>`).join('');
  hud.paper(`${empty ? '' : '<span class="stamp">GONE</span>'}<h2>${empty ? 'The box is empty.' : 'Seven nights, seven jobs.'}</h2><p>${empty ? `No match, no clock, no job. It ended on night ${W1.night + 1}.` : keep.endless ? 'Nobody counted the matches.' : `And <b>${W1.matches} match${W1.matches === 1 ? '' : 'es'}</b> left in the box.`}</p>${empty ? '' : `<div class="gang">${week.roster(W1).map(d => `<img alt="${DRIVERS[d].name}" src="${hud.photos[d] ?? ''}">`).join('')}</div>`}${rows ? `<table>${rows}<tr class="sum"><td>Left for us</td><td>${euro(kept)}</td></tr></table>` : ''}`, [{ key: 'Enter', text: 'A new week', run: fresher }, { key: 'Q', text: 'Title', run: title }], 'mid');
}
/** Right after a reload a browser may still hand out an old save when the game was opened as a file. So the title keeps looking, and nothing new is started before it has looked again. */
function recall(): boolean { const s = load('decoy.week'); if (s === known) return false; known = s; const w = week.readWeek(s); if (!w) return false; W1 = w; try { Object.assign(keep, JSON.parse(load('decoy.set') ?? '{}')); apply(); } catch { /* broken */ } return true; }
function offer() { const more: Button[] = [{ key: 'T', text: 'Job of the day', br: true, run: daily }, { key: 'J', text: 'Single jobs', run: () => behind('via', album) }, { key: 'O', text: 'Settings', run: () => menu(true, 'set') }]; hud.title(begun() ? [{ key: 'Enter', text: `Go on with night ${W1.night + 1}`, run: onward }, { key: 'N', text: 'A new week', run: () => { sound.click(); hud.paper(`<h2>A new week?</h2><p>This one is on night ${W1.night + 1}, with ${euro(W1.cash)} in the tin. It will be gone.</p>`, [{ key: 'Q', text: 'Keep this one', run: () => hud.paper('') }, { key: 'N', text: 'Start again', run: fresher }], 'mid'); } }, ...more] : [{ key: 'Enter', text: 'Rob the bank', run: () => recall() && begun() ? onward() : fresher() }, ...more]); }
function title() { cut(false); undo = null; if (W1.kind) { W1 = week.readWeek(load('decoy.week')) ?? week.newWeek(); known = load('decoy.week'); } behind('via', () => { demo ??= play(world, nav, SHOW).at(-1)!; go('title'); job = demo; stage.start(demo, null); film = cutFilm(demo).filter(s => s.kind !== 'split'); shotI = 0; beat = 0; music.title(); offer(); }); }
let page: '' | 'set' | 'keys' = '', catching: Act | null = null, odd = ''; const dots = (n: number) => '\u25cf'.repeat(n) + '\u25cb'.repeat(4 - n), ACTS: [Act, string][] = [['left', 'Steer left'], ['right', 'Steer right'], ['slide', 'Slide'], ['down', 'Brake'], ['up', 'Gas'], ['trick', 'Trick']];
/** Pause, with the settings behind it. The title opens the settings straight away. */
function menu(on: boolean, to: typeof page = '') {
  if (on && phase === 'title' && !to) to = 'set'; paused = on; page = to; catching = null; if (!on) { hud.paper(''); hudRoot.classList.remove('paused'); if (phase === 'still') still(); if (phase === 'lost') lost(); if (phase === 'choose') choose(); if (phase === 'map') map(); if (phase === 'end') end(); music.pause(false); return; } music.pause(true); sound.quiet(); hudRoot.classList.add('paused');
  const inJob = !['title', 'night', 'album', 'end', 'still', 'film'].includes(phase), back: Button = { key: 'Esc', text: 'Back', run: () => press('Escape') }; if (page === 'keys') return keyPage();
  const turn = (k: 'gas' | 'stick' | 'light' | 'endless' | 'vol' | 'band' | 'nums', key: string, next: number) => () => { keep[k] = next; if (k === 'vol') keep.mute = 0; save(); apply(); const held = document.activeElement?.tagName === 'BUTTON'; menu(true, 'set'); if (k === 'vol') sound.stamp(); if (held || ctl.device !== 'mouse') hudRoot.querySelector<HTMLElement>(`#paper button[data-key="${key}"]`)?.focus(); };
  if (page === 'set') return hud.paper('<h2>Settings</h2>', [back, { key: 'M', text: `Sound  ${keep.mute ? 'off' : dots(keep.vol)}`, run: turn('vol', 'M', (keep.vol + 4) % 5) }, { key: 'J', text: `Music  ${dots(keep.band)}`, run: turn('band', 'J', (keep.band + 4) % 5) }, { key: 'K', text: 'Choose your keys', run: () => menu(true, 'keys') }, { key: 'G', text: `Gas: ${keep.gas ? 'I press it' : 'by itself'}`, run: turn('gas', 'G', 1 - keep.gas) }, { key: 'T', text: `Stick: ${keep.stick ? 'points the way' : 'turns the wheel'}`, run: turn('stick', 'T', 1 - keep.stick) }, { key: 'C', text: `Numbers over the cars: ${keep.nums ? 'yes' : 'no'}`, run: turn('nums', 'C', 1 - keep.nums) }, { key: 'L', text: `Light: ${keep.light ? MOODS[keep.light - 1].name : 'its own on every table'}`, run: turn('light', 'L', (keep.light + 1) % (MOODS.length + 1)) }, { key: 'B', text: `Matches in the week: ${keep.endless ? 'endless' : 'counted'}`, run: turn('endless', 'B', 1 - keep.endless) }], 'mid wide');
  hud.paper('<h2>Pause</h2>', [{ key: 'Esc', text: 'Go on', run: () => menu(false) }, ...(inJob ? [{ key: 'N', text: 'A new plan', run: () => { menu(false); from = T; back0(); } }] : []), { key: 'O', text: 'Settings', run: () => menu(true, 'set') }, { key: 'Q', text: 'Back to the title', run: () => { menu(false); title(); } }], 'mid');
}
const back0 = () => back(0);
function keyPage() {
  hud.paper(`<h2>Your keys</h2><p>${catching ? `Press a key for <b>${ACTS.find(a => a[0] === catching)![1].toLowerCase()}</b>. Esc leaves it as it was.` : odd || 'Choose one and press the new key.'}</p>`, [{ key: 'Esc', text: 'Back', run: () => press('Escape') }, ...ACTS.map(([a, name], i): Button => ({ key: String(i + 1), text: `${name}: ${catching === a ? '...' : [...new Set(ctl.map[a].map(keyName))].join(' or ')}`, run: () => { catching = a; odd = ''; keyPage(); } })), { key: '0', text: 'As they were', run: () => { keep.keys = {}; odd = ''; save(); apply(); keyPage(); } }], 'mid wide');
}
/** The player pressed a new key for something. Keys that already do something else in the game stay what they are. */
function caught(code: string) {
  const a = catching!; catching = null; if (code !== 'Escape') { if (/^(Enter|Tab|KeyR|KeyM|KeyL|KeyP|KeyQ|Meta.*|F\d+|Digit[0-9])$/.test(code) || (code === 'KeyE' && a !== 'trick')) odd = `${keyName(code)} already does something else.`; else { const old = ctl.map[a][0]; for (const [b] of ACTS) if (b !== a && ctl.map[b].includes(code)) { const rest = ctl.map[b].filter(c => c !== code); keep.keys[b] = rest.length ? rest : [old]; } keep.keys[a] = [code]; odd = ''; save(); apply(); sound.place(); } } keyPage();
}
function apply() { ctl.ownGas = !!keep.gas; ctl.point = !!keep.stick; ctl.map = { ...KEYS }; for (const [a] of ACTS) { const k = keep.keys[a]; if (Array.isArray(k) && k.length && k.every(c => typeof c === 'string')) ctl.map[a] = k; } if (laid) light(); sound.mute(!!keep.mute); sound.levels(keep.vol, keep.band); music.on(true); }
/** One button for "go on": starts, skips and says yes. */
function ok() { if (hud.push()) return; if (paused) return menu(false); if (phase === 'watch') done(); else if (phase === 'replay') card(); else if (phase === 'rewind') pT = 9; else if (phase === 'film') { cut(false); still(); } else hud.key('Enter') || hud.key('Q'); }
const SIDES: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const choosing = () => paused || ['title', 'night', 'album', 'choose', 'still', 'lost', 'end'].includes(phase);
function press(code: string) {
  if (held) return; if (catching) return caught(code); if (code === 'KeyP') { fps.style.display = fps.style.display === 'block' ? 'none' : 'block'; return; } if (code === 'Escape') { if (rec) { cut(false); return still(); } if (paused) return page === 'keys' ? menu(true, 'set') : page === 'set' && phase !== 'title' ? menu(true) : menu(false); if (phase === 'title') return hud.paper(''); if (phase === 'album') return title(); return menu(true); }
  if (phase === 'map' && !paused) { if (code === 'KeyX') eyeing = { x: 110, y: 64, z: 0 }; if (pT > .3 && (code === 'Tab' || code === 'Space' || code === 'Enter')) return ready(); } else if (code === 'Tab' && phase === 'brief' && !paused) return map();
  if (choosing()) { if (SIDES[code]) return hud.move(...SIDES[code]); if (code === 'Enter' || code === 'Space') return pT > (phase === 'choose' ? .6 : .3) || paused ? ok() : undefined; const k = code.replace(/^Key|^Digit/, ''); if (hud.key(k) || (paused && code !== 'KeyM')) return; }
  if (code === 'KeyM') { keep.mute = 1 - keep.mute; save(); return apply(); } if (code === 'KeyL') { keep.light = (keep.light + 1) % (MOODS.length + 1); save(); return apply(); }
  if ((phase === 'brief' || phase === 'map') && (code === 'KeyQ' || code === 'KeyE')) return change(code === 'KeyQ' ? -1 : 1); if (code === 'Enter') return ok(); if (code === 'Space' && (phase === 'watch' || phase === 'film' || phase === 'replay') && pT > .4) return ok();
  if (code === 'KeyR') { if (phase === 'brief') { if (job.me > 0) back(job.me - 1); } else if (phase === 'run' || phase === 'watch' || phase === 'replay') back(job.me); }
  if (/^Digit[1-5]$/.test(code)) redo(+code[5] - 1);
}
addEventListener('keydown', e => { sound.wake(); music.wake(); if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Enter' || e.code === 'Space' || (e.code === 'Tab' && !choosing())) e.preventDefault(); press(e.code); }); addEventListener('mousedown', () => { sound.wake(); music.wake(); });

// ---------- the clock ----------
let leaning = false, W = 0, H = 0, scale = +(q.get('q') ?? 1), last = 0, hist: number[] = [], busy: number[] = [], over = 0;
function size() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 1.5) * scale); gl.setSize(W, H, false); } addEventListener('resize', size); size();
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3(); const ground = (x: number, y: number): [number, number] | null => { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), stage.cam); return ray.ray.intersectPlane(plane, hitP) ? [hitP.x, hitP.z] : null; };
function step() {
  const c = job.player.c, az = Math.atan2(stage.cam.position.x - c.x, stage.cam.position.z - c.y), n0 = job.noises.length, i = week.round(auto ? auto(job) : { ...ctl.read(c, az, ground), trick: ctl.trick() }); log.push(i); job.step(i); for (const h of job.noises.slice(n0)) { sound.hit(h, Math.hypot(h.x - c.x, h.y - c.y)); if (h.who === job.me && h.pw > .25) ctl.rumble(h.pw, h.pw * .7, 90 + h.pw * 120); }
  for (; evN < job.evs.length; evN++) said(job.evs[evN]);
}
/** What a replay lets you hear. */
function heard(e: Ev) { if (e.type === 'crash' || e.type === 'plow') sound.crash(e.pw || .9, 12); else if (e.type === 'sunk') sound.splash(); else if (e.type === 'bang') sound.boom(12); else if (e.type === 'pick') sound.cash(); }
/** Something happened: say it, and let it be heard. */
function said(e: Ev) {
  const mine = e.car === job.me, c = job.player.c, far = Math.hypot(e.x - c.x, e.y - c.y); if (e.type === 'crash') { sound.crash(e.pw, mine ? 0 : far); if (mine) ctl.rumble(1, 1, 450); } if (e.type === 'sunk') sound.splash(); if (e.type === 'pick') sound.cash(); if (e.type === 'trick') sound.trick(DRIVERS[job.crew[e.car]].trick!, mine ? 0 : far); if (e.type === 'spin') sound.skidOut(far); if (e.type === 'bang') { sound.boom(far); ctl.rumble(1, 1, 500); } if (e.type === 'flat') { sound.hissing(mine ? 0 : far); if (mine) ctl.rumble(.7, .7, 260); } if (e.type === 'plow') sound.crash(.9, mine ? 0 : far); if (e.type === 'lit') sound.lit(); if (e.type === 'drop' && mine) hud.call('The money fell off!', '#ff7a4a');
  const had = e.car >= 0 && !!job.frames[Math.max(0, job.frames.length - 3)].cars[e.car]?.bag, carried = had && e.type !== 'win'; if (carried && !mine && (e.type === 'crash' || e.type === 'caught' || e.type === 'sunk')) return hud.call(`Car ${e.car + 1} lost the money!`, '#ff7a4a'); if (carried && !mine && e.type === 'open') return; if (e.type === 'trick' && mine) hud.call({ ramp: 'Ramp down!', coffee: 'Coffee!', thin: 'Two wheels!', siren: 'Follow me!', throw: 'Catch!', plow: 'Out of the way!', bang: 'Run!' }[DRIVERS[job.crew[e.car]].trick!], color(e.car), 1.1); else if (e.type === 'flat') hud.call(mine ? 'Flat tyres!' : had ? `Car ${e.car + 1} has flat tyres!` : `Car ${e.car + 1} takes the pins!`, mine || had ? '#ff7a4a' : color(e.car)); else if (e.type === 'lit') hud.call(mine ? 'They see you!' : `They see car ${e.car + 1}!`, '#a9c8ff'); else if (e.type === 'bang') hud.call('Boom!', '#ffd257', 1); else if (e.type === 'lift') hud.call(`Car ${e.car + 1} takes the ramp!`, color(e.car)); else if (e.type === 'spin') { if (!spun) hud.call('They slip!', '#e0a060'); spun = true; } else if (e.type === 'open' && !carried) hud.call(mine ? 'The road is open!' : `Car ${e.car + 1} opens the road!`, color(e.car)); else if (e.type === 'through' && e.car < job.me) hud.call(`Car ${e.car + 1} is through!`, color(e.car)); else if (e.type === 'caught' && mine) { hud.call('Caught!', '#7fa8ff'); sound.caught(); } else if (e.type === 'crash' && mine && (carried || !job.evs.some(o => o.type === 'open' && o.t === e.t))) hud.call('Wrecked!', '#ff7a4a'); else if (e.type === 'sunk' && mine) hud.call('Splash!', '#7fa8ff'); else if (e.type === 'pick') hud.call(mine ? 'You have the money!' : `Car ${e.car + 1} has the money!`, color(e.car)); else if (e.type === 'win') { hud.call('The money is away!', '#ffd257', 2.4); sound.horn(); sound.cash(); }
}
const snapAt = (i: number) => { const m = at(job.frames, T); return between(m.A.cars[i], m.B.cars[i], m.u); };
function tick(dt: number) {
  ctl.poll(); for (const b of ctl.pressed) { sound.wake(); music.wake(); if (b === 9 || (b === 1 && (paused || phase === 'album' || phase === 'title'))) press('Escape'); else if (held) continue; else if (b === 0 && phase !== 'brief' && phase !== 'run' && (pT > (phase === 'choose' ? .6 : .3) || paused)) { if (phase === 'map' && !paused) ready(); else ok(); } else if (b === 8 && !choosing()) press('Tab'); else if (b === 2 && phase === 'map' && !paused) press('KeyX'); else if (b === 3 && !choosing()) press('KeyR'); else if (b === 3 && !paused) hud.key('R'); else if (b === 2 && choosing() && !paused) hud.key('V'); else if ((b === 4 || b === 5) && (phase === 'brief' || phase === 'map')) change(b === 4 ? -1 : 1); else if (b >= 12 && b <= 15 && choosing()) hud.move(b === 14 ? -1 : b === 15 ? 1 : 0, b === 12 ? -1 : b === 13 ? 1 : 0); } if (choosing()) { const [x, y] = ctl.stick, on = Math.hypot(x, y) > .6; if (on && !leaning) hud.move(Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0, Math.abs(x) > Math.abs(y) ? 0 : Math.sign(y)); leaning = on; } if (held) return; if (!ctl.busy) fresh = true; hud.pad = pad(); hud.tick(dt); if (paused) return; pT += dt;
  if (phase === 'brief' && fresh && ctl.busy && pT > .3) start();
  if (phase === 'run' || phase === 'win') {
    const st = job.player.st, since = st ? pT : 0; if (phase === 'run' && st && !spoke) { spoke = true; pT = 0; } if (spoke) { rate = since < .75 ? .2 : 1.6; } else rate = 1; if (phase === 'win') rate = Math.max(.12, .3 - pT * .1);
    if (job.alive) { acc = Math.min(acc + dt * rate, .1); while (acc >= DT && job.alive) { acc -= DT; step(); } } T = clamp(job.t - DT + acc, 0, job.t); if (!job.alive) T = job.t; music.rate(rate);
    if (job.won && phase === 'run') { go('win'); } else if (phase === 'win' && pT > 1.9) { won(); return; }
    else if (phase === 'run' && spoke && pT > .75) { if (job.alive) go('watch'); else done(); } else if (phase === 'run' && !spoke && !job.player.st && !job.alive) { hud.call('Time is up!', '#ff7a4a'); sound.caught(); spoke = true; pT = 0; }
  } else if (phase === 'watch') { rate = 1.5; music.rate(1); acc = Math.min(acc + dt * rate, .1); while (acc >= DT && job.alive) { acc -= DT; step(); } T = clamp(job.t - DT + acc, 0, job.t); if (job.won) go('win'); else if (!job.alive) { if (pT > .9) { if (rate) done(); } } }
  else if (phase === 'rewind') { const len = .45 + from * .06, k = clamp(pT / len); T = from * (1 - smooth(0, 1, k)); rate = -from / len; if (k >= 1) { if (next < job.me || (next === job.me && prev === job)) prev = next ? before(next) : null; brief(next); } }
  else if (phase === 'film' || phase === 'title') { beat += dt / BEAT; let s = film[shotI]; if (beat >= s.beats) { beat -= s.beats; shotI++; if (shotI >= film.length) { if (phase === 'title') shotI = 0; else return still(); } s = film[shotI]; stage.jump(); } T = shotTime(s, beat); rate = (shotTime(s, Math.min(s.beats, beat + .02)) - T) / (.02 * BEAT); }
  else if (phase === 'replay') { const t0 = T; T = Math.min(job.t, T + dt); rate = 1; for (const e of job.evs) if (e.t > t0 && e.t <= T) heard(e); if (T >= job.t) card(); }
  else if (phase === 'map') {
    T = 0; rate = 1; const v = ctl.look(), e = eyeing, d = v.drag, a = d && ground(d[0], d[1]), b = d && ground(d[2], d[3]); if (v.x || v.y) e.z = Math.max(e.z, Math.min(.55, e.z + dt * 2)); if (v.closer) { const g = v.closer > 0 && ctl.device === 'mouse' ? ground(ctl.mouse.x, ctl.mouse.y) : null, z = clamp(e.z + v.closer); if (g) { const k = (z - e.z) / Math.max(.12, 1.05 - e.z); e.x = mix(e.x, g[0], clamp(k)); e.y = mix(e.y, g[1], clamp(k)); } e.z = z; }
    if (a && b) { e.z = Math.max(e.z, .2); e.x += (a[0] - b[0]) / Math.max(.3, e.z); e.y += (a[1] - b[1]) / Math.max(.3, e.z); } const sp = mix(120, 75, e.z) * dt; e.x = clamp(e.x + v.x * sp, 22, TOWN().w - 22); e.y = clamp(e.y + v.y * sp, 14, TOWN().h - 12);
  }
  else if (phase === 'brief') { T = 0; rate = 1; } else { rate = 1; }
}
/** The run of the car before car `k`, driven again from what was saved: it says what stopped the money then. */
function before(k: number) { return week.again(world, nav, tapes.slice(0, k - 1), W1, k - 1); }
/** What the camera sees now. */
/** Where the music is, in beats, for everything that keeps time. */ let song = 0;
function look(dt: number): Show {
  const me = phase === 'brief' || phase === 'run' ? job.me : phase === 'win' ? job.me : -1; let eyes: Eye[], lamp = 0, drop = 1, ahead = 0, whole = false, sail = 0;
  if (phase === 'title' && !held && recall()) offer();
  if (phase === 'film' || phase === 'title') eyes = stage.shot(job, film[shotI], beat);
  else if (phase === 'map') { lamp = 1; ahead = 99; eyes = [stage.map(dt, eyeing.x, eyeing.y, eyeing.z)]; }
  else if (phase === 'choose') { lamp = 1; whole = true; eyes = [stage.beside(dt)]; }
  else if (phase === 'brief') { const s = snapAt(job.me), first = .55; drop = clamp((pT - first * .3) / .45); lamp = 1; ahead = 99; eyes = [pT < first ? stage.whole(dt, 5) : stage.over(s, dt, 3.6, 0)]; }
  else if (phase === 'rewind') { lamp = smooth(.2, 1, pT); eyes = [stage.whole(dt, 4)]; }
  else if (phase === 'still') { lamp = 1; whole = true; sail = Math.max(0, pT - .8); eyes = [stage.whole(dt, pT < .1 ? 60 : 1.6, 1, rec ? .94 : .72)]; }
  else if (phase === 'lost') { lamp = 1; whole = true; eyes = [stage.whole(dt, 2, .5, .72)]; } else if (phase === 'night' || phase === 'album' || phase === 'end') { lamp = 1; whole = true; eyes = [stage.whole(dt, 2, .5)]; }
  else { ahead = 2.4; const m = at(job.frames, T).B.money, i = phase === 'watch' || (phase === 'replay' && at(job.frames, T).B.cars[job.me].st) ? (m.on >= 0 ? m.on : job.me) : phase === 'win' ? Math.max(0, job.cars.findIndex(c => c.bag)) : job.me; eyes = [stage.over(snapAt(i), dt, phase === 'watch' || phase === 'replay' ? 4 : 5, spoke && phase === 'run' ? .75 : phase === 'win' ? .8 : 0)]; }
  song = phase === 'film' || phase === 'title' ? film.slice(0, shotI).reduce((a, q) => a + q.beats, 0) + beat : phase === 'run' || phase === 'rewind' || phase === 'replay' ? T / BEAT : phase === 'brief' || phase === 'night' ? pT / BEAT : phase === 'still' ? song : song + dt / BEAT;
  return { job, t: T, rate: phase === 'brief' ? 1 : rate, me, lamp, eyes, drop, ahead, whole, sail, beat: song };
}
function words() {
  hud.clock(T); hud.crew(job.me, ends, hue()); hud.box(W1.matches, W1.kind === 'day' ? week.TODAY : week.BOX, endless()); hud.keys(phase === 'brief' || (phase === 'run' && hintKeys < 3 && pT < 5 && !spoke) ? drive() : phase === 'watch' ? '{Space} go on' : phase === 'replay' ? `{${pad() ? 'A' : 'Space'}} stop watching` : phase === 'map' ? pad() ? '{stick} look closer   {X} the whole map' : ctl.device === 'mouse' ? '{wheel} closer   {drag} look around' : '{W} {A} {S} {D} look closer   {X} the whole map' : ''); { const y = pad() ? 'Y' : 'R', m: [string, string, string] = [pad() ? 'Back' : 'Tab', 'the map', 'Tab']; hud.corner(phase === 'brief' ? job.me > 0 ? [m, [y, `drive car ${job.me} again`, 'KeyR']] : [m] : phase === 'run' || phase === 'watch' || phase === 'replay' ? [[y, 'once more', 'KeyR']] : [], phase === 'brief'); } hud.panes(phase === 'film' && film[shotI]?.kind === 'split' ? job.crew.slice(0, job.cars.length).map(d => DRIVERS[d].color) : []);
  if ((phase === 'brief' || phase === 'map') && !week.fixed(W1)) hud.who(W1.crew[job.me], W1.kind !== 'day', W1.tricks, pad() ? ['LB', 'RB'] : ['Q', 'E']); { const k = phase === 'run' && !spoke ? job.trick(job.player) : null; hud.trick(trickKey(), k ? { ramp: 'drop the ramp', coffee: 'pour the coffee', thin: 'on two wheels', siren: 'siren', throw: 'throw the money', plow: 'straight through', bang: 'roll the firecracker' }[k] : ''); }
  const tags: Tag[] = []; if (phase === 'brief' || phase === 'run' || phase === 'watch' || (phase === 'replay' && keep.nums)) {
    const f = at(job.frames, T).B, me = f.cars[job.me], mon = f.money, calm = phase !== 'brief' || pT > .9; if (why && T < why.t && calm) { tags.push({ id: 'x', kind: 'x', at: stage.spot(why.x, why.y, 1), text: `✕ ${why.t.toFixed(1)} s` }); const c = f.cops[why.cop]; if (why.type === 'flat' && phase !== 'watch') { const p = job.pins.find(p => !p.gone && Math.hypot(p.x - why!.x, p.y - why!.y) < 14); if (p) tags.push({ id: 'do', kind: 'do', at: stage.spot(p.x, p.y, 3), text: `take the pins before ${why.t.toFixed(1)}` }); } if (c && !c.st && why.type !== 'sunk' && phase !== 'watch') tags.push({ id: 'do', kind: 'do', at: stage.spot(c.x, c.y, 5), text: `ram it before ${why.t.toFixed(1)}` }); }
    if (mon.on < 0) tags.push({ id: 'go', kind: 'go', at: stage.spot(mon.x, mon.y, 4), text: 'the money' }); else if (mon.on === job.me && me && !me.st && calm) tags.push({ id: 'go', kind: 'go', at: stage.spot(TOWN().boat[0] + 4 * TOWN().sea, TOWN().boat[1], 8), text: 'the boat' });
    if (keep.nums) f.cars.forEach((c, i) => { if (i !== job.me && c.st !== St.away && c.st !== St.sunk) tags.push({ id: 'k' + i, kind: 'who', at: stage.spot(c.x, c.y, 4.5), text: String(i + 1), color: color(i) }); });
    if (phase === 'run') f.cops.forEach((c, i) => { if (!c.st && c.on && c.goal >= 0 && job.me > 0) tags.push({ id: 'w' + i, kind: 'who', at: stage.spot(c.x, c.y, 4.5), text: String(c.goal + 1), color: color(c.goal) }); });
  } if (phase === 'map') tags.push(...signs()); if (phase === 'choose') { const w = reason(job); if (w) tags.push({ id: 'x', kind: 'x', at: stage.spot(w.x, w.y, 1), text: `✕ ${w.t.toFixed(1)} s` }); tags.push({ id: 'go', kind: 'go', at: stage.spot(TOWN().boat[0] + 4 * TOWN().sea, TOWN().boat[1], 8), text: 'the boat' }); } hud.tag(tags);
}
/** What is worth knowing about the table, written on the map. */
function signs(): Tag[] {
  const t = TOWN(), o: Tag[] = [], f = job.frames[0], put = (id: string, kind: Tag['kind'], x: number, y: number, z: number, text: string, color?: string) => o.push({ id, kind, at: stage.spot(x, y, z), text, color });
  put('go', 'go', t.boat[0] + 4 * t.sea, t.boat[1], 8, 'the boat'); const posts = new Map<number, [number, number, number]>(); t.cops.forEach((c, i) => { if (c.post) { const p = posts.get(c.post) ?? [0, 0, 0]; posts.set(c.post, [p[0] + c.x, p[1] + c.y, p[2] + 1]); } else put('c' + i, 'cop', c.x, c.y, 4, c.chief ? 'the inspector' : c.wait ? `police, after ${c.wait.toFixed(0)} s` : 'police'); });
  for (const [k, [x, y, n]] of posts) if (!why || Math.hypot(why.x - x / n, why.y - y / n) > 12) put('p' + k, 'cop', x / n, y / n, 4, 'roadblock'); (t.pins ?? []).forEach((p, i) => put('n' + i, 'cop', p.x, p.y, 2, 'drawing pins')); const h = stage.heli(); if (h) o.push({ id: 'h', kind: 'cop', at: h, text: 'helicopter' });
  f.cars.forEach((c, i) => put('s' + i, 'me', c.x, c.y, 3, i ? `car ${i + 1}` : 'car 1, with the money', color(i))); t.starts.forEach((c, i) => { if (i >= f.cars.length) put('l' + i, 'who', c[0], c[1], 2, String(i + 1), '#6d6152'); }); if (why) put('x', 'x', why.x, why.y, 1, `✕ ${why.t.toFixed(1)} s`); return o;
}
function draw(dt: number) { gl.info.reset(); stage.render(look(dt), dt, W, H); if (rec) { const sp = phase === 'film' && film[shotI]?.kind === 'split'; rec.frame(sp ? job.crew.slice(0, job.cars.length).map(d => DRIVERS[d].color) : [], phase === 'still' ? smooth(.3, .6, pT) : 0); if (phase === 'still' && pT > 3) { cut(true); still(); } } words(); const m = at(job.frames, T).B; if (phase === 'run' || phase === 'watch' || phase === 'replay' || phase === 'win' || phase === 'film') { const i = phase === 'film' ? film[shotI].car : job.me; { const d = DRIVERS[job.crew[i]] ?? DRIVERS[0]; sound.scene(m, i, rate, dt, phase === 'film' ? .5 : 1, d.kind, d.tune.top); }; music.stems(m.cars.map(c => !c.st || c.st === St.away)); if (phase === 'run') sound.watch(T, LEN); } else sound.quiet(); }
function loop(now: number) {
  requestAnimationFrame(loop); const gap = now - last; last = now; const dt = Math.min(.1, gap / 1000); if (dt <= 0) return; const t0 = performance.now(); tick(dt); draw(paused ? 0 : dt); busy.push(performance.now() - t0); hist.push(gap);
  if (hist.length >= 90) { const avg = hist.reduce((a, b) => a + b) / hist.length; fps.textContent = `${(1000 / avg).toFixed(0)} fps   ${(busy.reduce((a, b) => a + b) / busy.length).toFixed(1)} ms script\n${gl.info.render.calls} draw calls, ${(gl.info.render.triangles / 1000).toFixed(0)}k triangles\n${view.width} x ${view.height}`; if (avg > 19.5 && scale > .5 && !q.has('q') && document.hasFocus()) { if (++over > 1) { scale *= .85; size(); over = 0; } } else over = 0; hist = []; busy = []; }
}
addEventListener('blur', () => { if (phase === 'run' && !paused && !CAP) menu(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) sound.quiet(); });

lay('via'); apply(); title();
(window as any).decoy = { ctl, keep, press, get phase() { return phase; }, /** a table is being laid */ get busy() { return !!held; }, get week() { return W1; }, get job() { return job; }, get t() { return T; } }; // for looking inside while it runs
if (CAP) (window as any).cap = { /** From now on in real time. */ live() { last = performance.now(); requestAnimationFrame(loop); }, get stage() { return stage; }, music, JOBS, DRIVERS, TRICKS, end, still, night, fresher, title, lay, ready, map, replay, /** Straight to a job. */ album, daily, better, shoot, jump(n: number, id: string, more: Partial<week.Week> = {}) { W1 = { ...week.newWeek(), night: n, ...more }; week.choose(W1, id); if (more.crew) W1.crew = more.crew; onward(); }, change, /** The computer reads the notes. */ read(route: number[][], clumsy = 0, seed = 1) { const r = reader(route, clumsy, seed); auto = j => { if (j.n === 0) r.next(prev); return r.drive(j); }; }, sound, plan, SHOW, press, /** The computer drives. */ auto(p = SHOW) { auto = bot(p); }, begin() { if (phase === 'map') ready(); start(); }, get state() { return { phase, pT, T, me: job.me, shot: film[shotI]?.kind, won: job.won, matches: W1.matches, cash: W1.cash, calls: gl.info.render.calls, tris: gl.info.render.triangles, evs: job.evs.map(e => `${e.t.toFixed(1)}${e.type}${e.car + 1}`).join(' ') }; },
  /** Runs without a real clock until `stop` says so or `secs` have passed, then draws one picture. `every`: prepares a picture only once in so many steps, which is quicker and changes nothing about the driving. */ every: 1, run(secs: number, stop?: string) { const f = stop ? new Function('s', `return ${stop}`) : null; for (let i = 0; i < secs * 60; i++) { tick(DT); if (i % this.every === 0) { stage.dry = true; draw(DT * this.every); stage.dry = false; } if (f && f(this.state)) break; } draw(DT); return this.state; } };
else requestAnimationFrame(loop);
