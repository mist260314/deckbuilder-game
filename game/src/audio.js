// ASHBOUND sound — everything synthesized with WebAudio, no audio files.
// A low furnace drone under card whooshes, burn crackle, forge clangs and
// enemy hits. Starts on the first user gesture (browser autoplay rules).

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startDrone();
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function startDrone() {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 55;
  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.value = 82.5;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain).connect(gain.gain);
  osc.connect(gain); osc2.connect(gain); gain.connect(master);
  osc.start(); osc2.start(); lfo.start();
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, filterFreq, vol = 0.2, type = 'lowpass', delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.08),
  draw: () => noise(0.12, 2400, 0.07, 'bandpass'),
  play: () => { noise(0.18, 1600, 0.14, 'bandpass'); tone(220, 0.14, 'triangle', 0.1, 330); },
  burn: () => { noise(0.45, 900, 0.16); noise(0.3, 3200, 0.06, 'highpass', 0.05); },
  hit: () => { tone(140, 0.16, 'square', 0.14, 60); noise(0.12, 700, 0.16); },
  bigHit: () => { tone(90, 0.3, 'square', 0.2, 40); noise(0.28, 500, 0.22); },
  block: () => { tone(320, 0.12, 'triangle', 0.12, 240); noise(0.08, 2000, 0.05, 'bandpass'); },
  hurt: () => tone(180, 0.25, 'sawtooth', 0.14, 90),
  forge: () => { tone(880, 0.35, 'triangle', 0.16); tone(1318, 0.4, 'triangle', 0.12, null, 0.07); noise(0.1, 4000, 0.08, 'highpass'); },
  charge: () => tone(110, 0.4, 'sawtooth', 0.08, 220),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, null, i * 0.11)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.14, null, i * 0.16)),
  relic: () => { tone(1046, 0.3, 'sine', 0.14); tone(1568, 0.4, 'sine', 0.1, null, 0.09); },
};
