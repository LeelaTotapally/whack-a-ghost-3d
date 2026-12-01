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

/** Plays one enveloped oscillator note. */
function tone({ type = 'sine', from, to = from, start = 0, dur = 0.15, gain = 0.3, filter }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  let node = osc;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    osc.connect(f);
    node = f;
  }
  node.connect(amp);
  amp.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** Short bubbly pop for a normal ghost. */
export function playPop() {
  tone({ type: 'sine', from: 640, to: 180, dur: 0.13, gain: 0.35 });
  tone({ type: 'triangle', from: 1100, to: 400, dur: 0.06, gain: 0.12 });
}

/** Bright rising chime for the golden ghost. */
export function playChime() {
  [880, 1174.7, 1568].forEach((f, i) => {
    tone({ type: 'sine', from: f, start: i * 0.07, dur: 0.5, gain: 0.22 });
    tone({ type: 'sine', from: f * 2, start: i * 0.07, dur: 0.3, gain: 0.06 });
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
