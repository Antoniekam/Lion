// ===== geluid: echte opnames uit sounds/ plus een paar gesynthetiseerde effecten =====
let ctx = null, master = null; const buf = {}, loops = {};
const FILES = ['brul', 'hyena', 'olifant', 'plons', 'savanne_dag', 'savanne_nacht', 'regen'];
export const audio = { on: true, ready: false };

export function initAudio() {
  if (ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination); audio.ready = true;
  for (const n of FILES) fetch('sounds/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => ctx.decodeAudioData(a)).then(b => { buf[n] = b; }).catch(() => { });
}
export function setMute(m) { audio.on = !m; if (master) master.gain.value = m ? 0 : 0.8; }
export function play(name, vol = 1, rate = 1) {
  if (!ctx || !buf[name]) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(master); s.start(); return true;
}
// achtergrondlus met zachte overgang
export function ambience(name, vol) {
  if (!ctx || !buf[name]) return;
  let L = loops[name];
  if (!L) {
    if (vol <= 0.001) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(master); s.start(0, Math.random() * buf[name].duration);
    L = loops[name] = { s, g };
  }
  L.g.gain.setTargetAtTime(vol, ctx.currentTime, 0.8);
}
function noise(dur, f0, f1, vol, q = 1) {
  if (!ctx) return; const n = ctx.sampleRate * dur | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = b;
  f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start();
}
function tone(f0, f1, dur, vol, type = 'sine') {
  if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(); o.stop(t + dur);
}
export const sfx = {
  leap: () => noise(0.35, 500, 1800, 0.25, 0.8),
  thunder: (v = 1) => { noise(0.25, 2400, 300, 0.5 * v, 0.6); noise(2.8, 220, 45, 0.7 * v, 0.5); tone(70, 32, 2.4, 0.35 * v); },
  birds: () => { for (let i = 0; i < 6; i++) setTimeout(() => noise(0.09, 2600, 900, 0.12, 0.8), i * 70); },
  hit: () => { tone(140, 40, 0.35, 0.6); noise(0.2, 300, 80, 0.5, 0.6); },
  miss: () => noise(0.25, 900, 200, 0.25, 1),
  splash: () => { if (!play('plons', 0.6)) noise(0.5, 1200, 300, 0.3, 0.7); },
  roar: () => { if (!play('brul', 1)) tone(160, 60, 1.2, 0.5, 'sawtooth'); },
  goal: () => { tone(523, 523, 0.18, 0.18, 'triangle'); setTimeout(() => tone(784, 784, 0.35, 0.18, 'triangle'), 140); },
  chapter: () => { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, f, 0.5, 0.16, 'triangle'), i * 160)); },
  spotted: () => tone(880, 660, 0.18, 0.1, 'square'),
  step: (v) => noise(0.07, 180, 90, 0.05 * v, 0.7),
};
