import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ev, Frame, Sim, Snap } from './sim.ts';
import type { Solid, Town, Pt } from './map.ts';
export const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, v: number) => { const k = cl((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const outE = (k: number) => 1 - Math.pow(1 - cl(k), 3), ioE = (k: number) => { k = cl(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a: number, b: number, r: number, dt: number) => a + (b - a) * (1 - Math.exp(-r * dt));

// ---------- what a look gets to draw ----------
export interface Shot { t0: number; t1: number; kind: 'start' | 'drive' | 'crash' | 'win'; car: number; ev?: Ev; n: number }
export interface View {
  phase: 'intro' | 'run' | 'end' | 'rewind' | 'film' | 'still'; pT: number; real: number; t: number; dt: number;
  f: Frame; sim: Sim; town: Town; me: number; demo: boolean; focus: { x: number; y: number; a: number; sp: number; car: number }; shot: Shot | null; shotT: number; msg: string; sub: string; tapes: Snap[][]; /** update only, do not render */ skip: boolean;
}
export interface Look { id: string; name: string; town: Town; /** Kinds of light to choose from, if the look has them. */ moods?: string[]; mood?: number; enter(r: THREE.WebGLRenderer, hud: HTMLElement): void; reset(v: View): void; draw(r: THREE.WebGLRenderer, v: View, w: number, h: number): void; leave(r: THREE.WebGLRenderer): void }

export function sample(frames: Frame[], t: number): Frame {
  const k = cl(t * 60, 0, frames.length - 1), i = Math.floor(k), u = k - i, a = frames[i], b = frames[Math.min(i + 1, frames.length - 1)]; if (u < .001) return a;
  const L = (p: Snap, q: Snap): Snap => ({ ...p, x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), a: p.a + wrap(q.a - p.a) * u, z: mix(p.z, q.z, u), roll: mix(p.roll, q.roll, u), pitch: mix(p.pitch, q.pitch, u), steer: mix(p.steer, q.steer, u), slip: mix(p.slip, q.slip, u), sp: mix(p.sp, q.sp, u), st: u > .5 ? q.st : p.st });
  return { t: mix(a.t, b.t, u), cars: a.cars.map((c, n) => L(c, b.cars[n])), cops: a.cops.map((c, n) => L(c, b.cops[n])), bag: { x: mix(a.bag.x, b.bag.x, u), y: mix(a.bag.y, b.bag.y, u), on: a.bag.on } };
}
/** Picks the shots of the final film from what really happened. */
export function cutFilm(sim: Sim): Shot[] {
  const end = sim.t, beats = sim.evs.filter(e => (e.type === 'crash' && e.car >= 0) || (e.type === 'caught')).filter((e, i, a) => i === 0 || e.t - a[i - 1].t > .5), out: Shot[] = [];
  let t = 0; const add = (t1: number, kind: Shot['kind'], car: number, ev?: Ev) => { if (t1 - t < .15) return; out.push({ t0: t, t1, kind, car, ev, n: out.length }); t = t1; };
  add(Math.min(1.7, (beats[0]?.t ?? end) - .9), 'start', 0);
  const fill = (to: number) => { let alt = 0; while (to - t > 3.2) { add(t + 2, 'drive', alt++ % 2 ? sim.cars.length - 1 : 0); } if (to > t) add(to, 'drive', alt % 2 ? sim.cars.length - 1 : 0); };
  for (const b of beats) { if (b.t > end - 1.6) break; fill(b.t - .85); add(Math.min(b.t + .75, end - 1.2), 'crash', b.car, b); }
  fill(end - 1.5); add(end, 'win', 0); return out;
}
export const filmRate = (shots: Shot[], t: number) => { for (const s of shots) if (s.ev && t > s.ev.t - .1 && t < s.ev.t + .5) return .24; return .92; };

/** Finds a direction for a low film camera that keeps the car in sight for the whole shot. Prefers looking at the front quarter. */
export function filmAz(v: View, s: Shot, dist: number, el0: number, want = .6): number {
  let best = -1e9, out = 0; const side = s.n % 2 ? 1 : -1; const fr = [0, .25, .5, .75, 1].map(u => sample(v.sim.frames, mix(s.t0, s.t1, u)).cars[s.car]), mid = fr[2];
  for (let i = 0; i < 24; i++) { const az = i / 24 * Math.PI * 2, dx = Math.sin(az), dz = Math.cos(az); let sc = 0; for (const c of fr) { let ok = 1; for (let u = .12; u <= 1.01; u += .08) { const x = c.x + dx * Math.cos(el0) * dist * u, z = c.y + dz * Math.cos(el0) * dist * u, y = 1.4 + Math.sin(el0) * dist * u; if (v.town.solids.some(b => y < b.h + 1 && Math.abs(x - b.c[0]) < b.w * .55 && Math.abs(z - b.c[1]) < b.d * .58)) { ok = 0; break; } } sc += ok; }
    const rel = wrap(Math.atan2(dz, dx) - mid.a), q = sc * 2 - Math.abs(Math.abs(rel) - want) * 1.1 + (Math.sign(rel) === side ? .35 : 0); if (q > best) { best = q; out = az; } } return out;
}
// ---------- cars ----------
export const P = { body: 0, glass: 1, tyre: 2, hub: 3, head: 4, tail: 5, chrome: 6, red: 7, blue: 8, panel: 9, dark: 10, roof: 11, stripe: 12, hood: 13 };
export type Kind = 'coupe' | 'sedan' | 'van' | 'mini' | 'muscle' | 'police';
export const CREWKIND: Kind[] = ['coupe', 'muscle', 'van', 'mini', 'sedan'];
type Station = [number, number, number, number];
const spec: Record<Kind, { st: Station[]; cab: [number, number, number, number, number, number]; len: number; belt: number; wheel: [number, number, number]; box?: boolean }> = {
  coupe: { st: [[-2.42, .8, .42, .84], [-2.25, .94, .3, .95], [-1.3, 1.02, .24, .97], [0, .99, .22, .92], [1.3, 1.0, .24, .86], [2.1, .92, .28, .74], [2.42, .78, .36, .6]], cab: [-2.05, .8, -.85, -.02, 1.34, .7], len: 1, belt: .92, wheel: [1.48, -1.42, .42] },
  muscle: { st: [[-2.5, .9, .4, .96], [-2.35, 1.0, .3, 1.04], [-1.2, 1.05, .25, 1.05], [0, 1.02, .24, .98], [1.5, 1.02, .26, .95], [2.4, .98, .32, .88], [2.56, .9, .4, .76]], cab: [-1.6, .65, -1.0, -.02, 1.42, .74], len: 1, belt: .99, wheel: [1.6, -1.5, .45] },
  sedan: { st: [[-2.45, .88, .38, .88], [-2.3, .96, .3, .96], [-1.2, 1.0, .25, .98], [0, 1.0, .24, .96], [1.4, .98, .26, .92], [2.3, .94, .3, .84], [2.46, .86, .38, .7]], cab: [-1.6, 1.0, -1.05, .3, 1.5, .76], len: 1, belt: .95, wheel: [1.5, -1.45, .42] },
  police: { st: [[-2.5, .9, .38, .9], [-2.35, 1.0, .28, .98], [-1.2, 1.03, .24, 1.0], [0, 1.03, .23, .98], [1.5, 1.01, .25, .94], [2.4, .96, .3, .86], [2.55, .88, .38, .72]], cab: [-1.65, 1.0, -1.1, .3, 1.52, .78], len: 1, belt: .97, wheel: [1.55, -1.5, .44] },
  van: { st: [[-2.35, .96, .36, 1.1], [-2.28, 1.04, .3, 1.16], [-1.0, 1.05, .26, 1.16], [.6, 1.05, .26, 1.14], [1.7, 1.02, .28, 1.02], [2.2, .96, .32, .92], [2.32, .88, .4, .74]], cab: [-2.27, 1.72, -2.2, 1.0, 2.12, .9], len: 1, belt: 1.12, wheel: [1.45, -1.4, .43], box: true },
  mini: { st: [[-1.85, .82, .38, .92], [-1.75, .92, .3, .98], [-.9, .96, .24, .98], [.5, .95, .24, .94], [1.4, .92, .26, .84], [1.82, .84, .34, .66]], cab: [-1.72, .8, -1.4, .15, 1.5, .74], len: .9, belt: .93, wheel: [1.2, -1.2, .4] },
};
const part = (g: THREE.BufferGeometry, p: number) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(p), 1)); return g; };
const bx = (x: number, y: number, z: number, w: number, h: number, d: number, p: number) => part(new THREE.BoxGeometry(w, h, d).translate(x, y, z), p);
function quads(list: number[][][], p: number) { const v: number[] = []; for (const q of list) for (const k of q.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) v.push(...q[k]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return part(g, p); }
function loft(st: Station[], p: number, roofP = p) {
  const ring = ([x, w, a, b]: Station) => { const h = b - a; return [[x, a, w * .9], [x, a + h * .28, w], [x, a + h * .72, w], [x, b, w * .84], [x, b + .02, 0], [x, b, -w * .84], [x, a + h * .72, -w], [x, a + h * .28, -w], [x, a, -w * .9]]; };
  const R = st.map(ring), q: number[][][] = [], top: number[][][] = [];
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < 8; j++) (j === 3 || j === 4 ? top : q).push([R[i][j], R[i + 1][j], R[i + 1][j + 1], R[i][j + 1]]);
  for (const [r, f] of [[R[0], 1], [R[R.length - 1], 0]] as [number[][], number][]) for (let j = 1; j < 8; j++) q.push(f ? [r[0], r[j], r[j + 1]] : [r[0], r[j + 1], r[j]]);
  return [quads(q, p), quads(top, roofP)];
}
const geoCache = new Map<string, THREE.BufferGeometry>();
/** One car body. x is forward, y up. Every vertex knows which part of the car it is, and each look paints the parts its own way. */
export function carBody(kind: Kind, crease = .5): THREE.BufferGeometry {
  const key = kind + crease; const hit = geoCache.get(key); if (hit) return hit;
  const s = spec[kind], g: THREE.BufferGeometry[] = [], [b0, b1, r0, r1, ry, rw] = s.cab, by = s.belt, bw = s.st[2][1] * .86;
  g.push(...loft(s.st, P.body, P.hood));
  const B = [[b0, by, bw], [b1, by, bw], [b1, by, -bw], [b0, by, -bw]], R = [[r0, ry, rw], [r1, ry, rw], [r1, ry, -rw], [r0, ry, -rw]];
  g.push(quads([[B[1], B[2], R[2], R[1]]], P.glass), quads([[B[3], B[0], R[0], R[3]]], s.box ? P.body : P.glass));
  const side = (z: number) => { const i = z > 0 ? 0 : 3, j = z > 0 ? 1 : 2; return z > 0 ? [B[i], B[j], R[j], R[i]] : [B[j], B[i], R[i], R[j]]; };
  g.push(quads([side(1), side(-1)], s.box ? P.body : P.glass));
  if (s.box) for (const z of [1, -1]) { const L = (k: number, u: number) => [mix(b0, b1, k) * (1 - u) + mix(r0, r1, k) * u, mix(by, ry, u), (mix(bw, rw, u) + .015) * z]; const q = [L(.7, .12), L(.97, .12), L(.97, .85), L(.7, .85)]; g.push(quads([z > 0 ? q : q.reverse()], P.glass)); }
  g.push(quads([[R[0], R[1], R[2], R[3]]], P.roof)); g.push(bx((r0 + r1) / 2, ry + .015, 0, r1 - r0 + .06, .05, rw * 2 + .05, P.roof));
  const strut = (a: number[], b: number[], w = .075) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); const m = new THREE.BoxGeometry(w, l, w); m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); m.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return part(m, P.roof); };
  for (let i = 0; i < 4; i++) g.push(strut(B[i], R[i], i === 0 || i === 3 ? .11 : .07)); if (!s.box && kind !== 'coupe') for (const z of [1, -1]) { const x = mix(b0, b1, .46), k = mix(r0, r1, .46); g.push(strut([x, by, bw * z], [k, ry, rw * z])); }
  const f = s.st[s.st.length - 1], r = s.st[0], fx = f[0], rx = r[0];
  for (const z of [1, -1]) { g.push(bx(fx - .02, (f[2] + f[3]) / 2 + .06, z * f[1] * .7, .1, .19, .3, P.head), bx(rx + .02, (r[2] + r[3]) / 2 + .1, z * r[1] * .68, .1, .16, .42, P.tail)); for (const wx of [s.wheel[0], s.wheel[1]]) { const a = new THREE.CylinderGeometry(s.wheel[2] + .1, s.wheel[2] + .1, .04, 14).rotateX(Math.PI / 2).translate(wx, .46, z * 1.0); g.push(part(a, P.dark)); } }
  g.push(bx(fx + .05, f[2] + .08, 0, .14, .13, f[1] * 2.1, P.chrome), bx(rx - .05, r[2] + .1, 0, .14, .13, r[1] * 2.1, P.chrome), bx(fx - .02, (f[2] + f[3]) / 2 + .06, 0, .09, .16, f[1] * .95, P.dark), bx(0, .24, 0, 4 * s.len, .1, 1.7, P.dark));
  if (kind === 'muscle') g.push(bx(1.15, 1.02, 0, .8, .14, .62, P.dark)); if (kind === 'coupe') g.push(bx(-2.3, 1.02, 0, .22, .05, 1.7, P.body));
  if (kind === 'police') { g.push(bx(-.4, 1.6, 0, .34, .08, 1.36, P.dark), bx(-.4, 1.7, .38, .32, .2, .56, P.red), bx(-.4, 1.7, -.38, .32, .2, .56, P.blue)); for (const z of [1, -1]) g.push(bx(-.25, .62, z * 1.035, 1.85, .5, .03, P.panel)); }
  let m = mergeGeometries(g.map(q => { q.deleteAttribute('normal'); q.computeVertexNormals(); return q; }))!; m = toCreasedNormals(m, crease); geoCache.set(key, m); return m;
}
export const wheelInfo = (k: Kind) => spec[k].wheel, roofInfo = (k: Kind) => ({ x: (spec[k].cab[2] + spec[k].cab[3]) / 2, y: spec[k].cab[4] + .05, w: spec[k].cab[3] - spec[k].cab[2], d: spec[k].cab[5] * 2 });
export const wheelGeo = (() => { let g: THREE.BufferGeometry | null = null; return () => g ??= mergeGeometries([part(new THREE.CylinderGeometry(1, 1, .72, 18).rotateX(Math.PI / 2), P.tyre), part(new THREE.CylinderGeometry(.6, .6, .78, 12).rotateX(Math.PI / 2), P.hub), bx(0, 0, 0, .95, .2, .82, P.dark)])!; })();
export function paint(g: THREE.BufferGeometry, colors: Record<number, THREE.ColorRepresentation>, fallback: THREE.ColorRepresentation = '#f0f') {
  const o = g.clone(), p = g.attributes.part, c = new Float32Array(p.count * 3), t: Record<number, THREE.Color> = {}; const get = (k: number) => t[k] ??= new THREE.Color(colors[k] ?? fallback);
  for (let i = 0; i < p.count; i++) get(p.getX(i)).toArray(c, i * 3); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); return o;
}
/** A car with turning wheels that can roll over. */
export class CarRig {
  root = new THREE.Group(); tilt = new THREE.Group(); body: THREE.Mesh; wheels: THREE.Mesh[] = []; kind: Kind; spin = 0; size: number;
  constructor(kind: Kind, colors: Record<number, THREE.ColorRepresentation>, mat: THREE.Material, size = 1.2, crease = .5) {
    this.kind = kind; this.size = size; this.body = new THREE.Mesh(paint(carBody(kind, crease), colors), mat); const w = wheelInfo(kind), wg = paint(wheelGeo(), colors);
    this.tilt.add(this.body); for (const [x, z] of [[w[0], 1], [w[0], -1], [w[1], 1], [w[1], -1]]) { const m = new THREE.Mesh(wg, mat); m.scale.set(w[2], w[2], .42); m.position.set(x, w[2], z * .93); this.wheels.push(m); this.tilt.add(m); }
    this.root.add(this.tilt); this.root.scale.setScalar(size); for (const m of [this.body, ...this.wheels]) { m.castShadow = true; m.receiveShadow = true; }
  }
  set(s: Snap, dt: number, ground = 0) {
    this.root.position.set(s.x, ground + s.z, s.y); this.root.rotation.y = -s.a; const up = Math.abs(Math.sin(s.roll / 2)); this.tilt.position.y = up * 1.45; this.tilt.rotation.set(s.roll, 0, s.pitch * 1.4); this.tilt.children[0].position.y = 0;
    this.spin -= s.sp * dt * 1.6; this.wheels.forEach((w, i) => { w.rotation.set(0, i < 2 ? -s.steer * .5 : 0, this.spin, 'YXZ'); });
  }
  dispose() { this.body.geometry.dispose(); }
}
// ---------- the path of a car, drawn on the ground ----------
export class Ribbon {
  geo = new THREE.BufferGeometry(); n = 0; max: number; pos: Float32Array; nor: Float32Array; info: Float32Array; dist = 0; lx = 0; ly = 0; mesh: THREE.Mesh;
  constructor(mat: THREE.Material, max = 1000) {
    this.max = max; this.pos = new Float32Array(max * 6); this.nor = new Float32Array(max * 4); this.info = new Float32Array(max * 8);
    const idx = new Uint32Array((max - 1) * 6); for (let i = 0; i < max - 1; i++) idx.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1)); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('nor', new THREE.BufferAttribute(this.nor, 2)); this.geo.setAttribute('info', new THREE.BufferAttribute(this.info, 4));
    this.geo.setDrawRange(0, 0); this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false;
  }
  clear() { this.n = 0; this.dist = 0; this.geo.setDrawRange(0, 0); }
  /** info = side (-1..1), time, distance, slip */
  push(x: number, y: number, a: number, t: number, slip: number) {
    if (this.n >= this.max) return; const d = this.n ? Math.hypot(x - this.lx, y - this.ly) : 0; if (this.n && d < .02) return; const h = this.n && d > .05 ? Math.atan2(y - this.ly, x - this.lx) : a;
    this.dist += d; this.lx = x; this.ly = y; const k = this.n++; for (const s of [0, 1]) { this.pos.set([x, 0, y], k * 6 + s * 3); this.nor.set([-Math.sin(h), Math.cos(h)], k * 4 + s * 2); this.info.set([s * 2 - 1, t, this.dist, slip], k * 8 + s * 4); }
    this.geo.setDrawRange(0, Math.max(0, (this.n - 1) * 6));
  }
  flush() { for (const k of ['position', 'nor', 'info']) this.geo.attributes[k].needsUpdate = true; }
}
/** Keeps one ribbon per car in step with a run that is still being driven. */
export class Trails {
  r: Ribbon[]; done = 0;
  constructor(n: number, mat: (i: number) => THREE.Material, parent: THREE.Object3D) { this.r = Array.from({ length: n }, (_, i) => { const r = new Ribbon(mat(i)); parent.add(r.mesh); return r; }); }
  reset() { this.done = 0; this.r.forEach(r => r.clear()); }
  sync(frames: Frame[], list: (f: Frame) => Snap[]) {
    if (this.done >= frames.length) return; for (; this.done < frames.length; this.done++) { const f = frames[this.done]; list(f).forEach((c, i) => { if (this.r[i] && c.st !== 3) this.r[i].push(c.x, c.y, c.a, f.t, Math.abs(c.slip)); }); } this.r.forEach(r => r.flush());
  }
}
export const RIB_VERT = `attribute vec2 nor; attribute vec4 info; varying vec4 vI; varying vec3 vW; uniform float uW, uY, uFan;
void main(){ vI = info; float w = uW * (1.0 + uFan * min(info.w, 14.0)); vec3 p = vec3(position.x + nor.x * info.x * w, uY, position.z + nor.y * info.x * w); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;

// ---------- town shapes ----------
export function outline(s: { poly: Pt[]; r: number }, grow = 0, seg = 7): Pt[] {
  const r = s.r + grow, p = s.poly, n = p.length, out: Pt[] = []; let area = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const q = area < 0 ? p.slice().reverse() : p;
  if (n === 3 && s.r > 2 && Math.abs(area) < .01) { for (let i = 0; i < 40; i++) out.push([p[0][0] + Math.cos(i / 40 * Math.PI * 2) * r, p[0][1] + Math.sin(i / 40 * Math.PI * 2) * r]); return out; }
  for (let i = 0; i < n; i++) { const a = q[(i + n - 1) % n], b = q[i], c = q[(i + 1) % n]; const h0 = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2, h1 = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.PI / 2, d = wrap(h1 - h0); const k = r > .05 && d > 0 ? seg : 1; if (d <= 0) { const m = h0 + d / 2; out.push([b[0] + Math.cos(m) * r, b[1] + Math.sin(m) * r]); continue; } for (let j = 0; j <= k; j++) out.push([b[0] + Math.cos(h0 + d * j / k) * r, b[1] + Math.sin(h0 + d * j / k) * r]); }
  return out;
}
export function flat(p: Pt[], y = 0): THREE.BufferGeometry { const tri = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []), v: number[] = [], c = p; for (const t of tri) { let [a, b, d] = t; const ar = (c[b][0] - c[a][0]) * (c[d][1] - c[a][1]) - (c[d][0] - c[a][0]) * (c[b][1] - c[a][1]); if (ar > 0) [b, d] = [d, b]; for (const k of [a, b, d]) v.push(c[k][0], y, c[k][1]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; }
export function wall(p: Pt[], y0: number, y1: number, closed = true): THREE.BufferGeometry { const v: number[] = [], uv: number[] = [], n = p.length; let L = 0; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) continue; v.push(a[0], y0, a[1], b[0], y1, b[1], b[0], y0, b[1], a[0], y0, a[1], a[0], y1, a[1], b[0], y1, b[1]); uv.push(L, y0, L + l, y1, L + l, y0, L, y0, L, y1, L + l, y1); L += l; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }
export function tint(g: THREE.BufferGeometry, c: THREE.ColorRepresentation) { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const merge = (g: THREE.BufferGeometry[]) => mergeGeometries(g)!;
export function hull(p: Pt[]): Pt[] { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h: Pt[] = []; for (const s of [p, p.slice().reverse()]) { const m = h.length; for (const q of s) { while (h.length >= m + 2 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); } return h; }
export const el = (tag: string, cls: string, parent: HTMLElement, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; parent.appendChild(e); return e; };
export const isEdge = (s: Solid) => s.kind === 'edge';
export function canvasTex(w: number, h: number, f: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
