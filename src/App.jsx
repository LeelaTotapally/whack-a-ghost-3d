import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameScene, ROUND_SECONDS } from './GameScene.js';
import {
  unlockAudio,
  isMuted,
  setMuted as saveMuted,
  playScream,
  playShriek,
  playScreamerScream,
  playCackle,
  playWitchZap,
  playBuzz,
  playGameOver,
  playThunder,
  startAmbience,
  stopAmbience,
} from './audio.js';

const BEST_KEY = 'whack-a-ghost-3d:best';

function loadBest() {
  try {
    const v = parseInt(localStorage.getItem(BEST_KEY), 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(v) {
  try {
    localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* storage unavailable (private mode etc.); best score just won't persist */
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
  const gameRef = useRef(null);
  const bestRef = useRef(loadBest());

  const [phase, setPhase] = useState('start'); // start | playing | over
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(ROUND_SECONDS);
  const [best, setBest] = useState(bestRef.current);
  const [newBest, setNewBest] = useState(false);
  const [pops, setPops] = useState([]);
  const [webglError, setWebglError] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(isMuted());
  const [bolt, setBolt] = useState(null);
  const timersRef = useRef([]);

  useEffect(() => {
    let game;
    try {
      game = new GameScene(mountRef.current, {
        onScore: setScore,
        onTime: setTime,
        onPause: setPaused,
        onSpawn: ({ kind }) => {
          if (kind === 'witch') playCackle();
          else if (kind === 'screamer') playScreamerScream();
        },
        onLightning: ({ golden, delay }) => {
          const id = Math.random();
          setBolt({ id, golden, ...makeBolt() });
          timersRef.current.push(
            setTimeout(() => setBolt((b) => (b && b.id === id ? null : b)), 900),
            setTimeout(() => playThunder(golden ? 1 : 0.7), delay * 1000)
          );
        },
        onWhack: ({ kind, points, x, y, golden }) => {
          if (kind === 'bat') playBuzz();
          else if (kind === 'witch') playWitchZap();
          else if (golden) playShriek();
          else playScream();
          const id = performance.now() + Math.random();
          setPops((p) => [...p, { id, points, x, y, golden: golden || kind === 'screamer', bad: kind === 'bat', witch: kind === 'witch' }]);
          setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 800);
        },
        onEnd: (finalScore) => {
          playGameOver();
          setPaused(false);
          const isBest = finalScore > bestRef.current;
          if (isBest) {
            bestRef.current = finalScore;
            saveBest(finalScore);
            setBest(finalScore);
          }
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

      {pops.map((p) => (
        <div
          key={p.id}
          className={`pop ${p.golden ? 'gold' : ''} ${p.bad ? 'bad' : ''} ${p.witch ? 'witch' : ''}`}
          style={{ left: p.x, top: p.y }}
        >
          {p.points > 0 ? `+${p.points}` : `\u2212${-p.points}`}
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
              Tap the ghosts as they rise from the graves. The <b className="goldtxt">golden ghost</b> is worth 5, and
              the witch on her broom is worth 10. Avoid the <b className="battxt">bats</b>: hitting one costs 2
              points. You have {ROUND_SECONDS} seconds. Press P to pause.
            </p>
            <div className="best">Best score: <b>{best}</b></div>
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
              <div className="best">Best score: <b>{best}</b></div>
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
