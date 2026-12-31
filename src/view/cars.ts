// The toy cars. Every vertex knows which part of the car it is, so lamps and lights can glow by themselves.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mix } from '../core/math.ts';
export const P = { body: 0, glass: 1, tyre: 2, hub: 3, head: 4, tail: 5, chrome: 6, red: 7, blue: 8, panel: 9, dark: 10, roof: 11, stripe: 12, hood: 13 };
import type { Kind } from '../core/crew.ts';
export type { Kind };
type Station = [number, number, number, number];
const spec: Record<Kind, { st: Station[]; cab: [number, number, number, number, number, number]; len: number; belt: number; wheel: [number, number, number]; box?: boolean }> = {
  coupe: { st: [[-2.42, .8, .42, .84], [-2.25, .94, .3, .95], [-1.3, 1.02, .24, .97], [0, .99, .22, .92], [1.3, 1.0, .24, .86], [2.1, .92, .28, .74], [2.42, .78, .36, .6]], cab: [-2.05, .8, -.85, -.02, 1.34, .7], len: 1, belt: .92, wheel: [1.48, -1.42, .42] },
  muscle: { st: [[-2.5, .9, .4, .96], [-2.35, 1.0, .3, 1.04], [-1.2, 1.05, .25, 1.05], [0, 1.02, .24, .98], [1.5, 1.02, .26, .95], [2.4, .98, .32, .88], [2.56, .9, .4, .76]], cab: [-1.6, .65, -1.0, -.02, 1.42, .74], len: 1, belt: .99, wheel: [1.6, -1.5, .45] },
  sedan: { st: [[-2.45, .88, .38, .88], [-2.3, .96, .3, .96], [-1.2, 1.0, .25, .98], [0, 1.0, .24, .96], [1.4, .98, .26, .92], [2.3, .94, .3, .84], [2.46, .86, .38, .7]], cab: [-1.6, 1.0, -1.05, .3, 1.5, .76], len: 1, belt: .95, wheel: [1.5, -1.45, .42] },
  police: { st: [[-2.5, .9, .38, .9], [-2.35, 1.0, .28, .98], [-1.2, 1.03, .24, 1.0], [0, 1.03, .23, .98], [1.5, 1.01, .25, .94], [2.4, .96, .3, .86], [2.55, .88, .38, .72]], cab: [-1.65, 1.0, -1.1, .3, 1.52, .78], len: 1, belt: .97, wheel: [1.55, -1.5, .44] },
  van: { st: [[-2.35, .96, .36, 1.1], [-2.28, 1.04, .3, 1.16], [-1.0, 1.05, .26, 1.16], [.6, 1.05, .26, 1.14], [1.7, 1.02, .28, 1.02], [2.2, .96, .32, .92], [2.32, .88, .4, .74]], cab: [-2.27, 1.72, -2.2, 1.0, 2.12, .9], len: 1, belt: 1.12, wheel: [1.45, -1.4, .43], box: true },
  truck: { st: [[-2.75, .98, .42, 1.02], [-2.66, 1.05, .34, 1.08], [-1.2, 1.06, .3, 1.08], [-.1, 1.05, .3, 1.08], [1.3, 1.0, .32, 1.16], [2.5, .92, .36, 1.12], [2.66, .82, .44, .96]], cab: [-.75, 1.05, -.55, .55, 1.86, .8], len: 1.1, belt: 1.08, wheel: [1.65, -1.7, .5] },
  roadster: { st: [[-2.3, .76, .42, .78], [-2.12, .92, .3, .9], [-1.2, 1.0, .24, .94], [0, .98, .22, .86], [1.4, .96, .24, .82], [2.25, .84, .3, .68], [2.5, .66, .38, .54]], cab: [-1.35, .35, -1.05, -.35, 1.2, .68], len: 1, belt: .87, wheel: [1.52, -1.42, .43] },
  wagon: { st: [[-2.6, .92, .4, .94], [-2.48, 1.0, .3, 1.0], [-1.2, 1.02, .25, .99], [0, 1.02, .24, .97], [1.5, 1.0, .26, .93], [2.4, .95, .3, .85], [2.55, .87, .38, .7]], cab: [-2.42, .95, -2.2, .25, 1.55, .78], len: 1.05, belt: .96, wheel: [1.55, -1.55, .43] },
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
  if (kind === 'truck') { g.push(bx(fx + .26, .55, 0, .16, .62, 2.3, P.chrome), bx(fx + .1, .55, 0, .3, .2, 1.5, P.dark), bx(-1.75, 1.1, 0, 1.75, .06, 1.62, P.dark)); for (const z of [1, -1]) g.push(bx(-1.75, 1.18, z * .93, 1.9, .2, .1, P.body), bx(-.62, 1.75, z * .82, .12, 1.5, .12, P.chrome)); g.push(bx(-2.68, 1.18, 0, .1, .2, 1.86, P.body)); }
  if (kind === 'wagon') { for (const z of [1, -1]) g.push(bx(-.5, .64, z * 1.035, 3.1, .34, .03, P.panel), bx(-1, 1.66, z * .5, 2, .05, .06, P.chrome)); g.push(bx(-1.1, 1.8, -.12, 1.3, .32, .8, P.panel)); }
  if (kind === 'roadster') g.push(bx(-1.75, .98, 0, .7, .1, 1.3, P.dark), bx(-2.28, 1.0, 0, .2, .05, 1.5, P.body));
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

export class CarRig {
  root = new THREE.Group(); tilt = new THREE.Group(); /** Places only: all wheels of all cars are drawn in one go. */ wheels: THREE.Object3D[] = []; kind: Kind; spin = 0;
  constructor(kind: Kind, colors: Record<number, THREE.ColorRepresentation>, mat: THREE.Material, size = 1.42) {
    this.kind = kind; const body = new THREE.Mesh(paint(carBody(kind, .62), colors), mat), w = wheelInfo(kind); this.tilt.add(body);
    for (const [x, z] of [[w[0], 1], [w[0], -1], [w[1], 1], [w[1], -1]]) { const m = new THREE.Object3D(); m.scale.set(w[2], w[2], .42); m.position.set(x, w[2], z * .93); this.wheels.push(m); this.root.add(m); }
    this.root.add(this.tilt); this.root.scale.setScalar(size); body.castShadow = body.receiveShadow = true;
  }
  /** nose: slope of the road under the car; roll and pitch are the body leaning on its springs. */
  set(x: number, y: number, z: number, a: number, nose: number, roll: number, pitch: number, wheel: number, sp: number, squash: number, dt: number) {
    this.root.position.set(x, z, y); this.root.rotation.set(0, -a, nose, 'YXZ'); this.tilt.rotation.set(roll, 0, pitch); this.tilt.position.y = -squash; this.spin -= sp * dt * 1.6; this.wheels.forEach((w, i) => w.rotation.set(0, i < 2 ? -wheel : 0, this.spin, 'YXZ'));
  }
}
