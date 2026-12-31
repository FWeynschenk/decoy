// Decoy: the flow of a job. Plan, drive, rewind, next car, and when the money is on the boat, the film.
import './page.css';
import * as THREE from 'three';
import { DT } from './core/car.ts';
import { CREW, Job, LEN, St, type Ev, type Snap } from './core/job.ts';
import { BEAT, at, between, cutFilm, filmBeats, shotTime, type Shot } from './core/film.ts';
import { Nav } from './core/nav.ts';
import { SHOW, TOWN } from './core/town.ts';
import { World } from './core/world.ts';
import { bot, play } from './core/bot.ts';
import { clamp, mix, smooth } from './core/math.ts';
import { CREWC, MOODS, Stage, type Eye, type Show } from './view/stage.ts';
import { Hud, type Tag } from './hud.ts';
import { Sound } from './audio.ts';
import { Controls } from './input.ts';
import { Music } from './music.ts';

// Some viewers run this before the page exists, or without it.
if (!document.getElementById('view') && document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
const part = (tag: string, id: string) => { let e = document.getElementById(id); if (!e) { e = document.createElement(tag); e.id = id; document.body.append(e); } return e; };
const view = part('canvas', 'view') as HTMLCanvasElement, hudRoot = part('div', 'hud'), fps = part('div', 'fps'), q = new URLSearchParams(location.search), CAP = q.has('cap');
const gl = (() => { try { return new THREE.WebGLRenderer({ canvas: view, antialias: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAP }); } catch (e) { hudRoot.innerHTML = '<div id="paper" class="in mid"><h2>No 3D here</h2><p>This window cannot draw 3D (WebGL 2 is off). Open the file in Chrome, Edge or Firefox.</p></div>'; throw e; } })(); gl.info.autoReset = false;
await Promise.all(['900 40px "Anybody Variable"', '400 40px "Caveat Brush"', '400 40px "Special Elite"'].map(f => document.fonts.load(f, 'DECOY 123').catch(() => [])));

const keep = { mood: 0, gas: 0, stick: 0, mute: 0, music: 1, best: 0, takes: 0, time: 0, seen: 0 }; try { Object.assign(keep, JSON.parse(localStorage.getItem('decoy.job') ?? '{}')); } catch { /* private window */ } const save = () => { try { localStorage.setItem('decoy.job', JSON.stringify(keep)); } catch { /* private window */ } };
const world = new World(TOWN), nav = new Nav(world), stage = new Stage(gl, world), sound = new Sound(), ctl = new Controls(view), hud = new Hud(hudRoot, i => redo(i));
type Phase = 'title' | 'brief' | 'run' | 'watch' | 'win' | 'rewind' | 'film' | 'still' | 'lost';
let phase: Phase = 'title', pT = 0, job: Job, prev: Job | null = null, tapes: Snap[][] = [], ends: (string | null)[] = [], takes = 0, T = 0, rate = 1, acc = 0, fresh = false, film: Shot[] = [], shotI = 0, beat = 0, from = 0, next = 0, evN = 0, paused = false, spoke = false, hintKeys = 0, demo: Job, auto: ReturnType<typeof bot> | null = null, why: { t: number; x: number; y: number; cop: number; type: string } | null = null;

// ---------- words ----------
const money = (n: number) => '€ ' + Math.round(n).toLocaleString('en-US');
const drive = () => { const g = !!keep.gas; return ctl.device === 'pad' ? `{stick} steer   {A} slide   ${g ? '{RT} gas   ' : ''}{B} brake` : ctl.device === 'mouse' ? '{point} steer   {left} slide   {right} brake' : `{A} {D} steer   {Space} slide   ${g ? '{W} gas   ' : ''}{S} brake`; };
/** What stopped the money last time. */
function reason(j: Job) { let e: Ev | null = null, bag = 0; for (const v of j.evs) { if (v.type === 'pick') bag = v.car; if ((v.type === 'crash' || v.type === 'caught' || v.type === 'sunk') && v.car === bag) e = v; } if (!e) return null; const f = j.frames[Math.min(j.frames.length - 1, Math.round(e.t / DT))]; let cop = e.cop; if (e.type === 'caught') { let d = 1e9; f.cops.forEach((c, i) => { const k = Math.hypot(c.x - e!.x, c.y - e!.y); if (!c.st && k < d) { d = k; cop = i; } }); } return { t: e.t, x: e.x, y: e.y, cop, type: e.type, bag }; }
function advice(k: number): [string, string] {
  if (k === 0) return ['Car 1 has the money. Drive it to the boat!', 'The clock starts when you do.']; const w = why, first = k === 1; if (!w) return [`${first ? 'Car 1 drives that again, exactly like you did. ' : ''}You are car ${k + 1}. It was too slow: find car 1 a shorter road.`, '{R} drives the last car again.'];
  const again = first ? 'Car 1 drives that again, exactly like you did. Now you are car 2: ' : `Car ${k + 1}: `, s = w.t.toFixed(1); if (w.type === 'sunk') return [again + 'the money lies on the bank. Pick it up!', '{R} drives the last car again.'];
  if (TOWN.cops[w.cop]?.post) return [again + `ram that roadblock before ${s} s.`, first ? 'Your car will be a wreck. That is the plan.' : 'Or pick the money up and drive it there yourself.']; return [again + `ram that police car before ${s} s, or let it chase you instead.`, first ? 'Your car may end up a wreck. That is the plan.' : 'Or pick the money up and drive it there yourself.'];
}

// ---------- the flow ----------
function go(p: Phase) { phase = p; pT = 0; hud.mode(p); hud.panes(0); if (p !== 'still' && p !== 'lost') hud.paper(''); if (p !== 'brief') hud.note(''); }
function plan() { tapes = []; ends = []; prev = null; takes = 0; brief(0); }
function brief(k: number) {
  tapes.length = ends.length = k; if (k === 0) prev = null; why = prev ? reason(prev) : null; job = new Job(world, nav, tapes, k); stage.start(job, prev); T = acc = evN = 0; rate = 1; fresh = false; spoke = false; go('brief'); hud.note(...advice(k)); hud.hush(); music.plan(k); sound.place();
}
function start() { go('run'); takes++; sound.click(); music.run(); hintKeys++; }
/** Car `k` once more. */
function redo(k: number) { if (paused || !job || phase === 'title' || phase === 'film' || k > job.me) return; if (phase === 'still') { return; } if (k === job.me && phase === 'brief') return; back(k); }
function back(k: number) { from = T; next = k; go('rewind'); music.rewind(from); sound.whirr(); hud.hush(); }
/** The run is over. */
function done() { prev = job; const me = job.player; ends[job.me] = me.st === St.away || !me.st ? 'ok' : `${me.stT.toFixed(1)}`; tapes[job.me] = job.tape(); if (job.me + 1 < CREW) back(job.me + 1); else lost(); }
function lost() { go('lost'); music.plan(0); hud.hush(); const w = reason(job); hud.paper(`<h2>Not yet.</h2><p>Five cars, and the money is still ${w ? 'on this side of the plan' : 'on the road'}. Change one thing: click a number, or drive the last car again.</p>`, [{ key: 'R', text: 'Drive car 5 again', run: () => back(4) }, { key: 'N', text: 'A new plan', run: () => { from = T; next = 0; back(0); } }]); }
function roll(j: Job) { film = cutFilm(j); shotI = 0; beat = 0; go('film'); music.film(filmBeats(film)); }
function still() {
  go('still'); T = job.t; sound.click(); music.outro(); const n = job.cars.length, record = !keep.best || n < keep.best || (n === keep.best && job.t < keep.time); if (record) { keep.best = n; keep.takes = takes; keep.time = job.t; save(); } setTimeout(() => sound.stamp(), CAP ? 0 : 620);
  hud.paper(`<span class="stamp">IT WORKS</span><h2>${TOWN.name}</h2><p>Split between ${n} driver${n > 1 ? 's' : ''}:<span class="big">${money(1e6 / n)} each</span></p><p>Away in <b>${job.t.toFixed(1)} s</b>, after <b>${takes} drive${takes > 1 ? 's' : ''}</b>.${record ? '' : `<br>Your best plan: <b>${keep.best} cars, ${keep.time.toFixed(1)} s</b>.`}</p><p>${n > 2 ? `Fewer cars, bigger share. Can you do it with ${n - 1}?` : n === 2 ? 'Two cars. Nobody will believe this.' : 'One car? That should not be possible.'}</p>`, [{ key: 'Enter', text: 'A better plan', run: plan }, { key: 'F', text: 'The film again', run: () => roll(job) }, { key: 'Esc', text: 'Title', run: title }]);
}
function title() { go('title'); job = demo; stage.start(demo, null); film = cutFilm(demo).filter(s => s.kind !== 'split'); shotI = 0; beat = 0; hud.title(ctl.hasPad ? '{A} Rob the bank' : '{Enter} Rob the bank'); music.title(); }
function menu(on: boolean) {
  if (phase === 'title' && on) return; paused = on; if (!on) { hud.paper(''); hudRoot.classList.remove('paused'); if (phase === 'still') still(); if (phase === 'lost') lost(); music.pause(false); return; } music.pause(true); sound.quiet(); hudRoot.classList.add('paused');
  const flip = (k: 'gas' | 'stick' | 'mute' | 'music' | 'mood', n = 2) => () => { keep[k] = (keep[k] + 1) % n; save(); apply(); menu(true); }; hud.paper('<h2>Pause</h2>', [{ key: 'Esc', text: 'Drive on', run: () => menu(false) }, { key: 'N', text: 'A new plan', run: () => { menu(false); plan(); } }, { key: 'M', text: `Sound: ${keep.mute ? 'off' : 'on'}`, run: flip('mute') }, { key: 'J', text: `Music: ${keep.music ? 'on' : 'off'}`, run: flip('music') }, { key: 'G', text: `Gas: ${keep.gas ? 'I press it' : 'by itself'}`, run: flip('gas') }, { key: 'T', text: `Stick: ${keep.stick ? 'points the way' : 'turns the wheel'}`, run: flip('stick') }, { key: 'L', text: `Light: ${MOODS[keep.mood % MOODS.length].name}`, run: flip('mood', MOODS.length) }, { key: 'Q', text: 'Back to the title', run: () => { menu(false); title(); } }], 'mid');
}
function apply() { ctl.ownGas = !!keep.gas; ctl.point = !!keep.stick; stage.mood = keep.mood % MOODS.length; sound.mute(!!keep.mute); music.on(!!keep.music); }
/** One button for "go on": starts, skips and says yes. */
function ok() { if (paused) return menu(false); if (phase === 'title') plan(); else if (phase === 'watch') done(); else if (phase === 'rewind') pT = 9; else if (phase === 'film') still(); else if (phase === 'still') plan(); }
function press(code: string) {
  if (code === 'Escape') { if (phase === 'still' && !paused) return title(); return menu(!paused); } if (code === 'KeyP') { fps.style.display = fps.style.display === 'block' ? 'none' : 'block'; return; }
  if (paused) { const f: Record<string, string> = { KeyN: 'N', KeyM: 'M', KeyJ: 'J', KeyG: 'G', KeyT: 'T', KeyL: 'L', KeyQ: 'Q' }; if (f[code]) for (const b of hudRoot.querySelectorAll<HTMLElement>('#paper button')) if (b.textContent!.startsWith(f[code])) { b.click(); break; } if (code === 'Enter') menu(false); return; }
  if (code === 'KeyM') { keep.mute = 1 - keep.mute; save(); return apply(); } if (code === 'KeyL') { keep.mood = (keep.mood + 1) % MOODS.length; save(); return apply(); }
  if (code === 'Enter') return ok(); if (code === 'Space' && (phase === 'title' || phase === 'watch' || phase === 'film') && pT > .4) return ok(); if (code === 'KeyF' && phase === 'still') return roll(job); if (code === 'KeyN' && phase === 'lost') return back(0);
  if (code === 'KeyR') { if (phase === 'brief') { if (job.me > 0) back(job.me - 1); } else if (phase === 'run' || phase === 'watch' || phase === 'win' || phase === 'lost') back(job.me); else if (phase === 'rewind') { next = Math.min(next, job.me); } }
  if (/^Digit[1-5]$/.test(code)) redo(+code[5] - 1);
}
addEventListener('keydown', e => { sound.wake(); music.wake(); if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if ((e.target as HTMLElement)?.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return; press(e.code); }); addEventListener('mousedown', () => { sound.wake(); music.wake(); });
hudRoot.querySelector<HTMLElement>('#title button')!.onclick = e => { (e.currentTarget as HTMLElement).blur(); ok(); };

// ---------- the clock ----------
let W = 0, H = 0, scale = +(q.get('q') ?? 1), last = 0, hist: number[] = [], busy: number[] = [], over = 0;
function size() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 1.5) * scale); gl.setSize(W, H, false); } addEventListener('resize', size); size();
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3(); const ground = (x: number, y: number): [number, number] | null => { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), stage.cam); return ray.ray.intersectPlane(plane, hitP) ? [hitP.x, hitP.z] : null; };
function step() {
  const c = job.player.c, az = Math.atan2(stage.cam.position.x - c.x, stage.cam.position.z - c.y), n0 = job.noises.length; job.step(auto ? auto(job) : ctl.read(c, az, ground)); for (const h of job.noises.slice(n0)) { sound.hit(h, Math.hypot(h.x - c.x, h.y - c.y)); if (h.who === job.me && h.pw > .25) ctl.rumble(h.pw, h.pw * .7, 90 + h.pw * 120); }
  for (; evN < job.evs.length; evN++) said(job.evs[evN]);
}
/** Something happened: say it, and let it be heard. */
function said(e: Ev) {
  const mine = e.car === job.me, c = job.player.c, far = Math.hypot(e.x - c.x, e.y - c.y); if (e.type === 'crash') { sound.crash(e.pw, mine ? 0 : far); if (mine) ctl.rumble(1, 1, 450); } if (e.type === 'sunk') sound.splash(); if (e.type === 'pick') sound.cash();
  const carried = e.car === 0 && job.me === 0; if (e.type === 'open' && !carried) hud.call(mine ? 'The road is open!' : `Car ${e.car + 1} opens the road!`, CREWC[e.car]); else if (e.type === 'through' && e.car < job.me) hud.call(`Car ${e.car + 1} is through!`, CREWC[e.car]); else if (e.type === 'caught' && mine) { hud.call('Caught!', '#7fa8ff'); sound.caught(); } else if (e.type === 'crash' && mine && (carried || !job.evs.some(o => o.type === 'open' && o.t === e.t))) hud.call('Wrecked!', '#ff7a4a'); else if (e.type === 'sunk' && mine) hud.call('Splash!', '#7fa8ff'); else if (e.type === 'pick') hud.call(mine ? 'You have the money!' : `Car ${e.car + 1} has the money!`, CREWC[e.car]); else if (e.type === 'win') { hud.call('The money is away!', '#ffd257', 2.4); sound.horn(); sound.cash(); }
}
const snapAt = (i: number) => { const m = at(job.frames, T); return between(m.A.cars[i], m.B.cars[i], m.u); };
function tick(dt: number) {
  ctl.poll(); for (const b of ctl.pressed) { sound.wake(); music.wake(); if (b === 9) press('Escape'); else if (b === 0 && phase !== 'brief' && phase !== 'run') ok(); else if (b === 3) press('KeyR'); } if (!ctl.busy) fresh = true; hud.tick(dt); if (paused) return; pT += dt;
  if (phase === 'brief' && fresh && ctl.busy && pT > .3) start();
  if (phase === 'run' || phase === 'win') {
    const st = job.player.st, since = st ? pT : 0; if (phase === 'run' && st && !spoke) { spoke = true; pT = 0; } if (spoke) { rate = since < .75 ? .2 : 1.6; } else rate = 1; if (phase === 'win') rate = Math.max(.12, .3 - pT * .1);
    if (job.alive) { acc = Math.min(acc + dt * rate, .1); while (acc >= DT && job.alive) { acc -= DT; step(); } } T = clamp(job.t - DT + acc, 0, job.t); if (!job.alive) T = job.t; music.rate(rate);
    if (job.won && phase === 'run') { go('win'); } else if (phase === 'win' && pT > 1.9) { prev = job; roll(job); return; }
    else if (phase === 'run' && spoke && pT > .75) { if (job.alive) go('watch'); else done(); } else if (phase === 'run' && !spoke && !job.player.st && !job.alive) { hud.call('Time is up!', '#ff7a4a'); sound.caught(); spoke = true; pT = 0; }
  } else if (phase === 'watch') { rate = 1.5; music.rate(1); acc = Math.min(acc + dt * rate, .1); while (acc >= DT && job.alive) { acc -= DT; step(); } T = clamp(job.t - DT + acc, 0, job.t); if (job.won) go('win'); else if (!job.alive) { if (pT > .9) { if (rate) done(); } } }
  else if (phase === 'rewind') { const len = .45 + from * .06, k = clamp(pT / len); T = from * (1 - smooth(0, 1, k)); rate = -from / len; if (k >= 1) { if (next === 0) { prev = null; tapes = []; } brief(next); } }
  else if (phase === 'film' || phase === 'title') { beat += dt / BEAT; let s = film[shotI]; if (beat >= s.beats) { beat -= s.beats; shotI++; if (shotI >= film.length) { if (phase === 'title') shotI = 0; else return still(); } s = film[shotI]; stage.jump(); } T = shotTime(s, beat); rate = (shotTime(s, Math.min(s.beats, beat + .02)) - T) / (.02 * BEAT); }
  else if (phase === 'brief') { T = 0; rate = 1; } else { rate = 1; }
}
/** What the camera sees now. */
function look(dt: number): Show {
  const me = phase === 'brief' || phase === 'run' ? job.me : phase === 'win' ? job.me : -1; let eyes: Eye[], lamp = 0, drop = 1, ahead = 0, whole = false, sail = 0;
  if (phase === 'film' || phase === 'title') eyes = stage.shot(job, film[shotI], beat);
  else if (phase === 'brief') { const s = snapAt(job.me), first = job.me === 0 ? 1.7 : .55; drop = clamp((pT - first * .3) / .45); lamp = 1; ahead = 99; eyes = [pT < first ? stage.whole(dt, 5) : stage.over(s, dt, 3.6, 0)]; }
  else if (phase === 'rewind') { lamp = smooth(.2, 1, pT); eyes = [stage.whole(dt, 4)]; }
  else if (phase === 'still') { lamp = 1; whole = true; sail = Math.max(0, pT - .8); eyes = [stage.whole(dt, pT < .1 ? 60 : 1.6, 1, .72)]; }
  else if (phase === 'lost') { lamp = 1; whole = true; eyes = [stage.whole(dt, 2, .5, .72)]; }
  else { ahead = 2.4; const m = at(job.frames, T).B.money, i = phase === 'watch' ? (m.on >= 0 ? m.on : job.me) : phase === 'win' ? Math.max(0, job.cars.findIndex(c => c.bag)) : job.me; eyes = [stage.over(snapAt(i), dt, phase === 'watch' ? 4 : 5, spoke && phase === 'run' ? .75 : phase === 'win' ? .8 : 0)]; }
  return { job, t: T, rate: phase === 'brief' ? 1 : rate, me, lamp, eyes, drop, ahead, whole, sail };
}
function words() {
  hud.clock(T); hud.crew(job.me, ends); hud.keys(phase === 'brief' || (phase === 'run' && hintKeys < 3 && pT < 5 && !spoke) ? drive() : phase === 'watch' ? '{Space} go on' : ''); hud.corner(phase === 'brief' && job.me > 0 ? `{R} drive car ${job.me} again` : phase === 'run' || phase === 'watch' ? '{R} once more' : ''); hud.panes(phase === 'film' && film[shotI]?.kind === 'split' ? job.cars.length : 0);
  const tags: Tag[] = []; if (phase === 'brief' || phase === 'run' || phase === 'watch') {
    const f = at(job.frames, T).B, me = f.cars[job.me], mon = f.money, calm = phase !== 'brief' || pT > (job.me ? .9 : 2.2); if (why && T < why.t && calm) { tags.push({ id: 'x', kind: 'x', at: stage.spot(why.x, why.y, 1), text: `✕ ${why.t.toFixed(1)} s` }); const c = f.cops[why.cop]; if (c && !c.st && why.type !== 'sunk' && phase !== 'watch') tags.push({ id: 'do', kind: 'do', at: stage.spot(c.x, c.y, 5), text: `ram it before ${why.t.toFixed(1)}` }); }
    if (mon.on < 0) tags.push({ id: 'go', kind: 'go', at: stage.spot(mon.x, mon.y, 4), text: 'the money' }); else if (mon.on === job.me && me && !me.st && calm) tags.push({ id: 'go', kind: 'go', at: stage.spot(TOWN.boat[0] + 4, TOWN.boat[1], 8), text: 'the boat' });
    if (phase === 'run') f.cops.forEach((c, i) => { if (!c.st && c.on && c.goal >= 0 && job.me > 0) tags.push({ id: 'w' + i, kind: 'who', at: stage.spot(c.x, c.y, 4.5), text: String(c.goal + 1), color: CREWC[c.goal] }); });
  } hud.tag(tags);
}
function draw(dt: number) { gl.info.reset(); stage.render(look(dt), dt, W, H); words(); const m = at(job.frames, T).B; if (phase === 'run' || phase === 'watch' || phase === 'win' || phase === 'film') { const i = phase === 'film' ? film[shotI].car : job.me; sound.scene(m, i, rate, dt, phase === 'film' ? .5 : 1); music.stems(m.cars.map(c => !c.st || c.st === St.away)); if (phase === 'run') sound.watch(T, LEN); } else sound.quiet(); }
function loop(now: number) {
  requestAnimationFrame(loop); const gap = now - last; last = now; const dt = Math.min(.1, gap / 1000); if (dt <= 0) return; const t0 = performance.now(); tick(dt); draw(paused ? 0 : dt); busy.push(performance.now() - t0); hist.push(gap);
  if (hist.length >= 90) { const avg = hist.reduce((a, b) => a + b) / hist.length; fps.textContent = `${(1000 / avg).toFixed(0)} fps   ${(busy.reduce((a, b) => a + b) / busy.length).toFixed(1)} ms script\n${gl.info.render.calls} draw calls, ${(gl.info.render.triangles / 1000).toFixed(0)}k triangles\n${view.width} x ${view.height}`; if (avg > 19.5 && scale > .5 && !q.has('q') && document.hasFocus()) { if (++over > 1) { scale *= .85; size(); over = 0; } } else over = 0; hist = []; busy = []; }
}
addEventListener('blur', () => { if (phase === 'run' && !paused && !CAP) menu(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) sound.quiet(); });

const music = new Music(sound);
demo = play(world, nav, SHOW).at(-1)!; apply(); title();
(window as any).decoy = { ctl, keep, press, get phase() { return phase; }, get job() { return job; }, get t() { return T; } }; // for looking inside while it runs
if (CAP) (window as any).cap = { stage, music, sound, plan, SHOW, press, /** The computer drives. */ auto(p = SHOW) { auto = bot(p); }, begin() { start(); }, get state() { return { phase, pT, T, me: job.me, shot: film[shotI]?.kind, won: job.won, takes, calls: gl.info.render.calls, tris: gl.info.render.triangles, evs: job.evs.map(e => `${e.t.toFixed(1)}${e.type}${e.car + 1}`).join(' ') }; },
  /** Runs without a real clock until `stop` says so or `secs` have passed, then draws one picture. */ run(secs: number, stop?: string) { const f = stop ? new Function('s', `return ${stop}`) : null; for (let i = 0; i < secs * 60; i++) { tick(DT); stage.dry = true; draw(DT); stage.dry = false; if (f && f(this.state)) break; } draw(DT); return this.state; } };
else requestAnimationFrame(loop);
