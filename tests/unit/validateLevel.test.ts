import { describe, expect, it } from 'vitest';
import { validateLevel } from '@/utils/validateLevel';

function level(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: '1-1',
    world: 1,
    name: 'Test Level',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid', '^': 'spike' },
    map: ['#####', '#...#', '#...#', '#####'],
    objects: [{ type: 'goal', x: 3, y: 2 }],
    ...overrides,
  };
}

describe('validateLevel', () => {
  it('accepts a well-formed level', () => {
    const { errors, warnings } = validateLevel(level(), 'ok.json');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('rejects ragged rows', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#...'] }));
    expect(errors.join('\n')).toContain('all rows must match');
  });

  it('rejects characters missing from the legend', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#..X#', '#####', '#####'] }));
    expect(errors.join('\n')).toContain('"X"');
  });

  it('rejects a spawn inside a solid tile', () => {
    const { errors } = validateLevel(level({ playerStart: { x: 0, y: 0 } }));
    expect(errors.join('\n')).toContain('inside a solid tile');
  });

  it('rejects a level with no goal', () => {
    const { errors } = validateLevel(level({ objects: [] }));
    expect(errors.join('\n')).toContain('no `goal`');
  });

  it('accepts laser timing with a warning and inactive interval', () => {
    const { errors } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'hazard.laser', x: 2, y: 2, periodMs: 2400, activeMs: 900 },
        ],
      }),
    );
    expect(errors).toEqual([]);
  });

  it('rejects laser timing that cannot provide all three states', () => {
    const { errors } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'hazard.laser', x: 2, y: 2, periodMs: 1250, activeMs: 900 },
        ],
      }),
    );
    expect(errors.join('\n')).toContain('warning and inactive states');
  });

  it('accepts phase platforms with supported phase and positive integer width', () => {
    for (const phase of ['normal', 'corrupted']) {
      const { errors } = validateLevel(
        level({
          objects: [
            { type: 'goal', x: 3, y: 2 },
            { type: 'platform.phase', x: 2, y: 2, phase, widthTiles: 3 },
          ],
        }),
      );
      expect(errors).toEqual([]);
    }
  });

  it('rejects unsupported phase platform states and widths', () => {
    for (const phase of ['broken', undefined]) {
      const { errors } = validateLevel(
        level({
          objects: [
            { type: 'goal', x: 3, y: 2 },
            { type: 'platform.phase', x: 2, y: 2, phase, widthTiles: 3 },
          ],
        }),
      );
      expect(errors.join('\n')).toContain('needs phase "normal" or "corrupted"');
    }

    for (const widthTiles of [0, -1, 1.5, '3', undefined]) {
      const { errors } = validateLevel(
        level({
          objects: [
            { type: 'goal', x: 3, y: 2 },
            { type: 'platform.phase', x: 2, y: 2, phase: 'normal', widthTiles },
          ],
        }),
      );
      expect(errors.join('\n')).toContain('positive integer widthTiles');
    }
  });

  it('rejects an unknown tile kind', () => {
    const { errors } = validateLevel(level({ legend: { '#': 'lava' } }));
    expect(errors.join('\n')).toContain('unknown tile kind');
  });

  it('warns about objects outside the map', () => {
    const { errors, warnings } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'coin', x: 99, y: 2 },
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.join('\n')).toContain('outside the map');
  });

  it('rejects non-object input without throwing', () => {
    const { errors } = validateLevel(null);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an empty map', () => {
    const { errors } = validateLevel(level({ map: [] }));
    expect(errors.join('\n')).toContain('non-empty');
  });
});
