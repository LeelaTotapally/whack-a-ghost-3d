// Tiny WebAudio sound effects. No audio files: every sound is synthesized.
const MUTE_KEY = 'whack-a-ghost-3d:muted';

let ctx = null;
let master = null;
let muted = false;

try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* storage unavailable: start unmuted */
}

/** Creates/resumes the AudioContext. Call from a user gesture (click, tap, key). */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    ctx = null;
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (master) master.gain.value = value ? 0 : 0.7;
}

/**
 * Plays one enveloped oscillator note.
 * Optional: attack (s), vibrato {rate Hz, depth Hz}, filter (cutoff) with filterType and q.
 */
function tone({
  type = 'sine',
  from,
  to = from,
  start = 0,
  dur = 0.15,
  gain = 0.3,
  attack = 0.01,
  vibrato,
  filter,
  filterType = 'lowpass',
  q = 1,
}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = vibrato.rate;
    depth.gain.value = vibrato.depth;
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.05);
  }

  let node = osc;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = filter;
    f.Q.value = q;
    osc.connect(f);
    node = f;
  }
  node.connect(amp);
  amp.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A burst of filtered noise (breath, hiss, rasp). */
function noiseBurst({ start = 0, dur = 0.4, gain = 0.1, freq = 2000, q = 1, filterType = 'bandpass', attack = 0.02 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  const f = ctx.createBiquadFilter();
  f.type = filterType;
  f.frequency.value = freq;
  f.Q.value = q;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(amp);
  amp.connect(master);
  src.start(t0, Math.random() * 2);
  src.stop(t0 + dur + 0.05);
}

/** Soft, wispy ghostly wail for a normal (white) ghost. */
export function playScream() {
  tone({ type: 'sine', from: 560, to: 300, dur: 0.75, gain: 0.17, attack: 0.07, vibrato: { rate: 6, depth: 16 } });
  tone({ type: 'triangle', from: 840, to: 460, dur: 0.7, gain: 0.05, attack: 0.08, vibrato: { rate: 7, depth: 20 } });
  noiseBurst({ dur: 0.6, gain: 0.05, freq: 1800, q: 0.9, attack: 0.08 });
}

/** Louder, higher, piercing shriek for the golden ghost. */
export function playShriek() {
  tone({ type: 'sawtooth', from: 1400, to: 2500, dur: 0.6, gain: 0.2, attack: 0.02, vibrato: { rate: 14, depth: 90 }, filter: 5200 });
  tone({ type: 'sine', from: 2800, to: 4300, dur: 0.55, gain: 0.08, attack: 0.02, vibrato: { rate: 16, depth: 120 } });
  tone({ type: 'square', from: 700, to: 1250, dur: 0.5, gain: 0.05, attack: 0.02, filter: 3000 });
  noiseBurst({ dur: 0.5, gain: 0.07, freq: 4500, q: 1.2, attack: 0.02 });
}

/** Harsh, growling scream for the screamer ghost (lower and rougher than the shriek). */
export function playScreamerScream() {
  tone({ type: 'sawtooth', from: 380, to: 1250, dur: 0.55, gain: 0.3, attack: 0.015, vibrato: { rate: 26, depth: 80 }, filter: 3200 });
  tone({ type: 'square', from: 190, to: 620, dur: 0.55, gain: 0.14, attack: 0.015, vibrato: { rate: 22, depth: 40 }, filter: 1800 });
  noiseBurst({ dur: 0.5, gain: 0.16, freq: 1300, q: 0.6, attack: 0.015 });
}

/** Witchy cackle: a run of nasal "heh" notes with a wobble. */
export function playCackle() {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const base = 640 - i * 22 + (i % 2 ? 70 : 0);
    const last = i === n - 1;
    tone({
      type: 'sawtooth',
      from: base * 1.15,
      to: base * 0.75,
      start: i * 0.115,
      dur: last ? 0.3 : 0.1,
      gain: 0.15,
      attack: 0.012,
      vibrato: { rate: 30, depth: 25 },
      filter: 1100,
      filterType: 'bandpass',
      q: 2.5,
    });
  }
}

/** Quick sparkly zap when the witch is whacked. */
export function playWitchZap() {
  [660, 880, 1320, 1760].forEach((f, i) => {
    tone({ type: 'sine', from: f, to: f * 1.05, start: i * 0.06, dur: 0.28, gain: 0.14 });
  });
}

/** Low, rough buzz when a bat is hit. */
export function playBuzz() {
  tone({ type: 'sawtooth', from: 85, to: 60, dur: 0.38, gain: 0.35, filter: 420 });
  tone({ type: 'square', from: 92, to: 64, dur: 0.38, gain: 0.12, filter: 300 });
}

/** Short descending jingle when the round ends. */
export function playGameOver() {
  const notes = [523.25, 440, 349.23, 261.63];
  notes.forEach((f, i) => {
    const last = i === notes.length - 1;
    tone({ type: 'triangle', from: f, start: i * 0.17, dur: last ? 0.6 : 0.2, gain: 0.28 });
  });
}

// ---------------------------------------------------------------------------
// Ambience: wind, distant thunder and a music box. Everything routes through
// `master`, so the mute button silences it too.
// ---------------------------------------------------------------------------
let noiseBuf = null;
let ambience = null;

function getNoise() {
  if (noiseBuf) return noiseBuf;
  const len = ctx.sampleRate * 4;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    // slightly brown-tinted noise sounds more like wind than pure white noise
    last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
    data[i] = last * 8 + (Math.random() * 2 - 1) * 0.15;
  }
  return noiseBuf;
}

/** Thunder rumble. strength 0..1 (0.3 is quiet and distant). */
export function playThunder(strength = 0.8) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const dur = 2.2 + strength * 1.8;
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(500, t0);
  lp.frequency.exponentialRampToValueAtTime(70, t0 + dur);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(0.55 * strength, t0 + 0.12);
  // a second, softer swell makes it roll instead of just fading
  amp.gain.exponentialRampToValueAtTime(0.18 * strength, t0 + 0.7);
  amp.gain.exponentialRampToValueAtTime(0.4 * strength, t0 + 1.0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp);
  lp.connect(amp);
  amp.connect(master);
  src.start(t0, Math.random() * 2);
  src.stop(t0 + dur + 0.1);
}

// Music box melody in A minor (harmonic), 3/4 time. [midi note, beats]; 0 = rest.
const MELODY = [
  [81, 1], [76, 1], [72, 1],
  [71, 1], [68, 1], [64, 1],
  [69, 1], [72, 1], [76, 1],
  [75, 2], [0, 1],
  [77, 1], [74, 1], [69, 1],
  [68, 1], [71, 1], [74, 1],
  [72, 2], [71, 1],
  [69, 3],
  [0, 3],
];
const BEAT = 0.46;

function musicBoxNote(midi, when) {
  const f = 440 * Math.pow(2, (midi - 69) / 12) * Math.pow(2, (Math.random() - 0.5) * 0.02); // slightly out of tune
  [
    { mult: 1, gain: 0.07, dur: 1.4 },
    { mult: 4, gain: 0.025, dur: 0.5 },
  ].forEach(({ mult, gain, dur }) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f * mult;
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.exponentialRampToValueAtTime(gain, when + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(amp);
    amp.connect(ambience.bus);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  });
}

/** Starts the quiet looping background. Safe to call more than once. */
export function startAmbience() {
  if (!ctx || ambience) return;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 4); // fade in
  bus.connect(master);
  ambience = { bus, nodes: [], timers: [] };

  // --- Wind: looping noise through a slowly sweeping band-pass, plus a thin howl.
  const addWind = ({ freq, q, level, sweep, sweepRate, gustRate }) => {
    const src = ctx.createBufferSource();
    src.buffer = getNoise();
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.value = level;

    const sweepLfo = ctx.createOscillator();
    sweepLfo.frequency.value = sweepRate;
    const sweepDepth = ctx.createGain();
    sweepDepth.gain.value = sweep;
    sweepLfo.connect(sweepDepth);
    sweepDepth.connect(bp.frequency);

    const gustLfo = ctx.createOscillator();
    gustLfo.frequency.value = gustRate;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = level * 0.8;
    gustLfo.connect(gustDepth);
    gustDepth.connect(amp.gain);

    src.connect(bp);
    bp.connect(amp);
    amp.connect(bus);
    [src, sweepLfo, gustLfo].forEach((n) => n.start());
    ambience.nodes.push(src, sweepLfo, gustLfo);
  };
  addWind({ freq: 450, q: 0.7, level: 0.1, sweep: 250, sweepRate: 0.07, gustRate: 0.11 });
  addWind({ freq: 720, q: 7, level: 0.035, sweep: 260, sweepRate: 0.045, gustRate: 0.08 });

  // --- Distant thunder every so often.
  const scheduleRumble = () => {
    const id = setTimeout(() => {
      playThunder(0.28 + Math.random() * 0.15);
      scheduleRumble();
    }, 14000 + Math.random() * 16000);
    ambience.timers.push(id);
  };
  scheduleRumble();

  // --- Music box: simple look-ahead scheduler so notes stay on time.
  let idx = 0;
  let next = ctx.currentTime + 2.5;
  const tick = () => {
    if (!ctx || !ambience) return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // tab was throttled; resync
    while (next < ctx.currentTime + 1.5) {
      const [midi, beats] = MELODY[idx];
      if (midi) musicBoxNote(midi, next);
      next += beats * BEAT;
      idx = (idx + 1) % MELODY.length;
    }
  };
  tick();
  ambience.timers.push(setInterval(tick, 300));
}

export function stopAmbience() {
  if (!ambience) return;
  ambience.timers.forEach((id) => {
    clearTimeout(id);
    clearInterval(id);
  });
  ambience.nodes.forEach((n) => {
    try {
      n.stop();
    } catch {
      /* already stopped */
    }
  });
  ambience.bus.disconnect();
  ambience = null;
}
