# Assets and art

The project uses procedural Canvas textures plus bundled PNG character sheets. The procedural textures are drawn at boot in `src/core/textures.ts`. That means:

- `npm install` does not fetch image assets;
- runtime does not depend on remote asset downloads;
- missing optional external files can be replaced by procedural fallbacks;
- recolouring the generated environment is a code edit.

The bundled character PNGs are part of this project archive. Their original authoring provenance is not recorded in the starter history, so the submitting team should confirm authorship/permission before public redistribution.

> **Drawing your own character?** Start with
> [CHARACTERS.md](CHARACTERS.md). It covers the hero sheet, NPC images, the
> `public/assets/` folder, export settings, and collision-box fixes step by
> step. This page is the asset reference; that page is the walkthrough.

---

## What is generated

All keys live in `TEX` in `src/core/textures.ts`.

| Key           | Size   | Used for                                  |
| ------------- | ------ | ----------------------------------------- |
| `tile-grass`  | 32×32  | Solid tiles with nothing solid above them |
| `tile-dirt`   | 32×32  | Solid tiles with more solid tiles above   |
| `tile-oneway` | 32×32  | One-way platforms                         |
| `spike`       | 32×32  | Hazard tiles                              |
| `spring`      | 32×32  | Bounce pads                               |
| `platform`    | 96×24  | Moving platforms (3 tiles wide)           |
| `coin`        | 24×24  | Collectible                               |
| `goal`        | 32×96  | Level exit, bottom-anchored               |
| `npc`         | 32×32  | Friendly NPC                              |
| `walker`      | 64×32  | Enemy strip: 2 frames of 32×32            |
| `hero`        | 256×32 | Player strip: 8 frames of 32×32           |
| `particle`    | 8×8    | Burst particles                           |

### The hero frame contract

The player sheet is a horizontal strip. **Keep this order if you keep the
default animation setup:**

```
frame:  0      1    2    3    4      5     6     7
       idle   run  run  run  run   jump  fall  hurt
```

Each frame is 32×32, so the strip is 256×32. `src/content/player.ts` names the
frames, and `src/core/animations.ts` builds the animations from that spec. If
your art uses a different order, edit `PLAYER_SPEC.anims`; do not edit the
scenes.

The enemy strip (`walker`) is the same idea with 2 frames.

### Editing the generated art

Every texture has a small `draw*` function in `src/core/textures.ts`
(`drawHero`, `drawCoin`, `drawSpike`, …). They use a shared palette and a few
helpers (`rect`, `circle`, `roundRect`). To restyle the whole game, change the
palette constants at the top of the file; to restyle one thing, edit its draw
function.

The textures are canvas-backed, so you can also draw anything Canvas supports:
gradients, paths, text, `globalAlpha`, shadows. Keep it cheap — this runs once,
at boot.

---

## Swapping in your own images

The generated art is a default, not a prison. To use a PNG:

1. Put the file in `public/assets/`, for example
   `public/assets/hero.png`. The folder is already in the repo, with a short
   README. Files in `public/` are served at `/assets/hero.png`.
2. Load it in `src/scenes/BootScene.ts` → `PreloadScene.preload()`:

   ```ts
   this.load.spritesheet('my-hero', 'assets/hero.png', {
     frameWidth: 32,
     frameHeight: 32,
   });

   this.load.image('my-tile', 'assets/tile.png');
   ```

   Use `this.load.image` for single images, `this.load.spritesheet` for strips.

3. Point the code at the new key:
   - player: `PLAYER_SPEC.texture = 'my-hero'`
   - NPC: `NpcOptions.texture`, or `"texture": "npc-smith"` in level JSON
   - an entity: pass `'my-tile'` where it currently passes `TEX.tileGrass`
   - a tile: replace the `TEX.tileGrass` / `TEX.tileDirt` references in
     `src/systems/LevelManager.ts`

   The per-character walkthrough is in [CHARACTERS.md](CHARACTERS.md).

`BootScene` creates the generated textures **before** `PreloadScene` runs. That
means you cannot silently replace a built-in key by loading an image with the
same name — the key already exists. Use a new key (`my-hero`) and point the
code at it, which is the supported path. If you really want to replace a key in
place, remove or rename its `makeCanvas(...)` call in `createGameTextures` so
nothing claims the key first.

### Order matters

`PreloadScene` runs **after** `BootScene`, which is where the generated
textures are created. If you load an image with the same key in `PreloadScene`,
the generated one already exists and Phaser will… actually, the loader will add
the image under that key too. To avoid duplicate-key confusion, use a new key
(`my-hero`) and point the spec at it. That is the supported path.

---

## Sizes and pixel-art rules

- **Tiles:** 32×32. The camera and collision grid assume this by default.
- **Hero:** 32×32 per frame, 8 frames wide.
- **Enemies:** 32×32 per frame; the walker uses 2 frames.
- **Platform:** 96×24. A 3-tile platform reads well at this camera scale.
- **Goal:** 32×96, anchored at its bottom.
- **Coins:** 24×24.
- **NPCs / springs / spikes:** 32×32.

Guidelines:

- Work at 1× and design for a 960×540 canvas. The game scales with
  `Phaser.Scale.FIT`.
- Use transparent backgrounds (PNG or WebP). No JPEG for sprites.
- Keep a consistent light direction and a 1 px dark outline; it makes sprites
  readable against busy backgrounds.
- `pixelArt: true` and `roundPixels: true` are already set, so images scale with
  nearest-neighbour filtering. Do not rely on blur.
- If you use high-resolution art, set the sprite scale explicitly in code rather
  than exporting giant frames.

---

## Where to get license-safe art

You do not need art to finish the workshop. If you want to replace the
placeholders, these are reliable starting points:

| Source                                                  | License             | Good for                          |
| ------------------------------------------------------- | ------------------- | --------------------------------- |
| [Kenney](https://kenney.nl/assets)                      | CC0 (public domain) | Tiles, characters, UI, everything |
| [OpenGameArt](https://opengameart.org)                  | Varies per asset    | Characters, backgrounds           |
| [itch.io free assets](https://itch.io/game-assets/free) | Varies per asset    | Cohesive packs                    |
| [Google Fonts](https://fonts.google.com)                | OFL                 | UI fonts (if you want one)        |

**Always check the license on the individual asset page.** “Free” is not a
license. CC0 is the safest for a workshop because it requires no attribution;
CC-BY requires credit, and you must include that credit in your README or an
in-game credits screen.

This starter uses no fonts beyond the system UI stack, so there is nothing to
bundle. If you add a webfont, put the `.woff2` in `public/fonts/`, load it with
`@font-face` in `index.html`, and use the family name in `GAME.FONT`.

### A safe upgrade path

1. Pick a **CC0** Kenney pack that matches your theme.
2. Download the 1× PNGs.
3. Replace one thing at a time: tiles first, then hero, then enemies.
4. Keep the generated art in place for anything you have not replaced yet.
5. Write down the source and license in this file (or a `CREDITS.md`) even if
   attribution is not required. Future-you will thank present-you.

---

## Audio implementation

The current project includes `src/systems/AudioManager.ts`, which synthesizes jump, coin, stomp, hurt, spring, victory, and game-over sounds plus a quiet ambient chord using the Web Audio API. It unlocks after a gameplay keyboard/pointer gesture and safely remains silent when Web Audio is unavailable. Music and SFX have separate enable and volume settings. No external audio files or network requests are required.

## Attribution and redistribution

If you distribute a game built from this starter:

- the **code** is yours to adapt; add your own license if you publish it;
- the **procedural art** is produced by project code;
- bundled character PNGs need confirmed author/permission details before public redistribution;
- any third-party art or audio you add keeps its own license — comply with it;
- if you use a CC-BY asset, put the credit somewhere a player can see it, not
  only in the repository.


## Current project asset credits (Person 3 update)

| Asset | Path | Runtime use | Source / license status |
| --- | --- | --- | --- |
| Decodify hero spritesheet | `public/assets/decodify-anime-hero.png` | 256×32, eight 32×32 frames: idle, run×4, jump, fall, hurt | Bundled project asset; authoring provenance is not recorded in the supplied repository. Confirm team authorship/permission before public redistribution. |
| Ninja enemy spritesheet | `public/assets/ninja-enemy.png` | 64×32, two 32×32 frames | Bundled project asset; authoring provenance is not recorded in the supplied repository. Confirm team authorship/permission before public redistribution. |
| Demo sprites | `public/assets/demo-*.png` | Optional examples, not loaded by default | Starter examples; retain their existing attribution/terms if redistributed separately. |
| UI/gameplay audio | Web Audio synthesis in `src/systems/AudioManager.ts` | Procedural SFX and ambient chord | Synthesized at runtime; no external recording or downloaded track. |
| Environment/background | `src/core/background.ts`, `src/core/textures.ts` | Procedural shapes, particles, tiles | Procedural project code; no external image dependency. |

No third-party font or remote image/audio dependency is added by this update. The audio README documents the synthesized sound design.


## Asset provenance status

- `public/assets/decodify-anime-hero.png` is the project hero sheet, 256×32 (eight 32×32 frames), art-directed from the character reference supplied by the team.
- `public/assets/ninja-enemy.png` is a 64×32 two-frame enemy sheet, art-directed from the supplied hooded-ninja reference.
- The current archive does not contain original author/license metadata for these PNGs. Confirm the source/permission with the person who created or supplied them before public redistribution. Do not describe them as CC0 or commercially licensed without evidence.
- No third-party audio files are bundled; all SFX and ambient music are synthesized in `src/systems/AudioManager.ts`.
