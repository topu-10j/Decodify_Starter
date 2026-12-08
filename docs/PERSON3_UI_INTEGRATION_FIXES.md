# Person 3 UI Integration Fixes

This patch addresses the requested menu, HUD and results-screen integration items while intentionally leaving the shared `Player.ts`, `GameScene.ts` and `types.ts` files untouched.

## Included

- Level cards calculate their width from the available canvas width and number of levels, with compact typography for four-card layouts. Card and selection state are reset whenever the scene is created/restarted.
- Pause menu buttons are assigned a foreground depth above the pause backdrop and panel.
- Title-screen Help and Credits use real newline characters. A single modal close handler ensures Escape closes an open modal before any title-screen navigation can occur.
- HUD toast hide timers are cancelled/replaced and guarded by a sequence token so an older toast cannot hide a newer one.
- HUD shows the level's NORMAL/CORRUPTED reality state, an OFFLINE NEXUS panel using the bundled level hint, and an honest dash-module status.
- Help includes Q, Shift and H. Q/Shift are explicitly marked not configured because no dash/sprint implementation or shared input contract exists in this branch; no unsupported gameplay behavior is fabricated.
- Results include a score rank (S/A/B/C), score, coins, deaths, elapsed run time and remaining lives, plus ROOTx team credit.
- Settings expose sound, music, screen shake and particle effects. Sound/music toggles update their respective audio paths; screen shake and particle effects continue to be read by the existing gameplay implementation.

## Shared-file boundary

`src/entities/Player.ts`, `src/scenes/GameScene.ts` and `src/types.ts` were not modified. The results screen reads elapsed time and death count from the existing run-state singleton rather than changing the agreed result event/payload contract. Final run-statistics payload alignment should still be confirmed with Person 1 before merge.

## Verification notes

Run `npm ci`, `npm run check`, `npm run build`, `npm test` and `npm run test:e2e` in an environment with the project's npm dependencies available. Manual menu testing is also required for keyboard and pointer interactions. This environment's dependency installation did not complete, so these commands could not be truthfully reported as passing here.
