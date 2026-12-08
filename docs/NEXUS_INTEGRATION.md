# Nexus integration handoff

This note is for Person 1 (game/event integration) and Person 3 (hint UI).
Nexus is a framework-free hint seam in `src/ai/nexus.ts`, integrated into the
game scene through `HintCoordinator`.

## Current exports

Use these imports:

```ts
import { getOfflineHint, requestHint, resetHintState } from '@/ai/nexus';
import type { HintResult, LevelFacts, PlayerSnapshot } from '@/ai/nexus';
```

The current signatures are:

```ts
export function getOfflineHint(snapshot: PlayerSnapshot, facts: LevelFacts): string;
export function resetHintState(): void;
export async function requestHint(snapshot: PlayerSnapshot, facts: LevelFacts): Promise<HintResult>;
```

Types:

```ts
export interface PlayerSnapshot {
  levelId: string;
  phase: 'normal' | 'corrupted';
  lives: number;
  coins: number;
  score: number;
  deaths: number;
  elapsedMs: number;
  dashReady: boolean;
  xTile: number;
  yTile: number;
  zoneId?: string;
}

export interface LevelFacts {
  levelId: string;
  zones: { zoneId: string; hint: string; xMin?: number; xMax?: number }[];
  defaultHint: string;
}

export type HintSource = 'live' | 'offline';

export interface HintResult {
  text: string;
  source: HintSource;
}
```

## Build a snapshot

The snapshot uses `GameState` for level, lives, coins, and score; `PhaseManager`
for reality; `Player.dashReady` for the actual dash state; and `RunAnalytics`
for deaths and active elapsed time. `xTile` and `yTile` are player world
coordinates divided by the current level tile size (or `GAME.TILE_SIZE`).
`zoneId` is selected from the current level's authored `xMin`/`xMax` facts.

```ts
import { GAME } from '@/config/game';
import { gameState } from '@/systems/GameState';
import type { PlayerSnapshot } from '@/ai/nexus';

const tileSize = levelDef.tileSize ?? GAME.TILE_SIZE;
const snapshot: PlayerSnapshot = {
  levelId: gameState.currentLevelId,
  phase: phaseManager.phase,
  lives: gameState.lives,
  coins: gameState.coins,
  score: gameState.score,
  deaths: runAnalytics.deaths,
  elapsedMs: runAnalytics.elapsedMs(performance.now()),
  dashReady: player.dashReady,
  xTile: player.x / tileSize,
  yTile: player.y / tileSize,
  zoneId: zoneIdAtPlayer,
};
```

Every snapshot field is sourced from the live game state. `zoneIdAtPlayer`,
when present, matches an ID from `LevelFacts.zones`.

## Events to hook

The existing typed bus events in `src/types.ts` are:

| Event            | Payload                                                                                         | Integration use                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `coins:changed`  | `{ coins: number }`                                                                             | Refresh the snapshot's run coin count.                                   |
| `lives:changed`  | `{ lives: number }`                                                                             | Refresh remaining lives; useful for low-life hints.                      |
| `score:changed`  | `{ score: number }`                                                                             | Refresh score for the snapshot/result UI.                                |
| `level:started`  | `{ levelId: string; name: string; hint?: string; lives: number; coins: number; score: number }` | Set the level context.                                                   |
| `level:complete` | `{ levelId: string; coins: number; score: number; lives: number }`                              | Stop hint prompts on completion.                                         |
| `game:over`      | `{ levelId: string; coins: number; score: number }`                                             | Emitted once after the final life is lost.                               |
| `ai:hint`        | `{ text: string; source: 'live' \| 'offline' }`                                                 | Immediate authored hint, followed by valid live text when available.     |
| `player:died`    | `{ levelId: string; deaths: number; lives: number; zoneId?: string }`                           | Emitted once per life loss; `deaths` matches the snapshot counter.       |
| `run:stats`      | See the final run payload below.                                                                | Emitted once before the result scene; also passed as `RunResult.stats`.  |
| `toast`          | `{ text: string }`                                                                              | Existing temporary feedback channel; not a replacement for typed events. |

The final `run:stats` payload is:

```ts
{
  levelId: string;
  outcome: 'complete' | 'gameover';
  deaths: number;
  elapsedMs: number;
  formattedElapsed: string; // mm:ss.t
  score: number;
  coins: number;
  lives: number;
  rank: 'S' | 'A' | 'B' | 'C';
}
```

Elapsed time counts active gameplay only. Pause menus, death delays, and
results are excluded. Starting a new run resets analytics; death-triggered
scene restarts and level transitions preserve the run totals.

## When to request and reset

Press **H** for an explicit hint. The game immediately publishes an
`getOfflineHint()` result through `ai:hint` and the existing toast, then calls
`requestHint()` asynchronously only when live hints are allowed. A valid live
reply is published through `ai:hint`. Repeated H presses are ignored while a
request is pending. The NEXUS module retains its one-in-flight request and
25-second live-request rate limit. Requests are never made from the frame loop.

`resetHintState()` is called on restart, level entry, and scene shutdown.
Death, completion, and game over invalidate the scene's response generation so
late replies cannot be displayed. The H-key handler is removed on shutdown.

## UI handoff for Person 3

Person 3 can subscribe to:

```ts
const off = bus.on('ai:hint', ({ text, source }) => {
  // Render `text` as plain text and label its source.
});
this.events.once('shutdown', off);
```

The `ai:hint` payload is exactly `{ text, source }`. Display a small source
label such as **AI hint** for `live` and **Offline hint** for `offline`.
`text` is already validated and limited to at most 160 characters, but render
it as plain text (for example Phaser's normal text object or a DOM
`textContent` assignment), never as HTML.

## LevelFacts from Person 2

Person 2 should provide one `LevelFacts` record per level. `levelId` must
match the snapshot's level ID, and every `zoneId` should be the stable ID
returned for that area by Person 1's zone detection.

```ts
import type { LevelFacts } from '@/ai/nexus';

const facts: LevelFacts = {
  levelId: '1-1',
  zones: [
    { zoneId: 'bridge', hint: 'The bridge is ahead.' },
    { zoneId: 'upper-path', hint: 'The upper path overlooks the lower route.' },
  ],
  defaultHint: 'Look around before moving on.',
};
```

Keep hints spoiler-light and factual. Nexus sends only the level ID, zone ID,
phase, deaths, lives, dash readiness, and the matching verified zone fact to
the model; it does not send the player's coordinates, score, coin count, API
key, or personal data.

## Live gateway policy

The development server may use its local `/llm` proxy. Production builds stay
offline unless both `VITE_AI_SECURE_GATEWAY=true` and an explicit
`VITE_AI_BASE_URL` are configured for a server-side gateway that protects the
provider credential. Do not provide `VITE_AI_API_KEY` in a production build:
the browser bundle is public. Without that secure opt-in, H still returns the
authored offline hint and gameplay remains fully playable.
