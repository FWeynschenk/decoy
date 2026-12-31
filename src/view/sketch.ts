// The map of a job, drawn with a blunt pencil: what stands where, the way to the boat, and where the police wait.
import { rnd } from '../core/math.ts';
import { bank, type Look, type Town } from '../core/world.ts';
import { LOW, VAULT } from './later.ts';
/** Paper, ink, marks and river for every table. */
const INK: Record<Look, [string, string, string, string]> = { map: ['#e8dbba', '#23305c', '#c4241a', '#2f5f86'], cafe: ['#eeeae1', '#5a1230', '#c4241a', '#7a1030'], bench: ['#3a70b2', '#eef5ff', '#ffc440', '#16305e'], kitchen: ['#f3e8d8', '#2a2450', '#0f6a46', '#d8932a'], felt: ['#1f6b4a', '#f6ecc8', '#ffd257', '#d8437e'], piano: ['#241a22', '#f0d9a0', '#ff8a62', '#a87428'], desk: ['#c9955c', '#2a140a', '#b81a10', '#c4241a'] };
export function sketch(t: Town): HTMLCanvasElement {
  const k = 3, c = document.createElement('canvas'), g = c.getContext('2d')!, blue = t.look === 'bench', [paper, ink, red, water] = INK[t.look]; c.width = t.w * k; c.height = t.h * k; g.scale(k, k); g.fillStyle = paper; g.fillRect(0, 0, t.w, t.h); g.lineJoin = g.lineCap = 'round';
  if (blue) { g.strokeStyle = '#ffffff30'; g.lineWidth = .4; for (let x = 0; x < t.w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, t.h); g.stroke(); } for (let y = 0; y < t.h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(t.w, y); g.stroke(); } }
  // the river
  { const L = t.river.turn ? t.w : t.h, P: [number, number][] = []; for (let v = -4; v <= L + 4; v += 4) P.push([bank(t.river, v)[0], v]); for (let v = L + 4; v >= -4; v -= 4) P.push([bank(t.river, v)[1], v]); g.beginPath(); for (const [u, v] of P) t.river.turn ? g.lineTo(v, u) : g.lineTo(u, v); g.fillStyle = water; g.fill(); }
  const wob = (x: number, y: number, n: number) => [x + (rnd(n) - .5) * 1.6, y + (rnd(n + 7) - .5) * 1.6] as const;
  t.solids.forEach((s, i) => { if (LOW.test(s.kind)) return; g.save(); g.translate(s.x, s.y); g.rotate(s.rot); const w = s.w / 2, h = s.d / 2; g.beginPath(); if (s.round) g.arc(0, 0, s.r, 0, 7); else { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, y] = wob(a * w, b * h, i * 9 + a * 2 + b); g.lineTo(x, y); } g.closePath(); } g.fillStyle = ink + '2e'; g.fill(); g.strokeStyle = ink; g.lineWidth = 1; g.stroke(); g.restore(); });
  // bridges and jumps lie across the river
  for (const r of t.ramps) { g.save(); g.translate(r.x, r.y); g.rotate(r.rot); if (!r.cut) { if (r.flat) { g.fillStyle = blue ? '#6f9cd0' : paper; g.strokeStyle = ink; g.lineWidth = 1.2; g.fillRect(-r.len / 2, -r.w / 2, r.len, r.w); g.strokeRect(-r.len / 2, -r.w / 2, r.len, r.w); } g.restore(); continue; } g.fillStyle = red; g.beginPath(); g.moveTo(-r.len / 2, -3); g.lineTo(r.len / 2, 0); g.lineTo(-r.len / 2, 3); g.fill(); g.restore(); }
  if (t.look === 'kitchen') { g.fillStyle = '#c42c2218'; for (let x = 0; x < t.w; x += 10) g.fillRect(x, 0, 5, t.h); for (let y = 0; y < t.h; y += 10) g.fillRect(0, y, t.w, 5); }
  for (const p of t.pins ?? []) { g.fillStyle = red; for (let i = -2; i < 3; i++) { g.beginPath(); g.arc(p.x - Math.sin(p.a) * i * 3, p.y + Math.cos(p.a) * i * 3, 1.1, 0, 7); g.fill(); } }
  if (t.heli) { g.strokeStyle = red; g.lineWidth = .8; g.setLineDash([2, 2]); g.beginPath(); g.arc(t.heli[0], t.heli[1], 9, 0, 7); g.stroke(); g.setLineDash([]); }
  for (const p of t.cops) { if (p.chief) { g.strokeStyle = red; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, p.y, 5, 0, 7); g.stroke(); g.fillStyle = red; g.font = '9px "Caveat Brush"'; g.textAlign = 'center'; g.fillText('him', p.x, p.y + 13); } g.strokeStyle = red; g.lineWidth = p.post ? 1.8 : 1; const q = p.post ? 3 : 2; g.beginPath(); g.moveTo(p.x - q, p.y - q); g.lineTo(p.x + q, p.y + q); g.moveTo(p.x + q, p.y - q); g.lineTo(p.x - q, p.y + q); g.stroke(); }
  const b = t.solids.find(s => VAULT.test(s.kind))!; g.fillStyle = red; g.fillRect(b.x - b.w / 2, b.y - b.d / 2, b.w, b.d); g.font = '17px "Caveat Brush"'; g.textAlign = 'center'; g.fillStyle = red; const west = b.x < t.w / 2; g.textAlign = west ? 'left' : 'right'; g.fillText('bank', west ? b.x + b.w / 2 + 4 : b.x - b.w / 2 - 4, b.y + 5);
  const [bx, by] = t.boat; g.strokeStyle = red; g.lineWidth = 2; g.beginPath(); g.arc(bx, by, 8, 0, 7); g.stroke(); g.textAlign = bx < t.w / 2 ? 'left' : 'right'; g.fillText('boat', bx + (bx < t.w / 2 ? 12 : -12), by + 6); return c;
}
