// How a car drives. Front and rear tyres push sideways, and lose hold when they slip too far. On top of that sits the slide:
// break the rear loose, and the steering no longer sets how fast you turn but how far the tail hangs out. That is what makes
// a slide something you hold instead of something that happens to you.
// Fixed steps, no random numbers and no clock: the same input always gives the same drive.
import { clamp, mix, smooth, wrap } from './math.ts';
import type { World } from './world.ts';

export const DT = 1 / 60;
const SUB = 2, H = DT / SUB;
/** Half the length and width of a car, and where its axles are. */
export const HL = 3.4, HW = 1.45, AXLE = 2.05;
const G = 40;

export interface Input { /** -1 left to 1 right */ steer: number; gas: number; brake: number; slide: boolean }
export const IDLE: Input = { steer: 0, gas: 0, brake: 0, slide: false };

export interface Tune {
  name: string; note: string; /** units per second */ top: number; gas: number; brake: number; /** sideways hold of all tyres together */ grip: number;
  /** how much hold the rear keeps while sliding */ rear: number; /** how far the tail hangs out at full steer, in radians */ angle: number; /** how hard the car goes to that angle */ snap: number;
  /** 0: the slide ends with the button. 1: it lasts as long as you keep steering into it. */ hold: number; /** part of the speed a slide gives back */ keep: number; /** how fast the wheels turn */ hands: number; /** sharpness of the nose */ nose: number;
}
export const TUNES: Tune[] = [
  { name: 'Loose', note: 'Tap to break away, steer to hold it', top: 34, gas: 25, brake: 52, grip: 54, rear: .84, angle: .82, snap: 6.2, hold: 1, keep: .62, hands: 11, nose: 1 },
  { name: 'Planted', note: 'Grips hard, slides only while you hold the button', top: 34, gas: 27, brake: 60, grip: 68, rear: .92, angle: .62, snap: 7.5, hold: 0, keep: .7, hands: 11, nose: 1.1 },
  { name: 'Wild', note: 'Heavy tail, big angles', top: 36, gas: 27, brake: 46, grip: 46, rear: .74, angle: 1.12, snap: 4.6, hold: 1, keep: .56, hands: 8, nose: .92 },
];

export interface Hit { x: number; y: number; /** 0 to about 1.5 */ pw: number; kind: string }
export interface Car {
  x: number; y: number; a: number; vx: number; vy: number; w: number; /** wheels, -1 to 1 */ st: number; /** wheel angle as drawn */ wheel: number;
  /** 0 grips, 1 slides */ sl: number; /** angle between where it points and where it goes */ drift: number; z: number; vz: number; air: number; /** seconds off the ground */ airT: number; gasNow: number; braking: boolean; roll: number; pitch: number; rollV: number; pitchV: number; bump: number; held: boolean; /** seconds spent pushing against a wall */ wedge: number; /** which way it is turning itself free, 0 if it is not */ free: number;
}
export const newCar = (x: number, y: number, a: number): Car => ({ x, y, a, vx: 0, vy: 0, w: 0, st: 0, wheel: 0, sl: 0, drift: 0, z: 0, vz: 0, air: 0, airT: 0, gasNow: 0, braking: false, roll: 0, pitch: 0, rollV: 0, pitchV: 0, bump: 0, held: false, wedge: 0, free: 0 });
/** Hold of a tyre at a slip angle: climbs fast, peaks near .2 and then lets go a little. */
const tyre = (s: number) => Math.sin(1.5 * Math.atan(8.5 * s));

export function drive(c: Car, i: Input, t: Tune, world: World, hits: Hit[]) {
  for (let n = 0; n < SUB; n++) sub(c, i, t, world, hits);
}
function sub(c: Car, i: Input, t: Tune, world: World, hits: Hit[]) {
  let fx = Math.cos(c.a), fy = Math.sin(c.a), u = c.vx * fx + c.vy * fy, v = -c.vx * fy + c.vy * fx; const sp = Math.hypot(c.vx, c.vy), dir = u < -.5 ? -1 : 1;
  // hands: quick to turn in, quicker to come back
  const back = Math.sign(i.steer) !== Math.sign(c.st) || Math.abs(i.steer) < Math.abs(c.st), rate = t.hands * (back ? 1.7 : mix(1, .62, smooth(16, 32, sp) * (1 - c.sl))) * H; c.st += clamp(i.steer - c.st, -rate, rate);
  c.drift = sp > 3 && u > 0 ? Math.atan2(v, u) : 0; const grounded = c.air <= .06, grip = world.grip(c.x, c.y); c.braking = i.brake > 0 && u > 1;

  // ---- is the tail out?
  const press = i.slide && !c.held; c.held = i.slide;
  if (grounded) {
    if (press && sp > 7) { c.sl = Math.max(c.sl, .75); c.w += c.st * 1.1; }
    if (i.slide && sp > 7) c.sl = Math.min(1, c.sl + H * 10);
    else { const keep = t.hold * smooth(.15, .5, Math.abs(c.st)) * smooth(8, 13, sp) * (i.brake > 0 ? 0 : 1); c.sl = Math.max(0, c.sl - H * mix(3.4, .25, keep)); }
    if (grip < .9 && sp > 10) c.sl = Math.max(c.sl, .45);
  }
  if (grounded) {
    const slow = 1 - smooth(4, 10, sp), F = t.grip * grip, s0 = sp;
    // ---- tyres. The front wheels follow the road by themselves; the player decides how far to push them beyond that.
    const flow = Math.atan2(v + c.w * AXLE, Math.max(Math.abs(u), 4)) * dir, slipF = c.st * .23 * t.nose; c.wheel = clamp(mix(flow, 0, slow) + c.st * mix(.3, .62, slow), -.75, .75);
    const slipR = Math.atan2(v - c.w * AXLE, Math.max(Math.abs(u), 4)); let front = F * .5 * tyre(slipF), rear = -F * .5 * tyre(slipR) * mix(1, t.rear, c.sl);
    front *= 1 - slow; rear *= 1 - slow * .3;
    const cw = Math.cos(c.wheel), sw = Math.sin(c.wheel); let ax = -front * sw * .35, ay = front * cw + rear; c.vx += (fx * ax - fy * ay) * H; c.vy += (fy * ax + fx * ay) * H; c.w += (front * cw - rear) * AXLE / 4.1 * H;
    // ---- the slide holds the angle you ask for
    const loose = Math.max(Math.min(1, c.sl * 1.6), smooth(.22, .5, Math.abs(c.drift)));
    if (loose > 0 && u > 0) { const path = ay * Math.cos(c.drift) / Math.max(sp, 8), want = -c.st * t.angle * smooth(6, 16, sp) * Math.min(1, c.sl * 1.6), turn = path + clamp(c.drift - want, -.8, .8) * t.snap; c.w += (turn - c.w) * Math.min(1, H * 14 * loose); }
    c.w *= Math.exp(-(.8 + 1.6 * (1 - Math.abs(c.st))) * H * (1 - loose));
    // ---- a slide should not feel like braking
    const s1 = Math.hypot(c.vx, c.vy); if (s1 < s0 && s1 > 1 && !i.brake) { const k = (s1 + (s0 - s1) * t.keep) / s1; c.vx *= k; c.vy *= k; }
    // ---- walking pace: the car simply goes where its wheels point
    if (slow > 0) { const w = u * Math.tan(c.wheel) / (AXLE * 2); c.w += (w - c.w) * slow * Math.min(1, 14 * H); const k = slow * Math.min(1, 12 * H); c.vx += fy * v * k; c.vy -= fx * v * k; }
    // ---- engine and brakes
    u = c.vx * fx + c.vy * fy; let push = 0; if (i.brake > 0) push = u > .6 ? -t.brake * i.brake : u > -11 ? -18 * i.brake : 0; else if (i.gas > 0) push = i.gas * (t.gas * Math.max(0, 1 - Math.pow(Math.max(0, sp) / t.top, 2.2)) + (sp < 12 ? 9 : 0)) * mix(1, .8, c.sl); else push = -clamp(u, -1, 1) * 5;
    if (i.slide && Math.abs(c.st) < .2) push -= 9 * clamp(u / 10); c.gasNow = i.brake > 0 ? 0 : i.gas; c.vx += fx * push * H; c.vy += fy * push * H; if (sp > t.top) { const k = 1 - (sp / t.top - 1) * 2.4 * H; c.vx *= k; c.vy *= k; }
    c.pitchV += (-push * .02 - c.pitch * 210 - c.pitchV * 17) * H; c.rollV += (clamp(-(front + rear) * .13, -8, 8) - c.roll * 90 - c.rollV * 10) * H;
  } else { c.w *= Math.exp(-.5 * H); c.pitchV += (-c.pitch * 40 - c.pitchV * 5) * H; c.rollV += (-c.roll * 60 - c.rollV * 8) * H; }
  c.roll += c.rollV * H; c.pitch += c.pitchV * H; c.a = wrap(c.a + c.w * H); c.x += c.vx * H; c.y += c.vy * H;

  // ---- walls
  fx = Math.cos(c.a); fy = Math.sin(c.a); let touch = false;
  for (const o of [HL - HW, 0, HW - HL]) {
    const px = c.x + fx * o, py = c.y + fy * o, d = world.at(px, py); if (d >= HW) continue;
    const [nx, ny] = world.normal(px, py); c.x += nx * (HW - d); c.y += ny * (HW - d); const rx = fx * o - nx * HW, ry = fy * o - ny * HW, vn = (c.vx - c.w * ry) * nx + (c.vy + c.w * rx) * ny; touch = true; if (vn >= 0) continue;
    const arm = rx * ny - ry * nx, j = -vn * (vn < -5 ? 1.32 : 1) / (1 + arm * arm / 6), tx = -ny, ty = nx, vt = c.vx * tx + c.vy * ty; c.vx += nx * j - tx * clamp(vt, -1, 1) * j * .07; c.vy += ny * j - ty * clamp(vt, -1, 1) * j * .07; c.w += arm * j / 6;
    if (vn < -4 && c.bump <= 0 && !c.free) { hits.push({ x: px - nx * HW, y: py - ny * HW, pw: clamp(-vn / 26, 0, 1.5), kind: world.solidAt(px - nx * 2, py - ny * 2)?.kind ?? 'edge' }); c.bump = .12; if (vn < -9) c.sl *= .4; }
  }
  // Nose against a wall with the engine pulling: swing round to the side that is already closer.
  if (touch && i.brake <= 0) { const [nx, ny] = world.normal(c.x + fx * 2, c.y + fy * 2), face = -(fx * nx + fy * ny); if (face > .1) { const side = Math.sign(-fx * ny + fy * nx) || 1, s = Math.abs(c.st) > .5 ? Math.sign(c.st) : -side; c.w += s * face * 26 * H; } }
  c.bump -= H;
  // Still stuck, as in a corner: turn on the spot, to the side the player steers or else the nearest open one, until the road ahead is free.
  const now = Math.hypot(c.vx, c.vy); if (i.gas > 0 && i.brake <= 0 && touch && now < 4) c.wedge += H; else if (!c.free) c.wedge = Math.max(0, c.wedge - H * 3);
  if (i.brake > 0 || i.gas <= 0) c.free = 0; else if (!c.free && c.wedge > .2) c.free = way(c, world, Math.abs(c.st) > .5 ? Math.sign(c.st) : 0);
  if (c.free) { c.w += (c.free * 5 - c.w) * Math.min(1, 20 * H); c.vx *= 1 - 6 * H; c.vy *= 1 - 6 * H; if (clear(c, world, c.a)) { c.free = c.wedge = 0; c.w *= .3; } }

  // ---- up and down
  const g = world.ground(c.x, c.y), was = c.z; c.vz -= G * H; c.z += c.vz * H;
  if (c.z <= g) { const rise = clamp((g - was) / H, -14, 14); if (c.airT > .12 && c.vz < -3) { hits.push({ x: c.x, y: c.y, pw: clamp(-(c.vz - rise) / 22, .1, 1), kind: 'land' }); c.pitchV += 1.6; } c.z = g; c.vz = rise; c.air = c.airT = 0; } else { c.air = c.z - g; c.airT = c.air > .06 ? c.airT + H : 0; }
}
/** Is there room for the car to drive off this way? */
const clear = (c: Car, world: World, a: number) => [5, 8, 11].every(d => world.at(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d) > HW + .4);
/** The shorter way round to a free road, with a preference for the side the player steers to. */
function way(c: Car, world: World, side: number) { for (let k = 1; k <= 24; k++) for (const e of [side || 1, -(side || 1)]) { const q = e === -side ? k - 6 : k; if (q > 0 && clear(c, world, c.a + e * q * Math.PI / 12)) return e; } return side || 1; }
