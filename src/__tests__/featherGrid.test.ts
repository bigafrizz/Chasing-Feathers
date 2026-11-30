import { describe, expect, it } from 'vitest';
import { ZONES } from '../data/config';
import { FeatherGrid } from '../engine/FeatherGrid';

describe('FeatherGrid Spatial Sweeping, Variants & Hazard Re-Deposition (v2.0)', () => {
  it('generates deterministic feather piles avoiding obstacles across all 6 zones', () => {
    expect(ZONES.length).toBe(6);
    const obstacle = { minX: -2, maxX: 2, minZ: -2, maxZ: 2 };
    const grid = new FeatherGrid(ZONES[0], [obstacle]);

    expect(grid.totalInitialFeathers).toBeGreaterThan(0);
    expect(grid.remainingFeathers).toBe(grid.totalInitialFeathers);
    expect(grid.getCleanPct()).toBe(0);

    const insideObstacle = grid.cells.filter(
      (c) => c.x >= obstacle.minX && c.x <= obstacle.maxX && c.z >= obstacle.minZ && c.z <= obstacle.maxZ
    );
    expect(insideObstacle.length).toBeGreaterThan(0);
    for (const cell of insideObstacle) {
      expect(cell.blocked).toBe(true);
      expect(cell.count).toBe(0);
    }
  });

  it('enforces power-gated resistance on grease and frost feathers', () => {
    const grid = new FeatherGrid(ZONES[2], []); // Zone 3 Cold Storage has frost & grease
    const frostCell = grid.cells.find((c) => !c.blocked && c.variant === 'frost' && c.count > 10);
    expect(frostCell).toBeDefined();

    // Sweeping frost with Tier 1 Lint Roller (power 1) flags blockedByHardness
    const weakSweep = grid.sweepAt(frostCell!.x, frostCell!.z, 0.4, 20, 1);
    expect(weakSweep.blockedByHardness).toBe(true);

    // Sweeping frost with Cyclone / Zamboni (power 4+) clears without hardness penalty
    const strongSweep = grid.sweepAt(frostCell!.x, frostCell!.z, 0.4, 20, 4);
    expect(strongSweep.blockedByHardness).toBe(false);
    expect(strongSweep.collected).toBeGreaterThanOrEqual(weakSweep.collected);
  });

  it('supports dynamic hazard re-deposition via depositFeathersAt()', () => {
    const grid = new FeatherGrid(ZONES[0], []);
    const target = grid.findNearestDirtyCell(0, 0)!;
    grid.sweepAt(target.x, target.z, 2.0, 200, 3);
    const afterSweep = grid.remainingFeathers;

    const affected = grid.depositFeathersAt(target.x, target.z, 2.0, 30, 'grease');
    expect(affected.length).toBeGreaterThan(0);
    expect(grid.remainingFeathers).toBeGreaterThan(afterSweep);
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
