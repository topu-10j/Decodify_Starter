# Decodify Phase 2 — Gameplay HUD, Pause & Character Polish

## Included
- Neon HUD with coin count, padded score, lives, level/phase label, pause control and a clearly marked locked core-module slot.
- Pause overlay with Resume, Restart, Settings and Level Select actions.
- Persistent Settings panel: Sound, Screen Shake and Particle Effects.
- Screen Shake and particle settings are connected to gameplay effects; Sound applies to Phaser's sound manager.
- Player animation polish: cyan running foot-dust and landing-dust accents. These are display-only and do not change the player's physics body or movement tuning.
- Background polish: subtle distant skyline, lit windows and low-opacity grid for added depth, without changing map tiles or collision geometry.

## Controls
- ESC / P: Pause or resume.
- R: Restart current level while playing or paused.
- Q: Return to level select from pause.
- Existing movement and jump controls are unchanged.

## Settings storage
Settings are stored separately under `decodify.settings.v1`; save/progression data remains untouched.

## Build and test
Run `npm ci`, `npm run build`, `npm test`, `npm run validate`, and `npm run test:e2e` where browser dependencies are installed.
