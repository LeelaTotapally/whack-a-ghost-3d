// Tiny WebAudio sound effects. No audio files: every sound is synthesized.
const MUTE_KEY = 'whack-a-ghost-3d:muted';

let ctx = null;
let master = null;
let echoIn = null; // send bus for the echoing golden-ghost "Boooo"
let muted = false;

try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* storage unavailable: start unmuted */
}

// ---------------------------------------------------------------------------
// iPhone / iPad fixes
// On iOS the ringer (silent) switch mutes Web Audio, and audio must be unlocked inside a real tap.
// ---------------------------------------------------------------------------
let silentEl = null;

function isIOS() {
  const ua = navigator.userAgent || '';
  return /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** A tiny silent WAV as a data URI (no file needed). */
function silentWavUri() {
  const rate = 8000;
  const n = rate / 2; // half a second
  const bytes = new Uint8Array(44 + n);
  const dv = new DataView(bytes.buffer);
  const text = (o, str) => [...str].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  dv.setUint32(4, 36 + n, true);
  text(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); // PCM
  dv.setUint16(22, 1, true); // mono
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate, true); // byte rate (8-bit mono)
  dv.setUint16(32, 1, true);
  dv.setUint16(34, 8, true);
  text(36, 'data');
  dv.setUint32(40, n, true);
  bytes.fill(128, 44); // 8-bit silence
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(bin)}`;
}

/**
 * Makes iOS play our sounds even when the ringer switch is on silent. Newer iOS lets us ask for the
 * "playback" audio session. Older iOS only does it while an HTML audio element is playing, so we loop
 * a silent one. Only runs on iOS, and only from inside a tap.
 */
function allowAudioOnSilentSwitch() {
  if (!isIOS()) return;
  try {
    if (navigator.audioSession) {
      navigator.audioSession.type = 'playback';
      return;
    }
    if (!silentEl) {
      silentEl = document.createElement('audio');
      silentEl.src = silentWavUri();
      silentEl.loop = true;
      silentEl.preload = 'auto';
      silentEl.setAttribute('playsinline', '');
      silentEl.setAttribute('x-webkit-airplay', 'deny');
    }
    const p = silentEl.play();
    if (p && p.catch) p.catch(() => {});
  } catch {
    /* not supported: sound still works when the switch is not on silent */
  }
}

/**
 * Creates the AudioContext (if needed) and resumes it. Browsers, iOS Safari most of all, only allow
 * audio after a real tap, click or key press, so call this from one. It is cheap and safe to call
 * many times.
 */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);

      // Echo: a feedback delay that returns to the master gain (so mute covers it).
      echoIn = ctx.createGain();
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.28;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.46;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 1500;
      const wet = ctx.createGain();
      wet.gain.value = 0.6;
      echoIn.connect(delay);
      delay.connect(damp);
      damp.connect(feedback);
      feedback.connect(delay);
      damp.connect(wet);
      wet.connect(master);
    }
    allowAudioOnSilentSwitch();
    // The classic iOS unlock: play one silent sample inside the gesture.
    const b = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    ctx = null;
    return;
  }
  resumeAudio();
}

/** Resumes an existing context that the browser has suspended or interrupted. Never creates one. */
export function resumeAudio() {
  if (!ctx || ctx.state === 'running') return;
  try {
    const p = ctx.resume();
    if (p && p.catch) p.catch(() => {}); // still not allowed: the next tap will try again
  } catch {
    /* ignore */
  }
}

export function isAudioReady() {
  return !!ctx && ctx.state === 'running';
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
  out,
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
  amp.connect(out || master);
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

/**
 * A sung "oo" vowel: a sawtooth through two band-pass formant filters.
 * Used for the ghosts' "Boo!". Set echo to also feed the echo bus.
 */
function voice({ from, to = from, start = 0, dur = 0.4, gain = 0.2, attack = 0.03, vibrato, echo = false, formants = [[310, 5], [820, 5]] }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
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
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  amp.gain.exponentialRampToValueAtTime(gain * 0.7, t0 + dur * 0.6);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  formants.forEach(([f, q], i) => {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = i === 0 ? 2.2 : 1.1;
    osc.connect(bp);
    bp.connect(g);
    g.connect(amp);
  });
  amp.connect(master);
  if (echo && echoIn) amp.connect(echoIn);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** Loud pop when a ghost pops up out of its grave. */
export function playPop() {
  tone({ type: 'sine', from: 760, to: 110, dur: 0.12, gain: 0.55, attack: 0.004 });
  noiseBurst({ dur: 0.05, gain: 0.3, freq: 2500, q: 0.7, attack: 0.002 });
}

/** Short, soft "Boo!" when a white ghost is whacked. */
export function playBoo() {
  noiseBurst({ dur: 0.05, gain: 0.05, freq: 220, q: 0.8, attack: 0.004 }); // the soft "b"
  voice({ from: 235, to: 175, dur: 0.34, gain: 0.17, attack: 0.04 });
  noiseBurst({ start: 0.05, dur: 0.25, gain: 0.025, freq: 1500, q: 0.8, attack: 0.05 }); // breath
}

/** Long, echoing "Boooo!" when the golden ghost pops up. */
export function playBooooo() {
  noiseBurst({ dur: 0.06, gain: 0.08, freq: 250, q: 0.8, attack: 0.004 });
  voice({ from: 330, to: 185, dur: 1.5, gain: 0.3, attack: 0.09, vibrato: { rate: 5, depth: 9 }, echo: true });
  voice({ from: 660, to: 372, dur: 1.4, gain: 0.07, attack: 0.1, vibrato: { rate: 5.5, depth: 14 }, echo: true });
}

/** Quick bright hit when a golden ghost is whacked. */
export function playGoldHit() {
  tone({ type: 'sine', from: 1318, to: 1760, dur: 0.22, gain: 0.2 });
  tone({ type: 'sine', from: 1976, to: 2637, start: 0.05, dur: 0.22, gain: 0.12 });
}

let witchBus = null;

/**
 * Shrieky cackle when a witch pops out of her grave (about as long as she stays up): a string of
 * wobbling "hee" notes with a shrieking swell every few notes and a longer shriek at the end.
 */
export function playWitchLaugh(total = 1.1) {
  if (!ctx || muted) return;
  stopWitchLaugh();
  witchBus = ctx.createGain();
  witchBus.connect(master);
  const out = witchBus;
  const step = 0.13;
  const n = Math.max(4, Math.floor(total / step));
  for (let i = 0; i < n; i++) {
    const base = 720 + 330 * Math.sin(i * 0.9) + (i / n) * 260;
    tone({
      type: 'sawtooth',
      from: base * 1.25,
      to: base * 0.7,
      start: i * step,
      dur: 0.1,
      gain: 0.15,
      attack: 0.01,
      vibrato: { rate: 38, depth: 70 },
      filter: 1500,
      filterType: 'bandpass',
      q: 3,
      out,
    });
    if (i % 4 === 0) {
      tone({ type: 'sawtooth', from: 900, to: 2300, start: i * step, dur: 0.38, gain: 0.07, attack: 0.03, vibrato: { rate: 22, depth: 140 }, filter: 4500, out });
    }
  }
  tone({ type: 'sawtooth', from: 1500, to: 3200, start: Math.max(0, total - 0.4), dur: 0.4, gain: 0.1, attack: 0.04, vibrato: { rate: 26, depth: 180 }, filter: 6000, out });
}

/** Cuts the witch's laugh short (she was whacked, the game paused or the round ended). */
export function stopWitchLaugh() {
  if (!witchBus || !ctx) return;
  const bus = witchBus;
  witchBus = null;
  bus.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  setTimeout(() => bus.disconnect(), 400);
}

/**
 * A shrieky scream when the witch is whacked. One long, continuous cry (no separate notes):
 * a sung "ah" that leaps up to a piercing pitch, then wails down, with a quaver, a shrill layer
 * on top and a rasp underneath so it sounds like a scream and not a tone.
 */
export function playWitchScream() {
  const ah = [[800, 6], [1250, 6], [2600, 8]];
  voice({ from: 1000, to: 2300, dur: 0.2, gain: 0.3, attack: 0.012, formants: ah, vibrato: { rate: 10, depth: 50 } });
  voice({ from: 2300, to: 850, start: 0.18, dur: 0.95, gain: 0.3, attack: 0.02, formants: ah, vibrato: { rate: 11, depth: 90 } });
  // shrill, piercing layer: leaps up, then falls with the voice
  tone({ type: 'sawtooth', from: 2600, to: 4300, dur: 0.2, gain: 0.08, attack: 0.01, vibrato: { rate: 18, depth: 180 }, filter: 7000 });
  tone({ type: 'sawtooth', from: 4300, to: 1700, start: 0.18, dur: 0.95, gain: 0.07, attack: 0.02, vibrato: { rate: 17, depth: 160 }, filter: 7000 });
  noiseBurst({ dur: 1.1, gain: 0.1, freq: 3600, q: 0.9, attack: 0.02 });
}

/** Dark swoosh with a rising whisper-tone when the witch casts a curse. */
export function playCurse() {
  tone({ type: 'sawtooth', from: 280, to: 70, dur: 1.1, gain: 0.18, attack: 0.05, vibrato: { rate: 7, depth: 20 }, filter: 900 });
  tone({ type: 'triangle', from: 300, to: 1300, dur: 1.1, gain: 0.07, attack: 0.25, vibrato: { rate: 12, depth: 70 } });
  noiseBurst({ dur: 1.0, gain: 0.12, freq: 650, q: 0.8, attack: 0.12 });
}

/** Splitter ghost: a crack, two pitches pulling apart, then two little pops. */
export function playSplit() {
  noiseBurst({ dur: 0.08, gain: 0.2, freq: 3500, q: 0.8, filterType: 'highpass', attack: 0.002 });
  tone({ type: 'triangle', from: 520, to: 1040, dur: 0.28, gain: 0.2 });
  tone({ type: 'triangle', from: 520, to: 260, dur: 0.28, gain: 0.2 });
  tone({ type: 'sine', from: 1000, to: 350, start: 0.16, dur: 0.14, gain: 0.22, attack: 0.004 });
  tone({ type: 'sine', from: 700, to: 250, start: 0.23, dur: 0.14, gain: 0.22, attack: 0.004 });
}

/** Bomber ghost: a deep thump, a rolling noise blast that falls away, and a crackle. */
export function playExplosion() {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3000, t0);
  lp.frequency.exponentialRampToValueAtTime(90, t0 + 0.9);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(0.6, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
  src.connect(lp);
  lp.connect(amp);
  amp.connect(master);
  src.start(t0, Math.random() * 2);
  src.stop(t0 + 1.1);
  tone({ type: 'sine', from: 130, to: 32, dur: 0.75, gain: 0.6, attack: 0.005 });
  noiseBurst({ start: 0.04, dur: 0.5, gain: 0.25, freq: 1500, q: 0.7, filterType: 'highpass', attack: 0.004 });
}

/** Freezer ghost: glassy high notes with a long ring and an icy shimmer. */
export function playIceChime() {
  [2093, 2637, 3136, 3951].forEach((f, i) => {
    tone({ type: 'sine', from: f, start: i * 0.07, dur: 1.0, gain: 0.14 });
    tone({ type: 'triangle', from: f * 1.5, start: i * 0.07, dur: 0.5, gain: 0.04 });
  });
  noiseBurst({ start: 0.02, dur: 0.5, gain: 0.05, freq: 7000, q: 0.8, filterType: 'highpass', attack: 0.01 });
}

/** A quick whoosh with a little wobble when a ghost and a witch trade graves. */
export function playSwap() {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 2;
  bp.frequency.setValueAtTime(500, t0);
  bp.frequency.exponentialRampToValueAtTime(2600, t0 + 0.32);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(0.22, t0 + 0.08);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
  src.connect(bp);
  bp.connect(amp);
  amp.connect(master);
  src.start(t0, Math.random() * 2);
  src.stop(t0 + 0.45);
  tone({ type: 'triangle', from: 380, to: 760, dur: 0.18, gain: 0.08, vibrato: { rate: 14, depth: 30 } });
  tone({ type: 'triangle', from: 760, to: 380, start: 0.16, dur: 0.18, gain: 0.08, vibrato: { rate: 14, depth: 30 } });
}

/** Rising chime when the double-points combo activates. */
export function playComboChime() {
  [784, 988, 1175, 1568].forEach((f, i) => {
    tone({ type: 'sine', from: f, start: i * 0.08, dur: 0.55, gain: 0.18 });
    tone({ type: 'triangle', from: f * 2, start: i * 0.08, dur: 0.3, gain: 0.05 });
  });
}

/** Sparkle: a run of random high twinkles over a quick rising sweep. */
export function playSparkle(quiet = false) {
  const v = quiet ? 0.5 : 1;
  tone({ type: 'triangle', from: 900, to: 3200, dur: 0.3, gain: 0.08 * v });
  for (let i = 0; i < (quiet ? 3 : 8); i++) {
    tone({ type: 'sine', from: 1800 + Math.random() * 2600, start: i * 0.045, dur: 0.26, gain: 0.11 * v });
  }
}

/** Deep growl when the boss appears. */
export function playBossGrowl() {
  tone({ type: 'sawtooth', from: 64, to: 42, dur: 1.3, gain: 0.38, attack: 0.08, vibrato: { rate: 22, depth: 7 }, filter: 280 });
  tone({ type: 'square', from: 32, to: 24, dur: 1.2, gain: 0.2, attack: 0.1, filter: 160 });
  noiseBurst({ dur: 1.1, gain: 0.2, freq: 350, q: 0.6, filterType: 'lowpass', attack: 0.1 });
}

/** Heavy thud when the boss takes a hit. */
export function playBossHit() {
  tone({ type: 'sine', from: 170, to: 52, dur: 0.22, gain: 0.45, attack: 0.004 });
  noiseBurst({ dur: 0.15, gain: 0.2, freq: 700, q: 0.7, filterType: 'lowpass', attack: 0.004 });
}

/** Big triumphant fanfare when the boss is defeated. */
export function playBossDefeat() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    tone({ type: 'triangle', from: f, start: i * 0.12, dur: 0.3, gain: 0.24 });
    tone({ type: 'square', from: f, start: i * 0.12, dur: 0.3, gain: 0.05, filter: 2400 });
  });
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
    tone({ type: 'triangle', from: f, start: 0.52, dur: 1.1, gain: 0.16 });
  });
  tone({ type: 'sine', from: 130.8, start: 0.52, dur: 1.1, gain: 0.3 });
  tone({ type: 'triangle', from: 2093, start: 0.55, dur: 0.9, gain: 0.05 });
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

let whiteBuf = null;
function getWhite() {
  if (whiteBuf) return whiteBuf;
  const len = ctx.sampleRate * 3;
  whiteBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = whiteBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return whiteBuf;
}

/** Sends a node to the ambience bus, on a random side so it seems to come from the room. */
function placeInRoom(node) {
  if (!ambience) return;
  if (ctx.createStereoPanner) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    node.connect(pan);
    pan.connect(ambience.bus);
  } else {
    node.connect(ambience.bus);
  }
}

/** A faint breathy whisper: white noise through two moving vowel formants, in 3 to 5 soft syllables. */
function whisper() {
  if (!ctx || !ambience) return;
  const t0 = ctx.currentTime + 0.05;
  const syllables = 3 + Math.floor(Math.random() * 3);
  const step = 0.24 + Math.random() * 0.1;
  const dur = syllables * step + 0.35;
  const vowels = [[500, 1500], [350, 2300], [700, 1200], [300, 2000], [550, 1800]];

  const src = ctx.createBufferSource();
  src.buffer = getWhite();
  src.loop = true;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);

  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass';
  f1.Q.value = 3.5;
  const f2 = ctx.createBiquadFilter();
  f2.type = 'bandpass';
  f2.Q.value = 5;
  const g2 = ctx.createGain();
  g2.gain.value = 0.7;
  const hiss = ctx.createBiquadFilter(); // the "sss" of a whisper
  hiss.type = 'bandpass';
  hiss.frequency.value = 5500;
  hiss.Q.value = 1.2;
  const g3 = ctx.createGain();
  g3.gain.value = 0.35;
  src.connect(f1);
  src.connect(f2);
  src.connect(hiss);
  f1.connect(amp);
  f2.connect(g2);
  g2.connect(amp);
  hiss.connect(g3);
  g3.connect(amp);

  for (let i = 0; i < syllables; i++) {
    const ts = t0 + i * step;
    const [a, b] = vowels[Math.floor(Math.random() * vowels.length)];
    f1.frequency.setTargetAtTime(a, ts, 0.04);
    f2.frequency.setTargetAtTime(b, ts, 0.04);
    amp.gain.setTargetAtTime(0.9, ts, 0.03);
    amp.gain.setTargetAtTime(0.0001, ts + step * 0.55, 0.05);
  }
  amp.gain.setTargetAtTime(0.0001, t0 + dur, 0.1);
  placeInRoom(amp);
  src.start(t0);
  src.stop(t0 + dur + 0.3);
}

/** An old-house creak: a jittery low sawtooth through a sharp resonance, like wood slipping and sticking. */
function creak() {
  if (!ctx || !ambience) return;
  const t0 = ctx.currentTime + 0.05;
  const dur = 0.8 + Math.random() * 1.0;
  const base = 70 + Math.random() * 60;
  const glide = (Math.random() < 0.5 ? 1 : -1) * (0.3 + Math.random() * 0.4);
  const N = 60;
  const freq = new Float32Array(N);
  const level = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    freq[i] = base * (1 + glide * k) * (1 + (Math.random() - 0.5) * 0.3); // stick-slip jitter
    level[i] = Math.sin(Math.PI * k) * (0.35 + 0.65 * Math.random()) * 0.3;
  }
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueCurveAtTime(freq, t0, dur);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 400 + Math.random() * 500;
  bp.Q.value = 10;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  const amp = ctx.createGain();
  amp.gain.value = 0;
  amp.gain.setValueCurveAtTime(level, t0, dur);
  osc.connect(bp);
  bp.connect(lp);
  lp.connect(amp);
  placeInRoom(amp);
  osc.start(t0);
  osc.stop(t0 + dur + 0.1);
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
const BEAT_CALM = 0.64; // slow, calm music at the start of the round
const BEAT_TENSE = 0.27; // fast, tense music at the climax
const lerp = (a, b, t) => a + (b - a) * t;
let ambTension = 0; // 0 calm .. 1 climax, set by the game

function musicBoxNote(midi, when, vol = 1) {
  const detune = 0.02 + 0.04 * ambTension; // more out of tune as it gets tense
  const f = 440 * Math.pow(2, (midi - 69) / 12) * Math.pow(2, (Math.random() - 0.5) * detune);
  [
    { mult: 1, gain: 0.07 * vol, dur: lerp(1.4, 0.8, ambTension) },
    { mult: 4, gain: 0.025 * vol, dur: 0.5 },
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

  // Wind and the tension drone each get their own level control.
  const windBus = ctx.createGain();
  windBus.connect(bus);
  ambience.windBus = windBus;
  const droneGain = ctx.createGain();
  droneGain.gain.value = 0;
  droneGain.connect(bus);
  ambience.droneGain = droneGain;
  const droneLp = ctx.createBiquadFilter();
  droneLp.type = 'lowpass';
  droneLp.frequency.value = 220;
  droneLp.connect(droneGain);
  [[55, 'sine'], [82.4, 'sawtooth'], [58, 'sine']].forEach(([f, type]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f; // 55 and 58 Hz beat against each other: an uneasy throb
    o.connect(droneLp);
    o.start();
    ambience.nodes.push(o);
  });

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
    amp.connect(windBus);
    [src, sweepLfo, gustLfo].forEach((n) => n.start());
    ambience.nodes.push(src, sweepLfo, gustLfo);
  };
  addWind({ freq: 450, q: 0.7, level: 0.1, sweep: 250, sweepRate: 0.07, gustRate: 0.11 });
  addWind({ freq: 720, q: 7, level: 0.035, sweep: 260, sweepRate: 0.045, gustRate: 0.08 });

  // --- Distant thunder every so often.
  const scheduleRumble = () => {
    const gap = (14000 + Math.random() * 16000) * (1 - 0.6 * Math.min(1, Math.max(0, (ambTension - 0.3) / 0.5)));
    const id = setTimeout(() => {
      playThunder(0.28 + Math.random() * 0.15 + 0.12 * ambTension);
      scheduleRumble();
    }, gap);
    ambience.timers.push(id);
  };
  scheduleRumble();

  // --- Faint whispers and old-house creaks, quietly under the wind and music.
  //     They go through the ambience bus, so mute covers them. They come a bit more often as the tension grows.
  const scheduleSpooks = (fn, minMs, spanMs, firstMs) => {
    const next = (delay) => {
      const id = setTimeout(() => {
        fn();
        next((minMs + Math.random() * spanMs) * (1 - 0.5 * Math.min(1, ambTension)));
      }, delay);
      ambience.timers.push(id);
    };
    next(firstMs);
  };
  scheduleSpooks(whisper, 8000, 9000, 5000);
  scheduleSpooks(creak, 11000, 11000, 9000);

  // --- Music box: simple look-ahead scheduler so notes stay on time.
  let idx = 0;
  let next = ctx.currentTime + 2.5;
  const tick = () => {
    if (!ctx || !ambience) return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // tab was throttled; resync
    while (next < ctx.currentTime + 1.5) {
      const [midi, beats] = MELODY[idx];
      if (midi) {
        musicBoxNote(midi, next, 1 + 0.4 * ambTension);
        // a clashing tritone above creeps in as the tension grows
        if (ambTension > 0.5 && Math.random() < (ambTension - 0.5) * 1.2) musicBoxNote(midi + 6, next, 0.5);
      }
      next += beats * lerp(BEAT_CALM, BEAT_TENSE, ambTension);
      idx = (idx + 1) % MELODY.length;
    }
  };
  tick();
  ambience.timers.push(setInterval(tick, 300));
  setAmbienceTension(ambTension);
}

/** 0 = calm, 1 = climax: speeds up the music, adds a drone and clashing notes, makes the wind and thunder stronger. */
export function setAmbienceTension(t) {
  ambTension = t;
  if (!ambience || !ctx) return;
  const now = ctx.currentTime;
  ambience.windBus.gain.setTargetAtTime(1 + 0.9 * t, now, 0.6);
  ambience.droneGain.gain.setTargetAtTime(0.07 * Math.min(1, Math.max(0, (t - 0.3) / 0.7)), now, 0.8);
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
