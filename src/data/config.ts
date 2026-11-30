import type { PAAnnouncement, PrestigePerks, ProcessingTierDef, ToolDef, ZoneDef } from '../types/game';

export const SAVE_STORAGE_KEY = 'chasing_feathers_save_v1';
export const CURRENT_SAVE_VERSION = 2;
export const BASE_OSHA_VIOLATIONS = 84;

export const FEATHER_VARIANT_MULTIPLIER = {
  white: 1,
  clump: 2,
  grease: 2.5,
  frost: 3,
  golden: 4,
} as const;

export const TOOL_TIERS: ToolDef[] = [
  {
    id: 'lint_roller',
    tier: 0,
    name: 'HR-Issued Lint Roller',
    cost: 0,
    baseRadius: 1.0,
    baseRate: 7,
    minPower: 1,
    flavor: 'Free issue from HR. Sticky sheet #1 of 1. Struggles against clumps, grease, and frost.',
    color: 0xe2e8f0,
  },
  {
    id: 'push_broom',
    tier: 1,
    name: 'Dollar-Store Push Broom',
    cost: 85,
    baseRadius: 1.75,
    baseRate: 24,
    minPower: 2,
    flavor: 'Missing 40% of its bristles, yet cleanly breaks up Static-Clumps.',
    color: 0xd97706,
  },
  {
    id: 'shop_vac',
    tier: 2,
    name: 'Suck-a-Duck 3000 Shop-Vac',
    cost: 550,
    baseRadius: 2.55,
    baseRate: 72,
    minPower: 3,
    flavor: 'Rated for dry poultry debris AND Oil-Soaked Grease feathers! Watch your filter clog.',
    color: 0xef4444,
  },
  {
    id: 'cyclone_extractor',
    tier: 3,
    name: 'Cyclone Vortex Extractor',
    cost: 3800,
    baseRadius: 3.55,
    baseRate: 210,
    minPower: 4,
    flavor: 'Localized EF-1 feather tornado. Cracks Cryo-Frosted drifts in Cold Storage!',
    color: 0x3b82f6,
  },
  {
    id: 'plasma_deplumer',
    tier: 4,
    name: 'Plasma-Static De-Plumer',
    cost: 24000,
    baseRadius: 4.9,
    baseRate: 580,
    minPower: 5,
    flavor: 'Experimental R&D electrostatic harvester. Vaporizes grease & shreds tumbleweeds.',
    color: 0xa855f7,
  },
  {
    id: 'quantum_plucker',
    tier: 5,
    name: 'Quantum Singularity Plucker',
    cost: 140000,
    baseRadius: 6.6,
    baseRate: 1450,
    minPower: 6,
    flavor: 'Generates a pocket black hole tuned exclusively to keratin. Do not aim at coworkers.',
    color: 0xf43f5e,
  },
];

export const PROCESSING_TIERS: ProcessingTierDef[] = [
  {
    level: 0,
    name: 'Raw Loose Feathers',
    shortName: 'Raw',
    valuePerFeather: 1,
    cost: 0,
    flavor: 'Shoveled straight into cardboard boxes. $1 per feather, no questions asked.',
  },
  {
    level: 1,
    name: 'Compressed Down Fluff',
    shortName: 'Down Fluff',
    valuePerFeather: 2,
    cost: 420,
    flavor: 'Steam-washed and tumbled. Doubles your payout to $2/feather!',
  },
  {
    level: 2,
    name: 'Hotel-Grade Luxury Pillows',
    shortName: 'Luxury Pillows',
    valuePerFeather: 5,
    cost: 3200,
    flavor: 'Stitched with a suspiciously fancy French label. $5/feather!',
  },
  {
    level: 3,
    name: 'Artisanal Designer Parkas',
    shortName: 'Designer Parkas',
    valuePerFeather: 12,
    cost: 18000,
    flavor: 'Sold in SoHo for $1,400 each. Pays you a generous $12/feather!',
  },
  {
    level: 4,
    name: 'Aerospace Feather-Carbon',
    shortName: 'Aero-Plume',
    valuePerFeather: 25,
    cost: 85000,
    flavor: 'Mil-spec ultra-lightweight poultry composite. $25/feather!',
  },
  {
    level: 5,
    name: 'Mythic Golden Comforters',
    shortName: 'Mythic Down',
    valuePerFeather: 60,
    cost: 350000,
    flavor: 'Woven for billionaires who sleep on clouds. $60/feather!',
  },
];

export const HOPPER_CAPACITIES = [50, 160, 500, 1800, 6500, 24000, 90000, 300000];
export const HOPPER_COSTS = [0, 55, 280, 1400, 6200, 24000, 85000, 260000];

export const SPEED_MULTIPLIERS = [1.0, 1.18, 1.38, 1.6, 1.85, 2.15];
export const SPEED_COSTS = [0, 80, 320, 1200, 4500, 16000];

export const FILTER_COSTS = [0, 220, 1100, 4800, 18000, 65000]; // Lv 5 = Auto-Vent!
export const CORN_BAIT_BASE_COST = 450;

export const RADIUS_BONUS_PER_LEVEL = 0.2;
export const POWER_BONUS_PER_LEVEL = 0.34;

export const ZAMBONI_UNLOCK_COST = 7500;
export const ZAMBONI_TURBO_COSTS = [4500, 16000, 52000, 160000];
export const PNEUMATIC_UPLINK_COST = 15000;

export const PORTABLE_CHUTE_BASE_COST = 550;
export const CLUCK_VAC_BASE_COST = 480;
export const CLUCK_VAC_SPEED_BASE_COST = 900;
export const SUCTION_VENT_BASE_COST = 1400;

export const ZONES: ZoneDef[] = [
  {
    id: 0,
    name: 'Zone 1: Loading Dock & Silo #7',
    shortName: '1 · Loading Dock',
    width: 34,
    depth: 34,
    height: 9,
    gridCols: 30,
    gridRows: 30,
    targetFeathers: 4500,
    unlockCost: 0,
    unlockCleanPct: 0,
    valveCount: 1,
    hasTumbleweeds: false,
    hasChickens: false,
    hasHvacGusts: false,
    floorColor: '#4b5563',
    wallColor: '#374151',
    accentColor: '#f5c518',
    variantWeights: { white: 0.86, clump: 0.14, grease: 0, frost: 0, golden: 0 },
    description: 'Ground zero of Silo #7. Seal the leaking intake valve with [F] so it stops spraying fluff!',
  },
  {
    id: 1,
    name: 'Zone 2: Plucking & Conveyor Hall',
    shortName: '2 · Conveyor Hall',
    width: 42,
    depth: 40,
    height: 10,
    gridCols: 36,
    gridRows: 34,
    targetFeathers: 16000,
    unlockCost: 1800,
    unlockCleanPct: 85,
    valveCount: 2,
    hasTumbleweeds: false,
    hasChickens: true,
    hasHvacGusts: true,
    floorColor: '#3f4c58',
    wallColor: '#2d3748',
    accentColor: '#38bdf8',
    variantWeights: { white: 0.52, clump: 0.24, grease: 0.22, frost: 0, golden: 0.02 },
    description: 'Oil-Soaked Grease feathers (clog filters fast!), HVAC gusts, and Rogue Escape Chickens!',
  },
  {
    id: 2,
    name: 'Zone 3: High-Bay Cold Storage',
    shortName: '3 · Cold Storage',
    width: 50,
    depth: 48,
    height: 12,
    gridCols: 40,
    gridRows: 38,
    targetFeathers: 48000,
    unlockCost: 9500,
    unlockCleanPct: 85,
    valveCount: 2,
    hasTumbleweeds: true,
    hasChickens: true,
    hasHvacGusts: true,
    floorColor: '#475569',
    wallColor: '#1e293b',
    accentColor: '#22d3ee',
    variantWeights: { white: 0.34, clump: 0.22, grease: 0.14, frost: 0.24, golden: 0.06 },
    description: 'Cryo-Frosted feather drifts (need Cyclone Tier 4 or Zamboni!) and rolling Static Tumbleweeds.',
  },
  {
    id: 3,
    name: 'Zone 4: Executive Penthouse & Golden Silo',
    shortName: '4 · Exec Penthouse',
    width: 46,
    depth: 44,
    height: 11,
    gridCols: 38,
    gridRows: 36,
    targetFeathers: 120000,
    unlockCost: 38000,
    unlockCleanPct: 85,
    valveCount: 3,
    hasTumbleweeds: true,
    hasChickens: true,
    hasHvacGusts: true,
    floorColor: '#5c4033',
    wallColor: '#292524',
    accentColor: '#fbbf24',
    variantWeights: { white: 0.18, clump: 0.2, grease: 0.16, frost: 0.14, golden: 0.32 },
    description: 'The CEO’s Golden Goose Silo burst! 4x-value Golden Plumes guarded by panicked prize hens.',
  },
  {
    id: 4,
    name: 'Zone 5: Sub-Basement Incinerator & Duct Maze',
    shortName: '5 · Duct Maze',
    width: 54,
    depth: 52,
    height: 11,
    gridCols: 42,
    gridRows: 40,
    targetFeathers: 320000,
    unlockCost: 145000,
    unlockCleanPct: 85,
    valveCount: 3,
    hasTumbleweeds: true,
    hasChickens: true,
    hasHvacGusts: true,
    floorColor: '#3b2f2f',
    wallColor: '#1c1917',
    accentColor: '#f97316',
    variantWeights: { white: 0.14, clump: 0.18, grease: 0.38, frost: 0.12, golden: 0.18 },
    description: 'Sweltering furnace ducts packed with heavy Grease drifts, Static Tumbleweeds, and violent gusts.',
  },
  {
    id: 5,
    name: 'Zone 6: The Mega-Silo Catwalk Dome',
    shortName: '6 · Mega-Silo Dome',
    width: 60,
    depth: 58,
    height: 15,
    gridCols: 46,
    gridRows: 44,
    targetFeathers: 850000,
    unlockCost: 480000,
    unlockCleanPct: 85,
    valveCount: 4,
    hasTumbleweeds: true,
    hasChickens: true,
    hasHvacGusts: true,
    floorColor: '#312e81',
    wallColor: '#0f172a',
    accentColor: '#f43f5e',
    variantWeights: { white: 0.1, clump: 0.15, grease: 0.2, frost: 0.25, golden: 0.3 },
    description: 'The colossal Master Silo atrium. Every hazard at once — seal all 4 valves to reclaim Plant #4!',
  },
];

export interface PrestigePerkDef {
  key: keyof PrestigePerks;
  name: string;
  maxRank: number;
  baseCostGP: number;
  flavor: string;
  effectDesc: string;
}

export const PRESTIGE_PERKS: PrestigePerkDef[] = [
  {
    key: 'nepotism',
    name: 'Executive Nepotism',
    maxRank: 5,
    baseCostGP: 1,
    flavor: 'You are now the CEO’s "nephew." Every feather pays +50% more permanently.',
    effectDesc: '+50% all feather cash value per rank',
  },
  {
    key: 'teflonNozzles',
    name: 'Teflon-Coated Nozzles',
    maxRank: 4,
    baseCostGP: 1,
    flavor: 'Non-stick space coating shrugs off grease clog and frozen drifts.',
    effectDesc: '-20% filter clog & +25% grease/frost power per rank',
  },
  {
    key: 'bionicBots',
    name: 'Bionic Cluck-Vacs',
    maxRank: 4,
    baseCostGP: 2,
    flavor: 'Start every Silo Encore with free overclocked Roombas out of the gate.',
    effectDesc: '+1 free starting Cluck-Vac & +35% bot speed per rank',
  },
  {
    key: 'oshaBribery',
    name: 'OSHA "Gift Basket" Fund',
    maxRank: 3,
    baseCostGP: 2,
    flavor: 'Includes artisanal down pillows for Inspector Barnaby. Fines? What fines?',
    effectDesc: '+50% OSHA bonus per rank & 0 fines on missed audits',
  },
];

export const TRIGGERED_ANNOUNCEMENTS: Record<string, string> = {
  start:
    'Attention Intern #409: Silo #7 has ruptured! Seal red Leaking Valves with [F] and vent your filter with [F] if it clogs!',
  zone2:
    'Conveyor Hall unlocked! Watch out for Oil-Soaked Grease (clogs filters!) and Rogue Escape Chickens — corral them with [F]!',
  zone3:
    'Cold Storage open! Cryo-Frosted drifts require Cyclone Tier 4 or the Feather-Zamboni. Vacuum rolling Static Tumbleweeds for bonus feathers!',
  zone4:
    'Executive Penthouse breached! Grab those 4x Golden Plumes before the CEO returns from his yacht.',
  zone5:
    'Sub-Basement Incinerator Maze unlocked! Extreme grease buildup & HVAC blowback gusts detected.',
  zone6:
    'FINAL WING: The Mega-Silo Catwalk Dome! Seal all 4 ruptured Master Valves to end The Great Moulting!',
  zamboni:
    'Cluck-Master Z-9000 Feather-Zamboni keys issued! Press [E] to mount — smashes right through Cryo-Frost and shrugs off HVAC gusts!',
  uplink:
    'Pneumatic Uplink online! Collected feathers now beam straight to the baling press for instant cash.',
  bot:
    'Cluck-Vac Roomba deployed! Its googly eyes are strictly for morale and have zero navigational value.',
  pillow:
    'Luxury Pillow Press online! 5-star hotel guests will never know these came off Loading Dock concrete.',
  victory:
    'PLANT #4 SPOTLESS! All 6 wings reclaimed! Trigger a Silo Encore to earn Golden Plume Points for permanent Prestige Perks!',
};

export const AMBIENT_ANNOUNCEMENTS: PAAnnouncement[] = [
  {
    id: 'a1',
    text: 'CluckCorp Safety Reminder: "Days Since Last Silo Rupture" sign has been laminated at 0 to save marker ink.',
  },
  {
    id: 'a2',
    text: 'Memo from Maintenance: Red Leaking Valves will keep refilling the room until you walk up and press [F] to weld them!',
  },
  {
    id: 'a3',
    text: 'Tip: Vacuum sputtering? Press [F] to vent your clogged filter, or buy Self-Cleaning Filters in [TAB]!',
  },
  {
    id: 'a4',
    text: 'HR Update: Corraling escaped factory chickens with [F] pays a generous bounty. Do not name them.',
  },
  {
    id: 'a5',
    text: 'Pro Tip: Press [R] to toggle Plume-Finder Radar when hunting down the last few stubborn feathers.',
  },
  {
    id: 'a6',
    text: 'Inspector Barnaby conducts random OSHA Spot-Inspections! Pass them for a 2x Feather Value Surge.',
  },
  {
    id: 'a7',
    text: 'Reminder: Rolling Static Tumbleweeds drop feathers everywhere — vacuum them up for a huge bonus burst!',
  },
];

export function getRadiusUpgradeCost(level: number): number {
  return Math.round(95 * Math.pow(2.25, level));
}

export function getPowerUpgradeCost(level: number): number {
  return Math.round(120 * Math.pow(2.3, level));
}

export function getPortableChuteCost(owned: number): number {
  return Math.round(PORTABLE_CHUTE_BASE_COST * Math.pow(2.2, owned));
}

export function getCornBaitCost(owned: number): number {
  return Math.round(CORN_BAIT_BASE_COST * Math.pow(2.1, owned));
}

export function getCluckVacCost(count: number): number {
  return Math.round(CLUCK_VAC_BASE_COST * Math.pow(1.65, count));
}

export function getCluckVacSpeedCost(level: number): number {
  return Math.round(CLUCK_VAC_SPEED_BASE_COST * Math.pow(2.3, level));
}

export function getSuctionVentCost(count: number): number {
  return Math.round(SUCTION_VENT_BASE_COST * Math.pow(1.85, count));
}
