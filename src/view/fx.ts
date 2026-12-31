// What the tyres leave behind: crayon on the paper, dust in the air and crumbs of wax.
import * as THREE from 'three';
import { rnd, type Pt } from '../core/math.ts';
import { AREA, U } from './light.ts';

const NOISE = `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }`;

/** Crayon lines, one per wheel. The oldest end rubs out when the paper is full. */
export class Crayon {
  mesh: THREE.Mesh; private N: number; private pos: THREE.BufferAttribute; private info: THREE.BufferAttribute; private at: number[]; private last: { x: number; y: number; on: boolean; d: number }[]; private lines: number; mat: THREE.ShaderMaterial; private head = { value: 0 };
  constructor(lines: number, perLine: number, color: string) {
    this.lines = lines; const N = this.N = perLine, V = lines * N * 2, g = new THREE.BufferGeometry(), ix = new Uint32Array(lines * N * 6); this.pos = new THREE.BufferAttribute(new Float32Array(V * 3), 3); this.info = new THREE.BufferAttribute(new Float32Array(V * 4), 4); this.at = new Array(lines).fill(0); this.last = Array.from({ length: lines }, () => ({ x: 0, y: 0, on: false, d: 0 }));
    for (let l = 0; l < lines; l++) for (let i = 0; i < N; i++) { const a = (l * N + i) * 2, b = (l * N + (i + 1) % N) * 2; ix.set([a, a + 1, b, a + 1, b + 1, b], (l * N + i) * 6); }
    for (const q of [this.pos, this.info]) q.setUsage(THREE.DynamicDrawUsage); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute('position', this.pos); g.setAttribute('info', this.info);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { ...U, col: { value: new THREE.Color(color) }, now: this.head, len: { value: N } },
      vertexShader: 'attribute vec4 info; varying vec4 vI; varying vec3 vW; void main(){ vI = info; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `${AREA} uniform sampler2D tL; uniform float uAmb, now, len; uniform vec3 uAmbC, col; varying vec4 vI; varying vec3 vW; ${NOISE}
        void main(){ float s = vI.y * smoothstep(len, len * .8, now - vI.w); if (s < .02) discard; float g = n(vW.xz * 5.) * .5 + n(vW.xz * 13.) * .5, e = 1. - abs(vI.x + (n(vec2(vI.z * .8, 3.)) - .5) * .5); float a = smoothstep(.16, .5, e * .9 + (g - .5) * .9) * smoothstep(1.02 - s, 1.3 - s, g + e * .3); if (a < .04) discard;
          gl_FragColor = vec4(col * (.62 * uAmb * uAmbC + texture2D(tL, (vW.xz - A0) / AS).rgb * .5), a * .92); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  clear() { (this.info.array as Float32Array).fill(0); this.info.clearUpdateRanges(); this.info.needsUpdate = true; this.at.fill(0); this.head.value = 0; for (const l of this.last) { l.on = false; l.d = 0; } }
  private put(l: number, x: number, y: number, z: number, nx: number, ny: number, w: number, s: number) {
    const n = this.at[l]++, k = (l * this.N + n % this.N) * 2, L = this.last[l]; this.head.value = Math.max(this.head.value, n);
    for (const e of [0, 1]) { const q = (e * 2 - 1) * w; this.pos.setXYZ(k + e, x + nx * q, z + .06 + l * .004, y + ny * q); this.info.setXYZW(k + e, e * 2 - 1, s, L.d, n); }
    // The next slot closes the line here, until something is drawn there.
    const e2 = (l * this.N + (n + 1) % this.N) * 2; for (const e of [0, 1]) { this.pos.setXYZ(e2 + e, x, z, y); this.info.setXYZW(e2 + e, 0, 0, L.d, n + 1); } this.pos.addUpdateRange(e2 * 3, 6); this.info.addUpdateRange(e2 * 4, 8);
    this.pos.addUpdateRange(k * 3, 6); this.info.addUpdateRange(k * 4, 8); this.pos.needsUpdate = this.info.needsUpdate = true;
  }
  /** strength 0 lifts the crayon */
  draw(l: number, x: number, y: number, z: number, w: number, s: number) {
    const L = this.last[l], dx = x - L.x, dy = y - L.y, d = Math.hypot(dx, dy); if (s <= .02) { if (L.on) { this.put(l, L.x, L.y, z, 0, 0, w, 0); L.on = false; } L.x = x; L.y = y; return; }
    if (d < .28) return; const nx = -dy / d, ny = dx / d; if (!L.on || d > 6) { this.put(l, x, y, z, nx, ny, w, 0); L.on = true; } L.d += d; this.put(l, x, y, z, nx, ny, w, s); L.x = x; L.y = y;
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
export type { Pt };
