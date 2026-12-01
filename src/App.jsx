import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameScene, ROUND_SECONDS } from './GameScene.js';
import {
  unlockAudio,
  isMuted,
  setMuted as saveMuted,
  playPop,
  playBoo,
  playBooooo,
  playGoldHit,
  playWitchLaugh,
  playWitchShriek,
  playComboChime,
  playSparkle,
  playBossGrowl,
  playBossHit,
  playBossDefeat,
  playBuzz,
  playGameOver,
  playThunder,
  startAmbience,
  stopAmbience,
} from './audio.js';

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

// The mallet's head centre, in its own box, when it is at the impact pose.
const MALLET_HEAD_X = 40;
const MALLET_HEAD_Y = 115;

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
  const gameRef = useRef(null);
  const scoresRef = useRef(loadScores());
  const malletRef = useRef(null);
  const malletInnerRef = useRef(null);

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
  const timersRef = useRef([]);

  const best = scores[0] || 0;

  useEffect(() => {
    let game;
    try {
      game = new GameScene(mountRef.current, {
        onScore: setScore,
        onTime: setTime,
        onPause: setPaused,
        onCombo: ({ streak, active, activated }) => {
          setCombo({ streak, active });
          if (activated) playComboChime();
        },
        onBoost: ({ left }) => setBoost(left),
        onBoss: setBoss,
        onSpawn: ({ kind }) => {
          if (kind === 'ghost') playPop();
          else if (kind === 'golden') {
            playPop();
            playBooooo();
          } else if (kind === 'boss') {
            playPop();
            playBossGrowl();
          } else if (kind === 'pumpkin') playSparkle(true);
          else if (kind === 'witch') playWitchLaugh();
        },
        onLightning: ({ golden, delay }) => {
          const id = Math.random();
          setBolt({ id, golden, ...makeBolt() });
          timersRef.current.push(
            setTimeout(() => setBolt((b) => (b && b.id === id ? null : b)), 900),
            setTimeout(() => playThunder(golden ? 1 : 0.7), delay * 1000)
          );
        },
        onWhack: ({ kind, points, mult, hit, defeated, x, y, golden }) => {
          let text;
          let cls = '';
          if (hit) {
            playBossHit();
            text = 'HIT!';
            cls = 'bad';
          } else if (kind === 'bat') {
            playBuzz();
            text = `\u2212${-points}`;
            cls = 'bad';
          } else if (kind === 'pumpkin') {
            playSparkle();
            text = '\u00D72 POINTS!';
            cls = 'gold';
          } else if (kind === 'witch') {
            playWitchShriek();
            text = `+${points}`;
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

  const startGame = useCallback(() => {
    unlockAudio();
    startAmbience();
    setNewBest(false);
    setRank(-1);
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

  // The mallet replaces the cursor over the game while a round is running.
  const malletActive = phase === 'playing' && !paused;
  useEffect(() => {
    const stage = mountRef.current;
    const el = malletRef.current;
    const inner = malletInnerRef.current;
    if (!stage || !el || !inner) return undefined;
    stage.classList.toggle('no-cursor', malletActive);
    el.style.opacity = '0';
    if (!malletActive) return undefined;

    let hideTimer;
    const place = (e) => {
      el.style.transform = `translate(${e.clientX - MALLET_HEAD_X}px, ${e.clientY - MALLET_HEAD_Y}px)`;
      el.style.opacity = '1';
      clearTimeout(hideTimer);
    };
    const onDown = (e) => {
      place(e);
      inner.classList.remove('swing');
      void inner.offsetWidth; // restart the animation
      inner.classList.add('swing');
    };
    const onUp = (e) => {
      if (e.pointerType === 'touch') hideTimer = setTimeout(() => (el.style.opacity = '0'), 600);
    };
    const onLeave = () => {
      el.style.opacity = '0';
    };
    stage.addEventListener('pointermove', place);
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointerleave', onLeave);
    return () => {
      clearTimeout(hideTimer);
      stage.classList.remove('no-cursor');
      stage.removeEventListener('pointermove', place);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointerleave', onLeave);
    };
  }, [malletActive]);

  const urgent = phase === 'playing' && time < 10;

  return (
    <div className="app">
      <div className="stage" ref={mountRef} />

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

      {phase === 'playing' && (combo.streak > 0 || boost > 0 || boss) && (
        <div className="status-row" aria-live="off">
          {combo.streak > 0 && (
            <div className={`chip combo ${combo.active ? 'active' : ''}`}>
              Combo {combo.streak}
              {combo.active ? ' \u00B7 \u00D72 points!' : ' / 3'}
            </div>
          )}
          {boost > 0 && <div className="chip boost">Pumpkin power \u00D72 \u00B7 {boost}s</div>}
          {boss && (
            <div className="chip boss">
              BOSS {'\u2665'.repeat(boss.hp)}
              {'\u2661'.repeat(boss.max - boss.hp)}
            </div>
          )}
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
              Whack the ghosts as they rise from the graves. <b className="goldtxt">Golden ghost</b> +5, the witch on
              her broom +10, and a boss in the last 10 seconds. Three ghosts in a row doubles your points, and so does
              the glowing pumpkin. Avoid the <b className="battxt">bats</b> (&minus;2). {ROUND_SECONDS} seconds. P pauses.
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

      <div className="mallet" ref={malletRef} aria-hidden="true">
        <svg className="mallet-inner" ref={malletInnerRef} viewBox="0 0 150 170" width="150" height="170">
          <defs>
            <radialGradient id="malletPumpkin" cx="38%" cy="32%" r="75%">
              <stop offset="0" stopColor="#fdba74" />
              <stop offset="1" stopColor="#ea580c" />
            </radialGradient>
          </defs>
          <line x1="60" y1="100" x2="132" y2="22" stroke="#5a3719" strokeWidth="12" strokeLinecap="round" />
          <line x1="60" y1="100" x2="132" y2="22" stroke="#8a5a30" strokeWidth="4" strokeLinecap="round" />
          <line x1="114" y1="42" x2="134" y2="20" stroke="#1f120a" strokeWidth="13" strokeLinecap="round" />
          <ellipse cx="40" cy="115" rx="40" ry="33" fill="url(#malletPumpkin)" stroke="#9a3412" strokeWidth="2" />
          <path d="M40 82 C26 100 26 130 40 148" fill="none" stroke="#c2410c" strokeWidth="2" />
          <path d="M40 82 C54 100 54 130 40 148" fill="none" stroke="#c2410c" strokeWidth="2" />
          <path d="M22 88 C8 105 10 128 24 142" fill="none" stroke="#c2410c" strokeWidth="1.5" />
          <path d="M58 88 C72 105 70 128 56 142" fill="none" stroke="#c2410c" strokeWidth="1.5" />
          <path d="M36 84 Q38 72 50 70" fill="none" stroke="#3f5a1e" strokeWidth="7" strokeLinecap="round" />
          <polygon points="21,106 35,106 28,93" fill="#ffd36a" stroke="#7c2d12" strokeWidth="2" />
          <polygon points="45,106 59,106 52,93" fill="#ffd36a" stroke="#7c2d12" strokeWidth="2" />
          <polygon points="18,119 27,126 33,118 40,127 47,118 53,126 62,119 57,135 40,141 23,135" fill="#ffd36a" stroke="#7c2d12" strokeWidth="2" />
        </svg>
      </div>
    </div>
  );
}
