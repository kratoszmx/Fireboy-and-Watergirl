# wfwt-game

## Purpose

Browser-based local co-op puzzle platformer inspired by fire-and-water temple mechanics. The current target is two players on non-Windows systems through a modern browser.

## Layout

- `src/main.ts`: Phaser game scene, controls, physics, level logic, UI.
- `src/styles.css`: Browser shell styling around the Phaser canvas.
- `index.html`: Vite HTML entry.
- `public/assets/`: MIT-licensed homage assets copied from `RaissaSche/fireboy-watergirl-homage`.
- `THIRD_PARTY_NOTICES.md`: attribution and third-party license notice.

## Commands

- `npm run dev`: local development server.
- `npm run dev:lan`: LAN-visible development server for later phone/tablet testing.
- `npm run build`: TypeScript check plus production build.
- `npm run preview`: preview the production build.

## Boundaries

- No remote multiplayer is implemented yet.
- Public repo compliance matters. Do not copy official Fireboy & Watergirl SWFs, extracted original assets, HAR captures, or unlicensed clone code.
- Current third-party assets are from a MIT-licensed Phaser homage and are attributed in `THIRD_PARTY_NOTICES.md`.
- Online GitHub remotes should not store tokens in remote URLs or committed files.

## Current Status

- Implements three playable local co-op levels.
- Fire uses arrow keys; Water uses WASD.
- Touch controls are present for later mobile validation.
