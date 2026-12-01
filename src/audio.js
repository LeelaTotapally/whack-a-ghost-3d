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
