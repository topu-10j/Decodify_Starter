# Person 3 — Best Hybrid Character & HUD Update

## Applied visual direction
- Kept Decodify as its existing 2D platformer; no 3D road/traffic runner mechanics were introduced.
- Replaced the tiny original hero strip with a custom 8-frame teal-shirt anime runner sprite sheet, inspired by the supplied running-boy reference.
- Added a blue-hooded, red-mask ninja enemy sprite sheet with two patrol frames, inspired by the supplied ninja reference. Existing Walker enemy class, patrol behavior, collisions, and level object IDs remain in place.
- Added a compact segmented HP meter to the existing HUD. It reflects the existing lives value and does not introduce a new health system.

## Files changed
- `public/assets/decodify-anime-hero.png`
- `public/assets/ninja-enemy.png` (new)
- `src/scenes/BootScene.ts`
- `src/core/textures.ts`
- `src/content/player.ts` (comment only)
- `src/scenes/HudScene.ts`

## Gameplay safety
Player physics, hitbox dimensions, input manager, enemy patrol logic, collision handling, level JSON, scoring, save data, and other team systems were not intentionally changed. The enemy art is swapped through the existing texture key used by `Walker`.

## QA status
The sprite sheets were generated and checked for expected dimensions (hero 256×32, ninja 64×32). Build/test execution must be run in an environment with the project's Node 22.12+ dependencies installed.
