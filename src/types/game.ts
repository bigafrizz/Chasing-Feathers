export type FeatherVariant = 'white' | 'clump' | 'grease' | 'frost' | 'golden';

export interface ToolDef {
  id: string;
  tier: number;
  name: string;
  cost: number;
  baseRadius: number;
  baseRate: number; // feathers per second
  minPower: number; // 1=white, 2=clump, 3=grease, 4=frost, 5+=all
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
  unlockCleanPct: number;
  valveCount: number;
  hasTumbleweeds: boolean;
  hasChickens: boolean;
  hasHvacGusts: boolean;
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

export interface ValveMount {
  id: number;
  x: number;
  z: number;
  rotY: number;
}

export interface ZoneProgress {
  zoneId: number;
  totalFeathers: number;
  cleanedFeathers: number;
  unlocked: boolean;
  cellCounts?: number[];
}

export interface PrestigePerks {
  nepotism: number; // +50% all cash value per rank (max 5)
  teflonNozzles: number; // -20% filter clog & +25% grease/frost effectiveness per rank (max 4)
  bionicBots: number; // +1 free starting Cluck-Vac & +35% bot speed per rank (max 4)
  oshaBribery: number; // +50% OSHA bonus & 0 fines at rank 1+ (max 3)
}

export interface OshaAuditSnapshot {
  active: boolean;
  label: string;
  targetFeathers: number;
  collectedFeathers: number;
  timeRemaining: number;
  duration: number;
  rewardCash: number;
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
  filterLevel: number;
  cornBaitOwned: number;
  zamboniUnlocked: boolean;
  zamboniTurboLevel: number;
  portableChutesOwned: number;
  pneumaticUplinkUnlocked: boolean;
  cluckVacCount: number;
  cluckVacSpeedLevel: number;
  suctionVentCount: number;
  encoreCount: number;
  goldenPlumePoints: number;
  prestigePerks: PrestigePerks;
  sealedValvesByZone: Record<number, number[]>;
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
}
