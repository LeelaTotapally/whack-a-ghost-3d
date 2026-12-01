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
3. WHILE a Round is running, THE Game SHALL increase the pop-up speed over the Round, by shortening the spawn interval, the rise time, the visible time and the sink time.
4. WHILE a Round is running, THE Game SHALL increase the maximum number of Ghosts visible at once as the Round progresses.
5. WHEN a Round ends, THE Game SHALL stop spawning Ghosts and send any visible Ghost back down.

### Requirement 3: Whacking and scoring

**User story:** As a player, I want to click or tap a ghost to score, so that the game responds directly to my input.

#### Acceptance criteria

1. WHEN the player clicks or taps a visible Ghost during a Round, THE Game SHALL add 1 point to the score.
2. WHEN a Ghost is whacked, THE Ghost SHALL disappear with a short pop effect (scale-up, fade and particles).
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
3. WHILE 10 seconds or fewer remain, THE Game SHALL visually emphasize the timer.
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
