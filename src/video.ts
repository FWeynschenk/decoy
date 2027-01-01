// Saves the film: what the game draws is copied to a second canvas with black bars and the name, and recorded together with the sound.
export interface Caption { name: string; line: string }
const KINDS = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export class Recorder {
  private c = document.createElement('canvas'); private g = this.c.getContext('2d')!; private rec: MediaRecorder; private bits: Blob[] = []; private kind: string; readonly done: Promise<Blob>;
  static kind() { return typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? '' : KINDS.find(k => MediaRecorder.isTypeSupported(k)) ?? ''; }
  constructor(private view: HTMLCanvasElement, sound: MediaStream | null, private cap: Caption) {
    const h = Math.min(1080, Math.max(720, view.height)) & ~1; this.c.height = h; this.c.width = Math.round(h * 16 / 9) & ~1; this.kind = Recorder.kind(); this.g.fillStyle = '#050303'; this.g.fillRect(0, 0, this.c.width, h);
    const s = this.c.captureStream(60); for (const t of sound?.getAudioTracks() ?? []) s.addTrack(t); this.rec = new MediaRecorder(s, { mimeType: this.kind, videoBitsPerSecond: 14e6, audioBitsPerSecond: 192e3 }); this.rec.ondataavailable = e => { if (e.data.size) this.bits.push(e.data); }; this.done = new Promise(r => { this.rec.onstop = () => { s.getVideoTracks().forEach(t => t.stop()); r(new Blob(this.bits, { type: this.kind.split(';')[0] })); }; }); this.rec.start(500);
  }
  /** One picture, right after the game has drawn it. `panes`: paint of the cars in a split screen; `last`: 0 to 1, how far the closing title has come in. */
  frame(panes: string[], last: number) {
    const { g, c, view } = this, W = c.width, H = c.height, k = Math.max(W / view.width, H / view.height), w = view.width * k, h = view.height * k; g.drawImage(view, (W - w) / 2, (H - h) / 2, w, h); panes.forEach((p, i) => { const x = W * i / panes.length; g.fillStyle = '#050303'; if (i) g.fillRect(x - H * .003, 0, H * .006, H); g.fillStyle = p; g.beginPath(); g.arc(x + H * .05, H * .83, H * .032, 0, 7); g.fill(); g.fillStyle = '#f1e7cc'; g.beginPath(); g.arc(x + H * .05, H * .83, H * .026, 0, 7); g.fill(); g.fillStyle = '#1c1712'; g.font = `900 ${H * .034}px "Anybody Variable"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x + H * .05, H * .832); });
    const b = Math.round(H * .11); g.fillStyle = '#050303'; g.fillRect(0, 0, W, b); g.fillRect(0, H - b, W, b); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#f6ecd2'; g.font = `900 ${b * .42}px "Anybody Variable"`; g.fillText('DECOY', b * .5, H - b * .48); g.textAlign = 'right'; g.font = `400 ${b * .34}px "Special Elite"`; g.fillText(`${this.cap.name}   ${this.cap.line}`, W - b * .5, H - b * .46);
    if (last > 0) { g.save(); g.globalAlpha = last; g.translate(W / 2, H * .5); g.rotate(-.05); g.textAlign = 'center'; const z = H * .25 * (1 + (1 - last) * .5); g.font = `900 extra-expanded ${z}px "Anybody Variable"`; for (const [o, p] of [[.05, '#e9a514'], [.034, '#2467b8'], [.017, '#d8281c'], [0, '#f6ecd2']] as [number, string][]) { g.fillStyle = p; g.fillText('DECOY', z * o, z * o); } g.restore(); }
  }
  stop() { if (this.rec.state !== 'inactive') this.rec.stop(); return this.done; }
  get end() { return this.kind.includes('mp4') ? 'mp4' : 'webm'; }
}
/** Hands a file to the player. */
export function give(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
