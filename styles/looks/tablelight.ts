// Light for the plan. All small lights (headlights, beacons, fires) are painted into one map of the table, with soft shadows
// from the things on it and from the cars. Every material then reads that map, so twenty lights cost about as much as one.
import * as THREE from 'three';
import { sdPoly, type Solid } from '../map.ts';

const X0 = -44, Y0 = -44, W = 312, H = 208, MAXL = 48, MAXC = 12;
export const AREA = `const vec2 A0 = vec2(${X0}., ${Y0}.), AS = vec2(${W}., ${H}.);`;
/** Everything the materials share. */
export const U = { tL: { value: null as THREE.Texture | null }, tD: { value: null as THREE.Texture | null }, uAmb: { value: 1 }, uAmbC: { value: new THREE.Color(1, 1, 1) } };

export class LightMap {
  rt = new THREE.WebGLRenderTarget(1024, 683, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
  private scene = new THREE.Scene(); private cam = new THREE.Camera(); private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial; private n = 0;
  private a = new Float32Array(MAXL * 4); private b = new Float32Array(MAXL * 4); private c = new Float32Array(MAXL * 3);
  cars = Array.from({ length: MAXC }, () => new THREE.Vector4(1e4, 1e4, 1, 0));
  constructor(solids: Solid[], extra: [number, number, number][]) {
    // distance to the nearest thing that throws a shadow, two samples per metre
    const S = 2, w = W * S, h = H * S, d = new Uint16Array(w * h), half = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = X0 + (i + .5) / S, y = Y0 + (j + .5) / S; let q = 40; for (const s of solids) { if (Math.abs(x - s.c[0]) - s.w * .75 - s.d * .2 > q || Math.abs(y - s.c[1]) - s.d * .75 - s.w * .2 > q) continue; q = Math.min(q, sdPoly(s.poly, x, y) - s.r); } for (const [a, b, r] of extra) q = Math.min(q, Math.hypot(x - a, y - b) - r); d[j * w + i] = half(q); }
    const sdf = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.HalfFloatType); sdf.minFilter = sdf.magFilter = THREE.LinearFilter; sdf.needsUpdate = true;
    U.tL.value = this.rt.textures[0]; U.tD.value = this.rt.textures[1];
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    for (const [k, v, n] of [['iA', this.a, 4], ['iB', this.b, 4], ['iC', this.c, 3]] as [string, Float32Array, number][]) this.geo.setAttribute(k, new THREE.InstancedBufferAttribute(v, n).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: { sdf: { value: sdf }, car: { value: this.cars } },
      vertexShader: `${AREA} in vec4 iA, iB; in vec3 iC; out vec2 vP; flat out vec4 vA, vB; flat out vec3 vC;
        void main(){ vA = iA; vB = iB; vC = iC; vec2 f = iA.zw, s = vec2(-f.y, f.x); float R = iB.x; vec2 q = iB.y < .5 ? vec2(position.x * (R + 4.) - 4., position.y * R * .66) : vec2(position.x * 2. - 1., position.y) * R;
        vP = iA.xy + f * q.x + s * q.y; gl_Position = vec4((vP - A0) / AS * 2. - 1., 0., 1.); }`,
      // iB: reach, kind (0 headlights, 1 beacon, 2 round), own car, angle
      fragmentShader: `${AREA} precision highp float; in vec2 vP; flat in vec4 vA, vB; flat in vec3 vC; layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oD; uniform sampler2D sdf; uniform vec4 car[${MAXC}];
        float sd(vec2 p){ return texture(sdf, (p - A0) / AS).r; }
        float shade(vec2 p, vec2 l, int own){ vec2 d = l - p; float D = length(d); if (D < 1.) return 1.; d /= D; float r = 1.;
          for (int j = 0; j < ${MAXC}; j++) { if (j == own) continue; vec2 c = car[j].xy - p; float t = dot(c, d); if (t < 2.4 || t > D - .5) continue; vec2 n = vec2(-d.y, d.x), f = car[j].zw; float w = abs(dot(n, f)) * 3.3 + abs(dot(n, vec2(-f.y, f.x))) * 1.35, e = .12 + t * .035; r = min(r, smoothstep(w - e, w + e, abs(dot(c, n)))); }
          if (r < .01) return 0.; float t = .5; for (int i = 0; i < 26; i++) { if (t > D - 1.2) break; float h = sd(p + d * t); if (h < .03) return 0.; r = min(r, 13. * h / t); t += clamp(h * .9, .45, 14.); } return smoothstep(0., 1., r); }
        void main(){ vec2 d = vP - vA.xy; float D = length(d), R = vB.x; if (D > R) discard; vec2 n = d / max(D, .01), f = vA.zw; vec3 c = vC; float a = 1. - D / R; a *= a;
          if (vB.y < .5) { float I = 0.; vec2 s = vec2(-f.y, f.x); for (float k = -1.; k < 2.; k += 2.) { vec2 q = d - s * k * 1.05; float u = dot(q, f), v = dot(q, s) - k * u * .035; if (u < 0.) continue; float g = v / (u + .8); I += exp(-g * g * 34.) + .3 * exp(-g * g * 7.) ; } a *= I * smoothstep(0., 4., D) / (1. + D * .03); }
          else if (vB.y < 1.5) { float g = dot(n, vec2(cos(vB.w), sin(vB.w))); a *= 1.6 / (1. + D * .06); c = vec3(1., .05, .02) * (pow(max(0., g), 7.) * 1.7 + .05) + vec3(.05, .2, 1.) * (pow(max(0., -g), 7.) * 2.2 + .06); c *= vC; }
          else a *= 1. / (1. + D * .05);
          if (a < .002) discard; a *= shade(vP, vA.xy + f * (vB.y < .5 ? .2 : 0.), int(vB.z)); c *= a; oC = vec4(c, 1.); oD = vec4(n * dot(c, vec3(.4, .4, .2)), 0., 1.); }` });
    const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; this.scene.add(m);
  }
  begin() { this.n = 0; for (const c of this.cars) c.set(1e4, 1e4, 1, 0); }
  add(kind: 0 | 1 | 2, x: number, y: number, ang: number, reach: number, r: number, g: number, b: number, own = -1, spin = 0) { if (this.n >= MAXL) return; const i = this.n++; this.a.set([x, y, Math.cos(ang), Math.sin(ang)], i * 4); this.b.set([reach, kind, own, spin], i * 4); this.c.set([r, g, b], i * 3); }
  render(r: THREE.WebGLRenderer) { this.geo.instanceCount = this.n; for (const k of ['iA', 'iB', 'iC']) this.geo.attributes[k].needsUpdate = true; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, false, false); if (this.n) r.render(this.scene, this.cam); r.setRenderTarget(null); }
}

/** Makes a standard material read the light map. With `car`, the lamps and lights of the car glow as well. */
export function lit<T extends THREE.MeshPhysicalMaterial>(m: T, car?: { value: THREE.Vector4 }): T {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, car ? { uCar: car } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP, vWN; ${car ? 'attribute float part; varying float vPart;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * objectNormal; ${car ? 'vPart = part;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${AREA} varying vec3 vWP, vWN; uniform sampler2D tL, tD; ${car ? 'varying float vPart; uniform vec4 uCar;' : ''}`).replace('#include <opaque_fragment>', `{
      vec3 n = normalize(vWN); if (!gl_FrontFacing) n = -n; vec2 uvL = (vWP.xz + n.xz * 1.5 - A0) / AS; vec3 Lc = texture2D(tL, uvL).rgb; vec2 Ld = texture2D(tD, uvL).rg; vec2 dir = Ld / (dot(Lc, vec3(.4, .4, .2)) + .001);
      float y = vWP.y, floorK = max(0., n.y) * exp(-max(0., y - 1.8) * .7), wallK = max(0., -dot(dir, n.xz)) * 1.5 + length(n.xz) * .12; wallK *= exp(-max(0., y - 2.4) * .15);
      vec3 view = normalize(cameraPosition - vWP), hv = normalize(view + normalize(vec3(-dir.x, .22, -dir.y))); float gl = 1. - roughnessFactor, sp = pow(max(0., dot(n, hv)), 12. + gl * gl * 160.) * gl * gl * 1.6 * exp(-max(0., y - 3.) * .2); sp = min(sp, .8);
      outgoingLight += Lc * (diffuseColor.rgb * (floorK + wallK) + sp);
      ${car ? `float P = floor(vPart + .5); if (P == 4.) outgoingLight += vec3(1., .86, .62) * uCar.x * 5.; if (P == 5.) outgoingLight += vec3(1., .05, .02) * uCar.y * 2.6; if (P == 7.) outgoingLight += vec3(1., .06, .02) * uCar.z * 7.; if (P == 8.) outgoingLight += vec3(.06, .22, 1.) * uCar.w * 8.;` : ''} }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => car ? 'plan-car' : 'plan'; return m;
}

/** The beams you see hanging in the smoke: two cones per car. */
export class Beams {
  mesh: THREE.InstancedMesh; private col: THREE.InstancedBufferAttribute; private n = 0; private M = new THREE.Matrix4(); private E = new THREE.Euler(); private Q = new THREE.Quaternion(); mat: THREE.ShaderMaterial;
  constructor(max: number) {
    const g = new THREE.CylinderGeometry(4.4, .3, 1, 20, 6, true).translate(0, .5, 0).rotateZ(-Math.PI / 2); g.scale(26, 1, 1); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('ic', this.col);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: `attribute vec3 ic; varying vec3 vC, vN, vW; varying float u; void main(){ vC = ic; u = position.x / 26.; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vC, vN, vW; varying float u; uniform float k; void main(){ float e = abs(dot(normalize(vN), normalize(cameraPosition - vW))); float a = pow(1. - u, 2.4) * pow(e, 1.7) * smoothstep(0., 1.3, vW.y) * k; gl_FragColor = vec4(vC * a, 1.); }` });
    this.mesh = new THREE.InstancedMesh(g, this.mat, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, a: number, r: number, g: number, b: number) { const i = this.n; if (i >= this.mesh.instanceMatrix.count) return; this.n++; this.M.compose(new THREE.Vector3(x, y, z), this.Q.setFromEuler(this.E.set(0, -a, -.035, 'YXZ')), new THREE.Vector3(1, 1, 1)); this.mesh.setMatrixAt(i, this.M); this.col.setXYZ(i, r, g, b); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true; }
}

/** A flame like the one on a match. */
export function flameMat(seed: number) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, k: { value: 1 }, sd: { value: seed } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; uniform float t, k, sd; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vec2(u.x * 2. - 1., u.y); p.x += (n(vec2(p.y * 2.6 - t * 3.4, sd)) - .5) * .8 * p.y; p.x += (n(vec2(p.y * 7. - t * 7., sd + 5.)) - .5) * .3 * p.y; float w = .52 * pow(max(0., p.y + .03), .42) * pow(max(0., 1. - p.y), .8) * 1.5; float d = 1. - abs(p.x) / max(w, .001); float o = smoothstep(0., .5, d), c = smoothstep(.25, .95, d) * smoothstep(1., .25, p.y);
      vec3 col = mix(vec3(.95, .13, .01), vec3(1.5, .62, .08), c); col = mix(col, vec3(1.9, 1.35, .5), c * c * .8); col = mix(vec3(.12, .3, 1.5), col, smoothstep(.02, .2, p.y)); gl_FragColor = vec4(col * o * k, o * .8 * k); }` });
}

/** What comes through the window: strips between the blinds, and in the second one a sign that hangs outside. */
export function blinds(neon: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.filter = 'blur(2px)';
  for (let i = 0; i < 30; i++) { const y = 45 + i * 32, l = g.createLinearGradient(-512, 0, 512, 0); if (neon) { l.addColorStop(0, '#ff2f7d'); l.addColorStop(.42, '#ff2f7d'); l.addColorStop(.58, '#19d3e6'); l.addColorStop(1, '#19d3e6'); g.fillStyle = l; } else g.fillStyle = '#fff'; g.save(); g.translate(512, y); g.rotate((i % 5 === 3 ? .008 : 0) + (i === 17 ? -.022 : 0)); g.fillRect(-460, -9, 920, 18); g.restore(); }
  g.fillStyle = '#000'; g.fillRect(500, 0, 24, 1024); for (const x of [230, 790]) g.fillRect(x, 0, 6, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
