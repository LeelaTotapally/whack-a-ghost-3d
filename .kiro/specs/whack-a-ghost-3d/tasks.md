# Implementation Plan: Whack-a-Ghost 3D

Tasks follow the build order: scene, ghost timers, whack and score, round flow, deploy.

- [x] 1. Project setup
  - Vite + React project with Three.js, `base: './'`, `.gitignore`
  - _Requirements: 9.3_

- [x] 2. 3D graveyard scene
  - [x] 2.1 Renderer, camera, fog, background `#0D0B1A`, moonlight, fill light and green glow light
    - _Requirements: 1.2, 1.3, 1.4_
  - [x] 2.2 Dark slate ground and dirt patch
    - _Requirements: 1.1, 1.4_
  - [x] 2.3 Nine graves in a 3x3 grid with three headstone styles, mounds, holes and green rings
    - _Requirements: 1.1_
  - [x] 2.4 Moon, stars, dead trees and fence
    - _Requirements: 1.2_
  - [x] 2.5 Responsive camera and resize handling
    - _Requirements: 1.5, 1.6_

- [x] 3. Ghost pop-up logic
  - [x] 3.1 Ghost model with per-ghost materials, golden crown and hit cylinder
    - _Requirements: 2.2, 4.2_
  - [x] 3.2 Ghost state machine (idle, rising, up, sinking, popping)
    - _Requirements: 2.2_
  - [x] 3.3 Random spawning at free graves with jitter
    - _Requirements: 2.1_
  - [x] 3.4 Difficulty curve (spawn interval, rise, stay, sink, max concurrent)
    - _Requirements: 2.3, 2.4_

- [x] 4. Whack and score
  - [x] 4.1 Pointer raycasting against ghost hit areas (mouse and touch)
    - _Requirements: 3.1, 3.4, 3.5, 3.6_
  - [x] 4.2 Pop effect: scale-up, fade and particle burst
    - _Requirements: 3.2_
  - [x] 4.3 Score updates and floating "+N" indicators
    - _Requirements: 3.1, 3.3_
  - [x] 4.4 Golden ghost: 8% spawn chance, 5 points, shorter visible time
    - _Requirements: 4.1, 4.3, 4.4_

- [x] 5. Timer, game over and restart
  - [x] 5.1 60-second countdown with capped frame delta and low-time emphasis
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [x] 5.2 End of round: stop spawning, sink visible ghosts, ignore input
    - _Requirements: 2.5, 3.7_
  - [x] 5.3 Game-over screen with final score, new-best message and Play again
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 6. Best score and start screen
  - [x] 6.1 `localStorage` read and write with `try/catch` fallback
    - _Requirements: 7.1, 7.2, 7.3_
  - [x] 6.2 Start screen with title, instructions, best score and Play button
    - _Requirements: 8.1, 8.2_
  - [x] 6.3 Spooky palette (purple, slate, stone, lavender, orange, gold, green, off-white)
    - _Requirements: 1.4, 8.3_
  - [x] 6.4 WebGL-unavailable message
    - _Requirements: 9.2_

- [x] 7. Deployment setup
  - GitHub Pages workflow on push to `main`, README with setup notes
  - _Requirements: 9.3, 9.4_

- [ ] 8. Manual verification in a browser
  - [ ] 8.1 Check scene readability and framing on desktop and on a phone (portrait and landscape)
    - _Requirements: 1.3, 1.5_
  - [ ] 8.2 Play a full round: whack scoring, golden ghost +5, difficulty ramp, timer, game over, Play again
    - _Requirements: 2.3, 3.1, 4.3, 5.4, 6.5_
  - [ ] 8.3 Confirm best score persists across a page reload
    - _Requirements: 7.1, 7.2_

- [ ] 9. Publish
  - [ ] 9.1 Merge the pull request to `main`
  - [ ] 9.2 Set repository Settings > Pages > Source to "GitHub Actions"
  - [ ] 9.3 Confirm the deploy workflow succeeds and the site loads at `https://leelatotapally.github.io/whack-a-ghost-3d/`
    - _Requirements: 9.4_
