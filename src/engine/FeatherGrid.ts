import { FEATHER_VARIANT_MULTIPLIER } from '../data/config';
import type { AABB, FeatherVariant, ZoneDef } from '../types/game';

export interface FeatherCell {
  index: number;
  col: number;
  row: number;
  x: number;
  z: number;
  count: number;
  maxCount: number;
  variant: FeatherVariant;
  blocked: boolean;
}

export interface SweepResult {
  collected: number;
  rawValue: number;
  hasGolden: boolean;
  affectedIndices: number[];
}

/** Deterministic PRNG (Mulberry32) so zones regenerate consistently */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FeatherGrid {
  public readonly zoneDef: ZoneDef;
  public readonly cols: number;
  public readonly rows: number;
  public readonly cellWidth: number;
  public readonly cellDepth: number;
  public readonly cells: FeatherCell[] = [];
  public totalInitialFeathers = 0;
  public remainingFeathers = 0;

  private dirtySet = new Set<number>();

  constructor(zoneDef: ZoneDef, obstacles: AABB[] = [], savedCounts?: number[]) {
    this.zoneDef = zoneDef;
    this.cols = zoneDef.gridCols;
    this.rows = zoneDef.gridRows;
    this.cellWidth = (zoneDef.width - 2.4) / this.cols;
    this.cellDepth = (zoneDef.depth - 2.4) / this.rows;

    this.generate(obstacles, savedCounts);
  }

  private generate(obstacles: AABB[], savedCounts?: number[]): void {
    const rand = mulberry32(1337 + this.zoneDef.id * 9973);
    const startX = -(this.zoneDef.width - 2.4) / 2 + this.cellWidth / 2;
    const startZ = -(this.zoneDef.depth - 2.4) / 2 + this.cellDepth / 2;

    const validCells: FeatherCell[] = [];
    const weights = this.zoneDef.variantWeights;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const index = r * this.cols + c;
        const x = startX + c * this.cellWidth;
        const z = startZ + r * this.cellDepth;

        // Leave a small clear spawn pad near the front intake chute (z near depth/2 - 4)
        const nearSpawn = Math.hypot(x - 0, z - (this.zoneDef.depth / 2 - 4.5)) < 2.6;
        const blocked =
          nearSpawn ||
          obstacles.some(
            (b) => x >= b.minX - 0.35 && x <= b.maxX + 0.35 && z >= b.minZ - 0.35 && z <= b.maxZ + 0.35
          );

        const roll = rand();
        let variant: FeatherVariant = 'white';
        if (roll < weights.golden) {
          variant = 'golden';
        } else if (roll < weights.golden + weights.clump) {
          variant = 'clump';
        }

        const cell: FeatherCell = {
          index,
          col: c,
          row: r,
          x,
          z,
          count: 0,
          maxCount: 0,
          variant,
          blocked,
        };
        this.cells.push(cell);
        if (!blocked) {
          validCells.push(cell);
        }
      }
    }

    // Distribute targetFeathers across unblocked cells with organic drift mounds
    const basePerCell = this.zoneDef.targetFeathers / Math.max(1, validCells.length);
    const moundCenters = [
      { x: -this.zoneDef.width * 0.22, z: -this.zoneDef.depth * 0.2 },
      { x: this.zoneDef.width * 0.2, z: -this.zoneDef.depth * 0.1 },
      { x: 0, z: -this.zoneDef.depth * 0.28 },
    ];

    let rawSum = 0;
    const rawWeights: number[] = [];
    for (const cell of validCells) {
      let moundBoost = 0.55 + rand() * 0.65;
      for (const m of moundCenters) {
        const d = Math.hypot(cell.x - m.x, cell.z - m.z);
        moundBoost += Math.exp(-(d * d) / 65) * 1.1;
      }
      rawWeights.push(moundBoost);
      rawSum += moundBoost;
    }

    let totalAssigned = 0;
    for (let i = 0; i < validCells.length; i++) {
      const cell = validCells[i];
      const count = Math.max(1, Math.round((rawWeights[i] / rawSum) * this.zoneDef.targetFeathers));
      cell.maxCount = Math.max(1, count);
      cell.count = cell.maxCount;
      totalAssigned += cell.maxCount;
    }

    this.totalInitialFeathers = totalAssigned > 0 ? totalAssigned : Math.round(basePerCell);

    // Apply saved counts if present
    if (savedCounts && savedCounts.length === this.cells.length) {
      for (let i = 0; i < this.cells.length; i++) {
        if (!this.cells[i].blocked) {
          this.cells[i].count = Math.max(0, Math.min(this.cells[i].maxCount, savedCounts[i]));
        }
      }
    }

    this.remainingFeathers = 0;
    this.dirtySet.clear();
    for (const cell of this.cells) {
      if (cell.count > 0) {
        this.remainingFeathers += cell.count;
        this.dirtySet.add(cell.index);
      }
    }
  }

  public getCleanedFeathers(): number {
    return Math.max(0, this.totalInitialFeathers - this.remainingFeathers);
  }

  public getCleanPct(): number {
    if (this.totalInitialFeathers <= 0) return 100;
    return Math.min(100, (this.getCleanedFeathers() / this.totalInitialFeathers) * 100);
  }

  public exportCounts(): number[] {
    return this.cells.map((c) => c.count);
  }

  public getDirtyCellIndices(): number[] {
    return Array.from(this.dirtySet);
  }

  /**
   * Sweeps feathers within a circle centered at (wx, wz) with given radius.
   * Respects maxCollect budget (e.g. remaining hopper room or sweep rate * dt).
   */
  public sweepAt(
    wx: number,
    wz: number,
    radius: number,
    maxCollect: number,
    toolPower = 1
  ): SweepResult {
    const result: SweepResult = {
      collected: 0,
      rawValue: 0,
      hasGolden: false,
      affectedIndices: [],
    };
    if (maxCollect <= 0 || this.dirtySet.size === 0) return result;

    const halfW = (this.zoneDef.width - 2.4) / 2;
    const halfD = (this.zoneDef.depth - 2.4) / 2;

    const minCol = Math.max(0, Math.floor((wx - radius + halfW) / this.cellWidth));
    const maxCol = Math.min(this.cols - 1, Math.floor((wx + radius + halfW) / this.cellWidth));
    const minRow = Math.max(0, Math.floor((wz - radius + halfD) / this.cellDepth));
    const maxRow = Math.min(this.rows - 1, Math.floor((wz + radius + halfD) / this.cellDepth));

    const rSq = radius * radius;
    let budget = maxCollect;

    for (let r = minRow; r <= maxRow && budget > 0; r++) {
      for (let c = minCol; c <= maxCol && budget > 0; c++) {
        const idx = r * this.cols + c;
        const cell = this.cells[idx];
        if (cell.count <= 0) continue;

        const dx = cell.x - wx;
        const dz = cell.z - wz;
        if (dx * dx + dz * dz > rSq) continue;

        // Static-clump cells resist low-power tools slightly
        const effectiveness = cell.variant === 'clump' && toolPower < 2 ? 0.5 : 1.0;
        const take = Math.min(cell.count, Math.max(1, Math.floor(budget * effectiveness)));
        if (take <= 0) continue;

        cell.count -= take;
        this.remainingFeathers = Math.max(0, this.remainingFeathers - take);
        if (cell.count <= 0) {
          this.dirtySet.delete(idx);
        }

        const mult = FEATHER_VARIANT_MULTIPLIER[cell.variant];
        result.collected += take;
        result.rawValue += take * mult;
        if (cell.variant === 'golden') result.hasGolden = true;
        result.affectedIndices.push(idx);
        budget -= take;
      }
    }

    return result;
  }

  /**
   * Fast nearest dirty cell lookup for Cluck-Vac bots (avoids random assignment & late-game lag).
   */
  public findNearestDirtyCell(wx: number, wz: number, claimedIndices?: Set<number>): FeatherCell | null {
    if (this.dirtySet.size === 0) return null;

    let best: FeatherCell | null = null;
    let bestDistSq = Infinity;

    for (const idx of this.dirtySet) {
      if (claimedIndices && claimedIndices.has(idx) && this.dirtySet.size > claimedIndices.size) {
        continue;
      }
      const cell = this.cells[idx];
      if (cell.count <= 0) continue;
      const dx = cell.x - wx;
      const dz = cell.z - wz;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = cell;
      }
    }
    return best;
  }
}
