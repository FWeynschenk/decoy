// Shapes and helpers that the looks of the tables share.
import * as THREE from 'three';
import { mix } from '../core/math.ts';
import { type Look, type Town } from '../core/world.ts';
import type { G2 } from './labels.ts';
import type { Scenery } from './scenery.ts';

export type Mat = THREE.MeshPhysicalMaterialParameters;
export interface LookOf { /** the table under it all */ under: string; edge: string; paper: Mat; tape: boolean; ink: string; red: string; rings: number[][]; ramp: string; rampEdge: string; /** how much of the car lights a pale table can take */ glare?: number; /** cloth colour under the handwriting, where the pattern would hide it */ halo?: string; toys: Look; ground?: (g: G2, W: number, H: number, PX: number) => void; river?: (s: Scenery, t: Town) => void; sea: () => Mat; extra?: (s: Scenery, t: Town) => void }

/** A strip of cloth or liquid along the river, from one line to another. `h`: height for how far across (0 to 1) and along. */
export function strip(t: Town, lo: (v: number) => number, hi: (v: number) => number, h: (u: number, v: number) => number, from: number, to: number, scale = 22, nx = 14) {
  const turn = !!t.river.turn, ny = Math.round((to - from) / 1.6), g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, uv = g.attributes.uv, ix = g.index!;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, u = i / nx, v = mix(from, to, j / ny), a = mix(lo(v), hi(v), u); if (turn) p.setXYZ(k, v, h(u, v), a); else p.setXYZ(k, a, h(u, v), v); uv.setXY(k, a / scale, v / scale); }
  if (!turn) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); return g;
}
export const wave = (v: number, k: number) => Math.sin(v * .31 + k) * .5 + Math.sin(v * .83 + k * 2.1) * .3 + Math.sin(v * 1.9 + k * 3.7) * .14;
export const repeat = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export const brass = (s: Scenery) => () => s.M({ color: '#d9b250', metalness: .85, roughness: .28 });
export const lathe = (q: number[][], n = 48) => new THREE.LatheGeometry(q.map(e => new THREE.Vector2(e[0], e[1])), n);
