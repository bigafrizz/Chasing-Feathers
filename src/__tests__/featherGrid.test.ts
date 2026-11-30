import { describe, expect, it } from 'vitest';
import { ZONES } from '../data/config';
import { FeatherGrid } from '../engine/FeatherGrid';

describe('FeatherGrid Spatial Sweeping & Bot Targeting', () => {
  it('generates deterministic feather piles avoiding obstacles and tracks cleanliness accurately', () => {
    const obstacle = { minX: -2, maxX: 2, minZ: -2, maxZ: 2 };
    const grid = new FeatherGrid(ZONES[0], [obstacle]);

    expect(grid.totalInitialFeathers).toBeGreaterThan(0);
    expect(grid.remainingFeathers).toBe(grid.totalInitialFeathers);
    expect(grid.getCleanPct()).toBe(0);

    // Ensure cells inside obstacle are blocked with 0 feathers
    const insideObstacle = grid.cells.filter(
      (c) => c.x >= obstacle.minX && c.x <= obstacle.maxX && c.z >= obstacle.minZ && c.z <= obstacle.maxZ
    );
    expect(insideObstacle.length).toBeGreaterThan(0);
    for (const cell of insideObstacle) {
      expect(cell.blocked).toBe(true);
      expect(cell.count).toBe(0);
    }
  });

  it('sweeps feathers within radius, respects budget, and finds nearest dirty cell for bots', () => {
    const grid = new FeatherGrid(ZONES[0], []);
    const target = grid.findNearestDirtyCell(0, 0);
    expect(target).not.toBeNull();

    const beforeRemaining = grid.remainingFeathers;
    const sweep = grid.sweepAt(target!.x, target!.z, 2.5, 15, 2);

    expect(sweep.collected).toBeGreaterThan(0);
    expect(sweep.collected).toBeLessThanOrEqual(15);
    expect(sweep.rawValue).toBeGreaterThanOrEqual(sweep.collected);
    expect(grid.remainingFeathers).toBe(beforeRemaining - sweep.collected);
    expect(grid.getCleanPct()).toBeGreaterThan(0);

    // Claimed cell avoidance for multiple Cluck-Vac bots
    const claimed = new Set<number>([target!.index]);
    const other = grid.findNearestDirtyCell(target!.x, target!.z, claimed);
    expect(other).not.toBeNull();
    expect(other!.index).not.toBe(target!.index);
  });

  it('round-trips exported cell counts cleanly for save/load', () => {
    const gridA = new FeatherGrid(ZONES[0], []);
    const first = gridA.findNearestDirtyCell(0, 0)!;
    gridA.sweepAt(first.x, first.z, 3.0, 50, 3);
    const saved = gridA.exportCounts();

    const gridB = new FeatherGrid(ZONES[0], [], saved);
    expect(gridB.remainingFeathers).toBe(gridA.remainingFeathers);
    expect(gridB.getCleanPct()).toBeCloseTo(gridA.getCleanPct(), 5);
  });
});
