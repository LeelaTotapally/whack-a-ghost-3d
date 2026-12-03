import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameScene, ROUND_SECONDS } from './GameScene.js';
import {
  unlockAudio,
  resumeAudio,
  isMuted,
  setMuted as saveMuted,
  playPop,
  playBoo,
  playBooooo,
  playGoldHit,
  playWitchLaugh,
  playWitchScream,
  stopWitchLaugh,
  playComboChime,
  playCurse,
  playSplit,
  playSwap,
  playExplosion,
  playIceChime,
  playSparkle,
  playBossGrowl,
  playBossHit,
  playBossDefeat,
  playGameOver,
  playThunder,
  startAmbience,
  stopAmbience,
  setAmbienceTension,
} from './audio.js';

// What the player sees for each curse the witches can cast.
const CURSE_NAMES = { fog: 'Fog!', speed: 'Faster ghosts!', dark: 'Darkness!', flip: 'Upside down!' };
const CURSE_CHIPS = { fog: 'thick fog', speed: 'faster ghosts', dark: 'darkness', flip: 'upside down' };

const SCORES_KEY = 'whack-a-ghost-3d:scores';
const OLD_BEST_KEY = 'whack-a-ghost-3d:best'; // from earlier versions; migrated into the top list
const TOP_N = 5;

/** Top scores, highest first. Falls back to the old single best score once. */
function loadScores() {
  try {
    const raw = JSON.parse(localStorage.getItem(SCORES_KEY));
    if (Array.isArray(raw)) {
      return raw.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => b - a).slice(0, TOP_N);
    }
    const old = parseInt(localStorage.getItem(OLD_BEST_KEY), 10);
    return Number.isFinite(old) && old > 0 ? [old] : [];
  } catch {
    return [];
  }
}

function saveScores(list) {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable (private mode etc.); scores just won't persist */
  }
}

/** A random jagged bolt from the top of the screen, in a 100x100 viewBox. */
function makeBolt() {
  let x = 12 + Math.random() * 76;
  let y = 0;
  const pts = [[x, y]];
  const branch = [];
  const steps = 9;
  const branchAt = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < steps; i++) {
    x += (Math.random() - 0.5) * 12;
    y += 4.5 + Math.random() * 3;
    pts.push([x, y]);
    if (i === branchAt) {
      let bx = x;
      let by = y;
      branch.push([bx, by]);
      const dir = Math.random() < 0.5 ? -1 : 1;
      for (let j = 0; j < 3; j++) {
        bx += dir * (3 + Math.random() * 5);
        by += 3 + Math.random() * 3;
        branch.push([bx, by]);
      }
    }
  }
  const toStr = (a) => a.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  return { main: toStr(pts), branch: branch.length ? toStr(branch) : null };
}

export default function App() {
  const mountRef = useRef(null);
  const appRef = useRef(null);
  const gameRef = useRef(null);
  const scoresRef = useRef(loadScores());

  const [phase, setPhase] = useState('start'); // start | playing | over
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(ROUND_SECONDS);
  const [scores, setScores] = useState(scoresRef.current);
  const [newBest, setNewBest] = useState(false);
  const [rank, setRank] = useState(-1);
  const [pops, setPops] = useState([]);
  const [webglError, setWebglError] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(isMuted());
  const [bolt, setBolt] = useState(null);
  const [combo, setCombo] = useState({ streak: 0, active: false });
  const [boost, setBoost] = useState(0);
  const [boss, setBoss] = useState(null);
  const [curse, setCurse] = useState(null);
  const [freeze, setFreeze] = useState(0);
  const [boom, setBoom] = useState(null);
  const [curseMsg, setCurseMsg] = useState(null);
  const timersRef = useRef([]);

  const best = scores[0] || 0;

  useEffect(() => {
    let game;
    try {
      game = new GameScene(mountRef.current, {
        onScore: setScore,
        onTime: setTime,
        onPause: (v) => {
          if (v) stopWitchLaugh();
          setPaused(v);
        },
        onCombo: ({ streak, active, activated }) => {
          setCombo({ streak, active });
          if (activated) playComboChime();
        },
        onBoost: ({ left }) => setBoost(left),
        onAtmosphere: ({ tension, red }) => {
          setAmbienceTension(tension);
          const el = appRef.current;
          if (el) {
            el.style.setProperty('--tension', tension.toFixed(3));
            el.style.setProperty('--red', red.toFixed(3));
          }
        },
        onBoss: setBoss,
        onFreeze: (f) => setFreeze(f ? f.left : 0),
        onSwap: playSwap,
        onCurse: (c) => {
          setCurse(c ? { type: c.type, left: c.left } : null);
          if (c && c.started) {
            playCurse();
            const id = Math.random();
            setCurseMsg({ id, type: c.type });
            timersRef.current.push(setTimeout(() => setCurseMsg((m) => (m && m.id === id ? null : m)), 2800));
          }
        },
        onSpawn: ({ kind }) => {
          if (kind === 'ghost' || kind === 'mini' || kind === 'splitter' || kind === 'bomber' || kind === 'freezer') playPop();
          else if (kind === 'golden') {
            playPop();
            playBooooo();
          } else if (kind === 'boss') {
            playPop();
            playBossGrowl();
          } else if (kind === 'pumpkin') playSparkle(true);
          else if (kind === 'witch') playWitchLaugh();
        },
        onLightning: ({ golden, delay, strength }) => {
          const id = Math.random();
          setBolt({ id, golden, ...makeBolt() });
          timersRef.current.push(
            setTimeout(() => setBolt((b) => (b && b.id === id ? null : b)), 900),
            setTimeout(() => playThunder(strength ?? (golden ? 1 : 0.7)), delay * 1000)
          );
        },
        onWhack: ({ kind, points, mult, hit, defeated, power, x, y, golden }) => {
          let text;
          let cls = '';
          if (hit) {
            playBossHit();
            text = 'HIT!';
            cls = 'bad';
          } else if (power === 'splitter') {
            playSplit();
            text = `SPLIT! +${points}`;
            cls = 'pw-split';
          } else if (power === 'bomber') {
            playExplosion();
            text = `BOOM! +${points}`;
            cls = 'pw-bomb';
            const id = Math.random();
            setBoom(id);
            timersRef.current.push(setTimeout(() => setBoom((b) => (b === id ? null : b)), 700));
          } else if (power === 'freezer') {
            playIceChime();
            text = `FROZEN! +${points}`;
            cls = 'pw-freeze';
          } else if (kind === 'pumpkin') {
            playSparkle();
            text = '\u00D72 POINTS!';
            cls = 'gold';
          } else if (kind === 'witch') {
            stopWitchLaugh(); // her pop-up laugh stops, and she screams
            playWitchScream();
            text = 'CURSED!';
            cls = 'witch';
          } else if (kind === 'boss') {
            if (defeated) playBossDefeat();
            text = `+${points}`;
            cls = 'witch';
          } else {
            if (golden) playGoldHit();
            else playBoo();
            text = `+${points}`;
            cls = golden ? 'gold' : '';
          }
          if (mult === 2 && points > 0) cls += ' double';
          const id = performance.now() + Math.random();
          setPops((p) => [...p, { id, text, cls, x, y }]);
          setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 800);
        },
        onEnd: (finalScore) => {
          stopWitchLaugh();
          playGameOver();
          setPaused(false);
          const prev = scoresRef.current;
          const isBest = finalScore > (prev[0] || 0);
          const next = finalScore > 0 ? [...prev, finalScore].sort((a, b) => b - a).slice(0, TOP_N) : prev;
          scoresRef.current = next;
          saveScores(next);
          setScores(next);
          setRank(finalScore > 0 ? next.indexOf(finalScore) : -1);
          setNewBest(isBest);
          setPhase('over');
        },
      });
    } catch (err) {
      console.error(err);
      setWebglError(true);
      return undefined;
    }
    gameRef.current = game;
    return () => {
      timersRef.current.forEach(clearTimeout);
      stopAmbience();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  // Unlock audio on the first real interaction, before the round starts. iPhones only count a finished
  // tap (touchend, click or pointerup) or a key press, not touchstart or pointerdown, so we listen
  // for those. Also try to resume when the tab returns, because iOS suspends audio in the background.
  useEffect(() => {
    const unlock = () => unlockAudio();
    const events = ['touchend', 'click', 'pointerup', 'keydown'];
    events.forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));
    const onVisible = () => {
      if (!document.hidden) resumeAudio();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      events.forEach((e) => window.removeEventListener(e, unlock, { capture: true }));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const startGame = useCallback(() => {
    unlockAudio();
    startAmbience();
    setNewBest(false);
    setRank(-1);
    setCurse(null);
    setCurseMsg(null);
    setFreeze(0);
    setBoom(null);
    setPops([]);
    setPhase('playing');
    gameRef.current?.start();
  }, []);

  const togglePause = useCallback(() => {
    gameRef.current?.togglePause();
  }, []);

  const toggleMute = useCallback(() => {
    unlockAudio();
    setMuted((m) => {
      saveMuted(!m);
      return !m;
    });
  }, []);

  // P toggles pause while a round is in progress.
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        gameRef.current?.togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const urgent = phase === 'playing' && time < 10;

  return (
    <div className="app" ref={appRef}>
      <div className="stage" ref={mountRef} />

      {/* The camera looks down at the graves, so the moon is drawn on screen: pale, then blood-red. */}
      <div className="moon" aria-hidden="true">
        <div className="moon-disc pale" />
        <div className="moon-disc blood" />
      </div>
      <div className="vignette" aria-hidden="true" />
      <div className={`curse-fog ${curse && curse.type === 'fog' ? 'on' : ''}`} aria-hidden="true" />
      <div className={`curse-speed ${curse && curse.type === 'speed' ? 'on' : ''}`} aria-hidden="true" />
      <div className={`curse-dark ${curse && curse.type === 'dark' ? 'on' : ''}`} aria-hidden="true" />
      <div className={`freeze-frost ${freeze > 0 ? 'on' : ''}`} aria-hidden="true" />
      {boom && <div className="boom-flash" key={boom} aria-hidden="true" />}

      {bolt && (
        <div className="bolt-layer" aria-hidden="true" key={bolt.id}>
          <div className={`bolt-flash ${bolt.golden ? 'golden' : ''}`} />
          <svg className={`bolt-svg ${bolt.golden ? 'golden' : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline points={bolt.main} />
            {bolt.branch && <polyline points={bolt.branch} />}
          </svg>
        </div>
      )}

      {webglError && (
        <div className="overlay">
          <div className="panel">
            <h1 className="title small">Whack-a-Ghost 3D</h1>
            <p className="hint">This game needs WebGL, which your browser or device doesn't support.</p>
          </div>
        </div>
      )}

      {phase === 'playing' && (
        <div className="hud" aria-live="off">
          <div className="hud-box">
            <span className="hud-label">Score</span>
            <span className="hud-value">{score}</span>
          </div>
          <div className={`hud-box timer ${urgent ? 'urgent' : ''}`}>
            <span className="hud-label">Time</span>
            <span className="hud-value">{time}</span>
          </div>
          <div className="hud-box">
            <span className="hud-label">Best</span>
            <span className="hud-value">{Math.max(best, score)}</span>
          </div>
        </div>
      )}

      {phase === 'playing' && (combo.streak > 0 || boost > 0 || boss || curse || freeze > 0) && (
        <div className="status-row" aria-live="off">
          {combo.streak > 0 && (
            <div className={`chip combo ${combo.active ? 'active' : ''}`}>
              Combo {combo.streak}
              {combo.active ? ' \u00B7 \u00D72 points!' : ' / 3'}
            </div>
          )}
          {curse && (
            <div className="chip curse">
              Cursed {'\u00B7'} {CURSE_CHIPS[curse.type]} {'\u00B7'} {curse.left}s
            </div>
          )}
          {freeze > 0 && <div className="chip freeze">Time frozen {'\u00B7'} {freeze}s</div>}
          {boost > 0 && <div className="chip boost">Pumpkin power \u00D72 \u00B7 {boost}s</div>}
          {boss && (
            <div className="chip boss">
              BOSS {'\u2665'.repeat(boss.hp)}
              {'\u2661'.repeat(boss.max - boss.hp)}
            </div>
          )}
        </div>
      )}

      {curseMsg && phase === 'playing' && (
        <div className="curse-msg" key={curseMsg.id} aria-live="polite">
          <div className="curse-title">The witch cursed you!</div>
          <div className="curse-sub">{CURSE_NAMES[curseMsg.type]}</div>
        </div>
      )}

      {pops.map((p) => (
        <div key={p.id} className={`pop ${p.cls}`} style={{ left: p.x, top: p.y }}>
          {p.text}
        </div>
      ))}

      {phase === 'playing' && paused && (
        <button className="overlay pause-overlay" onClick={togglePause} autoFocus>
          <span className="paused-title">Paused</span>
          <span className="paused-hint">Paused &mdash; tap to resume</span>
        </button>
      )}

      <div className="controls">
        {phase === 'playing' && (
          <button
            className="icon-btn"
            onClick={(e) => {
              togglePause();
              e.currentTarget.blur();
            }}
            aria-label={paused ? 'Resume (P)' : 'Pause (P)'}
            title={paused ? 'Resume (P)' : 'Pause (P)'}
          >
            {paused ? '\u25B6' : '\u275A\u275A'}
          </button>
        )}
        <button
          className="icon-btn"
          onClick={(e) => {
            toggleMute();
            e.currentTarget.blur();
          }}
          aria-label={muted ? 'Unmute' : 'Mute'}
          aria-pressed={muted}
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? '\u{1F507}' : '\u{1F50A}'}
        </button>
      </div>

      {phase === 'start' && !webglError && (
        <div className="overlay">
          <div className="panel">
            <div className="emoji" aria-hidden="true">👻</div>
            <h1 className="title">
              Whack-a-Ghost <span>3D</span>
            </h1>
            <p className="hint">
              Whack the ghosts as they rise from the graves. <b className="goldtxt">Golden ghost</b> +5, and a boss in
              the last 10 seconds. Rare powered ghosts: <b className="splittxt">purple</b> splits in two,{' '}
              <b className="bombtxt">red</b> blows up every ghost, <b className="freezetxt">icy blue</b> freezes time.
              Three ghosts in a row doubles your points, and so does the glowing pumpkin. Leave
              the <b className="witchtxt">witches</b> alone: whack one and she curses you. Ghosts and witches sometimes
              trade graves, so watch closely. {ROUND_SECONDS} seconds. P
              pauses.
            </p>
            <div className="scores">
              <div className="scores-title">Top scores</div>
              {scores.length ? (
                <ol>
                  {scores.map((v, i) => (
                    <li key={i} className={i === 0 ? 'top' : ''}>
                      <span className="rank">{i + 1}.</span>
                      <span className="val">{v}</span>
                      {i === 0 && <span className="tag">best</span>}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="none">No scores yet</div>
              )}
            </div>
            <button className="btn" onClick={startGame} autoFocus>
              Play
            </button>
          </div>
        </div>
      )}

      {phase === 'over' && (
        <div className="overlay">
          <div className="panel">
            <h2 className="title small">Time's up!</h2>
            <div className="final-label">Final score</div>
            <div className="final-score">{score}</div>
            {newBest ? (
              <div className="newbest">New best score!</div>
            ) : (
              <>
                <div className="best">Best score: <b>{best}</b></div>
                {rank >= 0 && <div className="rankline">You are #{rank + 1} in the top {TOP_N}</div>}
              </>
            )}
            <button className="btn" onClick={startGame} autoFocus>
              Play again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
