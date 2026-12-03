# Requirements: Whack-a-Ghost 3D

## Introduction

Whack-a-Ghost 3D is a single-page browser game built with React, Vite and Three.js. The player has 60 seconds to whack ghosts that pop up from the graves of a night-time graveyard, while avoiding the witches that pop up from the graves. The scene looks spooky but stays readable. The game works with mouse and touch input.

## Glossary

- **Game**: the whole single-page application.
- **Scene**: the 3D graveyard rendered with Three.js.
- **Grave**: one of the 9 spawn points arranged in a 3x3 grid.
- **Ghost**: a normal (white) target that rises out of a Grave, stays up briefly, then sinks back down.
- **Golden Ghost**: a rare Ghost variant worth 5 points.
- **Round**: one 60-second play session.
- **Warm-up**: the first 5 seconds of a Round.
- **Witch**: a trap that pops up from a Grave like a Ghost. Whacking her casts a random curse on the Round. Leaving her alone is safe.
- **Powered Ghost**: a rare Ghost with a special power. There are three: the Splitter (purple), the Bomber (red, with a fuse) and the Freezer (icy blue, with snowflakes).
- **Mini Ghost**: a small purple Ghost that a Splitter leaves behind.
- **Curse**: a 5-second effect (fog, faster ghosts, darkness or an upside-down screen) cast when a Witch is whacked.
- **Combo**: the count of consecutive successful Ghost whacks.
- **Power-up Pumpkin**: a rare glowing pumpkin that doubles points for 10 seconds when whacked.
- **Boss**: a big Ghost with a red glow that appears in the last 10 seconds and takes 3 whacks.
- **Top Scores**: the 5 highest final scores saved in the browser. The highest is the Best Score.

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

### Requirement 2: Ghost pop-ups and pace

**User story:** As a player, I want ghosts to pop up at random graves at a rising pace, so that I have to keep reacting faster.

#### Acceptance criteria

1. WHILE a Round is running, THE Game SHALL spawn Ghosts at randomly chosen Graves that do not already hold a target.
2. WHEN a Ghost spawns, THE Ghost SHALL rise out of its Grave, stay visible, then sink back down.
3. THE pace SHALL stay steady for the first 20 seconds, with a Ghost up (rising, fully visible and sinking together) for about 1.2 seconds. From second 20 to second 60, THE game SHALL speed up a little every second, with no sudden jumps: a Ghost's time up falls steadily from about 1.2 seconds to about 0.8 seconds. IN the last 15 seconds (from second 45), Ghosts SHALL also live a little shorter than that curve, by up to a further 0.1 second, so a Ghost is up for about 0.7 seconds at the very end.
4. THE gap between pop-ups SHALL stay at about 1.1 seconds for the first 20 seconds, then shrink steadily to about 0.45 seconds at the end of the Round.
5. DURING the Warm-up, THE Game SHALL show at most 1 Ghost at a time. AFTER the Warm-up, THE Game SHALL allow up to 2 Ghosts at the same time.
6. WHEN a Round ends, THE Game SHALL stop spawning and send any visible target back down.

### Requirement 3: Whacking and scoring

**User story:** As a player, I want to click or tap a ghost to score, so that the game responds directly to my input.

#### Acceptance criteria

1. WHEN the player clicks or taps a visible Ghost during a Round, THE Game SHALL add 1 point to the score (before any doubling).
2. WHEN a Ghost is whacked, THE Ghost SHALL disappear with a short pop effect (scale-up, fade and particles).
3. WHEN a target is whacked, THE Game SHALL show a floating indicator at the hit position.
4. THE Game SHALL accept mouse and touch input through the same pointer handling.
5. THE Game SHALL use a hit area slightly larger than a Ghost's visible body so that finger taps are forgiving.
6. WHEN the player clicks or taps where there is no target, THE Game SHALL leave the score unchanged and break the Combo (see Requirement 21).
7. WHILE no Round is running or the Round is paused, THE Game SHALL ignore clicks and taps on the Scene.

### Requirement 4: Golden Ghost

#### Acceptance criteria

1. WHEN a Ghost spawns, THE Game SHALL make it a Golden Ghost with a low probability (about 8%).
2. THE Golden Ghost SHALL be visually distinct (gold color and a crown).
3. WHEN a Golden Ghost is whacked, THE Game SHALL add 5 points (before any doubling).
4. THE Golden Ghost SHALL stay visible for a shorter time than a normal Ghost.

### Requirement 5: Round timer

#### Acceptance criteria

1. WHEN the player starts a Round, THE Game SHALL set the timer to 60 seconds and the score to 0.
2. WHILE a Round is running, THE Game SHALL show the remaining whole seconds and the current score.
3. WHILE fewer than 10 seconds remain, THE Game SHALL turn the timer blood-red and pulse it.
4. WHEN the timer reaches 0, THE Game SHALL end the Round.
5. WHILE the browser tab is in the background, THE Game SHALL NOT let a long frame gap skip time off the timer.

### Requirement 6: Game-over screen

#### Acceptance criteria

1. WHEN a Round ends, THE Game SHALL show a game-over screen with the final score.
2. WHEN the final score is higher than the saved Best Score, THE game-over screen SHALL tell the player they set a new best score.
3. OTHERWISE, THE game-over screen SHALL show the saved Best Score, and the player's rank if the score entered the Top Scores.
4. THE game-over screen SHALL provide a Play again button, which starts a new Round with score 0 and a full timer.

### Requirement 7: Top scores

**User story:** As a player, I want to see my best results, so that I can try to beat them.

#### Acceptance criteria

1. WHEN a Round ends with a score above 0, THE Game SHALL insert it into the Top Scores, keep only the 5 highest, and save them in `localStorage`.
2. WHEN the Game loads, THE Game SHALL read the Top Scores from `localStorage`, and default to an empty list if none are stored.
3. THE start screen SHALL list the Top Scores in order, with the Best Score highlighted.
4. WHEN an earlier version's single best score is stored and no Top Scores exist, THE Game SHALL use it as the first entry.
5. IF `localStorage` is unavailable or throws, THEN THE Game SHALL keep working and keep the Top Scores in memory for the session.

### Requirement 8: Start screen

#### Acceptance criteria

1. WHEN the Game loads, THE Game SHALL show a start screen with the title, a short instruction, the Top Scores and a Play button, over the rendered Scene.
2. WHEN the player activates Play, THE Game SHALL hide the start screen and start a Round.
3. THE start screen SHALL use the palette from Requirement 1.4 with clean, spooky styling.

### Requirement 9: Compatibility and deployment

#### Acceptance criteria

1. THE Game SHALL run in current desktop and mobile browsers that support WebGL.
2. IF WebGL is not available, THEN THE Game SHALL show a message explaining that WebGL is required.
3. THE Game SHALL build to static files that can be hosted under a sub-path, including GitHub Pages.
4. WHEN code is pushed to `main`, THE repository workflow SHALL build the Game and publish it to GitHub Pages.

### Requirement 10: Witches (traps)

**User story:** As a player, I want to avoid some targets, so that I cannot just tap everything.

#### Acceptance criteria

1. DURING the Warm-up, THE Game SHALL NOT spawn Witches.
2. AFTER the Warm-up, THE Game SHALL also spawn Witches at free Graves, using the same rise, stay and sink motion as Ghosts. Witches SHALL be hard to avoid: about 4 in 10 spawns are Witches, and regular Witch spawns SHALL keep at most 2 Witches visible at a time.
3. THE Witch SHALL look clearly different from a Ghost (green face, pointed hat, purple robe, a broom and green glowing eyes).
4. WHEN the player whacks a Witch, THE Game SHALL leave the score unchanged, break the Combo and cast a random Curse (see Requirement 20).
5. WHEN a Witch is left alone and sinks back down, NOTHING SHALL happen. She is only dangerous if whacked.
6. WHEN a Ghost sinks back down without being whacked, AFTER the Warm-up, THE Game SHALL spawn a Witch from that same Grave right after, with a probability of about 45%.
7. A follow-up Witch MAY bring the number of visible Witches to 3, never more. WHEN a Ghost is whacked, or the Round has ended, THE Game SHALL NOT spawn a follow-up Witch.
8. WHEN a Witch pops up while a Ghost is up, THE Game SHALL usually (about 7 times in 10) put her in a Grave right beside that Ghost, so a quick tap can hit her by mistake.
9. A Ghost and a Witch SHALL trade Graves only 2 or 3 times in a Round, never more. THE trades SHALL be spread over the Round (the first about 12 to 22 seconds in, and at least 10 seconds apart). WHEN a trade is due and a Ghost and a Witch are both up, THEY SHALL slide across to each other's Grave in about a third of a second, passing on opposite sides, with a small puff at each starting spot and a whoosh sound. WHEN a trade is due but only one of the two is up, THE next spawn SHALL be the missing one (a Witch right beside the Ghost, or a Ghost) so that the trade can happen. THE trades SHALL NOT happen during the Warm-up, SHALL happen one at a time, and SHALL only start when the path between the two Graves is clear of every other target (the Boss included). Both stay whackable while sliding, and they SHALL never overlap other targets.
10. WHEN a target is standing in or sliding through a Grave, THE Game SHALL NOT spawn anything into that Grave. WHILE paused or frozen, A trade SHALL hold still.

### Requirement 11: Sound effects

**User story:** As a player, I want audio feedback, so that hits feel good and traps are obvious.

#### Acceptance criteria

1. WHEN any Ghost pops up from a Grave, THE Game SHALL play a loud pop.
2. WHEN a white Ghost is whacked, THE Game SHALL play a short, soft "Boo!".
3. WHEN a Golden Ghost pops up, THE Game SHALL also play a long, echoing "Boooo!". WHEN it is whacked, THE Game SHALL play a short bright hit sound.
4. WHEN a Witch pops up from a Grave, THE Game SHALL play a shrieky laugh. THE laugh SHALL stop when she is whacked, the Game is paused or the Round ends.
5. WHEN a Witch is whacked, THE Game SHALL cut her pop-up laugh short, play a shrieky, high-pitched scream (one long continuous cry, not a series of separate notes) and play the curse sound.
6. WHEN the Combo activates double points, THE Game SHALL play a rising chime.
7. WHEN the Power-up Pumpkin pops up, THE Game SHALL play a soft sparkle. WHEN it is whacked, THE Game SHALL play a full sparkle.
8. WHEN the Boss appears, THE Game SHALL play a deep growl. WHEN the Boss is hit, THE Game SHALL play a thud. WHEN it is defeated, THE Game SHALL play a big triumphant fanfare.
9. WHEN a Round ends, THE Game SHALL play a short game-over jingle.
10. THE Game SHALL generate all sounds with WebAudio, without audio files. BECAUSE browsers (iPhone Safari most of all) only allow audio after a real user gesture, THE Game SHALL unlock audio on the first interaction of any kind (a finished tap, click or key press), even before the player presses Play, and again on later interactions if the browser suspended it. WHEN the tab becomes visible again, THE Game SHALL try to resume audio the browser suspended or interrupted. IF the browser still refuses, THE Game SHALL keep working silently and try again at the next interaction.
    - ON an iPhone or iPad, sound SHALL also play when the ringer (silent) switch is on silent, by asking for the "playback" audio session, or on older iOS by looping a silent HTML audio element. THIS SHALL NOT change anything on other devices.
11. THE Game SHALL show a mute/unmute button on screen at all times, which mutes every sound including the ambient loop, and SHALL remember the choice in `localStorage`.
12. WHEN a Splitter is whacked, THE Game SHALL play a splitting sound. WHEN a Bomber is whacked, THE Game SHALL play an explosion. WHEN a Freezer is whacked, THE Game SHALL play an icy chime. Each of the three SHALL sound clearly different from the others.
13. WHEN a Ghost and a Witch trade Graves, THE Game SHALL play a quick whoosh.

### Requirement 12: Pause

#### Acceptance criteria

1. WHILE a Round is running, THE Game SHALL show a pause button on screen.
2. WHEN the player presses the pause button or the P key, THE Game SHALL pause the Round.
3. WHILE paused, THE Game SHALL freeze the timer, spawning, Ghosts, Witches, the curse, the power-up and effects, and SHALL ignore clicks on the Scene.
4. WHILE paused, THE Game SHALL show a "Paused - tap to resume" overlay.
5. WHEN the player taps the overlay, presses the resume button or presses P, THE Game SHALL resume the Round exactly where it stopped.

### Requirement 13: Ambient sound

#### Acceptance criteria

1. AFTER the player first presses Play, THE Game SHALL loop a quiet background of wind howling, occasional distant thunder and an eerie music-box melody.
2. THE ambient audio SHALL stay quieter than the effect sounds.
3. WHEN the player mutes sound, THE Game SHALL silence the ambient audio too, and SHALL restore it on unmute.

### Requirement 14: Moonlight and lightning

#### Acceptance criteria

1. THE Scene SHALL dim and flicker the moonlight gently, keeping Graves and Ghosts readable.
2. EVERY so often, THE Game SHALL flash lightning: a brief brightening of the Scene, a bolt across the sky, and a thunder sound shortly after. At the start of a Round the gap SHALL be roughly 14 to 30 seconds, and it SHALL shrink as the Round goes on (see Requirement 24).
3. WHEN the user prefers reduced motion, THE Game SHALL reduce the strength of the flashes.
4. WHILE paused, THE lightning schedule SHALL freeze with the rest of the Round.

### Requirement 15: Scene dressing

#### Acceptance criteria

1. THE Scene SHALL include glowing jack-o'-lanterns with flickering light near the edges of the graveyard.
2. THE Scene SHALL include bare, branching dead trees around the edges.

### Requirement 16: Ghost effects

#### Acceptance criteria

1. Ghosts SHALL have glowing eyes (green for white Ghosts, gold-white for the Golden Ghost, red for the Boss).
2. WHEN a Ghost is whacked, THE Game SHALL leave a fading green ectoplasm trail from the Ghost's position down into its Grave, plus a fading puddle on the ground.

### Requirement 17: Spooky UI

#### Acceptance criteria

1. THE title, score, timer, status chips and final score SHALL use a creepy display font (Creepster), bundled with the app so it works offline.

### Requirement 18: Golden Ghost entrance

#### Acceptance criteria

1. WHEN a Golden Ghost spawns, THE Game SHALL trigger a lightning flash and thunder roll with a golden tint.

### Requirement 19: Gravestone epitaphs

#### Acceptance criteria

1. EACH Grave SHALL show a short funny-creepy inscription, such as "RIP" and "HERE LIES AL B. BACK".
2. THE inscriptions SHALL stay readable on every headstone style, using a small plaque on cross-style graves.

### Requirement 20: Witch curse

**User story:** As a player, I want a whacked witch to punish me in a surprising way, so that I think before I tap.

#### Acceptance criteria

1. WHEN the player whacks a Witch (usually by accident), THE Game SHALL cast a random Curse. THE Curse SHALL be different from the previous one each time, including across Rounds.
2. THE possible Curses SHALL be: (a) thick fog covers the screen for 5 seconds, (b) all Ghosts come up faster for 5 seconds (about 1.6 times faster, including how often they pop up), (c) the lights dim and the screen goes dark for 5 seconds, (d) the screen turns upside down for 5 seconds. THE Game SHALL stay playable under each one.
3. WHEN a Curse is cast, THE Game SHALL show a short message naming it, such as "The witch cursed you! Fog!", with a purple glow, and SHALL play a dark sound.
4. WHILE a Curse is active, THE Game SHALL show its name and remaining seconds on screen, with a matching effect: drifting fog and thicker 3D fog, a purple pulse around the screen with faster Ghosts, dim lights with a dark overlay, or the whole Scene turned upside down.
   - UNDER the upside-down Curse, THE view SHALL turn over smoothly in about a second and turn back smoothly when the Curse ends. Taps SHALL still hit exactly what is shown. The score, timer, messages and buttons SHALL stay upright and readable. WHEN the user prefers reduced motion, THE view SHALL switch without the spin.
5. THE Curse SHALL end by itself after 5 seconds, when the Round ends and when a new Round starts. WHILE paused, THE Curse timer SHALL freeze. A new Curse SHALL replace the one still running.
6. THE Curse SHALL NOT change scoring, and the Boss SHALL NOT be affected by the faster-Ghosts Curse.
7. A Witch that is left alone SHALL cast nothing.

### Requirement 21: Combo streak

**User story:** As a player, I want a reward for whacking cleanly, so that accuracy pays off.

#### Acceptance criteria

1. THE Game SHALL count consecutive successful Ghost whacks (white and Golden).
2. WHEN the Combo reaches 3, THE Game SHALL double all points gained until the Combo breaks, starting with that whack.
3. THE Combo SHALL break WHEN the player clicks or taps where there is no target, or whacks a Witch. The Combo SHALL reset at the start and end of a Round.
4. THE Game SHALL show the current Combo on screen, and SHALL make it clear when double points are active.
5. THE Combo bonus and the Power-up Pumpkin bonus SHALL NOT stack: points are doubled, never quadrupled.

### Requirement 22: Power-up Pumpkin

#### Acceptance criteria

1. EVERY so often (first one 14 to 24 seconds into the Round, then every 20 to 32 seconds, never in the last 12 seconds, and never while a power-up is active), a glowing pumpkin SHALL pop up from a free Grave and stay a little longer than a Ghost.
2. THE pumpkin SHALL be easy to spot, with a bright glow, a light and rising sparkles.
3. WHEN the pumpkin is whacked, THE Game SHALL double all positive points for 10 seconds and show the time left on screen. WHEN it is whacked again during that time, the 10 seconds SHALL restart.
4. THE pumpkin SHALL NOT score points itself and SHALL NOT affect the Combo.

### Requirement 23: Boss Ghost

#### Acceptance criteria

1. WHEN 10 seconds or fewer remain in a Round, THE Game SHALL spawn one Boss, at the center Grave if it is free.
2. THE Boss SHALL be clearly bigger than normal Ghosts (about twice the size), with a red glow and red eyes, and SHALL stay up until it is defeated or the Round ends.
3. THE Boss SHALL take 3 whacks. Each of the first two SHALL give visible and audible feedback and show its remaining health on screen.
4. WHEN the third whack lands, THE Game SHALL add 15 points (before any doubling), play a triumphant sound and the Boss SHALL disappear.
5. IF the timer ends before the Boss is defeated, THEN THE Boss SHALL sink away and give no points.
6. THE Boss SHALL NOT count toward the limit of visible Ghosts, and its whacks SHALL NOT change the Combo.

### Requirement 24: Escalating atmosphere

**User story:** As a player, I want the graveyard to get scarier as the round goes on, so that the end of the round feels tense.

#### Acceptance criteria

1. AT the start of a Round, THE Scene SHALL be a calm night: a pale moon, light fog and slow ambient music.
2. AROUND the halfway point, THE fog SHALL be visibly thicker, THE moon SHALL have started turning red, and THE music SHALL have picked up speed.
3. IN the last 10 seconds, THE moon SHALL be blood-red, THE fog SHALL be thick, THE music SHALL be fast and tense, and lightning SHALL be more frequent (see Requirement 27).
4. THE changes SHALL build gradually and smoothly during the Round, and SHALL start again from calm when a new Round starts.
5. THE moon SHALL be visible on screen as a disc that fades from pale to blood-red, and the moonlight, sky and fog SHALL take on a red tint as it does.
6. AS tension rises, THE ambient audio SHALL also get louder wind, more frequent distant thunder, an uneasy low drone and clashing notes.
7. WHILE paused, THE atmosphere SHALL stay where it is.
8. THE changes SHALL affect only atmosphere. Gameplay, scoring, pace and controls SHALL NOT change. THE Scene SHALL stay readable even at full tension.

### Requirement 25: Haunted house

**User story:** As a player, I want something creepy watching from the background, so that the graveyard feels haunted.

#### Acceptance criteria

1. THE Scene SHALL show a dark house silhouette (main block, roof, crooked tower and chimney) in the background behind the graves.
2. ONE window of the house SHALL glow dimly with a warm light, and SHALL flicker, with the light now and then nearly dying out.
3. EVERY so often (about every 12 to 26 seconds), A shadowy figure SHALL walk past the window, pausing briefly in the middle.
4. THE window glow SHALL stay visible through thick fog. THE house SHALL NOT block or interfere with any gameplay target.
5. WHILE paused, THE window flicker and the figure SHALL freeze with the rest of the Scene.

### Requirement 26: Whispers and creaks

**User story:** As a player, I want eerie house sounds under the music, so that the night feels haunted.

#### Acceptance criteria

1. THE ambient audio SHALL also include faint, breathy whispers and old-house creaking sounds, layered quietly under the wind and music-box loop.
2. THE whispers and creaks SHALL come at random intervals and from random sides, and SHALL come a little more often as tension rises.
3. THE whispers and creaks SHALL be generated with WebAudio and SHALL stay quieter than the effect sounds.
4. WHEN the player mutes sound, THE whispers and creaks SHALL be silenced along with all other audio, and SHALL return on unmute.

### Requirement 27: Stormy finale

**User story:** As a player, I want the storm to build to a climax, so that the end of the round feels hair-raising.

#### Acceptance criteria

1. IN the last 15 seconds of a Round, THE thunder and lightning SHALL keep increasing: the gap between strikes SHALL shrink continuously as the timer runs down, from about 6 seconds at 15 seconds left to about 1.5 to 2 seconds at the end.
2. AS the Round nears its end, THE flashes SHALL get slightly stronger and THE thunder SHALL get louder and arrive sooner after the flash.
3. THE Game SHALL NOT start a new flash while another is still playing, so flashing stays well below 3 per second. A golden-ghost strike that lands during a flash SHALL wait until it ends.
4. THE gameplay SHALL NOT change.

### Requirement 28: Powered ghosts

**User story:** As a player, I want rare special ghosts with their own tricks, so that every round has surprises.

#### Acceptance criteria

1. AFTER the Warm-up, each Ghost spawn SHALL have a small chance (about 2.5% each) to be a Splitter, a Bomber or a Freezer, in the same way that a Ghost can be golden. A Powered Ghost SHALL NOT also be golden. Powered Ghosts count as normal Ghosts for the limit of Ghosts up at once, rise and sink like other Ghosts and pop up with the same loud pop.
2. EACH Powered Ghost SHALL have a distinct look: the Splitter is purple with two orbs circling its head, the Bomber is red with a black cap and a burning fuse that throws sparks, and the Freezer is icy blue with ice spikes and drifting snowflakes. Each also has its own eye glow.
3. WHEN a Powered Ghost is whacked, THE Game SHALL give the normal 1 point for the whack, count it toward the Combo, and then apply its power.
4. SPLITTER: WHEN whacked, it SHALL split into two small purple Mini Ghosts that pop up in nearby Graves (the neighbouring Graves first, then any free Grave, and fewer if none are free). EACH Mini Ghost SHALL be worth +1 if whacked, SHALL NOT count toward the limit of Ghosts up at once, and SHALL NOT bring a follow-up Witch.
5. BOMBER: WHEN whacked, it SHALL explode, clear every Ghost that is currently up (normal, golden, Mini and other Powered Ghosts), and give +1 for each Ghost cleared. IT SHALL NOT affect Witches, the Power-up Pumpkin or the Boss. THE explosion SHALL flash the screen and shake the camera briefly.
6. FREEZER: WHEN whacked, time SHALL freeze for 3 seconds: the round timer SHALL pause, no new targets SHALL appear, and all Ghosts that are up SHALL stay up, including any that were sinking. The Curse and the power-up timers SHALL also pause. The Scene SHALL show an icy tint and frost, and the screen SHALL show how many seconds of freeze are left. Whacking another Freezer SHALL restart the 3 seconds, not add to them.
7. ALL points from Powered Ghosts SHALL follow the double-points rule (doubled, never quadrupled).
8. WHILE paused, THE Powered Ghosts SHALL freeze with the rest of the Round. IF the Round would end during a freeze, THE Round SHALL end after the freeze.

### Requirement 29: Core game unchanged

#### Acceptance criteria

1. THE core game SHALL keep 60-second Rounds, +1 for a Ghost, +5 for a Golden Ghost and the same click or tap controls.
2. THE atmosphere, sound and bonus features SHALL be additions on top of the core game.
