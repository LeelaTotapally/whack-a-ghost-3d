# Whack-a-Ghost 3D

A 60-second whack-a-mole style game in a 3D night graveyard. Built with React, Vite and Three.js.

- Tap or click ghosts as they rise from the 9 graves. +1 point each.
- The rare golden ghost (with a crown) is worth +5 and stays up for a shorter time.
- Ghosts pop up faster and more of them appear as the round goes on.
- Your best score is saved in `localStorage`.

## Run locally

Install with `npm install`, then use `npm run dev` for development, `npm run build` for a production build in `dist/`, and `npm run preview` to serve that build.

## Deploy

`.github/workflows/deploy.yml` builds the game and publishes `dist/` to GitHub Pages on every push to `main`.
One-time setup: in the repo go to Settings > Pages and set Source to "GitHub Actions".
The Vite `base` is `/whack-a-ghost-3d/`, matching the GitHub Pages URL. Change it in `vite.config.js` if you host the build somewhere else.
