import * as THREE from 'three';
/** Renders a scene to a texture with depth, then runs full screen passes over it. */
export class Post {
  rt: THREE.WebGLRenderTarget; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); scene = new THREE.Scene(); quad: THREE.Mesh; w = 0; h = 0; extra: { rt: THREE.WebGLRenderTarget; k: number }[] = [];
  constructor(samples = 4, type: THREE.TextureDataType = THREE.HalfFloatType) { this.rt = new THREE.WebGLRenderTarget(4, 4, { samples, type, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  add(k = 1, type: THREE.TextureDataType = THREE.HalfFloatType) { const rt = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }); this.extra.push({ rt, k }); if (this.w) rt.setSize(Math.ceil(this.w * k), Math.ceil(this.h * k)); return rt; }
  size(r: THREE.WebGLRenderer) { const v = r.getDrawingBufferSize(new THREE.Vector2()); if (v.x === this.w && v.y === this.h) return; this.w = v.x; this.h = v.y; this.rt.setSize(v.x, v.y); for (const e of this.extra) e.rt.setSize(Math.ceil(v.x * e.k), Math.ceil(v.y * e.k)); }
  dispose() { this.rt.depthTexture?.dispose(); this.rt.dispose(); for (const e of this.extra) e.rt.dispose(); this.quad.geometry.dispose(); }
  pass(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; r.setRenderTarget(to); r.render(this.scene, this.cam); r.setRenderTarget(null); }
}
export const FSQ = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export const DOF = `varying vec2 vU; uniform sampler2D tC, tD, tB1, tB2; uniform float bloom; uniform vec2 px; uniform float focus[5], near, far, amt, maxR, time, bright; uniform vec3 lift; uniform int panes;
float foc;
float dep(vec2 u){ float z = texture2D(tD, u).r * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
float coc(float d){ return clamp(amt * abs(d - foc) / d, 0., 1.) * maxR; }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.2))) * 43758.5); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){ foc = focus[clamp(int(vU.x * float(panes)), 0, 4)]; float d0 = dep(vU), c0 = coc(d0); vec3 s = texture2D(tC, vU).rgb; float w = 1.; float an = h(gl_FragCoord.xy) * 6.28;
  for (int i = 1; i < 40; i++) { float f = sqrt(float(i) / 40.); float a = float(i) * 2.39996 + an * .25; float R = maxR * f; vec2 u = vU + vec2(cos(a), sin(a)) * R * px; float d = dep(u), c = coc(d); if (d > d0) c = min(c, c0 * 1.6); float k = smoothstep(R - 1.2, R + 1.2, c); vec3 q = min(texture2D(tC, u).rgb, vec3(6.)); k *= 1. + dot(q, vec3(.3)) * .6; s += q * k; w += k; }
  vec3 c = s / w + (texture2D(tB1, vU).rgb * .32 + texture2D(tB2, vU).rgb * .38) * bloom; vec2 q = vU - .5; c *= mix(1., .28, smoothstep(.32, .95, length(q * vec2(1.25, 1.1)))); c = aces(c * bright); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .25); c += lift * (1. - c); c += (h(gl_FragCoord.xy + fract(time) * 91.) - .5) * .035; gl_FragColor = vec4(c, 1.); }`;
