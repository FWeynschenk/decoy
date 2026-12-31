// Tiny synth shared by both sketches. Silent until the first click.
const Snd = (() => {
  let ac, out, noise, on = true;
  const start = () => {
    if (ac) { ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.gain.value = .5;
      const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  };
  const env = (v, t, d) => { const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); g.connect(out); return g; };
  const ok = () => ac && on;
  const hiss = (f0, f1, d, v = .5, q = 1.2, type = 'bandpass', at = 0) => {
    if (!ok()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
    s.connect(f); f.connect(env(v, t, d)); s.start(t, Math.random() * .8); s.stop(t + d);
  };
  const tone = (f0, f1, d, v = .4, type = 'sine', at = 0) => {
    if (!ok()) return; const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(v, t, d)); o.start(t); o.stop(t + d);
  };
  return { start, hiss, tone, set on(v) { on = v; }, get on() { return on; }, get t() { return ac ? ac.currentTime : 0; } };
})();
// Runs a sketch only while it is on screen.
function runner(canvas, W, H, step, draw) {
  const g = canvas.getContext('2d'); let vis = false, last = 0;
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { threshold: .15 }).observe(canvas);
  const size = () => { const r = canvas.clientWidth * Math.min(2, devicePixelRatio || 1); const w = Math.min(1920, Math.max(640, Math.round(r))); if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * H / W); } };
  new ResizeObserver(size).observe(canvas); size();
  const f = t => { requestAnimationFrame(f); if (!vis && !window.__force) { last = t; return; } const dt = Math.min(.034, (t - last) / 1000 || 0); last = t; step(dt); g.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0); draw(g); };
  requestAnimationFrame(f);
}
