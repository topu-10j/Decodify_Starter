# Decodify Phase 1 — Visual Foundation

## Included
- Neon cyberpunk Main Menu with animated star particles and hover-responsive buttons.
- Level Select visual refresh; existing unlock state, save data, quick-play keys and scene transitions are preserved.
- Original anime-inspired Decodify hero sprite sheet at `public/assets/decodify-anime-hero.png`.
- Hero sprite is 8 frames, 32×32 each: idle, run (4 frames), jump, fall, hurt.
- Added a `neon` theme for menu and selection screens. Existing gameplay themes remain available.

## Controls
- Main Menu: Enter/Space or Play button.
- Level Select: arrows, Enter/Space, 1–9 quick play, U unlock-all (existing starter behavior), Esc back.
- Reset progress: press R twice on Main Menu.

## Important
The included hero is original anime-inspired art, not an existing copyrighted anime character.
The starter's existing game physics, player collision dimensions, level JSON and gameplay entity logic were not intentionally changed.

## Build
Run `npm install` (Node >=22.12.0), then `npm run build`, `npm test`, and `npm run validate`.
