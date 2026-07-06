# wfwt-game

## Purpose

Browser-based launcher for the original Fireboy & Watergirl SWF games through Ruffle. The current target is same-keyboard local two-player play on non-Windows systems through a modern browser.

## Layout

- `src/main.ts`: Ruffle launcher, temple selector, SWF loading.
- `src/styles.css`: Browser shell styling around the Ruffle player.
- `index.html`: Vite HTML entry.
- `public/ruffle/`: self-hosted Ruffle runtime files from `@ruffle-rs/ruffle`.
- `public/temple/`: original SWF payloads for the four temples.
- `THIRD_PARTY_NOTICES.md`: attribution and third-party license notice.

## Commands

- `npm run dev`: local development server.
- `npm run dev:lan`: LAN-visible development server for later phone/tablet testing.
- `npm run build`: TypeScript check plus production build.
- `npm run preview`: preview the production build.

## Boundaries

- No remote multiplayer is implemented yet.
- This repo now includes original game SWF payloads. Keep online GitHub repos private unless the user explicitly changes the legal/publication boundary.
- Do not add tokens, cookies, auth state, or server secrets.
- Online GitHub remotes should not store tokens in remote URLs or committed files.

## Current Status

- Launches Forest, Light, Ice, and Crystal Temple SWFs through Ruffle.
- Fire uses arrow keys; Water uses WASD inside the original game.
- Remote multiplayer is not implemented in this repo version.
