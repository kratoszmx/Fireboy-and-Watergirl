# wfwt-game

## Purpose

Browser-based launcher for the original Fireboy & Watergirl SWF games through Ruffle. The current target is same-keyboard local two-player play plus host/guest online co-op through a modern browser.

## Layout

- `src/main.ts`: Ruffle launcher, temple selector, online room UI, WebRTC/WebSocket client logic.
- `src/styles.css`: Browser shell styling around the Ruffle player.
- `index.html`: Vite HTML entry.
- `public/ruffle/`: self-hosted Ruffle runtime files from `@ruffle-rs/ruffle`.
- `public/ruffle-custom/`: custom Ruffle runtime with input injection methods for online co-op.
- `public/temple/`: original SWF payloads for the four temples.
- `server/index.mjs`: production static server plus WebSocket room/signaling relay.
- `THIRD_PARTY_NOTICES.md`: attribution and third-party license notice.

## Commands

- `npm run dev`: local development server.
- `npm run dev:lan`: LAN-visible development server for later phone/tablet testing.
- `npm run build`: TypeScript check plus production build.
- `npm run preview`: preview the production build.
- `npm run serve:online`: serve `dist/` plus `/ws` room signaling after a build.
- `npm run online`: build and serve the online stack.

## Boundaries

- Online co-op uses host video streaming plus remote input injection. It uses public STUN only; hostile/symmetric NAT may still need TURN infrastructure.
- This repo now includes original game SWF payloads. Keep online GitHub repos private unless the user explicitly changes the legal/publication boundary.
- Do not add tokens, cookies, auth state, or server secrets.
- Online GitHub remotes should not store tokens in remote URLs or committed files.

## Current Status

- Launches Forest, Light, Ice, and Crystal Temple SWFs through Ruffle.
- Fire uses arrow keys; Water uses WASD inside the original game.
- Local mode uses original controls: Fire uses arrow keys, Water uses WASD.
- Online host mode maps the host's WASD to Fireboy arrow input.
- Online guest mode sends the guest's WASD over WebSocket and injects it into Watergirl on the host.
- Touch controls are available on phones/tablets: local mode shows both characters, host mode shows Fireboy, and guest mode shows Watergirl.
