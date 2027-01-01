// Keyboard, gamepad and mouse, all turned into the same four things: steer, gas, brake, slide.
import { clamp, wrap } from './core/math.ts';
import type { Car, Input } from './core/car.ts';

export type Act = 'left' | 'right' | 'up' | 'down' | 'slide' | 'trick';
export const KEYS: Record<Act, string[]> = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], slide: ['Space'], trick: ['KeyE', 'ShiftLeft', 'ShiftRight'] };
/** What is written on a key. */
export const keyName = (c: string) => ({ ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' } as Record<string, string>)[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
export type Device = 'keys' | 'pad' | 'mouse';
export class Controls {
  keys = new Set<string>(); /** which keys do what */ map: Record<Act, string[]> = { ...KEYS }; device: Device = 'keys'; /** the player presses the gas */ ownGas = false; /** the stick points where to go instead of turning the wheel */ point = false; mouse = { x: 0, y: 0, left: false, right: false }; private tricked = false; /** the mouse while it drags over the picture: from where to where */ drag: [number, number, number, number] | null = null; /** how far the mouse wheel turned */ wheel = 0; private was = new Set<number>(); /** gamepad buttons that went down since the last read */ pressed: number[] = []; private pad: Gamepad | null = null;
  constructor(view: HTMLElement) {
    addEventListener('keydown', e => { this.keys.add(e.code); if (!e.repeat && this.map.trick.includes(e.code)) this.tricked = true; if (Object.values(this.map).flat().includes(e.code)) { this.device = 'keys'; } if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });
    view.addEventListener('wheel', e => { this.wheel -= Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60); this.device = 'mouse'; }, { passive: true }); view.addEventListener('mousemove', e => { if (this.mouse.left) this.drag = [this.drag?.[0] ?? this.mouse.x, this.drag?.[1] ?? this.mouse.y, e.clientX, e.clientY]; this.mouse.x = e.clientX; this.mouse.y = e.clientY; }); view.addEventListener('mousedown', e => { this.device = 'mouse'; this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (e.button === 0) this.mouse.left = true; if (e.button === 2) this.mouse.right = true; if (e.button === 1) { this.tricked = true; e.preventDefault(); } }); addEventListener('mouseup', e => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; }); view.addEventListener('contextmenu', e => e.preventDefault());
  }
  private has(k: Act) { return this.map[k].some(c => this.keys.has(c)); }
  poll() {
    const p = this.pad = navigator.getGamepads?.().find(g => g?.connected && g.buttons.length > 7) ?? null; this.pressed = []; if (!p) return; const now = new Set<number>(); p.buttons.forEach((b, i) => { if (b.pressed) { now.add(i); if (!this.was.has(i)) this.pressed.push(i); } }); this.was = now; if (this.pressed.includes(2)) this.tricked = true; if (now.size || Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > .35) this.device = 'pad';
  }
  get stick(): [number, number] { return [this.pad?.axes[0] ?? 0, this.pad?.axes[1] ?? 0]; }
  get hasPad() { return !!this.pad; }
  /** Looking around the map: sideways, down, and closer. Uses up what the mouse did. */
  look() { const p = this.pad, b = (i: number) => p?.buttons[i]?.value ?? 0, soft = (v: number) => Math.abs(v) < .18 ? 0 : v, o = { x: clamp((this.has('right') ? 1 : 0) - (this.has('left') ? 1 : 0) + soft(p?.axes[0] ?? 0) + b(15) - b(14), -1, 1), y: clamp((this.has('down') ? 1 : 0) - (this.has('up') ? 1 : 0) + soft(p?.axes[1] ?? 0) + b(13) - b(12), -1, 1), closer: this.wheel * .12 - soft(p?.axes[3] ?? 0) * .02 + (b(7) - b(6)) * .02, drag: this.drag }; this.wheel = 0; this.drag = null; return o; }
  /** Is anybody driving? */
  get busy() { const p = this.pad; return this.has('left') || this.has('right') || this.has('up') || this.has('down') || this.has('slide') || this.mouse.left || this.mouse.right || (!!p && (Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > .4 || [0, 1, 6, 7, 14, 15].some(i => p.buttons[i]?.pressed))); }
  /** Was the trick button pressed since the last time somebody asked? */
  trick() { const t = this.tricked; this.tricked = false; return t; }
  /** `ground` says which place on the table the mouse points at; `az` is where the camera stands. */
  read(c: Car, az: number, ground: (x: number, y: number) => [number, number] | null): Input {
    const sp = Math.hypot(c.vx, c.vy), going = sp > 6 && c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a) > 0 ? c.a + wrap(Math.atan2(c.vy, c.vx) - c.a) * .8 : c.a, toward = (a: number) => clamp(wrap(a - going) * 2.3, -1, 1);
    if (this.device === 'pad' && this.pad) { const p = this.pad, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, l = Math.hypot(x, y), b = (i: number) => p.buttons[i]?.value ?? 0, dpad = b(15) - b(14), dead = Math.abs(x) < .12 ? 0 : Math.sign(x) * Math.pow((Math.abs(x) - .12) / .88, 1.35), brake = Math.max(b(6), b(1)); return { steer: dpad || (this.point ? (l > .3 ? toward(Math.atan2(y, x) - az) * Math.min(1, l) : 0) : clamp(dead, -1, 1)), gas: brake > .1 ? 0 : this.ownGas ? b(7) : 1, brake: brake > .1 ? brake : 0, slide: b(0) > .5 || b(5) > .5 || (!this.ownGas && b(7) > .4) }; }
    if (this.device === 'mouse') { const g = ground(this.mouse.x, this.mouse.y), d = g ? Math.hypot(g[0] - c.x, g[1] - c.y) : 0; return { steer: g && d > 3 ? toward(Math.atan2(g[1] - c.y, g[0] - c.x)) : 0, gas: this.mouse.right ? 0 : this.ownGas ? (this.has('up') || d > 14 ? 1 : 0) : 1, brake: this.mouse.right ? 1 : 0, slide: this.mouse.left || this.has('slide') }; }
    const down = this.has('down'); return { steer: (this.has('right') ? 1 : 0) - (this.has('left') ? 1 : 0), gas: down ? 0 : this.ownGas ? (this.has('up') ? 1 : 0) : 1, brake: down ? 1 : 0, slide: this.has('slide') };
  }
  rumble(strong: number, weak: number, ms: number) { if (this.device !== 'pad' || !this.pad) return; void (this.pad as any).vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong), weakMagnitude: clamp(weak) })?.catch?.(() => {}); }
}
