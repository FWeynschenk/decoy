// Everything written over the picture. The clock is a match that burns down in fifteen seconds.
import { CREW, LEN } from './core/job.ts';
import { clamp } from './core/math.ts';
import { CREWC } from './view/stage.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Text with {keys} in it. */
const keyed = (s: string) => esc(s).replace(/\{(.+?)\}/g, '<kbd>$1</kbd>');
export interface Tag { id: string; at: [number, number, boolean]; text: string; kind: 'x' | 'do' | 'go' | 'who'; color?: string }
export interface Button { text: string; key: string; run: () => void }

export class Hud {
  root: HTMLElement; private e: Record<string, HTMLElement> = {}; private chips: HTMLButtonElement[] = []; private tags = new Map<string, HTMLElement>(); private last: Record<string, string> = {}; private callT = 0;
  constructor(root: HTMLElement, pick: (car: number) => void) {
    this.root = root; root.innerHTML = `<div id="bars"><i></i><i></i></div><div id="panes"></div><div id="tags"></div><div id="crew"></div><div id="clock"><div class="stick"><i class="ash"></i><i class="wood"></i><i class="head"></i><i class="flame"><b></b></i></div><span></span></div><div id="call"></div><div id="note"></div><div id="keys"></div><div id="title"><h1 aria-label="Decoy">DECOY</h1><p>One bank. One boat. Fifteen seconds. Five cars.</p><button></button></div><div id="paper"></div><div id="corner"></div>`;
    for (const id of ['bars', 'panes', 'tags', 'crew', 'clock', 'call', 'note', 'keys', 'title', 'paper', 'corner']) this.e[id] = root.querySelector('#' + id)!;
    for (let i = 0; i < CREW; i++) { const b = document.createElement('button'); b.style.setProperty('--c', CREWC[i]); b.innerHTML = `<b>${i + 1}</b><i></i>`; b.onclick = () => { pick(i); b.blur(); }; this.e.crew.append(b); this.chips.push(b); }
  }
  private put(id: string, html: string) { if (this.last[id] === html) return false; this.last[id] = html; this.e[id].innerHTML = html; return true; }
  mode(m: string) { this.root.dataset.mode = m; }
  clock(t: number) { const u = clamp(1 - t / LEN); this.e.clock.style.setProperty('--u', String(u)); this.e.clock.classList.toggle('hot', LEN - t < 5 && t > 0); const s = (LEN - t).toFixed(1); if (this.last.sec !== s) { this.last.sec = s; this.e.clock.querySelector('span')!.textContent = s; } }
  /** `ended[i]` says when a car was stopped, if it was. */
  crew(me: number, ended: (string | null)[]) { this.chips.forEach((b, i) => { b.className = i === me ? 'now' : i < me ? 'done' : 'next'; b.disabled = i > me; b.title = i <= me ? `Drive car ${i + 1} again` : ''; const t = i < me ? ended[i] ?? '' : ''; if (b.dataset.t !== t) { b.dataset.t = t; b.querySelector('i')!.textContent = t; } }); }
  note(s: string, small = '') { const h = s ? `<p>${keyed(s)}</p>${small ? `<small>${keyed(small)}</small>` : ''}` : ''; if (h && this.put('note', h)) { this.e.note.classList.remove('in'); void this.e.note.offsetWidth; } this.e.note.classList.toggle('in', !!s); }
  keys(s: string) { if (s) this.put('keys', keyed(s)); this.e.keys.classList.toggle('in', !!s); }
  corner(s: string) { this.put('corner', keyed(s)); }
  call(s: string, color = '#f4e9cd', secs = 1.5) { const c = this.e.call; c.textContent = s; c.style.setProperty('--c', color); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); this.callT = secs; }
  hush() { this.callT = 0; this.e.call.classList.remove('in'); }
  tick(dt: number) { if (this.callT > 0 && (this.callT -= dt) <= 0) this.e.call.classList.remove('in'); }
  title(btn: string) { const b = this.e.title.querySelector('button')!; b.innerHTML = keyed(btn); }
  panes(n: number) { this.put('panes', n > 1 ? Array.from({ length: n }, (_, i) => `<i style="--c:${CREWC[i]}"><b>${i + 1}</b></i>`).join('') : ''); }
  /** A sheet of paper with a heading, some text and buttons. */
  paper(html: string, buttons: Button[] = [], cls = '') { const p = this.e.paper; if (!html) { p.className = ''; this.last.paper = ''; return; } p.innerHTML = html; const d = document.createElement('div'); d.className = 'btns'; for (const b of buttons) { const o = document.createElement('button'); o.innerHTML = `<kbd>${b.key}</kbd>${esc(b.text)}`; o.onclick = () => { o.blur(); b.run(); }; d.append(o); } p.append(d); p.className = 'in ' + cls; }
  /** Notes stuck to places on the table. When the place is out of view the note waits at the edge and points. */
  tag(list: Tag[]) {
    const W = innerWidth, H = innerHeight, seen = new Set<string>(); for (const t of list) {
      seen.add(t.id); let e = this.tags.get(t.id); if (!e) { e = document.createElement('div'); this.e.tags.append(e); this.tags.set(t.id, e); } const cls = `tag ${t.kind}`, h = `<b>${esc(t.text)}</b><i></i>`; if (e.dataset.h !== h + (t.color ?? '')) { e.dataset.h = h + (t.color ?? ''); e.innerHTML = h; if (t.color) e.style.setProperty('--c', t.color); }
      let [x, y] = t.at; if (!t.at[2]) { x = 1 - x; y = 1.5; } const mx = 90 / W, off = x < mx || x > 1 - mx || y < .15 || y > .9; if (off && t.kind === 'who') { e.style.display = 'none'; continue; } const cx = clamp(x, mx, 1 - mx), cy = clamp(y, .15, .9); e.style.display = ''; const c = cls + (off ? ' off' : ''); if (e.className !== c) e.className = c; if (off) e.style.setProperty('--r', `${Math.atan2((y - cy) * H, (x - cx) * W)}rad`); e.style.transform = `translate(${(cx * W).toFixed(1)}px, ${(cy * H).toFixed(1)}px)`;
    } for (const [k, e] of this.tags) if (!seen.has(k)) { e.remove(); this.tags.delete(k); }
  }
}
