export type FeatherVariant = 'white' | 'clump' | 'golden';

export interface ToolDef {
  id: string;
  tier: number;
  name: string;
  cost: number;
  baseRadius: number;
  baseRate: number; // feathers per second
  minPower: number; // needed to easily clear clumps
  flavor: string;
  color: number;
}

export interface ProcessingTierDef {
  level: number;
  name: string;
  shortName: string;
  valuePerFeather: number;
  cost: number;
  flavor: string;
}

export interface ZoneDef {
  id: number;
  name: string;
  shortName: string;
  width: number;
  depth: number;
  height: number;
  gridCols: number;
  gridRows: number;
  targetFeathers: number;
  unlockCost: number;
  unlockCleanPct: number; // % clean of previous zone required (or buyout)
  floorColor: string;
  wallColor: string;
  accentColor: string;
  variantWeights: Record<FeatherVariant, number>;
  description: string;
}

export interface ChutePosition {
  x: number;
  z: number;
  isPortable?: boolean;
}

export interface ZoneProgress {
  zoneId: number;
  totalFeathers: number;
  cleanedFeathers: number;
  unlocked: boolean;
  /** Compact array of remaining feather counts per grid cell for save/load */
  cellCounts?: number[];
}

export interface SavePayload {
  version: number;
  cash: number;
  totalEarned: number;
  totalFeathersCleaned: number;
  hopperFeathers: number;
  hopperValue: number;
  currentZoneId: number;
  toolTier: number;
  radiusLevel: number;
  powerLevel: number;
  hopperLevel: number;
  speedLevel: number;
  processingLevel: number;
  zamboniUnlocked: boolean;
  zamboniTurboLevel: number;
  portableChutesOwned: number;
  pneumaticUplinkUnlocked: boolean;
  cluckVacCount: number;
  cluckVacSpeedLevel: number;
  suctionVentCount: number;
  encoreCount: number;
  zones: Record<number, ZoneProgress>;
  portableChutePositions: Record<number, ChutePosition[]>;
  muted: boolean;
  victoryShown: boolean;
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PAAnnouncement {
  id: string;
  text: string;
  trigger?: 'start' | 'zone2' | 'zone3' | 'zone4' | 'zamboni' | 'uplink' | 'bot' | 'pillow' | 'victory';
}
