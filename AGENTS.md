# wfwt-game

## Purpose

Browser-based local co-op puzzle platformer inspired by fire-and-water temple mechanics. The current target is two players on non-Windows systems through a modern browser.

## Layout

- `src/main.ts`: Phaser game scene, controls, physics, level logic, UI.
- `src/styles.css`: Browser shell styling around the Phaser canvas.
- `index.html`: Vite HTML entry.

## Commands

- `npm run dev`: local development server.
- `npm run dev:lan`: LAN-visible development server for later phone/tablet testing.
- `npm run build`: TypeScript check plus production build.
- `npm run preview`: preview the production build.

## Boundaries

- No remote multiplayer is implemented yet.
- Game assets are generated in code; no copied third-party game art is stored in this repo.
- Online GitHub remotes should not store tokens in remote URLs or committed files.

## Current Status

- Implements one playable local co-op level.
- Fire uses arrow keys; Water uses WASD.
- Touch controls are present for later mobile validation.
