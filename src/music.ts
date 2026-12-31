// Plays the score. A car that is stopped takes its instrument with it; slow motion slows the band down; a rewind plays it backwards.
import { clamp } from './core/math.ts';
import { BANDS, SECS, SONGS } from './score.ts';
import type { Look } from './core/world.ts';
import type { Sound } from './audio.ts';

const wait = () => new Promise(r => setTimeout(r));
export class Music {
  private s: Sound; private raw: Float32Array[] = []; private buf: AudioBuffer[] = []; private back: AudioBuffer | null = null; private end: AudioBuffer | null = null; private R = 32000; private bus: GainNode | null = null; private low!: BiquadFilterNode; private vol: GainNode[] = []; private src: AudioBufferSourceNode[] = []; private want: { at: number; levels: number[]; cut: number; gain: number } | null = null; private enabled = true; ready: Promise<void>; private speed = 1;
  private look: Look = 'map'; private made = new Map<Look, Promise<Float32Array[]>>(); constructor(s: Sound) { this.s = s; this.ready = this.make('map').then(d => { this.raw = d; this.wake(); }); }
  /** Every table has its own song. Until it is written, the old one plays on. */
  async song(look: Look) { if (look === this.look) return; this.look = look; const d = await this.make(look); if (this.look !== look) return; this.raw = d; if (!this.bus) return this.wake(); this.press(); if (this.want) this.begin(this.want.at, this.want.levels, this.want.cut, this.want.gain); }
  /** One instrument at a time, so the page stays smooth. */
  private make(look: Look) { let m = this.made.get(look); if (!m) this.made.set(look, m = (async () => { const o: Float32Array[] = []; const { parts, final } = BANDS[look]; for (const p of [...parts, final]) { await wait(); o.push(p(this.R, SONGS[look]).d); } return o; })()); return m; }
  wake() {
    const c = this.s.ctx; if (!c || this.bus || this.raw.length < 6) return; this.press();
    this.bus = c.createGain(); this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 18000; this.bus.gain.value = 0; this.bus.connect(this.low); this.low.connect(this.s.main); const w = c.createGain(); w.gain.value = .5; this.low.connect(w).connect(this.s.hall); LEVEL.forEach((_, i) => { const g = c.createGain(), p = c.createStereoPanner(); p.pan.value = [0, .08, -.32, .3, -.12][i]; g.gain.value = 0; g.connect(p).connect(this.bus!); this.vol.push(g); }); if (this.want) this.begin(this.want.at, this.want.levels, this.want.cut, this.want.gain);
  }
  /** From samples to something that can be played. */
  private press() { const c = this.s.ctx!; const mk = (d: Float32Array) => { const b = c.createBuffer(1, d.length, this.R); b.getChannelData(0).set(d); return b; }; this.buf = this.raw.slice(0, 5).map(mk); this.end = mk(this.raw[5]); const mixd = new Float32Array(this.raw[0].length); for (let i = 0; i < mixd.length; i++) { const k = mixd.length - 1 - i; mixd[i] = (this.raw[0][k] + this.raw[1][k] + this.raw[2][k]) * .5; } this.back = mk(mixd); }
  private halt() { for (const s of this.src) try { s.stop(); } catch { /* not started */ } this.src = []; }
  private begin(at: number, levels: number[], cut: number, gain: number) {
    this.want = { at, levels, cut, gain }; this.speed = 1; const c = this.s.ctx; if (!c || !this.bus) return; this.halt(); const t = c.currentTime; this.buf.forEach((b, i) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(this.vol[i]); s.start(t, at % SECS); this.src.push(s); this.vol[i].gain.cancelScheduledValues(t); this.vol[i].gain.setValueAtTime(levels[i] * LEVEL[i], t); }); this.low.frequency.cancelScheduledValues(t); this.low.frequency.setTargetAtTime(cut, t, .02); this.bus.gain.cancelScheduledValues(t); this.bus.gain.setTargetAtTime(this.enabled ? gain : 0, t, .02);
  }
  private one(b: AudioBuffer | null, at: number, rate: number, gain: number, stop = 0) { const c = this.s.ctx; if (!c || !this.bus || !b) return; this.halt(); const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(this.bus); s.start(c.currentTime, clamp(at, 0, b.duration - .01)); if (stop) s.stop(c.currentTime + stop); this.src.push(s); this.low.frequency.setTargetAtTime(18000, c.currentTime, .02); this.bus.gain.cancelScheduledValues(c.currentTime); this.bus.gain.setTargetAtTime(this.enabled ? gain : 0, c.currentTime, .01); }
  /** Behind a closed door while the crew talks. The instruments of the cars that have already driven are in the room. */
  plan(k: number) { this.begin(0, [0, 1, 2, 3, 4].map(i => i <= k ? 1 : 0), 520, .5); }
  run() { this.begin(0, [1, 0, 0, 0, 0], 18000, .62); }
  title() { this.begin(0, [1, 1, 1, 1, 1], 1500, .5); }
  film(_beats: number) { this.begin(0, [1, 1, 1, 1, 1], 18000, .85); }
  rewind(from: number) { this.want = null; this.one(this.back, SECS - from, clamp(from / (.45 + from * .06), 1, 5), .45, .45 + from * .06); }
  outro() { this.want = null; this.one(this.end, 0, 1, 1); }
  rate(r: number) { const c = this.s.ctx; if (!c || !this.bus || Math.abs(r - this.speed) < .01) return; this.speed = r; for (const s of this.src) { s.playbackRate.cancelScheduledValues(c.currentTime); s.playbackRate.setTargetAtTime(clamp(r, .25, 1.6), c.currentTime, .06); } }
  /** Who still drives, still plays. */
  private heard = ''; stems(alive: boolean[]) { const c = this.s.ctx, k = alive.join(); if (!c || !this.bus || this.src.length < 5 || (k === this.heard && c.currentTime % .5 > .1)) return; this.heard = k; this.vol.forEach((v, i) => v.gain.setTargetAtTime((alive[i] ? 1 : i === 0 ? .55 : 0) * LEVEL[i], c.currentTime, alive[i] ? .02 : .09)); }
  pause(p: boolean) { const c = this.s.ctx; if (!c || !this.bus) return; this.low.frequency.setTargetAtTime(p ? 320 : 18000, c.currentTime, .08); }
  on(v: boolean) { this.enabled = v; const c = this.s.ctx; if (c && this.bus) this.bus.gain.setTargetAtTime(v ? this.want?.gain ?? .6 : 0, c.currentTime, .05); }
}
/** How loud each instrument stands in the band. */
const LEVEL = [.62, .5, .6, .54, .42];
