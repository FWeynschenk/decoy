// What makes one table different from the next: the surface, the river, the sea, and the things that are not boxes.
import * as THREE from 'three';
import { TAU, mix, rnd, smooth } from '../core/math.ts';
import { bank, type Look, type Solid, type Town } from '../core/world.ts';
import { canvasTex, grain, label, type G2 } from './labels.ts';
import type { Scenery } from './scenery.ts';

type Mat = THREE.MeshPhysicalMaterialParameters;
export interface LookOf { /** the table under it all */ under: string; edge: string; paper: Mat; tape: boolean; ink: string; red: string; rings: number[][]; ramp: string; rampEdge: string; /** how much of the car lights a pale table can take */ glare?: number; toys: Look; ground?: (g: G2, W: number, H: number, PX: number) => void; river?: (s: Scenery, t: Town) => void; sea: () => Mat; extra?: (s: Scenery, t: Town) => void }

/** A strip of cloth or liquid along the river, from one line to another. `h`: height for how far across (0 to 1) and along. */
function strip(t: Town, lo: (v: number) => number, hi: (v: number) => number, h: (u: number, v: number) => number, from: number, to: number, scale = 22, nx = 14) {
  const turn = !!t.river.turn, ny = Math.round((to - from) / 1.6), g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, uv = g.attributes.uv, ix = g.index!;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, u = i / nx, v = mix(from, to, j / ny), a = mix(lo(v), hi(v), u); if (turn) p.setXYZ(k, v, h(u, v), a); else p.setXYZ(k, a, h(u, v), v); uv.setXY(k, a / scale, v / scale); }
  if (!turn) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); return g;
}
const wave = (v: number, k: number) => Math.sin(v * .31 + k) * .5 + Math.sin(v * .83 + k * 2.1) * .3 + Math.sin(v * 1.9 + k * 3.7) * .14;
const denim = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#2f4f86'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${i % 2 ? '190,210,245' : '10,20,50'},${.05 + rnd(i) * .1})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(i * 4 - 512, 0); g.lineTo(i * 4, 512); g.stroke(); } grain(g, w, h, 5000, .08); });
const repeat = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

export const LOOKS: Record<Look, LookOf> = {
  map: { under: '#3a2113', edge: '#cdbd98', paper: { roughness: .92 }, tape: true, ink: '35,48,92', red: '184,32,22', rings: [[112, 100, 8], [23, 20, 7]], ramp: 'ruler', rampEdge: '#b98a45', toys: 'map', sea: () => ({ color: '#174a5c', sheenColor: new THREE.Color('#5fb0c0') }) },

  // ---------- white marble, lipstick and red wine ----------
  cafe: {
    under: '#2a120e', edge: '#cfc9bd', paper: { roughness: .3, clearcoat: .55, clearcoatRoughness: .22 }, tape: false, ink: '122,20,56', red: '196,22,40', rings: [[60, 60, 7], [140, 98, 6], [204, 70, 8], [18, 44, 6]], ramp: 'carta', rampEdge: '#cfc3a0', glare: .72, toys: 'cafe',
    ground(g, W, H) {
      g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { const r = 200 + rnd(i) * 800, x = rnd(i * 3) * W, y = rnd(i * 5) * H, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 3 ? 'rgba(112,130,128,.13)' : 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
      // veins: long soft curves that swell and fade, with a few hairs leaving them
      const vein = (x: number, y: number, a: number, w: number, n: number, seed: number) => { let turn = 0; for (let i = 0; i < n; i++) { turn = turn * .93 + (rnd(seed + i * 3) - .5) * .11; const b = a + turn + Math.sin(i * .045 + seed) * .4, u = x + Math.cos(b) * 13, v = y + Math.sin(b) * 13, q = Math.pow(.5 + .5 * Math.sin(i * .07 + seed * 1.7), 1.5) * Math.min(1, (n - i) / 30), k = w * (.25 + q); g.lineWidth = k * 9; g.strokeStyle = `rgba(96,116,114,${.035 + q * .05})`; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); g.lineWidth = k; g.strokeStyle = `rgba(74,92,94,${.1 + q * .3})`; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); x = u; y = v; if (w > 2 && rnd(seed + i * 11) > .985) vein(x, y, b + (rnd(seed + i) > .5 ? .55 : -.55), w * .4, n * .35 | 0, seed + i * 41); } };
      g.lineCap = 'round'; for (let i = 0; i < 9; i++) vein((i / 9 * 1.35 - .35 + rnd(i * 9) * .08) * W, -30, .95 + rnd(i * 4) * .25, 2 + rnd(i * 6) * 5, 330, 900 + i * 57); grain(g, W, H, 9000, .04);
    },
    river(s, t) {
      const r = t.river, L = (y: number) => bank(r, y)[0] - .3 + wave(y, 1) * .8, R = (y: number) => bank(r, y)[1] + .3 + wave(y, 4) * .8, m = () => s.M({ color: '#5a0515', roughness: .14, specularIntensity: .22, side: THREE.DoubleSide });
      s.add(strip(t, L, R, (u, y) => .05 + .32 * smooth(0, .07, Math.min(u, 1 - u)) + .015 * Math.sin(y * .7 + u * 9), -60, 200, 22, 30), m()).castShadow = false;
      s.add(strip(t, y => L(y) - .9 - .4 * wave(y, 7), y => R(y) + .9 + .4 * wave(y, 9), () => .012, -60, 200, 22, 2), s.M({ color: '#b04a58', roughness: .2, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false })).castShadow = false;
      for (let i = 0; i < 46; i++) { const y = rnd(i * 5) * 130, side = i % 2, k = .4 + rnd(i * 3) * rnd(i * 7) * 2.2, x = bank(r, y)[side] + (side ? 1 : -1) * (3 + rnd(i * 11) * 9); s.bulk('drop', m, new THREE.SphereGeometry(k, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1, .22, 1 + rnd(i) * .4), x, .02, y, rnd(i * 13) * 3); }
    },
    sea: () => ({ map: (() => { const t = repeat(canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#efece2'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c6b5c'; g.fillRect(0, 0, w * .3, h); g.fillRect(w * .4, 0, w * .06, h); g.fillRect(w * .56, 0, w * .06, h); for (let i = 0; i < 128; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; g.fillRect(0, i * 2, w, 1); } })); return t; })(), sheenColor: new THREE.Color('#9fd0c2') }),
    extra(s, t) {
      // the glass that started it
      const g = new THREE.Group(), glass = s.M({ color: '#dfeee8', roughness: .03, clearcoat: 1, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }), p = (q: number[][]) => new THREE.LatheGeometry(q.map(e => new THREE.Vector2(e[0], e[1])), 40); const bowl = new THREE.Mesh(p([[.6, 0], [4.6, 2.5], [7.4, 8], [7.6, 13], [6.2, 19], [6, 19.2]]), glass), stem = new THREE.Mesh(p([[7, -17], [6.6, -16.6], [1, -16], [.55, -14], [.55, -2], [.8, 0]]), glass), left = new THREE.Mesh(p([[0, .4], [4.3, 2.6], [6.9, 8]]), s.M({ color: '#4d0412', roughness: .05, clearcoat: 1, side: THREE.DoubleSide })); left.scale.set(1, 1, .8);
      g.add(bowl, stem, left); g.rotation.set(Math.PI / 2 - .03, 0, .12, 'YXZ'); g.position.set((bank(t.river, -22)[0] + bank(t.river, -22)[1]) / 2 - 1, 7, -26); s.scene.add(g);
    },
  },

  // ---------- a blueprint, an open zip and a lot of steel ----------
  bench: {
    under: '#4a3420', edge: '#2f5f9e', paper: { roughness: .85 }, tape: true, ink: '236,244,255', red: '255,196,64', rings: [[110, 84, 8], [196, 60, 6]], ramp: 'steel', rampEdge: '#9aa1a6', toys: 'bench',
    ground(g, W, H, PX) {
      g.fillStyle = '#3f76b8'; g.fillRect(0, 0, W, H); for (let i = 0; i < 30; i++) { const r = 200 + rnd(i) * 800, x = rnd(i * 3) * W, y = rnd(i * 5) * H, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 2 ? 'rgba(20,50,110,.16)' : 'rgba(150,200,240,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
      for (let i = 0, x = 0; x < W; i++, x += PX * 4) { g.fillStyle = `rgba(220,236,255,${i % 5 ? .13 : .3})`; g.fillRect(x, 0, i % 5 ? 2 : 3, H); } for (let i = 0, y = 0; y < H; i++, y += PX * 4) { g.fillStyle = `rgba(220,236,255,${i % 5 ? .13 : .3})`; g.fillRect(0, y, W, i % 5 ? 2 : 3); } grain(g, W, H, 16000, .05);
      for (const v of [.33, .66]) { const c = W * v, q = g.createLinearGradient(c - 26, 0, c + 26, 0); q.addColorStop(0, 'rgba(10,25,60,0)'); q.addColorStop(.5, 'rgba(10,25,60,.3)'); q.addColorStop(.53, 'rgba(220,236,255,.4)'); q.addColorStop(1, 'rgba(220,236,255,0)'); g.fillStyle = q; g.fillRect(c - 26, 0, 52, H); }
      g.strokeStyle = 'rgba(236,244,255,.55)'; g.lineWidth = 4; for (const [x, y, r] of [[104, 20, 9], [30, 118, 8], [168, 80, 7]]) { for (const k of [1, .62]) { g.beginPath(); g.arc((x + 12) * PX, (y + 14) * PX, r * k * PX, 0, 7); g.stroke(); } g.beginPath(); g.moveTo((x + 12 - r * 1.3) * PX, (y + 14) * PX); g.lineTo((x + 12 + r * 1.3) * PX, (y + 14) * PX); g.moveTo((x + 12) * PX, (y + 14 - r * 1.3) * PX); g.lineTo((x + 12) * PX, (y + 14 + r * 1.3) * PX); g.stroke(); }
    },
    river(s, t) {
      const r = t.river, A = (x: number) => bank(r, x)[0], B = (x: number) => bank(r, x)[1], jeans = s.M({ map: repeat(denim()), roughness: .85, sheen: .6, sheenColor: new THREE.Color('#9fb8e8'), side: THREE.DoubleSide });
      s.add(strip(t, x => A(x) - .5, x => B(x) + .5, () => .03, -12, 234, 22, 3), s.M({ color: '#0a0d16', roughness: .9, side: THREE.DoubleSide })).castShadow = false;
      // the two edges of the cloth, with a seam
      for (const e of [0, 1]) { const f = e ? B : A, q = e ? 1 : -1; s.add(strip(t, x => f(x) + (e ? .2 : -7.4), x => f(x) + (e ? 7.4 : -.2), u => { const k = e ? u : 1 - u; return .06 + .16 * smooth(1, .9, k) + .1 * Math.exp(-((k - .5) ** 2) * 90); }, -60, 262, 22, 12), jeans).castShadow = false; for (let x = -10; x < 232; x += 3.4) s.bulk('thread', () => s.M({ color: '#e8a02c', roughness: .7 }), new THREE.BoxGeometry(2, .12, .32), x, .3, f(x) + q * 3.6, -Math.atan2(f(x + 1) - f(x), 1)); }
      for (let x = -11; x < 18; x += 1.5) s.bulk('brass', brass(s), new THREE.BoxGeometry(.95, .34, 4.4), x, .2, 66);
    },
    sea: () => ({ map: repeat(denim()), sheenColor: new THREE.Color('#7f9fe0') }),
  },
};
const brass = (s: Scenery) => () => s.M({ color: '#d9b250', metalness: .85, roughness: .28 });

const lathe = (q: number[][], n = 48) => new THREE.LatheGeometry(q.map(e => new THREE.Vector2(e[0], e[1])), n);
/** Things that are not boxes. Says whether it knew this one. */
export function round3(S: Scenery, s: Solid, id: number): boolean {
  const M = (o: Mat) => S.M(o), at = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], y = 0) => S.add(g, m, s.x, y, s.y, -s.rot), R = s.r;
  switch (s.kind) {
    case 'shackle': return true;
    case 'straw': { const g = new THREE.CylinderGeometry(1, 1, s.w + .5, 14, 1, false), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * s.w / 5); S.bulk('straw', () => S.M({ roughness: .4, clearcoat: .4, map: repeat(canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f7f2e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4241a'; for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(0, h * (k + .1)); g.lineTo(w, h * (k + 1.1)); g.lineTo(w, h * (k + 1.55)); g.lineTo(0, h * (k + .55)); g.fill(); } })) }), g.rotateZ(Math.PI / 2), s.x, 1, s.y, -s.rot); return true; }
    case 'teeth': { const n = Math.round(s.w / 2.3), c = Math.cos(s.rot), k = Math.sin(s.rot); for (let i = 0; i < n; i++) { const u = (i + .5) / n * s.w - s.w / 2; S.bulk('brass', brass(S), new THREE.BoxGeometry(1.25, 1.7, 2.9), s.x + u * c, .95, s.y + u * k, -s.rot); } return true; }
    case 'slider': { const m = brass(S)(); at(new THREE.BoxGeometry(s.w, 1, s.d), m, .7); at(new THREE.BoxGeometry(s.w * .92, 1, s.d * .84), m, 2.9); at(new THREE.BoxGeometry(s.w * .5, 2.2, 3), m, 1.8); const a = S.add(new THREE.TorusGeometry(3.6, .8, 12, 28).rotateX(Math.PI / 2), m, s.x + 9.5, 3.4, s.y); a.scale.set(1.5, 1, 1); return true; }
    case 'plate': { at(lathe([[0, .3], [R * .6, .3], [R * .72, .9], [R * .97, 1.9], [R, 2.2], [R * .96, 2.4], [R * .7, 1.4], [0, 1.1]], 64), M({ color: '#f1eee6', roughness: .14, clearcoat: 1, side: THREE.DoubleSide })); at(lathe([[R * .84, 1.98], [R * .9, 2.22], [R * .89, 2.26], [R * .83, 2.02]], 64), M({ color: '#1c6b5c', roughness: .2, clearcoat: 1, side: THREE.DoubleSide }));
      const crust = M({ color: '#c47a2c', roughness: .42, clearcoat: .5, clearcoatRoughness: .5 }); for (let i = -4; i < 5; i++) { const a = i * .3 - 1.4, k = 1 - Math.abs(i) * .13, q = S.add(new THREE.SphereGeometry(3.4, 20, 14).scale(.62, .8, 1.1), crust, s.x + Math.cos(a) * 7.4, 1.4 + 2.2 * k, s.y + 4 + Math.sin(a) * 7.4, -a - Math.PI / 2); q.scale.set(1, k, k); q.rotation.z = i * .02; } for (let i = 0; i < 26; i++) S.bulk('crumb', () => S.M({ color: '#b9702a', roughness: .8 }), new THREE.BoxGeometry(.5, .2, .4), s.x + (rnd(i) - .5) * 20, 1.5, s.y + (rnd(i * 3) - .5) * 18, i); return true; }
    case 'sugarbowl': { at(lathe([[0, 0], [R * .7, 0], [R * .74, .5], [R * .97, 3], [R, 5.4], [R * .92, 7.6], [R * .86, 7.8], [R * .84, 6], [0, 5.6]]), M({ color: '#c9ccce', metalness: .9, roughness: .16, side: THREE.DoubleSide })); const m = () => S.M({ color: '#fbf8f0', roughness: .85 }); for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * R * .72; S.bulk('sugar', m, new THREE.BoxGeometry(2, 2, 2).rotateX(rnd(i) * .8).rotateZ(rnd(i * 3) * .7), s.x + Math.cos(a) * q, 7.6 - q * .12 + rnd(i * 5), s.y + Math.sin(a) * q, a); } return true; }
    case 'coaster': { const top = M({ roughness: .85, map: canvasTex(512, 512, (g, w, h) => { label.coaster(g, w, h); grain(g, w, h, 3000, .1); }) }), side = M({ color: '#c4ad80', roughness: .95 }); for (let i = 0; i < 3; i++) S.add(new THREE.CylinderGeometry(R, R, .9, 48).rotateY(i * .7 + Math.PI / 2), [side, top, side], s.x + (rnd(id + i) - .5) * .5, .5 + i, s.y + (rnd(id * 3 + i) - .5) * .5); return true; }
    case 'bottle': { const l = s.w, r = s.d / 2, q = [[0, 0], [r * .9, 0], [r, 1.2], [r, l * .56], [r * .9, l * .64], [r * .42, l * .74], [r * .38, l * .96], [r * .46, l * .965], [r * .46, l], [r * .3, l], [0, l]], b = lathe(q, 40).translate(0, -l / 2, 0).rotateZ(-Math.PI / 2); at(b, M({ color: '#123d28', roughness: .06, clearcoat: 1, envMapIntensity: 2, side: THREE.DoubleSide }), r);
      at(new THREE.CylinderGeometry(r * 1.01, r * 1.01, l * .3, 40, 1, true).rotateZ(-Math.PI / 2).rotateX(-.5).translate(-l * .2, 0, 0), M({ roughness: .8, map: (() => { const t = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#efe4c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a1426'; g.fillRect(0, h * .06, w, h * .05); g.fillRect(0, h * .89, w, h * .05); g.font = '900 120px "Anybody Variable"'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [.25, .75]) { g.fillText('NERO', w * x, h * .4); g.font = '54px "Special Elite"'; g.fillText('del Porto', w * x, h * .66); g.font = '900 120px "Anybody Variable"'; } }); return t; })() }), r); return true; }
    case 'paint': { const c = ['#e8641e', '#d6a21c'][id % 2]; at(new THREE.CylinderGeometry(R, R, s.h, 56), M({ color: '#b9bec1', metalness: .8, roughness: .3 }), s.h / 2); at(new THREE.CylinderGeometry(R * 1.01, R * 1.01, s.h * .62, 56, 1, true), M({ roughness: .5, map: canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#f0e8d6'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, h * .55, w, h * .45); for (const x of [.17, .5, .83]) { g.font = '900 84px "Anybody Variable"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1c1712'; g.fillText('SMALTO', w * x, h * .32, w * .28); } }) }), s.h * .48);
      at(lathe([[R * .84, s.h - .6], [R * .86, s.h + .5], [R, s.h + .6], [R * 1.03, s.h], [R, s.h - .8]], 56), M({ color: '#d5d9db', metalness: .9, roughness: .22, side: THREE.DoubleSide })); at(new THREE.CircleGeometry(R * .86, 48).rotateX(-Math.PI / 2), M({ color: c, roughness: .16, specularIntensity: .3 }), s.h + .06); for (let i = 0; i < 4; i++) { const a = 2.2 + i * .22, l = 2 + rnd(id + i) * 6; S.bulk('drip' + c, () => S.M({ color: c, roughness: .1, clearcoat: 1 }), new THREE.CapsuleGeometry(.6, l, 4, 8), s.x + Math.cos(a) * R * 1.02, s.h - l / 2, s.y + Math.sin(a) * R * 1.02); } return true; }
    case 'tape': { const h = s.h, band = M({ color: '#c08a3e', roughness: .22, clearcoat: .8 }), flat = M({ roughness: .5, map: canvasTex(512, 512, g => { g.fillStyle = '#b57f38'; g.fillRect(0, 0, 512, 512); for (let i = 150; i < 258; i += 3) { g.strokeStyle = `rgba(60,34,8,${.06 + rnd(i) * .2})`; g.lineWidth = 1.5; g.beginPath(); g.arc(256, 256, i, 0, 7); g.stroke(); } }) }), core = M({ color: '#d9c7a0', roughness: .9, side: THREE.DoubleSide }); at(new THREE.CylinderGeometry(R, R, h, 72, 1, true), band, h / 2); at(new THREE.RingGeometry(R * .6, R, 72).rotateX(-Math.PI / 2), flat, h); at(new THREE.RingGeometry(R * .53, R * .6, 60).rotateX(-Math.PI / 2), core, h + .12); at(new THREE.CylinderGeometry(R * .6, R * .6, .12, 60, 1, true), core, h + .06); at(new THREE.CylinderGeometry(R * .53, R * .53, h, 60, 1, true), core, h / 2); return true; }
    case 'spool': { const w = M({ color: '#c99c5c', roughness: .7 }), h = s.h; for (const y of [.6, h - .6]) at(new THREE.CylinderGeometry(R, R, 1.2, 48), w, y); const c = () => S.M({ color: '#d8783a', metalness: .85, roughness: .25 }); for (let i = 0; i < 9; i++) S.bulk('copper', c, new THREE.TorusGeometry(R * .8, .44, 8, 44).rotateX(Math.PI / 2), s.x, 1.6 + i * (h - 3.2) / 8, s.y); at(new THREE.CylinderGeometry(1.6, 1.6, h + .1, 20), M({ color: '#2a1a0c' }), h / 2); return true; }
  }
  if (s.kind === 'padlock') { const h = new THREE.TorusGeometry(5, 1.1, 14, 30, Math.PI).rotateX(-Math.PI / 2); S.add(h, S.M({ color: '#c9ced1', metalness: .95, roughness: .15 }), s.x, s.h / 2, s.y - s.d / 2 - .4, -s.rot); }
  return false;
}
