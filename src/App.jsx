import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameScene, ROUND_SECONDS } from './GameScene.js';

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

  useEffect(() => {
    let game;
    try {
      game = new GameScene(mountRef.current, {
        onScore: setScore,
        onTime: setTime,
        onWhack: ({ points, x, y, golden }) => {
          const id = performance.now() + Math.random();
          setPops((p) => [...p, { id, points, x, y, golden }]);
          setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 800);
        },
        onEnd: (finalScore) => {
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
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const startGame = useCallback(() => {
    setNewBest(false);
    setPops([]);
    setPhase('playing');
    gameRef.current?.start();
  }, []);

  const urgent = phase === 'playing' && time <= 10;

  return (
    <div className="app">
      <div className="stage" ref={mountRef} />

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
          className={`pop ${p.golden ? 'gold' : ''}`}
          style={{ left: p.x, top: p.y }}
        >
          +{p.points}
        </div>
      ))}

      {phase === 'start' && !webglError && (
        <div className="overlay">
          <div className="panel">
            <div className="emoji" aria-hidden="true">👻</div>
            <h1 className="title">
              Whack-a-Ghost <span>3D</span>
            </h1>
            <p className="hint">
              Tap the ghosts as they rise from the graves. Catch the rare <b className="goldtxt">golden ghost</b> for 5
              points. You have {ROUND_SECONDS} seconds.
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
