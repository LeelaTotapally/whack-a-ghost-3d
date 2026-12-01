# Requirements: Whack-a-Ghost 3D

## Introduction

Whack-a-Ghost 3D is a single-page browser game built with React, Vite and Three.js. The player has 60 seconds to click or tap ghosts that pop up from the graves of a night-time graveyard. The scene should look spooky but stay readable. The game works with mouse and touch input.

## Glossary

- **Game**: the whole single-page application.
- **Scene**: the 3D graveyard rendered with Three.js.
- **Grave**: one of the 9 spawn points arranged in a 3x3 grid.
- **Ghost**: a target that rises out of a Grave, stays up briefly, then sinks back down.
- **Golden Ghost**: a rare Ghost variant worth 5 points.
- **Round**: one 60-second play session.
- **Best Score**: the highest final score saved in the browser.
- **Bat**: a trap target that costs points when whacked.
- **Warm-up**: the first 5 seconds of a Round.
- **Screamer**: a rare Ghost that lunges at the camera.
- **Witch**: a rare bonus character that flies across the top of the Scene on a broomstick.

## Requirements

### Requirement 1: Graveyard scene

**User story:** As a player, I want a spooky night-time graveyard, so that the game has atmosphere while still being easy to play.

#### Acceptance criteria

1. THE Scene SHALL show a dark ground plane and 9 Graves in a 3x3 grid.
2. THE Scene SHALL use fog and a moonlight source to create a night atmosphere.
3. THE Scene SHALL keep Graves and Ghosts clearly visible against the background.
4. THE Scene SHALL use this palette: near-black purple background (`#0D0B1A`), dark slate ground, grey stone Graves, pale lavender Ghosts with a soft glow, eerie green glow effects, pumpkin orange (`#F97316`) for accents and buttons, gold (`#FBBF24`) for the Golden Ghost, and off-white text.
5. WHEN the viewport is narrow (portrait), THE Scene SHALL adjust the camera so all 9 Graves remain visible.
6. WHEN the window is resized, THE Scene SHALL resize the canvas and keep the correct aspect ratio.

### Requirement 2: Ghost pop-ups

**User story:** As a player, I want ghosts to appear at random graves and disappear after a short time, so that I have to react quickly.

#### Acceptance criteria

1. WHILE a Round is running, THE Game SHALL spawn Ghosts at randomly chosen Graves that do not already have a Ghost.
2. WHEN a Ghost spawns, THE Ghost SHALL rise out of its Grave, stay visible for a short time, then sink back down.
3. WHILE a Round is running, THE Game SHALL increase the pop-up speed over the Round. A Ghost SHALL stay up (rising, fully visible and sinking together) for about 0.8 seconds at the start of a Round, dropping to about 0.5 seconds at the end, and the gap between pop-ups SHALL shrink from about 0.9 seconds to about 0.3 seconds.
4. DURING the first 5 seconds of a Round, THE Game SHALL show at most 1 Ghost at a time. AFTER 5 seconds, THE Game SHALL allow up to 2 Ghosts at the same time.
5. WHEN a Round ends, THE Game SHALL stop spawning Ghosts and send any visible Ghost back down.

### Requirement 3: Whacking and scoring

**User story:** As a player, I want to click or tap a ghost to score, so that the game responds directly to my input.

#### Acceptance criteria

1. WHEN the player clicks or taps a visible Ghost during a Round, THE Game SHALL add 1 point to the score.
2. WHEN a Ghost is whacked, THE Ghost SHALL disappear with a short pop effect (scale-up, fade and particles) and a scream (see Requirement 11).
3. WHEN a Ghost is whacked, THE Game SHALL show a floating "+N" indicator at the hit position.
4. THE Game SHALL accept mouse and touch input through the same pointer handling.
5. THE Game SHALL use a hit area slightly larger than the Ghost's visible body so that finger taps are forgiving.
6. WHEN the player clicks or taps anywhere other than a Ghost, THE Game SHALL leave the score unchanged.
7. WHILE no Round is running, THE Game SHALL ignore clicks and taps on the Scene.

### Requirement 4: Golden Ghost

**User story:** As a player, I want a rare high-value ghost, so that there is an extra reason to stay alert.

#### Acceptance criteria

1. WHEN a Ghost spawns, THE Game SHALL make it a Golden Ghost with a low probability (about 8%).
2. THE Golden Ghost SHALL be visually distinct from a normal Ghost (gold color and a crown).
3. WHEN a Golden Ghost is whacked, THE Game SHALL add 5 points to the score.
4. THE Golden Ghost SHALL stay visible for a shorter time than a normal Ghost at the same point in the Round.

### Requirement 5: Round timer

**User story:** As a player, I want a clear 60-second countdown, so that I know how much time I have left.

#### Acceptance criteria

1. WHEN the player starts a Round, THE Game SHALL set the timer to 60 seconds and the score to 0.
2. WHILE a Round is running, THE Game SHALL show the remaining whole seconds and the current score.
3. WHILE fewer than 10 seconds remain, THE Game SHALL turn the timer blood-red and pulse it.
4. WHEN the timer reaches 0, THE Game SHALL end the Round.
5. WHILE the browser tab is in the background, THE Game SHALL NOT let a long frame gap skip time off the timer (frame delta is capped).

### Requirement 6: Game-over screen

**User story:** As a player, I want to see my result and replay quickly, so that I can try to beat my score.

#### Acceptance criteria

1. WHEN a Round ends, THE Game SHALL show a game-over screen with the final score.
2. WHEN the final score is higher than the saved Best Score, THE game-over screen SHALL tell the player they set a new best score.
3. OTHERWISE, THE game-over screen SHALL show the saved Best Score.
4. THE game-over screen SHALL provide a Play again button.
5. WHEN the player activates Play again, THE Game SHALL start a new Round with score 0 and a full timer.

### Requirement 7: Best score persistence

**User story:** As a player, I want my best score remembered, so that I can see my progress across visits.

#### Acceptance criteria

1. WHEN a Round ends with a score higher than the saved Best Score, THE Game SHALL save the new Best Score in `localStorage`.
2. WHEN the Game loads, THE Game SHALL read the Best Score from `localStorage` and default to 0 if none is stored.
3. IF `localStorage` is unavailable or throws, THEN THE Game SHALL keep working and keep the Best Score in memory for the session.

### Requirement 8: Start screen

**User story:** As a player, I want a simple start screen, so that I know what the game is and can begin when ready.

#### Acceptance criteria

1. WHEN the Game loads, THE Game SHALL show a start screen with the title, a short instruction line, the Best Score and a Play button, over the rendered Scene.
2. WHEN the player activates Play, THE Game SHALL hide the start screen and start a Round.
3. THE start screen SHALL use the palette from Requirement 1.4 with clean, spooky styling.

### Requirement 9: Compatibility and deployment

**User story:** As a player, I want the game to open in my browser without installing anything.

#### Acceptance criteria

1. THE Game SHALL run in current desktop and mobile browsers that support WebGL.
2. IF WebGL is not available, THEN THE Game SHALL show a message explaining that WebGL is required.
3. THE Game SHALL build to static files that can be hosted on any static host, including GitHub Pages under a sub-path.
4. WHEN code is pushed to `main`, THE repository workflow SHALL build the Game and publish it to GitHub Pages.

### Requirement 10: Bats

**User story:** As a player, I want to avoid some targets, so that I cannot just tap everything.

#### Acceptance criteria

1. DURING the Warm-up, THE Game SHALL NOT spawn Bats.
2. AFTER the Warm-up, THE Game SHALL also spawn Bats at free Graves, using the same rise, stay and sink motion as Ghosts. Regular Bat spawns SHALL keep at most 1 Bat visible at a time.
3. THE Bat SHALL look clearly different from a Ghost (dark body, flapping wings, orange eyes).
4. WHEN the player whacks a Bat, THE Game SHALL subtract 2 points from the score, and the score SHALL NOT go below 0.
5. WHEN a Bat is whacked, THE Game SHALL show a floating "-2" indicator and play a sound that differs from the Ghost sounds.
6. WHEN a Bat is not whacked, THE Game SHALL NOT change the score.

### Requirement 11: Sound

**User story:** As a player, I want audio feedback, so that hits feel good and traps are obvious.

#### Acceptance criteria

1. WHEN a normal (white) Ghost is whacked, THE Game SHALL play a soft, wispy ghostly wail.
2. WHEN a Golden Ghost is whacked, THE Game SHALL play a louder, higher-pitched shriek that is clearly different from the white Ghost's wail.
3. WHEN a Bat is whacked, THE Game SHALL play a low buzz.
3a. WHEN the Witch appears, THE Game SHALL play a witchy cackle.
3b. WHEN a Screamer appears, THE Game SHALL play a harsh scream that differs from the other Ghost sounds.
4. WHEN a Round ends, THE Game SHALL play a short game-over jingle.
5. THE Game SHALL generate all sounds with WebAudio, without audio files.
6. THE Game SHALL start audio only after a user gesture, to satisfy browser autoplay rules.
7. THE Game SHALL show a mute/unmute button on screen at all times, and SHALL remember the choice in `localStorage`.

### Requirement 12: Pause

**User story:** As a player, I want to pause the round, so that I can step away without losing progress.

#### Acceptance criteria

1. WHILE a Round is running, THE Game SHALL show a pause button on screen.
2. WHEN the player presses the pause button or the P key, THE Game SHALL pause the Round.
3. WHILE paused, THE Game SHALL freeze the timer, spawning, Ghosts, Bats and effects, and SHALL ignore clicks on the Scene.
4. WHILE paused, THE Game SHALL show a "Paused - tap to resume" overlay.
5. WHEN the player taps the overlay, presses the resume button or presses P, THE Game SHALL resume the Round with the timer, score and all visible targets exactly as they were.

### Requirement 13: Ambient atmosphere sound

**User story:** As a player, I want a quiet spooky soundscape, so that the graveyard feels alive.

#### Acceptance criteria

1. AFTER the player first presses Play, THE Game SHALL loop a quiet background of wind, occasional distant thunder and an eerie music-box melody.
2. THE ambient audio SHALL be generated with WebAudio and SHALL stay quieter than the effect sounds.
3. WHEN the player mutes sound, THE Game SHALL silence the ambient audio too, and SHALL restore it on unmute.

### Requirement 14: Moonlight and lightning

**User story:** As a player, I want the lighting to feel unstable, so that the scene feels haunted.

#### Acceptance criteria

1. THE Scene SHALL dim and flicker the moonlight gently, keeping Graves and Ghosts readable.
2. EVERY so often (roughly every 14 to 30 seconds), THE Game SHALL flash lightning: a brief brightening of the Scene, a bolt across the sky, and a thunder sound shortly after.
3. WHEN the user prefers reduced motion, THE Game SHALL reduce the strength of the flashes.
4. WHILE paused, THE lightning schedule SHALL freeze with the rest of the Round.

### Requirement 15: Scene dressing

1. THE Scene SHALL include glowing jack-o'-lanterns with flickering light near the edges of the graveyard.
2. THE Scene SHALL include bare, branching dead trees around the edges.

### Requirement 16: Ghost effects

1. Ghosts SHALL have glowing eyes (green for normal Ghosts, gold-white for the Golden Ghost).
2. WHEN a Ghost is whacked, THE Game SHALL leave a fading green ectoplasm trail from the Ghost's position down into its Grave, plus a fading puddle on the ground.

### Requirement 17: Spooky UI

1. THE title, score, timer and final score SHALL use a creepy display font (Creepster), bundled with the app so it works offline.

### Requirement 18: Golden ghost entrance

1. WHEN a Golden Ghost spawns, THE Game SHALL trigger a lightning flash and thunder roll with a golden tint.

### Requirement 19: Gravestone epitaphs

1. EACH Grave SHALL show a short funny-creepy inscription, such as "RIP" and "HERE LIES AL B. BACK".
2. THE inscriptions SHALL stay readable on every headstone style, using a small plaque on cross-style graves.

### Requirement 20: Gameplay unchanged

1. THE core game SHALL keep 60-second Rounds, +1 for a Ghost, +5 for a Golden Ghost and the same controls.
2. THE atmosphere features SHALL NOT change round length, scoring or controls.

### Requirement 10 (continued): Bats after a missed Ghost

1. WHEN a Ghost sinks back down without being whacked, AFTER the Warm-up, THE Game SHALL spawn a Bat from that same Grave right after, with a probability of about 30%.
2. THE follow-up Bat MAY bring the number of visible Bats to 2, but never more.
3. WHEN a Ghost is whacked, or when the Round ends, THE Game SHALL NOT spawn a follow-up Bat.

### Requirement 21: Screamer ghost

**User story:** As a player, I want a rare jump-scare ghost, so that the game can surprise me.

#### Acceptance criteria

1. AFTER the Warm-up, THE Game SHALL occasionally (about 5% of Ghost spawns) spawn a Screamer, with at most 1 at a time. It counts toward the limit of visible Ghosts.
2. WHEN a Screamer spawns, THE Screamer SHALL pop up and suddenly lunge toward the camera, growing larger, with glowing red eyes and a scream sound.
3. THE Screamer SHALL disappear about 0.5 seconds after it spawns.
4. WHEN the player whacks a Screamer, THE Game SHALL add 5 points.
5. THE Screamer's sound SHALL respect the mute button.

### Requirement 22: Witch

**User story:** As a player, I want a rare fast bonus target, so that there is a moment to chase.

#### Acceptance criteria

1. EVERY so often (first flight 12 to 22 seconds into the Round, then every 16 to 28 seconds, not in the last 4 seconds), THE Witch SHALL fly across the top of the Scene on a broomstick, crossing once in about 2.3 seconds.
2. WHEN the Witch appears, THE Game SHALL play a witchy cackle that respects the mute button.
3. WHEN the player whacks the Witch, THE Game SHALL add 10 points and the Witch SHALL disappear.
4. THE Witch SHALL be an extra bonus character. Ghosts SHALL remain the main game.
5. WHILE paused, THE Witch SHALL freeze with the rest of the Round.
