import { expect, test, type Page } from '@playwright/test';

interface SceneUiState {
  modalOpen?: boolean;
  selected?: number;
  settingsLayer?: unknown;
  levelDef?: { id: string };
  input?: { keyboard?: { listenerCount(event: string): number } };
  cards?: Array<{
    level: { id: string };
    locked: boolean;
    container: {
      list: Array<{ type: string; text?: string }>;
      x: number;
      width: number;
    };
  }>;
}

/**
 * End-to-end smoke tests.
 *
 * They prove the built game boots, reaches a level, survives input, completes
 * a level, unlocks the next one, and starts it — all without a runtime error.
 *
 *   npx playwright install chromium
 *   npm run test:e2e
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

async function clickCanvasAt(page: Page, x: number, y: number): Promise<void> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('Game canvas was not found');
  await page.mouse.click(box.x + (box.width * x) / 960, box.y + (box.height * y) / 540);
}

test('boots, starts 1-1, and survives movement input', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('title modal closes safely and blocks clicks behind it', async ({ page }) => {
  await bootToTitle(page);

  await clickCanvasAt(page, 480, 450);
  await expect.poll(() => page.evaluate(() => (window.__DECODIFY__?.scene.getScene('Title') as unknown as SceneUiState | undefined)?.modalOpen)).toBe(true);
  await clickCanvasAt(page, 480, 324);
  await expect.poll(() => page.evaluate(() => window.__DECODIFY__?.scene.getScenes(true).map(scene => scene.scene.key))).toEqual(['Title']);
  await expect.poll(() => page.evaluate(() => (window.__DECODIFY__?.scene.getScene('Title') as unknown as SceneUiState | undefined)?.modalOpen)).toBe(false);

  await page.keyboard.press('h');
  await expect.poll(() => page.evaluate(() => (window.__DECODIFY__?.scene.getScene('Title') as unknown as SceneUiState | undefined)?.modalOpen)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => (window.__DECODIFY__?.scene.getScene('Title') as unknown as SceneUiState | undefined)?.modalOpen)).toBe(false);
  expect(await activeScenes(page)).toEqual(['Title']);
});

test('four level cards fit, mouse and keyboard selection preserve progression', async ({ page }) => {
  await bootToTitle(page);
  await clickCanvasAt(page, 480, 324);
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('LevelSelect'));

  const initialCards = await page.evaluate(() => {
    const scene = window.__DECODIFY__?.scene.getScene('LevelSelect') as unknown as SceneUiState | undefined;
    return scene?.cards?.map(card => ({
      id: card.level.id,
      label: card.container.list.find(child => child.type === 'Text' && child.text !== card.level.id)?.text,
      locked: card.locked,
      left: card.container.x - card.container.width / 2,
      right: card.container.x + card.container.width / 2,
    }));
  });
  expect(initialCards?.map(card => card.label)).toEqual([
    'First Steps', 'The Toolkit', 'Glitch Dimension', 'Zero-Trust Vault',
  ]);
  expect(initialCards).toHaveLength(4);
  expect(initialCards?.every(card => card.left >= 0 && card.right <= 960)).toBe(true);
  expect(initialCards?.[1]?.locked).toBe(true);

  await clickCanvasAt(page, 370, 276);
  expect(await page.evaluate(() => (window.__DECODIFY__?.scene.getScene('LevelSelect') as unknown as SceneUiState | undefined)?.selected)).toBe(1);
  expect(await activeScenes(page)).toEqual(['LevelSelect']);

  await page.keyboard.press('u');
  await page.waitForTimeout(100);
  const afterUnlock = await page.evaluate(() => {
    const scene = window.__DECODIFY__?.scene.getScene('LevelSelect') as unknown as SceneUiState | undefined;
    return scene?.cards?.map(card => card.locked);
  });
  expect(afterUnlock).toEqual([false, false, true, true]);

  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.evaluate(() => (window.__DECODIFY__?.scene.getScene('LevelSelect') as unknown as SceneUiState | undefined)?.selected)).toBe(1);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => {
    const game = window.__DECODIFY__;
    const scene = game?.scene.getScene('Game') as unknown as SceneUiState | undefined;
    return game?.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
  });
  expect(await activeScenes(page)).toContain('Hud');
});

test('pause settings close before navigation and pause actions remain usable', async ({ page }) => {
  await bootToLevel(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Pause'));

  await clickCanvasAt(page, 480, 332);
  await expect.poll(() => page.evaluate(() => Boolean((window.__DECODIFY__?.scene.getScene('Pause') as unknown as SceneUiState | undefined)?.settingsLayer))).toBe(true);
  await clickCanvasAt(page, 480, 220);
  expect(await activeScenes(page)).toContain('Pause');
  expect(await page.evaluate(() => Boolean((window.__DECODIFY__?.scene.getScene('Pause') as unknown as SceneUiState | undefined)?.settingsLayer))).toBe(true);

  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => Boolean((window.__DECODIFY__?.scene.getScene('Pause') as unknown as SceneUiState | undefined)?.settingsLayer))).toBe(false);
  expect(await activeScenes(page)).toContain('Pause');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Game') && !window.__DECODIFY__?.scene.isActive('Pause'));

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Pause'));
  await page.keyboard.press('r');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Game') && !window.__DECODIFY__?.scene.isActive('Pause'));
  expect(await page.evaluate(() => (window.__DECODIFY__?.scene.getScene('Game') as unknown as SceneUiState | undefined)?.levelDef?.id)).toBe('1-1');

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Pause'));
  await page.keyboard.press('q');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('LevelSelect'));
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  // Move the player onto the goal instead of playing the whole level. This
  // tests the completion -> save -> next-level path without a long input
  // sequence that would be brittle.
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});
