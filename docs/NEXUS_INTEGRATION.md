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
  lasers?: LaserFact[];
}

export interface LaserFact {
  x: number;
  y: number;
  periodMs: number;
  activeMs: number;
  warningMs: number;
  warningIsSafe: true;
  onlyActiveDamages: true;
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
for deaths and active elapsed time. `xTile` and `yTile` are integer tile
indices calculated by flooring player world coordinates divided by the current
level tile size (or `GAME.TILE_SIZE`).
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
  xTile: Math.floor(player.x / tileSize),
  yTile: Math.floor(player.y / tileSize),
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
| `level:started`  | `{ levelId: string; name: string; hint?: string; lives: number; coins: number; score: number }` | Set level context and elapsed-time origin; do not request a hint.         |
| `level:complete` | `{ levelId: string; coins: number; score: number; lives: number }`                              | Stop hint prompts on completion.                                         |
| `game:over`      | `{ levelId: string; coins: number; score: number }`                                             | Emitted once by `GameScene` after the final life is lost.                |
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

`GameScene` emits `game:over` once from its guarded game-over flow after the
final life is lost. It then emits `run:stats` once before passing the result
to the result scene.

## When to request and reset

Press **H** for an explicit hint; never request automatically on level entry,
after death, or from the frame loop. The game immediately publishes
`getOfflineHint()` through `ai:hint` and the existing toast. Repeated offline
feedback is throttled for one second, and repeated H presses are ignored while
a request is pending. When live hints are allowed, `requestHint()` runs
asynchronously without blocking gameplay.

The NEXUS module allows one live request at a time and rate-limits new live
requests to one every 25 seconds. Busy or rate-limited requests return offline
text. Valid live hints are cached only for the same level, selected zone facts,
phase, deaths, lives, and dash readiness sent in the prompt; changed context
does not reuse a previous result.

The caller waits up to about seven seconds for a live result. A timeout returns
offline text; the underlying request lock remains until the client request
settles, preventing overlapping requests. Late replies are not displayed.
`GameScene` invalidates the response generation on death, completion, and game
over. It calls `resetHintState()` on scene creation/restart and shutdown to
clear the module cache and invalidate stale results. That reset preserves the
live rate-limit timestamp and outstanding-request lock, so a restart or
transition cannot bypass the limit. The H-key handler and EventBus
subscriptions are removed when the scene shuts down.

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
returned for that area by Person 1's zone detection. Keep coordinates and
object types aligned with the level JSON.

```ts
import type { LevelFacts } from '@/ai/nexus';

const facts: LevelFacts = {
  levelId: '1-1',
  zones: [
    { zoneId: 'bridge', xMin: 16, xMax: 22, hint: 'Normal platform x16,y13; corrupted x20,y12.' },
    { zoneId: 'upper-path', hint: 'The upper path overlooks the lower route.' },
  ],
  defaultHint: 'Q swaps NORMAL (cyan) and CORRUPTED (violet); phase platforms match phase; 250ms cooldown.',
};
```

Keep hints spoiler-light and factual. The default facts provide the Q swap,
NORMAL/cyan and CORRUPTED/violet mapping, matching-phase platform rule, and
250ms cooldown. Zone facts should reflect verified coordinates, hazards, and
NPCs. Nexus sends only the level ID, zone ID, phase, deaths, lives, dash
readiness, matching level facts, and verified zone facts to the model; it does
not send the player's coordinates, score, coin count, API key, or personal
data.

Levels 1-3 and 1-4 also include `lasers` facts with each laser's `x`, `y`,
`periodMs`, `activeMs`, `warningMs` (350), `warningIsSafe`, and
`onlyActiveDamages`. The warning phase is safe, but hints must advise players
not to cross during the warning or active phase; cross only while inactive.
The live prompt receives the verified laser facts. Levels 1-1 and 1-2 have no
laser facts.

## Live gateway policy

The development server may use its local `/llm` proxy. Production builds stay
offline unless both `VITE_AI_SECURE_GATEWAY=true` and an explicit
`VITE_AI_BASE_URL` are configured for a server-side gateway that protects the
provider credential. Do not provide `VITE_AI_API_KEY` in a production build:
the browser bundle is public. Without that secure opt-in, H still returns the
authored offline hint and gameplay remains fully playable.
