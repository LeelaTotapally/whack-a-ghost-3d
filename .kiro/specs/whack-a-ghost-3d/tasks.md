# Implementation Plan: Whack-a-Ghost 3D

Tasks follow the build order: scene, ghost timers, whack and score, round flow, deploy, then the extras.

- [x] 1. Project setup
  - Vite + React project with Three.js, `.gitignore`
  - _Requirements: 9.3_

- [x] 2. 3D graveyard scene
  - [x] 2.1 Renderer, camera, fog, background `#0D0B1A`, moonlight, fill light and green glow light
    - _Requirements: 1.2, 1.3, 1.4_
  - [x] 2.2 Dark slate ground, dirt patch, moon, stars, fence
    - _Requirements: 1.1, 1.4_
  - [x] 2.3 Nine graves in a 3x3 grid with three headstone styles, mounds, holes and green rings
    - _Requirements: 1.1_
  - [x] 2.4 Responsive camera and resize handling
    - _Requirements: 1.5, 1.6_

- [x] 3. Ghost pop-up logic
  - [x] 3.1 Ghost model with per-ghost materials, golden crown, hit cylinder
    - _Requirements: 2.2, 4.2_
  - [x] 3.2 Ghost state machine (idle, rising, up, sinking, popping)
    - _Requirements: 2.2_
  - [x] 3.3 Random spawning at free graves with jitter
    - _Requirements: 2.1_
  - [x] 3.4 Pace: steady for 20 s, then a steady speed-up to second 60 (ghost up-time 1.1 s to 0.7 s, spawn gap 1.1 s to 0.45 s), and a further trim of up to 0.1 s in the last 15 s (0.6 s at the very end)
    - _Requirements: 2.3, 2.4_
  - [x] 3.5 Caps: 1 ghost for the first 5 s, then 2
    - _Requirements: 2.5_

- [x] 4. Whack and score
  - [x] 4.1 Pointer raycasting against hit areas (mouse and touch), miss detection
    - _Requirements: 3.1, 3.4, 3.5, 3.6, 3.7_
  - [x] 4.2 Pop effect and floating score indicators
    - _Requirements: 3.2, 3.3_
  - [x] 4.3 Golden ghost: 8% chance, +5, shorter visible time
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 5. Timer, game over and restart
  - [x] 5.1 60-second countdown with capped frame delta, blood-red pulsing under 10 s
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [x] 5.2 End of round: stop spawning, sink visible targets, ignore input
    - _Requirements: 2.6, 3.7_
  - [x] 5.3 Game-over screen with final score, best score, new-best message, rank and Play again
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 6. Top scores and start screen
  - [x] 6.1 Top-5 list in `localStorage` with migration from the old best-score key and a safe fallback
    - _Requirements: 7.1, 7.2, 7.4, 7.5_
  - [x] 6.2 Start screen with title, instructions, top-5 list with the best highlighted, and Play
    - _Requirements: 7.3, 8.1, 8.2, 8.3_
  - [x] 6.3 WebGL-unavailable message
    - _Requirements: 9.2_

- [x] 7. Deployment setup
  - Build job and deploy job on push to `main`, `base: '/whack-a-ghost-3d/'`, README notes
  - _Requirements: 9.3, 9.4_

- [x] 8. Witches (traps, replacing the bats)
  - [x] 8.1 Witch model in each grave slot, spawn after 5 s (max 1 regular), no points when whacked, combo breaks, nothing happens if left alone
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_
  - [x] 8.2 Follow-up witch (45%) after an unwhacked ghost sinks, cap of 3 witches
  - [x] 8.3 Harder to avoid: more witches (40% of spawns, up to 2), placed beside a ghost 70% of the time
    - _Requirements: 10.2, 10.6, 10.7, 10.8_
  - [x] 8.4 Ghost and witch trade graves 2 or 3 times a round (planned, spread out, never more), with a sideways slide, clear-path check, occupancy-aware spawning, a forced spawn of the missing partner when one is due, and a whoosh
    - _Requirements: 10.9, 10.10, 11.13_
    - _Requirements: 10.6, 10.7_

- [x] 9. Pause
  - [x] 9.1 Engine pause that freezes timer, spawns, targets, curse, pumpkin and effects
    - _Requirements: 12.3, 12.5_
  - [x] 9.2 Pause button, P key and "Paused - tap to resume" overlay
    - _Requirements: 12.1, 12.2, 12.4_

- [x] 10. Bonus characters and power-ups
  - [x] 10.1 Combo streak: count, double at 3, break on a miss or a witch, on-screen display
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 3.6_
  - [x] 10.2 Power-up pumpkin: glow, light, sparkles, 10 s double points, countdown on screen
    - _Requirements: 22.1, 22.2, 22.3, 22.4_
  - [x] 10.3 Single multiplier so combo and pumpkin never stack
    - _Requirements: 21.5_
  - [x] 10.4 Boss: last 10 s, 3 whacks, +15, big with red glow, sinks away at the end, hearts on screen
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 23.6_

- [x] 10b. Witch curse
  - [x] 10b.1 Whacking a witch casts a random curse, never the same twice in a row; leaving her alone does nothing
    - _Requirements: 10.4, 10.5, 20.1, 20.7_
  - [x] 10b.2 Four curses for 5 s: fog, faster ghosts, darkness, upside-down screen; pause-safe, cleared at the end of the round
    - _Requirements: 20.2, 20.5, 20.6_
  - [x] 10b.3 "The witch cursed you!" message naming the curse, chip, purple, fog and dark effects, curse sound
    - _Requirements: 20.3, 20.4_

- [x] 10c. Powered ghosts
  - [x] 10c.1 Rare spawn roll (2.5% per power, after the warm-up, never golden) and `_styleGhost`
    - _Requirements: 28.1_
  - [x] 10c.2 Distinct looks: purple with orbs, red with a fuse and sparks, icy blue with spikes and snowflakes
    - _Requirements: 28.2_
  - [x] 10c.3 Splitter: two mini ghosts in nearby graves, +1 each, outside the ghost cap
    - _Requirements: 28.3, 28.4_
  - [x] 10c.4 Bomber: clears all ghosts that are up, +1 each, flash and camera shake
    - _Requirements: 28.5, 28.7_
  - [x] 10c.5 Freezer: 3 s freeze of the timer, spawns and ghosts, frost and tint, countdown chip
    - _Requirements: 28.6, 28.8_

- [x] 11. Sound
  - [x] 11.1 Loud pop on ghost pop-up, soft "Boo!" on white whack, long echoing "Boooo!" on golden pop-up
    - _Requirements: 11.1, 11.2, 11.3_
  - [x] 11.2 Witch shrieky laugh when she pops up (stopped when whacked, paused or ended), cut short when whacked, replaced by a shrieky continuous scream
    - _Requirements: 11.4, 11.5_
  - [x] 11.3 Combo chime, pumpkin sparkle, boss growl, hit and fanfare, game-over jingle
  - [x] 11.5 Splitting sound, explosion and icy chime for the three powered ghosts
    - _Requirements: 11.12_
    - _Requirements: 11.6, 11.7, 11.8, 11.9_
  - [x] 11.4 Mute button covering all sound, saved preference
  - [x] 11.4b Unlock audio on the first real tap, click or key press (before Play), retry on later gestures, and resume when the tab returns
    - _Requirements: 11.10_
  - [x] 11.4c iPhone fixes: sound on the silent switch (audio session or a silent audio element)
    - _Requirements: 11.10_
    - _Requirements: 11.10, 11.11_
  - [x] 11.5 Ambient loop (wind, thunder, music box) behind the same mute
    - _Requirements: 13.1, 13.2, 13.3_

- [x] 12. Atmosphere
  - [x] 12.1 Flickering moonlight, random lightning with bolt overlay and thunder
    - _Requirements: 14.1, 14.2, 14.3, 14.4_
  - [x] 12.2 Jack-o'-lanterns and dead trees
    - _Requirements: 15.1, 15.2_
  - [x] 12.3 Glowing ghost eyes and ectoplasm trail
    - _Requirements: 16.1, 16.2_
  - [x] 12.4 Creepster font
    - _Requirements: 17.1_
  - [x] 12.5 Golden ghost lightning entrance
    - _Requirements: 18.1_
  - [x] 12.6 Gravestone epitaphs
    - _Requirements: 19.1, 19.2_
  - [x] 12.7 Escalating atmosphere: tension curve, thicker fog, moon pale to blood-red (on-screen disc and tinted lights), red vignette, more frequent lightning
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5, 24.7, 24.8_
  - [x] 12.8 Escalating music: tempo from slow to fast, louder wind, more thunder, drone and clashing notes
    - _Requirements: 24.2, 24.3, 24.6_
  - [x] 12.9 Haunted house with a flickering window and a figure that passes it
    - _Requirements: 25.1, 25.2, 25.3, 25.4, 25.5_
  - [x] 12.10 Faint whispers and creaks in the ambience, behind the mute
    - _Requirements: 26.1, 26.2, 26.3, 26.4_
  - [x] 12.11 Stormy finale: strikes keep getting more frequent in the last 15 s, stronger flashes and thunder, no overlapping flashes
    - _Requirements: 27.1, 27.2, 27.3, 27.4_

- [x] 13. Logic checks
  - Node simulation of full rounds with a mock renderer: pace, caps, witches, follow-up witches, random curses, pumpkin, boss, combo and multiplier rules, the atmosphere curve (fog, moon colour, lightning rate), the finale lightning rate, all three curse effects, the powered ghosts (rarity, splitter, bomber, freezer and the freeze) and the house figure schedule
  - _Requirements: 2, 10, 20, 21, 22, 23_

- [ ] 14. Manual verification in a browser
  - [ ] 14.1 Check scene readability and framing on desktop and on a phone (portrait and landscape)
    - _Requirements: 1.3, 1.5_
  - [ ] 14.2 Play full rounds: pace feels fair (steady for 20 s, then speeding up to the end, with ghosts living a bit shorter in the last 15 s), caps, witches and follow-up witches, combo, pumpkin, boss, curses
    - _Requirements: 2, 10, 20, 21, 22, 23_
  - [ ] 14.3 Listen to every sound and the ambience at different volumes, test mute, and check there is sound on a real iPhone (with the ringer switch on silent and on ring)
    - _Requirements: 11, 13_
  - [ ] 14.4 Check pause and resume, and lightning
    - _Requirements: 12, 14_
  - [ ] 14.5 Play a whole round and check the atmosphere escalates smoothly (calm start, red moon and thick fog by the last 10 s, faster music, more lightning) and the scene stays readable
    - _Requirements: 24_
  - [ ] 14.6 Check the haunted house is visible and the window and figure look right on desktop and phone (landscape and portrait), and listen for the whispers and creaks under the music
    - _Requirements: 25, 26_
  - [ ] 14.7 Play to the end and check the last 15 seconds feel like a building storm, and whack witches until you have seen all four curses (fog, faster ghosts, darkness, upside down), read the message, and check the game stays playable in the dark and while the screen is upside down (taps hit what you see)
    - _Requirements: 27, 20_
  - [ ] 14.8 Confirm top scores persist across a reload
    - _Requirements: 7_
  - [ ] 14.9 Whack each powered ghost: check the purple one splits into two nearby ghosts, the red one clears the board with a bang, and the blue one freezes the timer and ghosts for 3 s; check each sound is clearly different and the three ghosts are easy to tell apart
    - _Requirements: 28, 11.12_
  - [ ] 14.10 Check witches feel hard to avoid, that the ghost and witch swap now and then and the slide looks clear and fair, and hear the whoosh
    - _Requirements: 10.2, 10.8, 10.9, 11.13_

- [ ] 15. Publish
  - [ ] 15.1 Merge the pull request to `main`
  - [ ] 15.2 Set repository Settings > Pages > Source to "GitHub Actions"
  - [ ] 15.3 Confirm the deploy workflow succeeds and the site loads at `https://leelatotapally.github.io/whack-a-ghost-3d/`
    - _Requirements: 9.4_
