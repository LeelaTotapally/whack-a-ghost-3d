# Design: Whack-a-Ghost 3D

## Overview

The game is split into two layers:

- **React UI** (`src/App.jsx`, `src/styles.css`): start screen with top scores, HUD (score, timer, best), status chips (combo, power-up, boss), floating score pops, game-over screen, pause overlay, mute button, lightning bolt overlay, WebGL error message. React owns the phase (`start | playing | over`) and displays values it receives from the engine.
- **Three.js engine** (`src/GameScene.js`): the `GameScene` class owns the renderer, scene, game loop, spawning, input, scoring and timer. It runs imperatively and talks to React through callbacks.

Keeping per-frame logic out of React avoids re-rendering the UI 60 times a second. React state updates only on score changes, whole-second timer changes, combo changes and whacks. Sound is played by React from the callbacks.

```
App.jsx  --- new GameScene(container, callbacks) ---> GameScene
   ^                                                      |
   |-- onScore  onTime  onPause  onCombo  onBoost  onBoss |
   |-- onSpawn({kind})  onWhack({...})  onLightning       |
   |-- onEnd(finalScore)  <-------------------------------+
   |
   +-- start() / togglePause() / dispose() -------------->
```

## Files

| File | Responsibility |
| --- | --- |
| `index.html`, `src/main.jsx` | Vite entry, mounts `<App />`, imports the bundled Creepster font |
| `src/App.jsx` | Phases, HUD, chips, overlays, curse message, top scores, sound wiring |
| `src/GameScene.js` | 3D scene, game loop, spawn logic, raycast input, scoring, effects, pause |
| `src/audio.js` | WebAudio sound effects, ambience (wind, thunder, music box) and mute state |
| `src/styles.css` | Palette variables, HUD, panels, buttons, animations |
| `vite.config.js` | `base: '/whack-a-ghost-3d/'` for GitHub Pages |
| `.github/workflows/deploy.yml` | Build job then deploy job, publishing `dist/` on push to `main` |

## Scene

- **Camera:** perspective, in front of and above the grid, looking at its center. On aspect ratios below 1.3 it moves back (capped at 2.1x) so the 3x3 grid fits. A slight sideways drift adds life. The camera looks down at the ground, so the sky is not on screen, which is why lightning bolts are a screen-space overlay.
- **Background and fog:** `#0D0B1A` with `FogExp2` of the same color.
- **Graves:** 9 groups at `(col-1)*3.1, (row-1)*3.1`, in three headstone styles with a mound, a dark hole where targets emerge and a green ring. Epitaph text is drawn on a canvas texture on a plane on the slab, or on a small plaque for cross graves.
- **Lighting:** a shadow-casting moonlight, a hemisphere fill, a flickering green point light, and four jack-o'-lantern point lights. All lights live in the scene permanently so the light count never changes (a changing count would trigger shader recompiles).
- **Dressing:** moon and stars, a back fence, eight recursive dead trees from one shared branch geometry, four ribbed jack-o'-lanterns with glowing faces and halo sprites.

## Targets and the slot system

Each Grave has one **slot**: a root group at the grave that holds a ghost group (body, glowing eyes with halos, mouth, crown), a witch group and an invisible hit cylinder. A slot holds at most one target at a time. The root sits below the opaque ground when idle, so a target "rises out of the hole" without clipping planes.

`kind` says what the slot holds: `ghost` (white, golden or powered), `mini` (a small ghost left by a splitter), `witch`, `pumpkin` or `boss`. The pumpkin and the boss's red glow sprite are single shared objects that are attached to the chosen slot's root while in use and detached on reset.

### State machine

```
idle --spawn--> rising --> up --> sinking --> idle
                  |         |        |
                  +---------+--------+--whack--> popping --> idle
```

| State | Behavior |
| --- | --- |
| `idle` | Hidden, available for spawning |
| `rising` | `y` eases out from the slot's hidden depth to up over `rise` seconds |
| `up` | Bob and sway for `stay` seconds (the boss stays forever) |
| `sinking` | `y` eases in from its current height to hidden over `sink` seconds |
| `popping` | Scale up and fade (ghosts, boss), or shrink (witches, pumpkin), then reset |

Only `rising`, `up` and `sinking` slots can be hit. The boss uses a deeper hidden depth because it is about twice as big.

## Game loop and pace

`GameScene._loop` runs through `renderer.setAnimationLoop`:

1. `dt = min(frameDelta, 0.1)`, set to 0 while paused. `gameTime` only advances when dt does, and drives every animation, so a pause freezes everything.
2. While running: subtract dt from `timeLeft`, call `onTime` when the whole second changes, end the round at 0.
3. Timers count down for spawns, the curse, the pumpkin and the boost. The boss spawns once when 10 s or less remain, as soon as a slot is free.
4. Update slots, power-up glow, particles, ectoplasm and atmosphere, then render.

### Pace

`difficulty(elapsed)` takes the seconds since the round started. Let `r = clamp((elapsed - 20) / 40)`, so it is 0 for the first 20 seconds and rises smoothly to 1 at second 60. The up-time and the spawn gap are linear in `r`, and in the last 15 seconds a further trim is taken off the up-time:

| Parameter | Seconds 0 to 20 | Second 30 | Second 45 | Second 60 |
| --- | --- | --- | --- | --- |
| Time a ghost is up (rise + stay + sink) | 1.10 s | 1.00 s | 0.85 s | 0.60 s |
| Spawn interval | 1.10 s | 0.94 s | 0.69 s | 0.45 s |
| Max ghosts at once | 1 for the first 5 s, then 2 | | | |

The trim is `0.1 s * clamp((elapsed - 45) / 15)`, so the up-time at second 60 is the curve value 0.7 s minus 0.1 s. It starts at zero at second 45, so there is no jump. The curve ends are the constants `GHOST_UP_START = 1.1` and `GHOST_UP_END = 0.7`. At the very end the 0.6 s splits into 0.15 s rising, 0.3 s fully up and 0.15 s sinking.

The up-time is split 25% rising, 50% fully visible and 25% sinking. Each spawn gap is jittered by +/-30%. Golden ghosts use 0.8x rise and 0.75x visible time.

### What spawns

`_spawnTarget` runs at each spawn tick:

- Before 5 s: a ghost only, if fewer than 1 is up.
- After 5 s: with 40% chance a witch if fewer than 2 regular witches are up. Otherwise a ghost if fewer than 2 are up, otherwise a witch if allowed, otherwise nothing. A new witch is placed beside a live ghost 70% of the time (`_slotNearGhost`, within one grave step, diagonals included), so she is easy to tap by mistake; otherwise in a random free slot.
- A ghost is golden with 8% chance. A golden spawn also triggers a gold lightning flash and thunder.

**Follow-up witch:** when a normal or golden ghost finishes sinking unwhacked, `_revengeWitch` runs. After the warm-up, while the round is running and not paused, it has a 45% chance to spawn a witch where the ghost really was (its swap destination if it was sliding), if fewer than 3 witches are up and nothing is standing or sliding in that grave. Whacked ghosts, bosses and the end of the round never trigger it.

## Grave swaps

Slots are tied to graves, but a swap lets a ghost and a witch exchange *positions* without exchanging slots. At the start of a round `start()` plans 2 or 3 swaps (`swapPlan`): the first at 12 to 22 s, each next one 10 to 16 s later, dropping any that would fall in the last 8 s. `_maybeSwap` runs every 0.4 s of unfrozen game time and does nothing until the next planned time is due, so there are never more than 3 swaps and never before the warm-up ends. Once one is due:

- If at least one ghost or mini and one witch are rising or up, it swaps a random ghost with a random witch (one swap at a time). It does nothing if any other target is closer than 1.5 units (2.4 for the boss) to the straight line between the two, and tries again at the next check.
- If only ghosts are up, `forceWitch` makes the next spawn a witch, placed beside a ghost. If only witches are up, `forceGhost` makes the next spawn a ghost. If neither is up, it waits. (Forcing only the missing kind matters: forcing a witch every check starved the ghosts and delayed the swap by many seconds.)
- After a swap, the remaining planned times are pushed to at least 10 s after it, so a late swap never causes two in a row.

Each of the two slots gets `swap = { fromX, fromZ, toX, toZ, t, side }`. `_updateSwaps(gdt)` advances it over 0.35 s with a smooth ease and moves only `root.position.x` and `.z` (the state machine only writes `y`, so rising, sinking and whacking keep working, and the hit cylinder travels with the root). Each target bulges 0.9 units sideways, at right angles to its own direction of travel; because the two directions are opposite, they pass on opposite sides. Small puffs mark the starting spots and `onSwap` makes the UI play a whoosh. Resetting a slot clears its swap, and the partner finishes its slide on its own.

Because a slot can now be standing in another slot's grave, spawning no longer looks at slot state alone. `_freeSlots` returns idle slots whose own grave is not occupied: `_occupied` is true if a live target is within one unit of it, or is sliding to it, or its swap path passes within 1.4 units of it. Splitter minis, the boss, the pumpkin, regular spawns and follow-up witches all use it.

## Powered ghosts

A ghost spawn after the warm-up first rolls for golden (8%). If it is not golden, a second roll gives each power its own 2.5% slice of the dice (`splitter`, `bomber`, `freezer`), so a powered ghost is never golden. `_styleGhost` then sets the body material, the eye and halo colours and which decoration is visible. All three are `kind: 'ghost'` with `g.power` set, so they use the normal ghost caps, timing and pop-up sound. Each slot owns three extra materials and a `deco` group; the group is hidden when a slot is reset or its ghost pops.

| Power | Look | When whacked |
| --- | --- | --- |
| Splitter | Purple body and eyes, two bright orbs circling the head (`_animateDeco`) | `_spawnMinis`: up to 2 mini ghosts in the neighbouring graves (the 8 around it, shuffled), then any other free graves. A mini is `kind: 'mini'`, the purple material at 0.7 scale, and rises like a ghost with a slightly longer stay. It is worth 1, counts toward the combo like any ghost, is not counted by the ghost cap and never triggers a follow-up witch |
| Bomber | Red body and eyes, a black cap with a fuse and a flickering spark that throws particles | `_explode`: every other `ghost` or `mini` that is rising, up or sinking starts popping (burst and ectoplasm, no combo change). Base points are `1 + cleared`, then the multiplier applies. Witches, the pumpkin and the boss are skipped. The camera shakes for 0.4 s and the UI flashes |
| Freezer | Icy body with a glassy sheen, five ice spikes, seven drifting snowflakes (a canvas-drawn six-armed texture) | `_freeze`: `freezeLeft = 3` and `onFreeze` fires. Sinking ghosts turn around and rise again from where they are |

**Freeze:** while `freezeLeft > 0` the loop uses a game delta of 0 for the round timer, the spawn timer, the pumpkin timer, the pumpkin boost and the curse timer. The ghost clocks stop for any slot that is not rising or popping, so a ghost that is up stays up (rising ghosts finish rising and then wait, popping ghosts finish popping). `ghostTime` also stands still, so bobbing and snowflakes stop. Atmosphere, lightning and particles keep running. A new freezer resets the timer to 3 s. A pause stops the freeze timer. The end of the round clears it. The icy tint eases in and out through `freezeK` (background and moonlight colour), and the UI adds frost on the screen edges and a chip with the seconds left.

## Witches, the pumpkin and the boss

- **Witch (trap):** the witch group in each slot shows a green-faced witch with a pointed hat, purple robe, a broom and a green glow. She pops up like a ghost (same timing, after the warm-up). There is no flying witch any more.
- **Power-up pumpkin:** the jack-o'-lantern model with a big gold halo, a dedicated scene point light that follows it (intensity 0 when none is up) and rising sparkles. First one 14 to 24 s in, then every 20 to 32 s, never in the last 12 s or while the boost is active. It stays 1.6x as long as a ghost. Whacking it sets `boostLeft = 10` (a re-whack restarts it) and reports whole seconds through `onBoost`.
- **Boss:** one per round, at the last 10 s, in the center slot if free. Scale 2.1, red-glowing body material, red eyes and halo, a red glow sprite. `hp = 3`. Each of the first two whacks swells and shakes it and reports `onBoss({hp})`. The third pops it for 15 points. It never sinks on its own. When the round ends it sinks away with no points.

## Scoring

`points = base * multiplier`, where the multiplier is 2 if the combo is 3 or more **or** the pumpkin boost is active, otherwise 1. This is one check, so the two bonuses cannot stack.

| Target | Base |
| --- | --- |
| White ghost | +1 |
| Golden ghost | +5 |
| Boss (third hit) | +15 |
| Pumpkin | 0 (starts the boost) |
| Witch | 0 (breaks the combo and casts a curse) |

**Combo:** `streak` goes up on each white or golden ghost whack and the multiplier is evaluated after the increment, so the third whack is already doubled and fires `onCombo({activated})` once. It resets to 0 when a witch is whacked or on any click that hits nothing, and at the start and end of a round. Pumpkin and boss whacks do not change it.

## Input

A `pointerdown` listener on the canvas converts the event to normalized device coordinates and raycasts against the hit areas of live slots. The nearest hit is whacked, otherwise the combo breaks. Input is ignored when the round is not running or is paused. The canvas uses `touch-action: none`. The normal cursor is used everywhere.

## React UI

State: `phase`, `score`, `time`, `scores`, `newBest`, `rank`, `pops`, `webglError`, `paused`, `muted`, `bolt`, `combo`, `boost`, `boss`.

- The `GameScene` is created once in a `useEffect` and disposed on unmount. If construction throws (no WebGL), `webglError` is set.
- `startGame` unlocks audio, starts the ambience, resets UI state and calls `game.start()`. It is used by Play and Play again.
- Chips under the HUD show the combo (`Combo n / 3`, then `x2 points!`), the pumpkin power and its seconds left, and the boss's hearts.
- Whack pops show `+n`, `-2`, `HIT!` or `x2 POINTS!` at the hit position, with a glow style when points were doubled.

### Top scores

- Key `whack-a-ghost-3d:scores`, value: JSON array of up to 5 integers, highest first. The Best Score is the first entry.
- On load: a valid array is used (non-positive or invalid entries dropped). If the key is missing, the old single-score key `whack-a-ghost-3d:best` seeds the list once.
- After a round with a score above 0, the score is inserted, sorted, trimmed to 5 and saved. The rank is the index of the score in the list.
- All reads and writes are in `try/catch`. On failure the list lives in a ref for the session.

## Sound (`src/audio.js`)

All sounds are synthesized with oscillators, noise and gain envelopes, and go through one master gain that implements mute. The `AudioContext` is created by `unlockAudio()` from a user gesture. `App.jsx` calls it from capture-phase listeners on `touchend`, `click`, `pointerup` and `keydown` (iPhone Safari does not count `touchstart` or `pointerdown` as an unlock), so the first interaction of any kind unlocks audio before the round starts. The Play and mute buttons call it too. It is cheap to call repeatedly: it creates the context once, plays one silent sample inside the gesture (the classic iOS unlock), then calls `resumeAudio()`, which resumes the context whenever its state is not `running` (covering `suspended`, and `interrupted` on iOS) and swallows a rejected promise so a refused resume just retries at the next tap. A `visibilitychange` listener calls `resumeAudio()` when the tab returns; it never creates a context, because that would need a gesture.

**iPhone silent switch:** on iOS the ringer switch mutes Web Audio (but not HTML audio), which is the main reason a game can be silent on an iPhone while it works on a Mac. `allowAudioOnSilentSwitch()` runs inside the unlock, only when `isIOS()` is true (an iPhone, iPad or iPod user agent, or an iPad that reports itself as a Mac but has touch points). On iOS 17 and later it sets `navigator.audioSession.type = 'playback'`. On older iOS it loops a half-second silent WAV (built in code as a data URI, no file) in an `<audio playsinline>` element, which switches the page to the playback audio category. Macs and Android devices are not affected.

| Sound | Recipe |
| --- | --- |
| Ghost pop-up (loud pop) | Sine 760 to 110 Hz in 0.12 s at high gain plus a short noise click |
| White ghost "Boo!" | Sawtooth through two "oo" formant filters (310 and 820 Hz), pitch 235 to 175 Hz, 0.34 s, soft, with a breath of noise |
| Golden "Boooo!" | Same voice at 330 to 185 Hz for 1.5 s with vibrato and an octave layer, sent through a feedback delay (echo, 0.28 s) |
| Golden whack | Two short bright sine notes |
| Witch shrieky laugh (when she pops up) | About 1.1 s, about as long as she stays up: wobbling band-passed sawtooth "hee" notes, a shrieking swell every fourth note and a longer shriek at the end. All notes go through one bus that is faded out when she is whacked, the game pauses or the round ends |
| Combo chime | Four rising sine notes with a triangle octave |
| Pumpkin sparkle | A quick rising sweep plus random high twinkles (quiet version on pop-up) |
| Boss growl | Very low sawtooth and square with a rough wobble and low noise |
| Boss hit | Falling low sine thud with a noise burst |
| Boss defeated | Rising four-note fanfare, then a held chord with a bass note |
| Splitter | A high-pass crack, two triangle notes pulling apart (one rising, one falling), then two short falling pops |
| Bomber | A noise blast through a low-pass that sweeps from 3000 to 90 Hz, a falling sine thump (130 to 32 Hz) and a high-pass crackle |
| Freezer | Four glassy high sine notes (2093 to 3951 Hz) with a long ring, a triangle octave-and-a-half layer and a high-pass shimmer |
| Witch scream (when whacked) | One continuous cry of about 1.1 s: a sung "ah" (three formant filters at 800, 1250 and 2600 Hz) that leaps from 1000 to 2300 Hz in 0.2 s, then wails down to 850 Hz with a quaver, a shrill sawtooth layer (2600 to 4300 Hz, then falling to 1700 Hz) and a high-passed noise rasp |
| Grave swap | A band-passed noise whoosh sweeping 500 to 2600 Hz with a short two-note triangle wobble |
| Game-over jingle | Four descending triangle notes |

**Ambience:** two looping noise sources through slowly sweeping band-pass filters (wind and a thin howl) with gust modulation, a quiet distant thunder every 14 to 30 s, faint whispers and creaks (below), and a look-ahead scheduler playing an A-minor music-box melody with slightly detuned notes.

**Whispers and creaks:** `whisper()` plays white noise through two moving band-pass filters that glide between vowel positions on each of 3 to 5 syllables, plus a quiet high band-pass for the breathy "sss". `creak()` plays a low sawtooth (70 to 130 Hz) whose pitch and loudness follow random jittery curves (stick-slip), through a sharp resonance at 400 to 900 Hz. Both are panned to a random side, go through the ambience bus (so mute covers them) and repeat at random gaps (whispers every 8 to 17 s, creaks every 11 to 22 s, up to 50% shorter at full tension).

**Curse sound:** a falling sawtooth, a rising triangle and a noise swoosh, played when a curse is cast.

All ambience (wind, thunder, music, whispers, creaks) goes through one fading-in bus into the master gain, starts on the first Play press and stops on unmount.

## Atmosphere

- **Moon flicker:** each frame, moon intensity comes from a slow sine, a small fast flicker and a rare slow dip. The hemisphere light follows slightly.
- **Escalating atmosphere:** one value, `tension` (0 calm to 1 climax), is computed from round progress by `tensionAt(p)`: 0 to 0.1 over the first 30% of the round, 0.1 to 0.8 until 10 seconds remain, then 0.8 to 1. It is smoothed each frame (and frozen while paused) and drives everything below. It resets to 0 when a round starts.

  | Effect | Calm (0) | Climax (1) |
  | --- | --- | --- |
  | Fog density | 0.022 | 0.056 |
  | `red = clamp((tension - 0.1) / 0.7)` | 0 | 1 (reached when 10 s remain) |
  | Background and fog color | `#0D0B1A` | `#230710` |
  | Moonlight color | pale blue `#9DB8FF` | red `#FF4A3A` (and 12% dimmer) |
  | Hemisphere sky color | `#6B5FB0` | `#9A2A3C` |
  | Lightning gap | 14 to 30 s | 30% of that, about 4 to 9 s. A pending strike is capped to the current maximum gap, so it speeds up mid-round |
  | Music beat | 0.64 s | 0.27 s |
  | Wind level | 1x | 1.9x |
  | Distant thunder gap | 14 to 30 s | 40% of that |
  | Drone and clashing notes | none | low 55 Hz throb (55 and 58 Hz beating) from tension 0.3, tritone notes from 0.5, more detuned notes |

  | Finale (last 15 s) | | Strike gap falls continuously from about 6 s to about 1.3 to 2 s; flash up to 40% stronger; thunder louder (0.7 to 1.0) and delay down to about 0.1 s |

  The camera looks down at the ground, so the 3D moon is off screen. The engine reports `onAtmosphere({tension, red})`, and React sets the CSS variables `--tension` and `--red` on the app root (no re-render). A DOM moon disc (pale and blood layers cross-faded by `--red`) sits top-left, and a red vignette fades in with `--tension`. The same callback calls `setAmbienceTension(tension)` in `audio.js`, which changes the music tempo, wind and thunder, and fades in the drone. The 3D moon mesh and glow are also tinted for consistency.
- **Lightning:** a countdown on `gameTime` (14 to 30 s) starts a flash (two quick pulses then a decay) that adds light and tints the background and fog. `onLightning({golden, delay})` makes React draw a random SVG bolt and play thunder after `delay`. With `prefers-reduced-motion` the 3D flash is scaled to 30%.
- **Ghost eyes and ectoplasm:** per-ghost eye and halo materials, placed on the head surface. On a whack, 11 additive green sprites spawn in a column and fade over about 1.5 s, plus a puddle that fades over 2.2 s. Witches and pumpkins leave none.
- **UI font:** `@fontsource/creepster` is imported in `main.jsx`. The timer turns `#e11d2e` and pulses when fewer than 10 seconds remain.

## Haunted house

`_buildHouse` builds a low, wide silhouette from flat near-black materials (a box, an extruded triangular roof, a crooked tower with a cone roof, and a chimney), placed at `x = 3, z = -8.8` and turned slightly toward the camera. The camera looks down, so only the lower part of the background is on screen. At that depth the highest visible point is about `y = 3.7` in landscape (the apex of the tower may be cut off), and more is visible in portrait where the camera pulls back. The house is therefore kept low, with the lit window around `y = 1.35`.

- **Window:** a plane with a `MeshBasicMaterial` (fog disabled so it glows through thick fog) with a pane cross and frame, and an additive halo sprite. `_updateHouse` sets its brightness every frame from two sines (a slow flicker and a faster one) minus a rare dropout (`sin(...)^30`), capped at 0.85 so it stays dim.
- **Figure:** a flat black torso and head, in front of the window. Every 12 to 26 s of game time it walks across the window in 3.4 s, stopping for a moment in the middle. The timers use game time, so a pause freezes them.
- The house is decoration only. It has no hit area and is far behind the fence.

## Witch curse

Whacking a witch slot calls `_castRandomCurse`: it picks one of `fog`, `speed`, `dark` or `flip`, excluding the last one cast (stored in `lastCurse`, kept across rounds, so the same curse never comes twice in a row), and calls `_castCurse`. That sets `curse = { type, left: 5 }` and reports `onCurse({type, left, started: true})`. Whacking the witch also breaks the combo and gives no points. If a witch sinks back down unwhacked, `_castCurse` is never called. The countdown runs on game time (so a pause freezes it), reports each whole second through `onCurse`, and ends with `onCurse(null)`. A new curse replaces the running one. A new round and the end of a round also clear it.

- **Fog:** `curseFogK` eases toward 1, and the fog density blends from the tension-based value to 0.075.
- **Speed:** `_speedMul()` is 1.6 while the curse is on. It scales each non-boss slot's animation clock and the spawn timer, so ghosts, witches and the pumpkin rise, stay and sink faster and pop up more often.
- **Darkness:** `darkK` eases toward 1 and `lightK` falls to 0.12. It multiplies the moonlight, the hemisphere light, the green glow light, the lantern and power-up lights, and it darkens the background and fog colour. Lightning flashes are added on top, so storms still flash. Ghost bodies, eyes and the window glow are emissive or unlit, so they stay readable. A dark vignette overlay is shown in the UI as well.
- **Upside down:** the 3D camera is rolled, not the page. `flipK` eases from 0 to 1 (about a second) while the curse is on and back to 0 afterwards, and each frame sets `camera.up = (sin(pi*flipK), cos(pi*flipK), 0)` before `lookAt`. Because the camera itself turns, the raycast for taps uses the same view the player sees, so the hit areas stay correct. The HUD, messages and buttons are DOM elements and stay upright. With `prefers-reduced-motion` the ease is almost instant.
- **UI:** a 2.8 s message "The witch cursed you!" in a purple glow with the curse name below it ("Fog!", "Faster ghosts!", "Darkness!" or "Upside down!"), a purple chip with the seconds left, a purple pulsing inner glow for the speed curse, a drifting fog overlay for the fog curse and a dark overlay for darkness. `playCurse()` plays a dark swoosh.

## Pause

`setPaused` sets a flag. The loop replaces dt with 0 and `gameTime` stops, so the timer, spawns, targets, curse, pumpkin, particles and lightning freeze in place. Input is ignored, and the ambience keeps playing. Resuming clears the flag, so nothing is reset. `App.jsx` listens for P during a round and renders the "Paused - tap to resume" button overlay.

## Deployment

`vite.config.js` sets `base: '/whack-a-ghost-3d/'`. The workflow has a `build` job (checkout, Node 20, `npm ci`, `npm run build`, upload `dist` with `upload-pages-artifact`) and a `deploy` job that `needs: build` and runs `deploy-pages`. The repository's Pages source must be set to "GitHub Actions" once.

## Risks and notes

- **Not yet verified visually or by ear:** the scene and sounds have not been checked in a real browser. The rules (pace, caps, witches, curses, combo, pumpkin, boss, scoring) were checked with a Node simulation that runs the real game loop with a mock renderer.
- **Pace:** with ghosts up for 0.8 to 1.2 s, tap targets on small phones may feel tight. Tune `difficulty()` if needed.
- **Performance on low-end phones:** pixel ratio is capped at 2, shadow map is 1024, geometries are shared. If frame rate suffers, disable shadows first.
