// How a car drives. The steering sets the path the car takes, and the nose follows that path; it never swings past it by itself.
// Turn hard and the car eases off as far as the corner needs, so every corner can be made by steering alone. The slide is extra:
// while the button is down the tail hangs out, the car turns tighter and keeps more of its speed. Let go, and it is straight again.
// Fixed steps, no random numbers and no clock: the same input always gives the same drive.
import { clamp, mix, smooth, wrap } from './math.ts';
import type { World } from './world.ts';

export const DT = 1 / 60;
const SUB = 2, H = DT / SUB;
/** Half the length and width of a car, and where its axles are. */
export const HL = 3.4, HW = 1.45, AXLE = 2.05;
/** Light enough that a jump at these speeds clears the river, with a moment in the air to enjoy it. */
const G = 33;

export interface Input { /** -1 left to 1 right */ steer: number; gas: number; brake: number; slide: boolean; /** the one thing this driver can do */ trick?: boolean }
export const IDLE: Input = { steer: 0, gas: 0, brake: 0, slide: false };

export interface Tune {
  /** units per second */ top: number; gas: number; brake: number; /** sideways hold: how tight it can turn at speed */ grip: number; /** the fastest it can turn, radians per second */ turn: number;
  /** the speed it eases off to in a full turn */ corner: number; /** how far the tail hangs out in a slide, in radians */ angle: number; /** how fast the nose goes where it should */ snap: number; /** how fast the wheels turn */ hands: number; /** how much it steers away from walls by itself */ guide: number;
}
/** How the crew's cars drive. */
export const LOOSE: Tune = { top: 34.5, gas: 36, brake: 60, grip: 80, turn: 2.3, corner: 23, angle: .5, snap: 14, hands: 10, guide: 1 };
/** The police: more hold and no show. */
export const COP: Tune = { top: 30, gas: 29, brake: 66, grip: 82, turn: 2.7, corner: 21.5, angle: .4, snap: 12, hands: 11, guide: 0 };

export interface Hit { x: number; y: number; /** 0 to about 1.5 */ pw: number; kind: string }
export interface Car {
  x: number; y: number; a: number; vx: number; vy: number; w: number; /** wheels, -1 to 1 */ st: number; /** wheel angle as drawn */ wheel: number;
  /** 0 grips, 1 slides */ sl: number; /** angle between where it points and where it goes */ drift: number; z: number; vz: number; air: number; /** seconds off the ground */ airT: number; gasNow: number; braking: boolean; roll: number; pitch: number; rollV: number; pitchV: number; bump: number; held: boolean; /** seconds spent pushing against a wall */ wedge: number; /** which way it is turning itself free, 0 if it is not */ free: number; /** half its width: less on two wheels */ hw: number;
}
export const newCar = (x: number, y: number, a: number): Car => ({ x, y, a, vx: 0, vy: 0, w: 0, st: 0, wheel: 0, sl: 0, drift: 0, z: 0, vz: 0, air: 0, airT: 0, gasNow: 0, braking: false, roll: 0, pitch: 0, rollV: 0, pitchV: 0, bump: 0, held: false, wedge: 0, free: 0, hw: HW });
export function drive(c: Car, i: Input, t: Tune, world: World, hits: Hit[]) {
  for (let n = 0; n < SUB; n++) sub(c, i, t, world, hits);
}
function sub(c: Car, i: Input, t: Tune, world: World, hits: Hit[]) {
  const HW = c.hw; let fx = Math.cos(c.a), fy = Math.sin(c.a), u = c.vx * fx + c.vy * fy, v = -c.vx * fy + c.vy * fx; const sp = Math.hypot(c.vx, c.vy), dir = u < -.5 ? -1 : 1;
  // hands: quick to turn in, quicker to come back
  const back = Math.sign(i.steer) !== Math.sign(c.st) || Math.abs(i.steer) < Math.abs(c.st), rate = t.hands * (back ? 1.7 : .8) * H; c.st += clamp(i.steer - c.st, -rate, rate);
  c.drift = sp > 3 && u > 0 ? Math.atan2(v, u) : 0; const grounded = c.air <= .06, grip = world.grip(c.x, c.y), full = Math.abs(c.st); c.braking = i.brake > 0 && u > 1; c.held = i.slide;

  // ---- is the tail out? As long as the button is down, and on something slippery.
  if (grounded) { c.sl = i.slide && sp > 7 ? Math.min(1, c.sl + H * 9) : Math.max(0, c.sl - H * 5); if (grip < .9 && sp > 10) c.sl = Math.max(c.sl, .6); }
  if (grounded) {
    const slow = u < 0 ? 1 : 1 - smooth(4, 10, sp), on = 1 - slow;
    // ---- the path: as tight as the speed allows, a little tighter in a slide
    let path = c.st * Math.min(t.turn * mix(1, 1.4, c.sl), t.grip * grip * mix(1, 1.16, c.sl) / Math.max(sp, 6));
    // ---- close to a wall and nearly along it, the car keeps itself off. Steering into the wall still works.
    if (t.guide && sp > 9 && u > 0) { const ax = c.x + c.vx * .2, ay = c.y + c.vy * .2, d = world.at(ax, ay, c.z), room = HW + 1.5; if (d < room) { const [nx, ny] = world.normal(ax, ay, c.z), into = -(c.vx * nx + c.vy * ny) / sp, side = Math.sign(c.vx * ny - c.vy * nx) || 1; if (into > -.05 && into < .8 && c.st * side > -.6) path += side * t.guide * 2.6 * clamp((room - d) / 1.2) * mix(.35, 1, clamp(into * 2)); } }
    const k = path * on * H, ck = Math.cos(k), sk = Math.sin(k), vx = c.vx * ck - c.vy * sk; c.vy = c.vx * sk + c.vy * ck; c.vx = vx;
    // ---- the nose: along the path, leaning into the turn, and far into it in a slide
    const want = -c.st * mix(.07, t.angle, c.sl) * smooth(6, 14, sp), off = c.drift - want; if (on > 0) { const w = path + clamp(off, -.9, .9) * t.snap * mix(1, .62, c.sl) * mix(.4, 1, grip); c.w += (w - c.w) * Math.min(1, H * 24 * on); }
    // ---- what still goes sideways without being asked to is rubbed away by the tyres
    { const fx1 = Math.cos(c.a), fy1 = Math.sin(c.a), side = -c.vx * fy1 + c.vy * fx1, free = Math.max(Math.abs(c.vx * fx1 + c.vy * fy1), 0) * Math.tan(Math.min(.9, Math.abs(want) + .03)), rub = clamp(Math.abs(side) - free, 0, t.grip * grip * .8 * H) * Math.sign(side) * on; c.vx += fy1 * rub; c.vy -= fx1 * rub; }
    c.wheel = clamp(c.st * mix(.34, .62, slow) + c.drift * .8 * on, -.75, .75);
    // ---- walking pace: the car simply goes where its wheels point
    if (slow > 0) { const w = u * Math.tan(c.wheel) / (AXLE * 2); c.w += (w - c.w) * slow * Math.min(1, 14 * H); const k = slow * Math.min(1, 12 * H); c.vx += fy * v * k; c.vy -= fx * v * k; }
    // ---- engine and brakes
    u = c.vx * fx + c.vy * fy; let push = 0; if (i.brake > 0) push = u > .6 ? -t.brake * i.brake : u > -11 ? -18 * i.brake : 0; else if (i.gas > 0) push = i.gas * (t.gas * Math.max(0, 1 - Math.pow(Math.max(0, sp) / t.top, 2.2)) + (sp < 12 ? 9 : 0)) ; else push = -clamp(u, -1, 1) * 5;
    // ---- easing off in a turn, less in a slide: that is what sliding is for
    const fast = sp - mix(t.corner, t.top * .86, c.sl); if (full > .3 && fast > 0 && i.brake <= 0) { const e = smooth(.3, .95, full); push = mix(push, 0, e * clamp(fast / 3)) - e * Math.min(32, fast * 5); }
    if (i.slide && full < .2) push -= 9 * clamp(u / 10); c.gasNow = i.brake > 0 ? 0 : i.gas; c.vx += fx * push * H; c.vy += fy * push * H; if (sp > t.top) { const k = 1 - (sp / t.top - 1) * 2.4 * H; c.vx *= k; c.vy *= k; }
    c.pitchV += (-push * .02 - c.pitch * 210 - c.pitchV * 17) * H; c.rollV += (clamp(-path * sp * on * .13, -8, 8) - c.roll * 90 - c.rollV * 10) * H;
  } else { c.w *= Math.exp(-.5 * H); c.pitchV += (-c.pitch * 40 - c.pitchV * 5) * H; c.rollV += (-c.roll * 60 - c.rollV * 8) * H; }
  c.roll += c.rollV * H; c.pitch += c.pitchV * H; c.a = wrap(c.a + c.w * H); c.x += c.vx * H; c.y += c.vy * H;

  // ---- walls
  fx = Math.cos(c.a); fy = Math.sin(c.a); let touch = false; const up = c.z;
  for (const o of [HL - HW, 0, HW - HL]) {
    const px = c.x + fx * o, py = c.y + fy * o, d = world.at(px, py, up); if (d >= HW) continue;
    const [nx, ny] = world.normal(px, py, up); c.x += nx * (HW - d); c.y += ny * (HW - d); const rx = fx * o - nx * HW, ry = fy * o - ny * HW, vn = (c.vx - c.w * ry) * nx + (c.vy + c.w * rx) * ny; touch = true; if (vn >= 0) continue;
    const arm = rx * ny - ry * nx, j = -vn * (vn < -9 ? 1.16 : 1) / (1 + arm * arm / 14), tx = -ny, ty = nx, vt = c.vx * tx + c.vy * ty; c.vx += nx * j - tx * clamp(vt, -1, 1) * j * .07; c.vy += ny * j - ty * clamp(vt, -1, 1) * j * .07; c.w += arm * j / 14;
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
const clear = (c: Car, world: World, a: number) => [5, 8, 11].every(d => world.at(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d) > c.hw + .4);
/** The shorter way round to a free road, with a preference for the side the player steers to. */
function way(c: Car, world: World, side: number) { for (let k = 1; k <= 24; k++) for (const e of [side || 1, -(side || 1)]) { const q = e === -side ? k - 6 : k; if (q > 0 && clear(c, world, c.a + e * q * Math.PI / 12)) return e; } return side || 1; }
