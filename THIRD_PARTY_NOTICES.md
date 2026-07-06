# Third Party Notices

## Ruffle

This project includes the self-hosted Ruffle runtime from `@ruffle-rs/ruffle`.

- Project: https://ruffle.rs/
- Source: https://github.com/ruffle-rs/ruffle
- License: MIT OR Apache-2.0

Runtime files are stored under `public/ruffle/`.

## Custom Ruffle Runtime for Online Input Injection

Online co-op uses a custom Ruffle web runtime with `simulate_key_down` and `simulate_key_up` methods so remote keyboard input can be injected into the host's running SWF instance.

- Upstream runtime: https://ruffle.rs/
- Ruffle source: https://github.com/ruffle-rs/ruffle
- License: MIT OR Apache-2.0
- Wrapper/source reference: https://github.com/alpeerkaraca/fireboy-watergirl-coop
- Wrapper license: MIT
- Deployed WASM source used for recovery: https://fireboy-coop.alpeerkaraca.me/ruffle-build/ruffle_web_bg.wasm
- Local files: `public/ruffle-custom/`

The downloaded `ruffle_web_bg.wasm` SHA-256 is `120902da84b7dee44833e048c69e3cb55a077ea070c4cd231eef5cd427c81e12`.

## Fireboy & Watergirl SWF Payloads

This project includes original Fireboy & Watergirl SWF payloads under `public/temple/` so the game can run through Ruffle.

Keep this repository private unless the user explicitly chooses a different publication boundary.
