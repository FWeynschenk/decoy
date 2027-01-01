// All sound is made here, from noise and sums of sines; there are no recordings.
import { clamp, damp, mix, rnd, smooth } from './core/math.ts';
import type { Hit } from './core/car.ts';
import type { Kind } from './core/crew.ts';
import { St, type Frame, type Snap } from './core/job.ts';

/** How every engine differs from the big eight it is made from: pitch, how open it sounds, how much belly, how loud, and how unevenly it runs. */
const MOTOR: Record<Kind, [number, number, number, number, number]> = { coupe: [1.06, 1.08, 1, 1, 0], muscle: [.78, .95, 1.5, 1.1, .05], van: [.9, .74, 1.2, .95, .02], mini: [1.34, 1.2, .55, .82, .02], sedan: [.96, .7, 1.1, .85, 0], police: [1, .92, 1, .95, 0], truck: [.6, .78, 1.7, 1.1, .08], roadster: [1.18, 1.16, .75, .92, .02], wagon: [.84, .85, 1.25, 1, .24] };

export class Sound {
  private car: Kind = 'coupe';
  private c: AudioContext | null = null; private out!: GainNode; private all!: GainNode; private band!: GainNode; private comp!: AudioNode; private loud = 1; private tune = 1; private tape: MediaStreamAudioDestinationNode | null = null; private room!: GainNode; private noise!: AudioBuffer; private eng!: AudioBufferSourceNode; private engLow!: BiquadFilterNode; private engGain!: GainNode; private sub!: OscillatorNode; private subGain!: GainNode; private skid!: GainNode; private squeal!: GainNode; private bands: BiquadFilterNode[] = []; private roll!: GainNode; private rollF!: BiquadFilterNode; private rpm = .2; private gear = 1; private shift = 0; private skidK = 0; /** how hard the engine is working */ private pull = 0; private last = new Map<string, number>(); muted = false; private wail: { o: OscillatorNode; g: GainNode; p: StereoPannerNode }[] = []; private second = 0;
  get ctx() { return this.c; } /** where the music goes in */ get main() { return this.band; } get hall() { return this.room; }
  /** Browsers only allow sound after a key press or a click. */
  wake() {
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; } const c = this.c = new AudioContext(), R = c.sampleRate; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; const all = this.all = c.createGain(); all.gain.value = this.muted ? 0 : .8; all.connect(comp).connect(c.destination); this.comp = comp; this.out = c.createGain(); this.out.gain.value = this.loud; this.out.connect(all); this.band = c.createGain(); this.band.gain.value = this.tune; this.band.connect(all);
    const ir = c.createBuffer(2, R * .7, R); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4.5); } const rev = c.createConvolver(); rev.buffer = ir; this.room = c.createGain(); this.room.gain.value = .22; this.room.connect(rev).connect(this.out);
    this.noise = c.createBuffer(1, R * 2, R); { const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // Engine: one full cycle of an eight-cylinder with its uneven beat, played faster as it revs.
    const n = Math.round(R * .1), buf = c.createBuffer(1, n * 4, R), d = buf.getChannelData(0), beat = [0, .118, .262, .371, .5, .631, .742, .885], loud = [1, .72, .92, .8, .96, .7, 1, .78]; for (let q = 0; q < 4; q++) beat.forEach((b, k) => { const at = Math.floor((q + b) * n), a = loud[k] * (.9 + rnd(q * 8 + k) * .2); for (let i = 0; i < n * .5; i++) { const t = i / R; d[(at + i) % d.length] += a * Math.exp(-t * 60) * (Math.sin(t * 6.283 * 84) + .55 * Math.sin(t * 6.283 * 168 + .6) + .16 * Math.sin(t * 6.283 * 252 + .3)) * smooth(0, 70, i); } });
    let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] / pk * 1.1);
    this.eng = c.createBufferSource(); this.eng.buffer = buf; this.eng.loop = true; this.engLow = c.createBiquadFilter(); this.engLow.type = 'lowpass'; this.engLow.Q.value = .5; this.engGain = c.createGain(); this.engGain.gain.value = 0; const hp = c.createBiquadFilter(), ed = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 48; ed.type = 'lowpass'; ed.frequency.value = 1500; ed.Q.value = .5; this.eng.connect(hp).connect(ed).connect(this.engLow).connect(this.engGain); this.engGain.connect(this.out); this.engGain.connect(this.room); this.eng.start(); this.sub = c.createOscillator(); this.sub.type = 'sine'; this.subGain = c.createGain(); this.subGain.gain.value = 0; this.sub.connect(this.subGain).connect(this.out); this.sub.start();
    // Tyres: a hiss of rubber on paper, and three tones that sing when it really slides.
    const loop = () => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(0, Math.random()); return s; }; this.skid = c.createGain(); this.skid.gain.value = 0; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = .6; loop().connect(bp).connect(this.skid); this.skid.connect(this.out); this.squeal = c.createGain(); this.squeal.gain.value = 0; for (const [fr, g] of [[720, 1], [1090, .7], [1640, .34]]) { const b = c.createBiquadFilter(), v = c.createGain(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = 24; v.gain.value = g * 17; loop().connect(b).connect(v).connect(this.squeal); this.bands.push(b); } this.squeal.connect(this.out); this.squeal.connect(this.room);
    for (let i = 0; i < 3; i++) { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 1.1; g.gain.value = 0; o.connect(f).connect(g).connect(p); p.connect(this.out); p.connect(this.room); o.start(); this.wail.push({ o, g, p }); }
    this.roll = c.createGain(); this.roll.gain.value = 0; this.rollF = c.createBiquadFilter(); this.rollF.type = 'lowpass'; this.rollF.frequency.value = 300; loop().connect(this.rollF).connect(this.roll).connect(this.out);
  }
  mute(m: boolean) { this.muted = m; if (this.c) this.all.gain.setTargetAtTime(m ? 0 : .8, this.c.currentTime, .03); }
  /** How loud, from 0 to 4: everything that happens, and the music. */
  levels(loud: number, tune: number) { this.loud = Math.pow(loud / 4, 1.6); this.tune = Math.pow(tune / 4, 1.6); if (this.c) { this.out.gain.setTargetAtTime(this.loud, this.c.currentTime, .03); this.band.gain.setTargetAtTime(this.tune, this.c.currentTime, .03); } }
  /** What can be heard, for the film that is saved. */
  listen(): MediaStream | null { if (!this.c) return null; if (!this.tape) { this.tape = this.c.createMediaStreamDestination(); this.comp.connect(this.tape); } return this.tape.stream; }
  quiet() { if (!this.c) return; for (const g of [this.engGain, this.subGain, this.skid, this.squeal, this.roll, ...this.wail.map(w => w.g)]) g.gain.setTargetAtTime(0, this.c.currentTime, .1); }
  /** What there is to hear in one frame of a job, from car `i`. `rate` is the speed of time. */
  scene(f: Frame, i: number, rate: number, dt: number, vol: number, kind: Kind, top: number) { this.car = kind;
    const c = this.c, m = f.cars[i]; if (!c || !m) return; const live = m.st === St.go, slow = clamp(Math.abs(rate), .3, 1.3); if (live) this.tick(m, m.bag ? top * .9 : top, dt, slow, vol); else for (const g of [this.engGain, this.subGain, this.skid, this.squeal, this.roll]) g.gain.setTargetAtTime(0, c.currentTime, .08);
    const near = f.cops.filter(p => !p.st && p.on).map(p => ({ p, d: Math.hypot(p.x - m.x, p.y - m.y) })).sort((a, b) => a.d - b.d); this.wail.forEach((w, k) => { const q = near[k], t = c.currentTime; if (!q) { w.g.gain.setTargetAtTime(0, t, .1); return; } const high = (t * 1.9 * slow + k * .37) % 1 < .5; w.o.frequency.setTargetAtTime((high ? 640 : 480) * (1 + k * .03) * slow, t, .015); w.g.gain.setTargetAtTime(vol * .15 * Math.exp(-q.d / 38), t, .06); w.p.pan.setTargetAtTime(clamp((q.p.x - m.x) / 45, -.9, .9), t, .05); });
  }
  private tick(car: Snap, top: number, dt: number, slow: number, vol: number) {
    const c = this.c; if (!c) return; const t = c.currentTime, sp = Math.hypot(car.vx, car.vy), v = Math.abs(-car.vx * Math.sin(car.a) + car.vy * Math.cos(car.a)), u = sp / top, step = [0, .3, .52, .76, 1.2];
    this.shift -= dt; if (u > step[this.gear] && this.gear < 4 && !car.air) { this.gear++; this.shift = .11; } else if (this.gear > 1 && u < step[this.gear - 1] - .09) { this.gear--; this.shift = .07; }
    const lo = step[this.gear - 1] * .62, want = car.air ? 1.12 : clamp((u - lo) / (step[this.gear] - lo), .12, 1.05) + car.sl * clamp(v / 26) * .22; this.rpm = damp(this.rpm, want, this.shift > 0 ? 22 : 9, dt); const gas = this.shift > 0 ? .15 : car.gas, [pitch, open, belly, loud, limp] = MOTOR[this.car], rate = mix(.7, 2.15, this.rpm) * slow * pitch, miss = limp && Math.random() < limp * .22 ? .25 : 1;
    // The gas is down nearly all the time, so a steady engine steps back: it is heard when it pulls away, changes gear or is let go.
    const work = clamp((top * .8 - sp) / (top * .5)) * gas; this.pull = damp(this.pull, work, work > this.pull ? 9 : 1.6, dt);
    this.eng.playbackRate.setTargetAtTime(rate, t, .04); this.engLow.frequency.setTargetAtTime(mix(460, 900, this.rpm) * mix(.8, 1.35, this.pull) * open, t, .05); this.engGain.gain.setTargetAtTime(vol * mix(.17, .28, this.pull) * loud * miss, t, .05); this.sub.frequency.setTargetAtTime(rate * 38, t, .02); this.subGain.gain.setTargetAtTime(.06 * mix(.5, 1, gas) * belly * vol, t, .03);
    const s = car.air ? 0 : Math.max(smooth(3, 15, v), car.brake && sp > 9 ? .55 : 0); this.skidK = damp(this.skidK, s, s > this.skidK ? 26 : 12, dt); this.skid.gain.setTargetAtTime(vol * this.skidK * .2, t, .015); this.squeal.gain.setTargetAtTime(vol * Math.pow(this.skidK, 1.6) * .2, t, .02); const f = mix(.82, 1.16, clamp(sp / 30)) * (1 + Math.sin(t * 31) * .012 + clamp(v / 30) * .08); [720, 1090, 1640].forEach((q, i) => this.bands[i].frequency.setTargetAtTime(q * f, t, .03));
    this.roll.gain.setTargetAtTime(car.air ? .01 : clamp(sp / 30) * .15, t, .05); this.rollF.frequency.setTargetAtTime(160 + sp * 16, t, .05);
  }
  private burst(at: number, dur: number, type: BiquadFilterType, fr: number, q: number, g: number, wet = .5) { const c = this.c!, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = fr; b.Q.value = q; v.gain.setValueAtTime(g, at); v.gain.exponentialRampToValueAtTime(.0008, at + dur); s.connect(b).connect(v); v.connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; v.connect(w).connect(this.room); } s.start(at, Math.random() * 1.5, dur + .02); }
  private tone(at: number, dur: number, f0: number, f1: number, g: number, type: OscillatorType = 'sine') { const c = this.c!, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur); v.gain.setValueAtTime(g, at); v.gain.exponentialRampToValueAtTime(.0008, at + dur); o.connect(v); v.connect(this.out); v.connect(this.room); o.start(at); o.stop(at + dur + .02); }
  /** Every thing on the table sounds like what it is made of. */
  hit(h: Hit, far = 0) {
    const c = this.c; if (!c || this.muted || far > 90) return; const t = c.currentTime, k = h.kind, p = clamp(h.pw, .05, 1.4) * Math.exp(-far / 40), gap = k === 'bean' ? .012 : k === 'click' ? .02 : .035; if (t - (this.last.get(k) ?? -1) < gap) return; this.last.set(k, t); const r = Math.random();
    if (k === 'bean') this.burst(t, .035, 'bandpass', 2600 + r * 1800, 5, .5 * p + .05, .2);
    else if (k === 'sugar') { this.burst(t, .05, 'bandpass', 1900 + r * 900, 3, .6 * p + .06, .4); this.tone(t, .03, 900 + r * 300, 500, .12 * p); }
    else if (k === 'domino' || k === 'click') { const g = k === 'click' ? .2 : .32 * p + .1; this.tone(t, .045, 1500 + r * 500, 1150, g * .6, 'triangle'); this.burst(t, .02, 'highpass', 2600, .7, g, .6); }
    else if (k === 'cork') this.tone(t, .07, 420 + r * 80, 210, .4 * p + .08); else if (k === 'match') this.burst(t, .03, 'bandpass', 1300, 4, .3, .3);
    else if (k === 'cap') { for (const f of [2350, 3710, 5230]) this.tone(t, .22, f * (1 + r * .03), f, .06 * p + .015); }
    else if (k === 'land') { this.tone(t, .16, 95, 45, .7 * p + .15); this.burst(t, .09, 'lowpass', 700, .7, .5 * p + .1); }
    else { this.tone(t, .17, 130, 48, .75 * p); this.burst(t, .12, 'lowpass', 900 + 900 * p, .7, .75 * p);
      if (/^(cup|plate|bottle|sugarbowl)$/.test(k)) { for (const [f, g] of [[1830, 1], [2960, .6], [4420, .35]]) this.tone(t, .9, f, f * .998, .12 * p * g); } else if (/^(tin|bank|till|safe|toolbox|saw|padlock|slider|teeth|spool|paint|stopwatch|radio|drill)$/.test(k)) { for (const [f, g] of [[410, 1], [655, .8], [1130, .6], [1890, .4]]) this.tone(t, .38, f, f * .99, .14 * p * g, 'triangle'); } else if (k === 'ashtray') { for (const f of [1240, 2050]) this.tone(t, .4, f, f * .995, .1 * p); } else this.burst(t + .008, .06, 'bandpass', 420 + r * 120, 2, .7 * p); }
  }
  // ---------- the job ----------
  private go(f: (t: number) => void) { const c = this.c; if (c && !this.muted) f(c.currentTime); }
  /** Metal, glass, and the match that catches. */
  crash(pw: number, far: number) { this.go(t => { const v = Math.exp(-far / 70) * clamp(pw, .5, 1.3); this.tone(t, .4, 120, 32, 1.1 * v); this.burst(t, .3, 'lowpass', 1500, .7, 1.1 * v, .8); this.burst(t + .02, .5, 'bandpass', 3100, 1.2, .45 * v, .8); for (const [f, g] of [[312, 1], [521, .9], [887, .7], [1490, .5], [2310, .35]]) this.tone(t + .01, .7, f, f * .97, .15 * v * g, 'triangle'); for (let i = 0; i < 9; i++) this.tone(t + .06 + i * .045 + Math.random() * .03, .12, 3000 + Math.random() * 3500, 2800, .05 * v); this.strike(t + .16, v); }); }
  private strike(t: number, v: number) { const c = this.c!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = .8; b.frequency.setValueAtTime(5200, t); b.frequency.exponentialRampToValueAtTime(900, t + .7); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.5 * v, t + .09); g.gain.exponentialRampToValueAtTime(.001, t + 1.1); s.connect(b).connect(g); g.connect(this.out); g.connect(this.room); s.start(t, .3, 1.2); }
  /** Head over a striking strip, and it catches. */
  spark() { this.go(t => this.strike(t, .8)); }
  /** One of the four tricks. */
  trick(k: string, far = 0) { const v = Math.exp(-far / 80); this.go(t => {
    if (k === 'ramp') { this.burst(t, .05, 'lowpass', 1800, .8, .6 * v, .5); this.tone(t, .1, 260, 130, .4 * v, 'triangle'); for (let i = 0; i < 5; i++) this.tone(t + .07 + i * .045, .06, 420 - i * 30, 300, .2 * v * (1 - i * .17), 'triangle'); }
    if (k === 'coffee') { this.burst(t, .95, 'bandpass', 900, 1.1, .5 * v, .3); for (let i = 0; i < 12; i++) this.tone(t + i * .075, .06, 260 + rnd(i) * 240, 420 + rnd(i * 3) * 300, .13 * v); }
    if (k === 'throw') { this.burst(t, .5, 'bandpass', 1100, 1.4, .5 * v, .2); this.tone(t, .5, 300, 900, .22 * v, 'triangle'); this.tone(t + .45, .45, 900, 380, .16 * v, 'triangle'); }
    if (k === 'plow') { for (const g of [98, 131, 165]) this.tone(t, .7, g, g, .26 * v, 'sawtooth'); this.burst(t, .6, 'lowpass', 500, .8, .7 * v, .4); }
    if (k === 'bang') { this.burst(t, 1.3, 'highpass', 4200, .8, .3 * v, .2); for (let i = 0; i < 12; i++) this.burst(t + i * .1, .03, 'bandpass', 3000 + rnd(i) * 2500, 2, .25 * v); }
    if (k === 'thin') { this.burst(t, .5, 'bandpass', 2300, 7, .34 * v, .3); this.tone(t, .45, 320, 760, .16 * v, 'triangle'); }
    if (k === 'siren') for (let i = 0; i < 4; i++) { this.tone(t + i * .36, .18, 740, 740, .2 * v, 'square'); this.tone(t + .18 + i * .36, .18, 555, 555, .2 * v, 'square'); } }); }
  /** The firecracker goes off. */
  boom(far: number) { const v = Math.exp(-far / 110); this.go(t => { this.tone(t, .9, 95, 24, 1.5 * v); this.burst(t, .7, 'lowpass', 900, .7, 1.6 * v, .9); this.burst(t, .06, 'highpass', 2500, .7, 1 * v, .5); for (let i = 0; i < 16; i++) this.burst(t + .12 + rnd(i) * .8, .03, 'bandpass', 1500 + rnd(i * 3) * 4000, 2, .3 * v * (1 - i / 20)); }); }
  /** A pin goes into a tyre, and the air comes out. */
  hissing(far: number) { const v = Math.exp(-far / 80); this.go(t => { this.tone(t, .07, 900, 200, .5 * v, 'square'); this.burst(t + .02, .9, 'highpass', 3600, .8, .5 * v, .2); for (let i = 0; i < 6; i++) this.tone(t + .3 + i * .13, .07, 95, 60, .4 * v); }); }
  /** The light has somebody. */
  lit() { this.go(t => { this.tone(t, .12, 988, 988, .2, 'square'); this.tone(t + .14, .22, 1319, 1319, .2, 'square'); }); }
  skidOut(far = 0) { const v = Math.exp(-far / 80); this.go(t => { this.burst(t, .8, 'bandpass', 1300, 5, .5 * v, .3); this.tone(t, .7, 700, 380, .1 * v, 'sawtooth'); }); }
  splash() { this.go(t => { this.burst(t, .7, 'lowpass', 900, .7, .8); this.burst(t + .08, .5, 'bandpass', 2400, .8, .3); for (let i = 0; i < 5; i++) this.tone(t + .15 + i * .07, .07, 300 + i * 70, 620 + i * 90, .12); }); }
  cash() { this.go(t => { for (let i = 0; i < 7; i++) this.burst(t + i * .045, .035, 'highpass', 3400 + i * 200, .7, .2, .2); this.tone(t + .34, .5, 2093, 2093, .13); this.tone(t + .4, .7, 2637, 2637, .13); }); }
  caught() { this.go(t => { this.tone(t, .2, 392, 370, .22, 'square'); this.tone(t + .2, .5, 262, 233, .22, 'square'); }); }
  horn() { this.go(t => { for (const f of [116, 174, 233]) { this.tone(t, 1.5, f, f * .985, .24, 'sawtooth'); } }); }
  /** The switch of the lamp. */
  click() { this.go(t => { this.burst(t, .012, 'highpass', 2200, .7, .6, .6); this.tone(t, .03, 1700, 900, .2, 'triangle'); this.burst(t + .07, .015, 'bandpass', 1500, 2, .5, .5); }); }
  /** A toy car put down on the table. */
  place() { this.go(t => { this.tone(t + .42, .08, 240, 120, .3); this.burst(t + .42, .04, 'lowpass', 1300, .8, .35); this.burst(t + .52, .03, 'lowpass', 1500, .8, .15); }); }
  stamp() { this.go(t => { this.tone(t, .22, 110, 40, 1); this.burst(t, .08, 'lowpass', 1100, .7, .9, .7); }); }
  whirr() { this.go(t => { for (let i = 0; i < 16; i++) this.burst(t + i * .05, .02, 'bandpass', 1400 + i * 110, 3, .16, .2); }); }
  /** Ticks in the last five seconds. */
  watch(t: number, len: number) { const left = len - t, n = Math.ceil(left * 2); if (left < 5 && n !== this.second) { this.second = n; this.go(q => { this.tone(q, .05, n % 2 ? 1500 : 2100, 1300, .2 + (5 - left) * .03, 'triangle'); this.burst(q, .02, 'highpass', 3500, .7, .25, .3); }); } }
}
