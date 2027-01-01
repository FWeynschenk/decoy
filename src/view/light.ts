// Light for the plan. All small lights (headlights, beacons, fires) are painted into one map of the table, with soft shadows
// from the things on it and from the cars. Every material then reads that map, so twenty lights cost about as much as one.
import * as THREE from 'three';
import { distTo, type Solid } from '../core/world.ts';

const X0 = -44, Y0 = -44, W = 300, H = 220, MAXL = 48, MAXC = 28;
export const AREA = `const vec2 A0 = vec2(${X0}., ${Y0}.), AS = vec2(${W}., ${H}.);`;
/** Everything the materials share. */
export const U = { /** The car that must stay in sight, and how wide a hole to open in front of it. */ uSee: { value: new THREE.Vector4(0, 0, 0, 0) }, tL: { value: null as THREE.Texture | null }, tD: { value: null as THREE.Texture | null }, /** how far every place is from the nearest wall */ tS: { value: null as THREE.Texture | null }, uAmb: { value: 1 }, uAmbC: { value: new THREE.Color(1, 1, 1) } };

export class LightMap {
  rt = new THREE.WebGLRenderTarget(1024, 751, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
  private scene = new THREE.Scene(); private cam = new THREE.Camera(); private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial; private n = 0;
  private a = new Float32Array(MAXL * 4); private b = new Float32Array(MAXL * 4); private c = new Float32Array(MAXL * 3);
  /** Moving things that throw a shadow: place and direction, and half their length and width. */ cars = Array.from({ length: MAXC }, () => new THREE.Vector4(1e4, 1e4, 1, 0)); sizes = Array.from({ length: MAXC }, () => new THREE.Vector2()); private nc = { value: 0 };
  constructor(solids: Solid[]) {
    // distance to the nearest thing that throws a shadow, two samples per metre
    const S = 2, w = W * S, h = H * S, d = new Uint16Array(w * h), half = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = X0 + (i + .5) / S, y = Y0 + (j + .5) / S; let q = 40; for (const s of solids) q = Math.min(q, distTo(s, x, y)); d[j * w + i] = half(q); }
    const sdf = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.HalfFloatType); sdf.minFilter = sdf.magFilter = THREE.LinearFilter; sdf.needsUpdate = true;
    U.tS.value = sdf; U.tL.value = this.rt.textures[0]; U.tD.value = this.rt.textures[1];
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    for (const [k, v, n] of [['iA', this.a, 4], ['iB', this.b, 4], ['iC', this.c, 3]] as [string, Float32Array, number][]) this.geo.setAttribute(k, new THREE.InstancedBufferAttribute(v, n).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: { sdf: { value: sdf }, car: { value: this.cars }, size: { value: this.sizes }, nCar: this.nc },
      vertexShader: `${AREA} in vec4 iA, iB; in vec3 iC; out vec2 vP; flat out vec4 vA, vB; flat out vec3 vC;
        void main(){ vA = iA; vB = iB; vC = iC; vec2 f = iA.zw, s = vec2(-f.y, f.x); float R = iB.x; vec2 q = iB.y < .5 ? vec2(position.x * (R + 4.) - 4., position.y * R * .66) : vec2(position.x * 2. - 1., position.y) * R;
        vP = iA.xy + f * q.x + s * q.y; gl_Position = vec4((vP - A0) / AS * 2. - 1., 0., 1.); }`,
      // iB: reach, kind (0 headlights, 1 beacon, 2 round, 3 from straight above, 4 round but high up, so nothing throws a shadow), own car, angle
      fragmentShader: `${AREA} precision highp float; in vec2 vP; flat in vec4 vA, vB; flat in vec3 vC; layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oD; uniform sampler2D sdf; uniform vec4 car[${MAXC}]; uniform vec2 size[${MAXC}]; uniform int nCar;
        float sd(vec2 p){ return texture(sdf, (p - A0) / AS).r; }
        float shade(vec2 p, vec2 l, int own){ vec2 d = l - p; float D = length(d); if (D < 1.) return 1.; d /= D; float r = 1.;
          for (int j = 0; j < ${MAXC}; j++) { if (j >= nCar) break; if (j == own) continue; vec2 c = car[j].xy - p; float t = dot(c, d); if (t < size[j].y * 1.7 || t > D - .5) continue; vec2 n = vec2(-d.y, d.x), f = car[j].zw; float w = abs(dot(n, f)) * size[j].x + abs(dot(n, vec2(-f.y, f.x))) * size[j].y, e = .12 + t * .035; r = min(r, smoothstep(w - e, w + e, abs(dot(c, n)))); }
          if (r < .01) return 0.;
          // Light runs on a little way under the thing it meets and fades there. Cut off at the edge, it would end in the squares of this map.
          float in0 = max(0., -sd(p)), t = .5 + in0 * 1.5; r *= 1. - smoothstep(0., 1.5, in0); if (r < .01) return 0.;
          for (int i = 0; i < 30; i++) { if (t > D - 1.2) break; float h = sd(p + d * t); if (h < -.3) return 0.; r = min(r, (h + .3) / max(t * .077, .6)); t += clamp(h * .9, .45, 14.); } return smoothstep(0., 1., r); }
        void main(){ vec2 d = vP - vA.xy; float D = length(d), R = vB.x; if (D > R) discard; vec2 n = d / max(D, .01), f = vA.zw; vec3 c = vC; float a = 1. - D / R; a *= a;
          if (vB.y < .5) { float I = 0.; vec2 s = vec2(-f.y, f.x); for (float k = -1.; k < 2.; k += 2.) { vec2 q = d - s * k * 1.05; float u = dot(q, f), v = dot(q, s) - k * u * .035; if (u < 0.) continue; float g = v / (u + .8); I += exp(-g * g * 34.) + .3 * exp(-g * g * 7.) ; } a *= I * smoothstep(0., 4., D) / (1. + D * .03); }
          else if (vB.y < 1.5) { float g = dot(n, vec2(cos(vB.w), sin(vB.w))); a *= 1.6 / (1. + D * .06); c = vec3(1., .05, .02) * (pow(max(0., g), 7.) * 1.7 + .05) + vec3(.05, .2, 1.) * (pow(max(0., -g), 7.) * 2.2 + .06); c *= vC; }
          else if (vB.y < 2.5) a *= 1. / (1. + D * .05);
          else if (vB.y > 3.5) a *= 1. / (1. + D * .04); else a = smoothstep(R, R * .8, D) * (.62 + .38 * smoothstep(R * .5, R * .9, D));
          if (a < .002) discard; if (vB.y < 2.5) a *= shade(vP, vA.xy + f * (vB.y < .5 ? .2 : 0.), int(vB.z)); c *= a; oC = vec4(c, 1.); oD = vec4(n * dot(c, vec3(.4, .4, .2)), 0., 1.); }` });
    const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; this.scene.add(m);
  }
  dispose() { this.rt.dispose(); this.mat.uniforms.sdf.value.dispose(); this.mat.dispose(); this.geo.dispose(); }
  begin() { this.n = this.nc.value = 0; }
  block(x: number, y: number, a: number, hl: number, hw: number) { const i = this.nc.value; if (i >= MAXC) return; this.nc.value++; this.cars[i].set(x, y, Math.cos(a), Math.sin(a)); this.sizes[i].set(hl, hw); }
  add(kind: 0 | 1 | 2 | 3 | 4, x: number, y: number, ang: number, reach: number, r: number, g: number, b: number, own = -1, spin = 0) { if (this.n >= MAXL) return; const i = this.n++; this.a.set([x, y, Math.cos(ang), Math.sin(ang)], i * 4); this.b.set([reach, kind, own, spin], i * 4); this.c.set([r, g, b], i * 3); }
  render(r: THREE.WebGLRenderer) { this.geo.instanceCount = this.n; for (const k of ['iA', 'iB', 'iC']) this.geo.attributes[k].needsUpdate = true; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, false, false); if (this.n) r.render(this.scene, this.cam); r.setRenderTarget(null); }
}

/** Makes a standard material read the light map. With `car`, the lamps and lights of the car glow as well. */
/** `whole`: part of the car itself, so it never opens up to show the car, but it has no lamps. */
export function lit<T extends THREE.MeshPhysicalMaterial>(m: T, glow?: { value: THREE.Vector4 }, whole = false): T {
  const car = whole ? undefined : glow;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, car ? { uCar: car } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP, vWN; ${car ? 'attribute float part; varying float vPart;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\nvec4 lp = vec4(transformed, 1.); vec3 ln = objectNormal;\n#ifdef USE_INSTANCING\nlp = instanceMatrix * lp; ln = mat3(instanceMatrix) * ln;\n#endif\nvWP = (modelMatrix * lp).xyz; vWN = mat3(modelMatrix) * ln; ${car ? 'vPart = part;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${AREA} varying vec3 vWP, vWN; uniform sampler2D tL, tD; uniform vec4 uSee; ${car ? 'varying float vPart; uniform vec4 uCar;' : ''}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      ${glow ? '' : 'if (uSee.w > 0. && vWP.y > 1.7) { vec3 sa = uSee.xyz - cameraPosition; float sL = length(sa); sa /= sL; vec3 sb = vWP - cameraPosition; float st = dot(sb, sa); if (st < sL - 2.5) { float sr = length(sb - sa * st) / uSee.w, sn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (sr < .72 + .34 * sn) discard; } }'}`).replace('#include <opaque_fragment>', `{
      vec3 n = normalize(vWN); if (!gl_FrontFacing) n = -n; vec2 uvL = (vWP.xz + n.xz * 1.5 - A0) / AS; vec3 Lc = texture2D(tL, uvL).rgb; vec2 Ld = texture2D(tD, uvL).rg; vec2 dir = Ld / (dot(Lc, vec3(.4, .4, .2)) + .001);
      float y = vWP.y, floorK = max(0., n.y) * exp(-max(0., y - 1.8) * .7), wallK = max(0., -dot(dir, n.xz)) * 1.5 + length(n.xz) * .12; wallK *= exp(-max(0., y - 2.4) * .15);
      vec3 view = normalize(cameraPosition - vWP), hv = normalize(view + normalize(vec3(-dir.x, .22, -dir.y))); float gl = 1. - roughnessFactor, sp = pow(max(0., dot(n, hv)), 12. + gl * gl * 160.) * gl * gl * 1.6 * exp(-max(0., y - 3.) * .2); sp = min(sp, .8);
      outgoingLight += Lc * (diffuseColor.rgb * (floorK + wallK) + sp);
      ${car ? `float P = floor(vPart + .5); if (P == 4.) outgoingLight += vec3(1., .86, .62) * uCar.x * 5.; if (P == 5.) outgoingLight += vec3(1., .05, .02) * uCar.y * 2.6; if (P == 7.) outgoingLight += vec3(1., .06, .02) * uCar.z * 7.; if (P == 8.) outgoingLight += vec3(.06, .22, 1.) * uCar.w * 8.;` : ''} }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => car ? 'plan-car' : whole ? 'plan-whole' : 'plan'; return m;
}

/** The beams you see hanging in the smoke: two cones per car. */
export class Beams {
  mesh: THREE.InstancedMesh; private col: THREE.InstancedBufferAttribute; private n = 0; private M = new THREE.Matrix4(); private E = new THREE.Euler(); private Q = new THREE.Quaternion(); mat: THREE.ShaderMaterial;
  constructor(max: number) {
    const g = new THREE.CylinderGeometry(4.4, .3, 1, 20, 6, true).translate(0, .5, 0).rotateZ(-Math.PI / 2); g.scale(26, 1, 1); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('ic', this.col);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, tS: U.tS }, vertexShader: `attribute vec3 ic; varying vec3 vC, vN, vW; varying float u; void main(){ vC = ic; u = position.x / 26.; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${AREA} varying vec3 vC, vN, vW; varying float u; uniform float k; uniform sampler2D tS; void main(){ float e = abs(dot(normalize(vN), normalize(cameraPosition - vW))); float a = pow(1. - u, 2.4) * pow(e, 1.7) * smoothstep(0., 1.3, vW.y) * /* fades into a wall, so that it leaves no line there */ smoothstep(-.2, 2.6, texture2D(tS, (vW.xz - A0) / AS).r) * k; gl_FragColor = vec4(vC * a, 1.); }` });
    this.mesh = new THREE.InstancedMesh(g, this.mat, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, a: number, r: number, g: number, b: number) { const i = this.n; if (i >= this.mesh.instanceMatrix.count) return; this.n++; this.M.compose(new THREE.Vector3(x, y, z), this.Q.setFromEuler(this.E.set(0, -a, -.035, 'YXZ')), new THREE.Vector3(1, 1, 1)); this.mesh.setMatrixAt(i, this.M); this.col.setXYZ(i, r, g, b); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true; }
}

/** What comes through the window: strips between the blinds, and in the second one a sign that hangs outside. */
export function blinds(neon: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.filter = 'blur(2px)';
  for (let i = 0; i < 30; i++) { const y = 45 + i * 32, l = g.createLinearGradient(-512, 0, 512, 0); if (neon) { l.addColorStop(0, '#ff2f7d'); l.addColorStop(.42, '#ff2f7d'); l.addColorStop(.58, '#19d3e6'); l.addColorStop(1, '#19d3e6'); g.fillStyle = l; } else g.fillStyle = '#fff'; g.save(); g.translate(512, y); g.rotate((i % 5 === 3 ? .008 : 0) + (i === 17 ? -.022 : 0)); g.fillRect(-460, -9, 920, 18); g.restore(); }
  g.fillStyle = '#000'; g.fillRect(500, 0, 24, 1024); for (const x of [230, 790]) g.fillRect(x, 0, 6, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
