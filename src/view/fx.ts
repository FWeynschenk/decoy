// What a chase leaves behind: crayon on the paper, dust, crumbs of wax, sparks, and wrecks that burn like a struck match.
import * as THREE from 'three';
import { TAU, clamp, rnd, smooth } from '../core/math.ts';
import { AREA, U } from './light.ts';

const NOISE = `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }`;

/** Lines on the paper that know when they were drawn, so a rewind rubs them out again and a plan can show them before they happen. */
export class Tracks {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; private cap: number; private lines: number; private pos: THREE.BufferAttribute; private info: THREE.BufferAttribute; private at: number[]; private last: { x: number; y: number; d: number; on: boolean }[];
  constructor(lines: number, cap: number, color: string, dash = false) {
    this.lines = lines; this.cap = cap; const V = lines * cap * 2, g = new THREE.BufferGeometry(), ix = new Uint32Array(lines * (cap - 1) * 6); let n = 0; for (let l = 0; l < lines; l++) for (let i = 0; i < cap - 1; i++) { const a = (l * cap + i) * 2, b = a + 2; ix.set([a, a + 1, b, a + 1, b + 1, b], n); n += 6; }
    this.pos = new THREE.BufferAttribute(new Float32Array(V * 3), 3).setUsage(THREE.DynamicDrawUsage); this.info = new THREE.BufferAttribute(new Float32Array(V * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute('position', this.pos); g.setAttribute('info', this.info); this.at = new Array(lines).fill(0); this.last = Array.from({ length: lines }, () => ({ x: 0, y: 0, d: 0, on: false }));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { ...U, col: { value: new THREE.Color(color) }, from: { value: -1 }, to: { value: 0 }, k: { value: 1 } }, vertexShader: 'attribute vec4 info; varying vec4 vI; varying vec3 vW; void main(){ vI = info; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      // info: side, strength, distance, time
      fragmentShader: `${AREA} uniform sampler2D tL; uniform float uAmb, from, to, k; uniform vec3 uAmbC, col; varying vec4 vI; varying vec3 vW; ${NOISE}
        void main(){ if (vI.w > to || vI.w < from || vI.y < .02) discard; ${dash ? 'if (fract(vI.z / 3.6) > .52) discard;' : ''} float g = n(vW.xz * 5.) * .5 + n(vW.xz * 13.) * .5, e = 1. - abs(vI.x + (n(vec2(vI.z * .8, 3.)) - .5) * .5); float a = smoothstep(.16, .5, e * .9 + (g - .5) * .9) * smoothstep(1.02 - vI.y, 1.3 - vI.y, g + e * .3) * k; if (a < .04) discard;
          gl_FragColor = vec4(col * (.62 * uAmb * uAmbC + texture2D(tL, (vW.xz - A0) / AS).rgb * .5), a * .92); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  clear() { (this.info.array as Float32Array).fill(0); this.info.clearUpdateRanges(); this.info.needsUpdate = true; this.at.fill(0); for (const l of this.last) { l.on = false; l.d = 0; } }
  private put(l: number, t: number, x: number, y: number, z: number, nx: number, ny: number, w: number, s: number, d: number) { const i = this.at[l]; if (i >= this.cap) return; this.at[l]++; const k = (l * this.cap + i) * 2; for (const e of [0, 1]) { const q = (e * 2 - 1) * w; this.pos.setXYZ(k + e, x + nx * q, z + .06 + l * .004, y + ny * q); this.info.setXYZW(k + e, e * 2 - 1, s, d, t); } this.pos.addUpdateRange(k * 3, 6); this.info.addUpdateRange(k * 4, 8); this.pos.needsUpdate = this.info.needsUpdate = true; }
  /** strength 0 lifts the crayon */
  draw(l: number, t: number, x: number, y: number, z: number, w: number, s: number) {
    const L = this.last[l], dx = x - L.x, dy = y - L.y, d = Math.hypot(dx, dy); if (s <= .02) { if (L.on) { this.put(l, t, L.x, L.y, z, 0, 0, w, 0, L.d); L.on = false; } L.x = x; L.y = y; return; }
    if (d < .28) return; const nx = -dy / d, ny = dx / d; if (!L.on || d > 6) { this.put(l, t, x, y, z, nx, ny, w, 0, L.d); this.put(l, t, x, y, z, nx, ny, w, s, L.d); L.on = true; L.x = x; L.y = y; return; } L.d += d; this.put(l, t, x, y, z, nx, ny, w, s, L.d); L.x = x; L.y = y;
  }
}

/** Dust from the paper, lit by whatever shines on it. */
export class Dust {
  mesh: THREE.InstancedMesh; private p: Float32Array; private a: THREE.InstancedBufferAttribute; private n = 0; private N: number;
  constructor(N = 150) {
    this.N = N; this.p = new Float32Array(N * 8); const g = new THREE.PlaneGeometry(1, 1); this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('q', this.a);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U }, vertexShader: `attribute vec4 q; varying vec2 u; varying vec3 vW; varying vec2 vQ; void main(){ u = uv * 2. - 1.; vQ = q.xy; vec3 c = instanceMatrix[3].xyz; vW = c; vec4 m = viewMatrix * vec4(c, 1.); m.xy += position.xy * q.x; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `${AREA} uniform sampler2D tL; uniform float uAmb; uniform vec3 uAmbC; varying vec2 u; varying vec3 vW; varying vec2 vQ; ${NOISE} void main(){ float r = length(u); float k = n(u * 2.2 + vW.xz * .3) * .6 + n(u * 5. + vW.zx) * .4; float a = smoothstep(1., .1, r + (k - .5) * .9) * vQ.y; if (a < .01) discard; vec3 l = vec3(.86, .8, .7) * (.42 * uAmb * uAmbC + texture2D(tL, (vW.xz - A0) / AS).rgb * .55); gl_FragColor = vec4(l, a); }` }), N);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; for (let i = 0; i < N; i++) this.p[i * 8 + 6] = 9;
  }
  puff(x: number, y: number, z: number, vx: number, vy: number, size: number) { const i = this.n++ % this.N, r = rnd(this.n * 1.7); this.p.set([x, z + .3, y, vx + (r - .5) * 4, 1.4 + r * 2, vy + (rnd(this.n * 2.3) - .5) * 4, 0, size * (.8 + r * .5)], i * 8); }
  private m = new THREE.Matrix4();
  tick(dt: number) { const p = this.p; for (let i = 0; i < this.N; i++) { const k = i * 8, life = .95; p[k + 6] += dt; const u = p[k + 6] / life; if (u >= 1) { this.a.setXY(i, 0, 0); continue; } const d = Math.exp(-2.6 * dt); p[k + 3] *= d; p[k + 5] *= d; p[k] += p[k + 3] * dt; p[k + 1] += p[k + 4] * dt; p[k + 2] += p[k + 5] * dt; this.m.makeTranslation(p[k], p[k + 1], p[k + 2]); this.mesh.setMatrixAt(i, this.m); this.a.setXY(i, p[k + 7] * (1 + u * 2.4), .34 * (1 - u) * Math.min(1, u * 9)); } this.a.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true; }
}

/** Crumbs of wax thrown up by a slide, and splinters from a knock. */
export class Crumbs {
  mesh: THREE.InstancedMesh; private s: { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; t: number; k: number }[] = []; private n = 0; private N: number;
  constructor(mat: THREE.Material, N = 170) { this.N = N; this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .6, .7), mat, N); this.mesh.frustumCulled = false; this.mesh.castShadow = false; for (let i = 0; i < N; i++) { this.s.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, t: 99, k: 0 }); this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.mesh.setColorAt(i, new THREE.Color('#fff')); } }
  private c = new THREE.Color(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler();
  spit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: string) { const i = this.n++ % this.N, r = rnd(this.n * 3.1); Object.assign(this.s[i], { x, y, z: z + .2, vx: vx + (r - .5) * 9, vy: vy + (rnd(this.n * 5.7) - .5) * 9, vz: vz * (.5 + r), r: r * 6, t: 0, k: size * (.6 + r * .8) }); this.mesh.setColorAt(i, this.c.set(color)); this.mesh.instanceColor!.needsUpdate = true; }
  tick(dt: number, ground: (x: number, y: number) => number) { this.s.forEach((p, i) => { if (p.t > 6) return; p.t += dt; p.vz -= 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = ground(p.x, p.y) + .1; if (p.z < g) { p.z = g; p.vz *= -.35; p.vx *= .55; p.vy *= .55; } p.r += Math.hypot(p.vx, p.vy) * dt * .8; const k = p.k * Math.min(1, (6 - p.t) * 2); this.m.compose(new THREE.Vector3(p.x, p.z, p.y), this.q.setFromEuler(this.e.set(p.r, p.r * .7, p.r * 1.3)), new THREE.Vector3(k, k, k)); this.mesh.setMatrixAt(i, this.m); }); this.mesh.instanceMatrix.needsUpdate = true; }
}

const FLAME = `varying vec2 u; uniform float t, sd; ${NOISE}
  void main(){ vec2 p = vec2(u.x * 2. - 1., u.y); p.x += (n(vec2(p.y * 2.6 - t * 3.4, sd)) - .5) * .8 * p.y; p.x += (n(vec2(p.y * 7. - t * 7., sd + 5.)) - .5) * .3 * p.y; float w = .52 * pow(max(0., p.y + .03), .42) * pow(max(0., 1. - p.y), .8) * 1.5; float d = 1. - abs(p.x) / max(w, .001); float o = smoothstep(0., .5, d), c = smoothstep(.25, .95, d) * smoothstep(1., .25, p.y);
    vec3 col = mix(vec3(.95, .13, .01), vec3(1.5, .62, .08), c); col = mix(col, vec3(1.9, 1.35, .5), c * c * .8); col = mix(vec3(.12, .3, 1.5), col, smoothstep(.02, .2, p.y)); gl_FragColor = vec4(col * o, o * .8); }`;
const STAR = `${AREA} uniform sampler2D tL; uniform float uAmb, age, sd; uniform vec3 col; varying vec2 u, w; ${NOISE}
  void main(){ float r = length(u), a = atan(u.y, u.x), k = a / 6.2832 * 15., c = floor(k), jit = h(vec2(c, sd)), show = smoothstep(jit * .35, jit * .35 + .12, age); float l = .3 + .1 * jit, e = .6 + .38 * h(vec2(c, sd + 9.)); float d = abs(fract(k) - .5 + (n(vec2(r * 9., c)) - .5) * .18) * r * 6.28 / 15.; float g = n(u * 60.) * .55 + n(u * 130.) * .45; float v = smoothstep(.05, .012, d) * step(l, r) * step(r, mix(l, e, show)); v *= smoothstep(.25, .6, g + .22); if (v < .05) discard; gl_FragColor = vec4(col * (uAmb + texture2D(tL, (w - A0) / AS).rgb * .4), v * .92); }`;
/** Crashes: a scribbled star on the map, a burst of sparks and a flame that keeps burning. All of it follows the clock of the run. */
export class Fires {
  group = new THREE.Group(); private N = 8; private S = 34; private stars: THREE.Mesh[] = []; flames: THREE.Mesh[] = []; private sparks: THREE.InstancedMesh; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private X = new THREE.Vector3(1, 0, 0);
  constructor() {
    for (let i = 0; i < this.N; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { ...U, col: { value: new THREE.Color() }, age: { value: 0 }, sd: { value: i } }, vertexShader: 'varying vec2 u, w; void main(){ u = uv * 2. - 1.; w = (modelMatrix * vec4(position, 1.)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: STAR })); s.renderOrder = 3; this.stars.push(s);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(7, 8.5).translate(0, 4.05, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, sd: { value: i * 7.3 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FLAME })); f.renderOrder = 14; this.flames.push(f); this.group.add(s, f);
    }
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .09, .09), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.6, 1.4) }), this.N * this.S); this.sparks.frustumCulled = false; this.group.add(this.sparks);
  }
  /** Places everything for time `t` and reports each fire with its brightness. */
  set(list: { t: number; x: number; y: number; z: number; fx: number; fy: number; fz: number; color: string; small: boolean }[], t: number, real: number, cam: THREE.Quaternion, light: (x: number, y: number, k: number, i: number) => void) {
    for (let i = 0; i < this.N; i++) {
      const e = list[i], age = e ? t - e.t : -1, s = this.stars[i], f = this.flames[i]; s.visible = f.visible = age > 0;
      if (age > 0) { const u = (s.material as THREE.ShaderMaterial).uniforms; u.age.value = age; u.col.value.set(e.color); s.position.set(e.x, e.z + .13, e.y); s.scale.setScalar(e.small ? .6 : 1); const fl = .82 + .18 * Math.sin(real * 23 + i * 4) * Math.sin(real * 13.7 + i), low = Math.exp(-Math.max(0, age - 1.2) * .35); light(e.fx, e.fy, (Math.exp(-age * 7) * 1.25 + .32 * smooth(0, .3, age) * (.45 + .55 * low)) * fl, i); f.position.set(e.fx, e.fz + 1, e.fy); f.quaternion.copy(cam); f.scale.setScalar((1 - Math.pow(1 - clamp(age / .3), 3)) * (.62 + .38 * low + Math.exp(-age * 3) * .35)); const w = (f.material as THREE.ShaderMaterial).uniforms; w.t.value = real; }
      for (let j = 0; j < this.S; j++) { const n = i * this.S + j, life = .35 + rnd(n) * .5; if (age < 0 || age > life) this.m.makeScale(0, 0, 0); else { const th = rnd(n * 3) * TAU, sp = 10 + rnd(n * 5) * 30, up = 5 + rnd(n * 7) * 20; this.v.set(Math.cos(th) * sp, up - 38 * age, Math.sin(th) * sp); const l = this.v.length(); this.q.setFromUnitVectors(this.X, this.v.normalize()); this.m.compose(new THREE.Vector3(e.x + Math.cos(th) * sp * age, Math.max(.1, e.z + 1.6 + up * age - 19 * age * age), e.y + Math.sin(th) * sp * age), this.q, new THREE.Vector3(l * .045 * (1 - age / life) + .1, 1, 1)); } this.sparks.setMatrixAt(n, this.m); }
    } this.sparks.instanceMatrix.needsUpdate = true;
  }
}
