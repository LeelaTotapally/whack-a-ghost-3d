# Design: Whack-a-Ghost 3D

## Overview

The game is split into two layers:

- **React UI** (`src/App.jsx`, `src/styles.css`): start screen, HUD (score, timer, best), floating score pops, game-over screen, WebGL error message. React owns the phase (`start | playing | over`) and displays values it receives from the engine.
- **Three.js engine** (`src/GameScene.js`): the `GameScene` class owns the renderer, scene, game loop, spawning, input, scoring and timer. It runs imperatively and talks to React through callbacks.

Keeping the per-frame logic out of React avoids re-rendering the UI 60 times a second. React state updates only on score changes, whole-second timer changes and whacks.

```
App.jsx  --- new GameScene(container, callbacks) ---> GameScene
   ^                                                      |
   |-- onScore(score)  onTime(secondsLeft)                |
   |-- onWhack({points,x,y,golden})  onEnd(finalScore) <--+
   |
   +-- start() / dispose() ------------------------------>
```

## Files

| File | Responsibility |
| --- | --- |
| `index.html`, `src/main.jsx` | Vite entry, mounts `<App />` |
| `src/App.jsx` | Phases, HUD, overlays, best-score persistence |
| `src/GameScene.js` | 3D scene, game loop, spawn logic, raycast input, effects, pause |
| `src/audio.js` | WebAudio sound effects, ambience (wind, thunder, music box) and mute state |
| `src/styles.css` | Palette variables, HUD, panels, buttons, animations |
| `vite.config.js` | `base: './'` so the build works under a sub-path |
| `.github/workflows/deploy.yml` | Build and publish `dist/` to GitHub Pages on push to `main` |

## Scene

- **Camera:** perspective, positioned in front of and above the grid, looking at its center. On aspect ratios below 1.3 the camera moves back (capped at 2.1x) so the 3x3 grid fits on portrait screens. A slight sideways drift adds life.
- **Background and fog:** `#0D0B1A` background with `FogExp2` of the same color.
- **Lighting:**
  - Directional moonlight (cool blue) with soft shadows.
  - Hemisphere fill light so stones and ghosts stay readable.
  - A flickering green point light for the eerie glow.
- **Ground:** large dark slate plane plus a slightly different dirt disc under the grave field.
- **Graves:** 9 groups at `(col-1)*3.1, (row-1)*3.1`. Three headstone styles (arched, flat-capped, cross) are repeated across the grid with a small rotation offset. Each grave has a dirt mound, a dark hole in front of it where the ghost emerges, and a green ring around the hole.
- **Sky and set dressing:** a moon with a glow sphere, a star point cloud, a few dead trees and a back fence.

## Ghosts

Nine ghost objects are created once, one per grave, and reused.

- **Model:** a `LatheGeometry` body (flat base, rounded dome), two eyes and a mouth. Golden ghosts also show a torus crown.
- **Materials:** each ghost has its own normal material (pale lavender with purple emissive glow) and gold material. They are per ghost because the pop fade changes opacity.
- **Hit area:** an invisible cylinder (radius 0.8, height 2.2) larger than the body, used for raycasting.
- **Position:** the ghost root sits at `HIDDEN_Y = -1.9` (below the opaque ground) when idle and `UP_Y = 0.12` when up. The ground hides the part of the ghost that is below it, which gives the "rising out of the hole" look without clipping planes.

### Ghost state machine

```
idle --spawn--> rising --> up --> sinking --> idle
                  |         |        |
                  +---------+--------+--whack--> popping --> idle
```

| State | Behavior |
| --- | --- |
| `idle` | Hidden, available for spawning |
| `rising` | `y` eases out from hidden to up over `rise` seconds |
| `up` | Gentle bob and sway for `stay` seconds |
| `sinking` | `y` eases in from the current height to hidden over `sink` seconds |
| `popping` | Scale up 1.0 to 1.35 and fade out over 0.14 s, then reset |

Only ghosts in `rising`, `up` or `sinking` can be hit.

## Game loop and rules

`GameScene._loop` runs through `renderer.setAnimationLoop`:

1. `dt = min(clock.getDelta(), 0.1)`. The cap makes a background tab pause the round instead of consuming time.
2. If running: subtract `dt` from `timeLeft`, call `onTime` when the displayed whole second changes, end the round at 0.
3. If running: decrement the spawn timer and spawn when it reaches 0, then reset it with a +/-30% jitter.
4. Update ghosts, particles, the green light flicker and the camera, then render.

### Difficulty curve

Progress `p = 1 - timeLeft / 60`, and each value is interpolated linearly from `p = 0` to `p = 1`:

| Parameter | Start | End |
| --- | --- | --- |
| Spawn interval | 0.90 s | 0.32 s |
| Time a ghost is up (rise + stay + sink) | 0.80 s | 0.50 s |
| Max ghosts at once | 1 for the first 5 s, then 2 |  |

The time a ghost is up is split 25% rising, 50% fully visible and 25% sinking. Each spawn gap is also jittered by +/-30%.

### Golden ghost

Chance of 0.08 per spawn. Golden ghosts use 0.8x rise time and 0.75x visible time, are worth 5 points, and burst gold particles (24 instead of 14). They arrive with a gold lightning flash and thunder.

### Input and scoring

- A `pointerdown` listener on the canvas converts the event to normalized device coordinates and raycasts against hit cylinders of active ghosts. The canvas uses `touch-action: none` so touch input is not turned into scrolling or zooming.
- The nearest hit ghost is whacked: score increases by 1 or 5, the ghost enters `popping`, particles spawn, and `onScore` and `onWhack` fire.
- Input is ignored when the round is not running.

## React UI

State: `phase`, `score`, `time`, `best`, `newBest`, `pops`, `webglError`.

- The `GameScene` is created once in a `useEffect` and disposed on unmount. If construction throws (no WebGL), `webglError` is set and a message replaces the start screen.
- `startGame` resets UI state, sets `phase = 'playing'` and calls `game.start()`. The same function is used by Play and Play again.
- `onEnd(finalScore)` compares against `bestRef.current` (a ref, so there is no stale closure), saves a new best, sets `newBest` and moves to `over`.
- Floating "+N" elements are absolutely positioned at the click coordinates and removed after their 0.8 s animation.

### Best score storage

- Key: `whack-a-ghost-3d:best`, value: integer string.
- Reads and writes are wrapped in `try/catch`. On failure the value is kept in the `bestRef` for the session.
- A stored value that is not a positive integer is treated as 0.

## Visual style

CSS custom properties define the palette: `--bg #0D0B1A`, `--ink #F2EEE6`, `--ghost #D8CCFF`, `--gold #FBBF24`, `--orange #F97316`, `--green #4ADE80`. Orange is used for buttons, the title accent, best-score numbers and the low-time warning. Gold is reserved for the golden ghost and its "+5". Animations respect `prefers-reduced-motion`.

## Deployment

`vite.config.js` sets `base: './'`. The workflow `.github/workflows/deploy.yml` runs `npm ci` and `npm run build` on pushes to `main`, then uploads `dist/` with the official Pages actions. The repository's Pages source must be set to "GitHub Actions" once.

## Risks and notes

- **Performance on low-end phones:** pixel ratio is capped at 2, shadow map is 1024, and geometries are shared. If frame rate suffers, disable shadows first.
- **Visual verification:** the scene has been built but not yet visually checked in a browser. The readability of the dark palette and the camera framing should be confirmed on desktop and on a phone.
- **Autoplay and sound:** the game has no audio, so no autoplay handling is needed.

## Bats

Each of the 9 slots holds a ghost group and a bat group; only one is visible, chosen at spawn (`kind: 'ghost' | 'bat'`). Bats reuse the ghost state machine, hit cylinder and raycasting. The bat is a dark sphere with ears, orange eyes and two flapping wing pivots.

`_spawnTarget(d, elapsed)` decides what appears:

- `elapsed < 5 s`: ghosts only, at most 1 up.
- `elapsed >= 5 s`: ghosts up to 2, bats up to 1. A spawn is a bat with 30% chance if a bat is allowed, otherwise a ghost if under the ghost cap, otherwise nothing.

Whacking a bat adds -2 to the score, clamped at 0, plays the buzz and bursts orange particles. Bats shrink away instead of fading.

**Bats after a missed ghost:** when a normal or golden ghost finishes sinking unwhacked, `_revengeBat` runs. After the warm-up and while the round is running and not paused, it has a 30% chance to spawn a bat in the same slot straight away, as long as fewer than 2 bats are visible. Whacked ghosts, screamers and the end of the round never trigger it.

## Sound

`src/audio.js` synthesizes every effect with oscillators, noise and gain envelopes:

- **White ghost wail:** a slow-attack sine glide from 560 to 300 Hz with vibrato, a quiet triangle overtone and a breath of noise. It is soft and wispy.
- **Golden shriek:** a sawtooth sweep from 1400 to 2500 Hz with fast vibrato, a sine at 2800 to 4300 Hz and bright noise. It is louder and much higher.
- **Screamer scream:** a sawtooth sweep from 380 to 1250 Hz and a square an octave below with fast wobble, plus loud mid-range noise. It is harsh and growling.
- **Witch cackle:** seven short band-passed sawtooth notes with a wobble and a falling pitch.
- **Witch zap:** four quick rising sine notes.
- **Bat buzz:** low filtered sawtooth and square.
- **Game-over jingle:** four descending triangle notes.

 The `AudioContext` is created in `unlockAudio()`, called from the Play, Play again and mute buttons, and from the whack click itself. A master gain node implements mute, and the choice is stored under `whack-a-ghost-3d:muted`. If WebAudio is unavailable, the functions do nothing.

## Pause

`GameScene.setPaused` sets a flag. In the loop, the frame delta is replaced by 0 while paused, and `gameTime` (used for all animation and the camera drift) stops advancing, so the timer, spawning, ghosts, bats and particles freeze in place. Pointer input is ignored while paused. Resuming just clears the flag, so nothing is reset. `App.jsx` listens for the P key during a round, shows a pause/resume button next to the mute button, and renders a full-screen "Paused - tap to resume" button while paused.

## Atmosphere

All of this is visual or audio polish. It does not touch spawning, scoring or timing.

- **Moon flicker:** each frame `_updateAtmosphere` sets the moon intensity from a slow sine, a small fast flicker and a rare slow dip (about 1.1 to 2.0). The hemisphere light follows slightly.
- **Lightning:** a countdown on `gameTime` (14 to 30 s between strikes) starts a flash. The flash curve is two quick pulses then an exponential decay, and it adds moon and hemisphere intensity and tints the background and fog. The engine calls `onLightning({golden, delay})`. The React layer draws a random jagged SVG bolt with a flash overlay and plays thunder after `delay` seconds. With `prefers-reduced-motion`, the 3D flash is scaled to 30%. The bolt is a screen-space overlay because the fixed gameplay camera looks down at the ground and does not show the sky.
- **Golden entrance:** spawning a golden ghost calls the same lightning trigger with a gold tint and a 0.12 s thunder delay.
- **Jack-o'-lanterns:** four ribbed pumpkins with unlit glowing face shapes, an additive halo sprite and a flickering point light each, turned toward the camera.
- **Dead trees:** eight recursive trees from one shared tapered branch geometry and one material.
- **Ghost eyes:** per-ghost eye and halo materials (halo is additive). Eyes are placed on the head surface and fade during the pop.
- **Ectoplasm:** on a ghost whack, 11 additive green sprites spawn in a column from the ghost's head to the ground with staggered delays. They drift down, grow and fade over about 1.5 s. A flat puddle fades over 2.2 s. Bats leave none.
- **Epitaphs:** `makeEpitaphTexture` draws engraved-looking text on a canvas texture. Slabs get a text plane, and cross graves get a small plaque with the text plane on it.
- **Ambience** (`audio.js`): two looping noise sources through slowly sweeping band-pass filters (wind and a thin howl, with gust modulation), a timer for quiet thunder every 14 to 30 s, and a look-ahead scheduler playing an A-minor music-box melody with slightly detuned notes. Everything goes through one fade-in bus into the master gain, so mute covers it. It starts on the first Play press and stops on unmount.
- **UI font:** `@fontsource/creepster` is imported in `main.jsx`, so the font is bundled. The timer turns blood-red (`#e11d2e`) and pulses with a scale and glow animation when fewer than 10 seconds remain.

## Screamer ghost

`kind: 'screamer'` uses the same ghost model with its own material (grey with a red glow), red eyes and a stronger red halo. It has a `lunging` state that lasts 0.5 s: the first 22% rises out of the grave, then it moves in a straight line toward 60% of the way to the camera while scaling up to about 3.4x with an ease-in. It then disappears. The hit cylinder scales with it, so it stays whackable during the lunge, and the pop effect starts from its current scale. A spawn has a 5% chance after the warm-up, at most one at a time, and it counts toward the ghost cap. `onSpawn({kind: 'screamer'})` makes the UI play the scream. Whacking it gives 5 points.

## Witch

`_buildWitch` builds a small broomstick witch (robe, head, hat, broom, green glow) and a large invisible hit sphere. A flight crosses the top of the scene from one side to the other along a gentle sine bob at `y` about 3.1 to 3.8 and `z = -1`, in 2.3 s, with a trail of green and purple sparks. The first flight is 12 to 22 s into the round, later flights every 16 to 28 s, never in the last 4 s. The timer only counts down while the round runs and is not paused, so a pause freezes her mid-air. `onSpawn({kind: 'witch'})` plays the cackle. A raycast hit on her sphere gives 10 points, bursts sparks and removes her. She never replaces a ghost spawn.
