import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme } from '@/types';

/**
 * Cheap parallax backdrop: three layers of shapes at different scroll factors.
 * No textures, no assets. Swap in tile sprites if you want a richer look.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(GAME.WIDTH - 150, 110, 52);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  // Distant digital skyline and a faint floor grid add depth without touching level geometry.
  const skylineWidth = widthPx * 0.3 + GAME.WIDTH;
  const skyline = scene.add.graphics().setScrollFactor(0.18).setDepth(DEPTH.hills + 2);
  skyline.fillStyle(theme.accent, 0.12);
  skyline.lineStyle(1, theme.cloud, 0.12);
  let buildingIndex = 0;
  for (let x = 0; x < skylineWidth + 120; x += 72) {
    const height = 38 + ((buildingIndex * 37) % 78);
    skyline.fillRoundedRect(x, GAME.HEIGHT - height - 18, 46, height, 3);
    skyline.strokeRoundedRect(x, GAME.HEIGHT - height - 18, 46, height, 3);
    for (let wy = GAME.HEIGHT - height + 2; wy < GAME.HEIGHT - 22; wy += 13) {
      skyline.fillStyle(theme.cloud, 0.2);
      skyline.fillRect(x + 8, wy, 4, 3);
      skyline.fillRect(x + 20, wy, 4, 3);
      skyline.fillRect(x + 32, wy, 4, 3);
      skyline.fillStyle(theme.accent, 0.12);
    }
    buildingIndex += 1;
  }

  const grid = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.hills + 3);
  grid.lineStyle(1, theme.cloud, 0.055);
  for (let x = 0; x <= GAME.WIDTH; x += 48) grid.lineBetween(x, GAME.HEIGHT - 92, x, GAME.HEIGHT);
  for (let y = GAME.HEIGHT - 88; y <= GAME.HEIGHT; y += 22) grid.lineBetween(0, y, GAME.WIDTH, y);

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}
