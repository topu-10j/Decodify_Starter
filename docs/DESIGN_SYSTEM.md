# DECODIFY visual system — Person 3

## Identity

Cyberpunk anime-inspired platformer UI. The logical render surface is 960×540 and Phaser scales it with `Scale.FIT` / `CENTER_BOTH`. Pixel-art sprites retain nearest-neighbour rendering (`pixelArt` and `roundPixels` are enabled in `src/main.ts`).

## Core palette

| Token | Hex | Use |
| --- | --- | --- |
| Deep Navy | `#080B18` | Primary background / deep panels |
| Cyan | `#00E5FF` | Interactive outlines, highlights, data accents |
| Purple | `#9B5CFF` | Corruption / NEXUS accent |
| Neon Red | `#FF3864` | Damage, danger, locked/error feedback |
| Lime | `#39FF88` | Positive state / enabled feedback |

Theme IDs remain `meadow`, `cave`, `neon`, and `dusk`; palette changes are implemented in `src/config/theme.ts` without changing level JSON or theme contracts.

## Components and motion

- Panels use deep navy fills, thin cyan/purple borders, and high-contrast text.
- Buttons use clear hover/pressed feedback and preserve the existing `Button` API.
- HUD remains camera-fixed and listens to the existing event bus.
- Short transitions are used for result panels and toast notifications.
- `reducedMotion` suppresses optional menu/card animation and result transitions; enabling it also disables the existing screen-shake and particle settings.
- `flashReduction` is persisted and exposed in Settings; enabling it disables screen shake and particle bursts. The separate camera flash on level completion remains owned by `GameScene` (Person 1) and needs that owner's approval to gate.
- Touch controls remain owned by the existing gameplay input path; no InputManager contract was changed.

## Settings

Persisted via the existing `decodify.settings.v1` localStorage key. Options: SFX/music enable, music/SFX volume cycle (0/25/50/75/100%), screen shake, particle effects, reduced motion, and flash reduction. Audio is synthesized with Web Audio after a user gesture; short UI click cues and gameplay cues respect the SFX volume. If Web Audio is unavailable, gameplay remains silent.

## Character contract

`PLAYER_SPEC` continues to use the 256×32, eight-frame sprite sheet with 32×32 frames. The existing 16×24 hitbox and offsets (8,5) are unchanged. No movement, physics, collision, or new animation triggers were added.
