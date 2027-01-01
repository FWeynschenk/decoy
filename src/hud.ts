// Everything written over the picture. The clock is a match that burns down in fifteen seconds, and every drive takes one out of the box.
import { CREW, LEN } from './core/job.ts';
import { clamp } from './core/math.ts';
import { DRIVERS, TRICKS, type TrickId } from './core/crew.ts';
import { JOBS, NIGHTS } from './core/tables.ts';
import { sketch } from './view/sketch.ts';
import { HANDFUL, stamps, type Week } from './week.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Text with {keys} in it. */
const keyed = (s: string) => esc(s).replace(/\{(.+?)\}/g, '<kbd>$1</kbd>');
/** What a button is called on a gamepad. */
const PAD: Record<string, string> = { Enter: 'A', R: 'Y', V: 'X', Tab: 'Back' };
export const euro = (k: number) => k ? `€ ${k},000` : '€ 0';
export interface Tag { id: string; at: [number, number, boolean]; text: string; kind: 'x' | 'do' | 'go' | 'who' | 'cop' | 'me'; color?: string }
export interface Button { text: string; key: string; run: () => void; /** starts a new line on the title */ br?: boolean }
const IDS = ['bars', 'panes', 'tags', 'crew', 'clock', 'call', 'note', 'keys', 'title', 'night', 'paper', 'corner', 'box', 'who', 'trick', 'wipe'];

export class Hud {
  root: HTMLElement; /** the player holds a gamepad */ pad = false; photos: string[] = []; private e: Record<string, HTMLElement> = {}; private chips: HTMLButtonElement[] = []; private tags = new Map<string, HTMLElement>(); private last: Record<string, string> = {}; private callT = 0;
  constructor(root: HTMLElement, pick: (car: number) => void, swap: (by: number) => void, press: (code: string) => void) {
    this.root = root; root.innerHTML = `<div id="bars"><i></i><i></i></div><div id="panes"></div><div id="tags"></div><div id="crew"></div><div id="clock"><div class="stick"><i class="ash"></i><i class="wood"></i><i class="head"></i><i class="flame"><b></b></i></div><span></span></div><div id="call"></div><div id="note"></div><div id="keys"></div><div id="trick"></div><div id="who"></div><div id="title"><h1 aria-label="Decoy">DECOY</h1><p>One bank. One boat. Fifteen seconds. Five cars.</p><nav></nav></div><div id="night"></div><div id="corner"></div><div id="box"></div><div id="paper"></div><div id="wipe"></div>`;
    for (const id of IDS) this.e[id] = root.querySelector('#' + id)!; this.e.who.onclick = e => { const b = (e.target as HTMLElement).closest('button'); if (b) { b.blur(); swap(+b.dataset.by!); } }; this.e.corner.onclick = e => { const b = (e.target as HTMLElement).closest('button'); if (b) { b.blur(); press(b.dataset.code!); } };
    for (let i = 0; i < CREW; i++) { const b = document.createElement('button'); b.innerHTML = `<b>${i + 1}</b><i></i>`; b.onclick = () => { pick(i); b.blur(); }; this.e.crew.append(b); this.chips.push(b); }
  }
  private put(id: string, html: string) { if (this.last[id] === html) return false; this.last[id] = html; this.e[id].innerHTML = html; return true; }
  /** Makes room for the photo. */
  aside(on: boolean) { this.root.classList.toggle('aside', on); }
  mode(m: string) { this.root.dataset.mode = m; }
  clock(t: number) { const u = clamp(1 - t / LEN); this.e.clock.style.setProperty('--u', String(u)); this.e.clock.classList.toggle('hot', LEN - t < 5 && t > 0); const s = (LEN - t).toFixed(1); if (this.last.sec !== s) { this.last.sec = s; this.e.clock.querySelector('span')!.textContent = s; } }
  /** `ended[i]` says when a car was stopped, if it was; `hue[i]` is the paint of whoever drives it. */
  crew(me: number, ended: (string | null)[], hue: string[]) { this.chips.forEach((b, i) => { b.className = i === me ? 'now' : i < me ? 'done' : 'next'; b.disabled = i > me; b.title = i <= me ? `Drive car ${i + 1} again` : ''; const c = hue[i] ?? '#8a7f6c'; if (b.dataset.c !== c) { b.dataset.c = c; b.style.setProperty('--c', c); } const t = i < me ? ended[i] ?? '' : ''; if (b.dataset.t !== t) { b.dataset.t = t; b.querySelector('i')!.textContent = t; } }); }
  note(s: string, small = '') { const h = s ? `<p>${keyed(s)}</p>${small ? `<small>${keyed(small)}</small>` : ''}` : ''; if (h && this.put('note', h)) { this.e.note.classList.remove('in'); void this.e.note.offsetWidth; } this.e.note.classList.toggle('in', !!s); }
  keys(s: string) { if (s) this.put('keys', keyed(s)); this.e.keys.classList.toggle('in', !!s); }
  /** What else can be done now. `live`: also with a click; not while driving, because there a click slides. */
  corner(list: [string, string, string][], live: boolean) { this.put('corner', list.map(([key, text, code]) => `<button data-code="${code}"${live ? '' : ' class="still" tabindex="-1"'}><kbd>${key}</kbd>${esc(text)}</button>`).join('')); }
  call(s: string, color = '#f4e9cd', secs = 1.5) { const c = this.e.call; c.textContent = s; c.style.setProperty('--c', color); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); this.callT = secs; }
  hush() { this.callT = 0; this.e.call.classList.remove('in'); }
  tick(dt: number) { if (this.callT > 0 && (this.callT -= dt) <= 0) this.e.call.classList.remove('in'); }
  /** The box of matches: one stick for every drive that is left. */
  box(n: number, full: number, endless: boolean) { if (this.put('box', endless ? '<b>&#8734;</b><u></u>' : `<b>${n}</b><u>${Array.from({ length: Math.max(full, n) }, (_, i) => `<i${i < n ? '' : ' class="off"'}></i>`).join('')}</u>`)) this.e.box.classList.toggle('few', !endless && n <= 4); }
  /** The photo of whoever drives now, with arrows when there is a choice. */
  who(d: number, choice: boolean, tricks: TrickId[], keys: [string, string]) {
    if (d < 0) { this.e.who.className = ''; return; } const p = DRIVERS[d], t = p.trick && tricks.includes(p.trick) ? TRICKS.find(t => t.id === p.trick)! : null;
    if (this.put('who', `<figure style="--c:${p.wax}"><img alt="" src="${this.photos[d] ?? ''}"><figcaption>${esc(p.name)}</figcaption></figure><div><p>${esc(p.line)}</p>${t ? `<p class="t">${esc(t.what)}</p>` : ''}${choice ? `<nav><button data-by="-1" aria-label="Driver before"><kbd>${keys[0]}</kbd></button><span>who drives?</span><button data-by="1" aria-label="Next driver"><kbd>${keys[1]}</kbd></button></nav>` : ''}</div>`)) { this.e.who.classList.remove('in'); void this.e.who.offsetWidth; } this.e.who.className = 'in';
  }
  /** The trick button, as long as there is something to do with it. */
  trick(key: string, name: string) { if (name) this.put('trick', `<kbd>${key}</kbd>${esc(name)}`); this.e.trick.classList.toggle('in', !!name); }
  title(list: Button[]) { const n = this.e.title.querySelector('nav')!; n.replaceChildren(...list.flatMap(b => { const e = this.button(b); if (!b.br) return [e]; const i = document.createElement('i'); i.className = 'br'; return [i, e]; })); }
  panes(hue: string[]) { this.put('panes', hue.length > 1 ? hue.map((c, i) => `<i style="--c:${c}"><b>${i + 1}</b></i>`).join('') : ''); }
  wipe(on: boolean) { this.e.wipe.classList.toggle('in', on); }
  private button(b: Button) { const o = document.createElement('button'); o.innerHTML = `<kbd>${this.pad ? PAD[b.key] ?? b.key : b.key}</kbd>${esc(b.text)}`; o.dataset.key = b.key; o.onclick = () => { o.blur(); b.run(); }; return o; }
  /** A sheet of paper with a heading, some text and buttons. */
  paper(html: string, buttons: Button[] = [], cls = '') { const p = this.e.paper; if (!html) { p.className = ''; p.inert = true; return; } p.inert = false; p.innerHTML = html; const d = document.createElement('div'); d.className = 'btns'; for (const b of buttons) d.append(this.button(b)); p.append(d); p.className = 'in ' + cls; }
  /** Between two nights: jobs to choose from, and what the money can buy. */
  night(w: Week, choose: (job: string) => void, buy: (t: TrickId | 'matches') => void) {
    const n = this.e.night; n.innerHTML = `<header><h2>Night ${w.night + 1} <small>of ${NIGHTS.length}</small></h2><p class="cash"><b>${euro(w.cash)}</b> in the biscuit tin</p></header><section class="jobs"></section><h3>Spend some of it?</h3><section class="wall"></section>`;
    NIGHTS[w.night].forEach((id, i) => { const t = JOBS[id], b = document.createElement('button'); b.className = 'job'; b.dataset.key = String(i + 1); b.append(sketch(t)); if (t.warn) b.classList.add('warned'); const d = document.createElement('div'); d.innerHTML = `<h4>${esc(t.name)}</h4><p>${esc(t.line)}</p>${t.warn ? `<p class="warn">${esc(t.warn)}</p>` : ''}<p class="pay">${euro(t.pay)} in the bag</p><kbd>${i + 1}</kbd>`; b.append(d); b.onclick = () => choose(id); n.querySelector('.jobs')!.append(b); });
    for (const t of TRICKS) { const d = DRIVERS[t.driver], has = w.tricks.includes(t.id), poor = !has && w.cash < t.price, b = document.createElement('button'); b.className = `trick${has ? ' has' : poor ? ' poor' : ''}`; b.setAttribute('aria-disabled', String(has || poor)); b.style.setProperty('--c', d.wax); b.innerHTML = `<img alt="" src="${this.photos[t.driver] ?? ''}"><h4>${esc(t.name)}</h4><p>${esc(t.what)}</p><span>${has ? 'Learned' : euro(t.price)}</span>`; b.onclick = () => buy(t.id); n.querySelector('.wall')!.append(b); }
    { const poor = w.cash < HANDFUL.price, b = document.createElement('button'); b.className = `trick more${poor ? ' poor' : ''}`; b.setAttribute('aria-disabled', String(poor)); b.innerHTML = `<div class="sticks">${'<i></i>'.repeat(HANDFUL.n)}</div><h4>A handful of matches</h4><p>Eight more tries. You have ${w.matches}.</p><span>${euro(HANDFUL.price)}</span>`; b.onclick = () => buy('matches'); n.querySelector('.wall')!.append(b); }
  }
  /** Every job by itself, with the stamps it has earned. `open` says how many nights the player has seen. */
  album(open: number, best: Record<string, { n: number; t: number }>, choose: (job: string) => void, back: () => void) {
    const n = this.e.night, got = NIGHTS.flat().reduce((a, id) => a + (best[id] ? stamps(id, best[id].n) : 0), 0); n.innerHTML = `<header><h2>Single jobs</h2><p class="cash"><b>${got}</b> of ${NIGHTS.flat().length * 3} stamps. Fewer cars, more stamps. Every driver and every trick is yours, and nobody counts the matches.</p></header><section class="album"></section>`;
    NIGHTS.forEach((ids, i) => ids.forEach(id => { const t = JOBS[id], b = document.createElement('button'), shut = i > open && !best[id], r = best[id], s = r ? stamps(id, r.n) : 0; b.className = `card${shut ? ' shut' : ''}`; b.setAttribute('aria-disabled', String(shut)); b.append(sketch(t)); const d = document.createElement('div'); d.innerHTML = shut ? `<h4>Night ${i + 1}</h4><p>Get there in the week first.</p>` : `<h4>${esc(t.name)}</h4><p>${r ? `${r.n} car${r.n > 1 ? 's' : ''}, ${r.t.toFixed(1)} s` : 'Not done yet'}</p><span class="marks">${[1, 2, 3].map(k => `<i${k <= s ? ' class="on"' : ''}>${k <= s ? '&#10003;' : ''}</i>`).join('')}</span>`; b.append(d); b.onclick = () => { if (!shut) choose(id); }; n.querySelector('.album')!.append(b); }));
    const q = this.button({ key: 'Q', text: 'Title', run: back }); q.className = 'out'; n.append(q);
  }
  /** Moves the choice with arrow keys or the stick: to the nearest button on that side. */
  move(dx: number, dy: number) {
    const all = [...this.root.querySelectorAll<HTMLElement>(this.e.paper.classList.contains('in') ? '#paper button' : this.root.dataset.mode === 'title' ? '#title button' : this.root.dataset.mode === 'night' ? '#night button' : '#none')]; if (!all.length) return; const now = document.activeElement as HTMLElement; if (!all.includes(now)) return all[0].focus();
    const mid = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(now); let best: HTMLElement | null = null, bd = 1e9; for (const e of all) { if (e === now) continue; const [u, v] = mid(e), a = (u - x) * dx + (v - y) * dy, b = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (a > 4 && a + b * 2 < bd) { bd = a + b * 2; best = e; } } best?.focus();
  }
  /** Presses the chosen button, if there is one. */
  push() { const a = document.activeElement as HTMLElement; if (a?.tagName === 'BUTTON' && this.root.contains(a) && a.offsetParent) { a.click(); return true; } return false; }
  key(k: string) { const where = this.e.paper.classList.contains('in') ? '#paper' : this.root.dataset.mode === 'title' ? '#title' : this.root.dataset.mode === 'night' ? '#night' : ''; const b = where && this.root.querySelector<HTMLElement>(`${where} button[data-key="${k}"]`); if (b) b.click(); return !!b; }
  /** Notes stuck to places on the table. When the place is out of view the note waits at the edge and points. */
  tag(list: Tag[]) {
    const W = innerWidth, H = innerHeight, seen = new Set<string>(); for (const t of list) {
      seen.add(t.id); let e = this.tags.get(t.id); if (!e) { e = document.createElement('div'); this.e.tags.append(e); this.tags.set(t.id, e); } const cls = `tag ${t.kind}`, h = `<b>${esc(t.text)}</b><i></i>`; if (e.dataset.h !== h + (t.color ?? '')) { e.dataset.h = h + (t.color ?? ''); e.innerHTML = h; if (t.color) e.style.setProperty('--c', t.color); }
      const all = this.root.dataset.mode === 'map' || this.root.dataset.mode === 'choose'; let [x, y] = t.at; if (all) { const gone = !t.at[2] || x < .02 || x > .98 || y < .05 || y > .97; e.style.display = gone ? 'none' : ''; const c = y < .14 && t.kind !== 'x' ? cls + ' under' : cls; if (e.className !== c) e.className = c; e.style.transform = `translate(${(x * W).toFixed(1)}px, ${(y * H).toFixed(1)}px)`; continue; } if (!t.at[2]) { x = 1 - x; y = 1.5; } const mx = 118 / W, off = x < mx || x > 1 - mx || y < .2 || y > .9; if (off && t.kind === 'who') { e.style.display = 'none'; continue; } const cx = clamp(x, mx, 1 - mx), cy = clamp(y, .2, this.root.dataset.mode === 'brief' ? cx < .36 ? .62 : .7 : .9); e.style.display = ''; const c = cls + (off ? ' off' : ''); if (e.className !== c) e.className = c; if (off) e.style.setProperty('--r', `${Math.atan2((y - cy) * H, (x - cx) * W)}rad`); e.style.transform = `translate(${(cx * W).toFixed(1)}px, ${(cy * H).toFixed(1)}px)`;
    } for (const [k, e] of this.tags) if (!seen.has(k)) { e.remove(); this.tags.delete(k); }
  }
}
