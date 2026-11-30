import type { PAAnnouncement, ProcessingTierDef, ToolDef, ZoneDef } from '../types/game';

export const SAVE_STORAGE_KEY = 'chasing_feathers_save_v1';
export const BASE_OSHA_VIOLATIONS = 47;

export const FEATHER_VARIANT_MULTIPLIER = {
  white: 1,
  clump: 2,
  golden: 3,
} as const;

export const TOOL_TIERS: ToolDef[] = [
  {
    id: 'lint_roller',
    tier: 0,
    name: 'HR-Issued Lint Roller',
    cost: 0,
    baseRadius: 1.05,
    baseRate: 7,
    minPower: 1,
    flavor: 'Free issue from Human Resources. Sticky sheet #1 of 1. Good luck, intern.',
    color: 0xe2e8f0,
  },
  {
    id: 'push_broom',
    tier: 1,
    name: 'Dollar-Store Push Broom',
    cost: 45,
    baseRadius: 1.85,
    baseRate: 22,
    minPower: 2,
    flavor: 'Missing 40% of its bristles, yet still a 300% productivity leap over HR.',
    color: 0xd97706,
  },
  {
    id: 'shop_vac',
    tier: 2,
    name: 'Suck-a-Duck 3000 Shop-Vac',
    cost: 240,
    baseRadius: 2.7,
    baseRate: 65,
    minPower: 3,
    flavor: 'Officially rated for "dry poultry debris and minor existential dread."',
    color: 0xef4444,
  },
  {
    id: 'cyclone_extractor',
    tier: 3,
    name: 'Cyclone Vortex Extractor',
    cost: 1250,
    baseRadius: 3.8,
    baseRate: 185,
    minPower: 4,
    flavor: 'Creates a localized EF-1 feather tornado. Do not point at toupees.',
    color: 0x3b82f6,
  },
  {
    id: 'plasma_deplumer',
    tier: 4,
    name: 'Plasma-Static De-Plumer',
    cost: 6500,
    baseRadius: 5.2,
    baseRate: 520,
    minPower: 5,
    flavor: 'Experimental R&D electrostatic arc harvester. OSHA has stopped returning our calls.',
    color: 0xa855f7,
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
    cost: 160,
    flavor: 'Steam-washed and tumbled. Doubles your payout to $2/feather!',
  },
  {
    level: 2,
    name: 'Hotel-Grade Luxury Pillows',
    shortName: 'Luxury Pillows',
    valuePerFeather: 5,
    cost: 950,
    flavor: 'Stitched with a suspiciously fancy French label. $5/feather!',
  },
  {
    level: 3,
    name: 'Artisanal Designer Parkas',
    shortName: 'Designer Parkas',
    valuePerFeather: 12,
    cost: 4800,
    flavor: 'Sold in SoHo for $1,400 each. Pays you a generous $12/feather!',
  },
  {
    level: 4,
    name: 'Aerospace Feather-Carbon',
    shortName: 'Aero-Plume',
    valuePerFeather: 25,
    cost: 18000,
    flavor: 'Mil-spec ultra-lightweight poultry composite. $25/feather!',
  },
];

export const HOPPER_CAPACITIES = [50, 150, 450, 1500, 5000, 18000, 60000];
export const HOPPER_COSTS = [0, 35, 160, 700, 2600, 9500, 28000];

export const SPEED_MULTIPLIERS = [1.0, 1.2, 1.4, 1.65, 1.9, 2.2];
export const SPEED_COSTS = [0, 50, 180, 600, 1800, 5000];

export const RADIUS_BONUS_PER_LEVEL = 0.22; // +22% per level
export const POWER_BONUS_PER_LEVEL = 0.35; // +35% sweep rate per level

export const ZAMBONI_UNLOCK_COST = 1800;
export const ZAMBONI_TURBO_COSTS = [1200, 3500, 9000];
export const PNEUMATIC_UPLINK_COST = 3200;

export const PORTABLE_CHUTE_BASE_COST = 300;
export const CLUCK_VAC_BASE_COST = 280;
export const CLUCK_VAC_SPEED_BASE_COST = 450;
export const SUCTION_VENT_BASE_COST = 650;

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
    targetFeathers: 1800,
    unlockCost: 0,
    unlockCleanPct: 0,
    floorColor: '#4b5563',
    wallColor: '#374151',
    accentColor: '#f5c518',
    variantWeights: { white: 0.94, clump: 0.06, golden: 0.0 },
    description: 'Ground zero of Silo #7. Standard white broiler fluff ankle-deep around the intake bay.',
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
    targetFeathers: 5200,
    unlockCost: 600,
    unlockCleanPct: 75,
    floorColor: '#3f4c58',
    wallColor: '#2d3748',
    accentColor: '#38bdf8',
    variantWeights: { white: 0.72, clump: 0.26, golden: 0.02 },
    description: 'Stainless processing conveyors buried under dense Static-Clump feather drifts (2x value!).',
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
    targetFeathers: 13500,
    unlockCost: 3200,
    unlockCleanPct: 75,
    floorColor: '#475569',
    wallColor: '#1e293b',
    accentColor: '#22d3ee',
    variantWeights: { white: 0.55, clump: 0.35, golden: 0.1 },
    description: 'Sub-zero warehouse aisles packed with feather snowdrifts. Built for the Feather-Zamboni.',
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
    targetFeathers: 24000,
    unlockCost: 12000,
    unlockCleanPct: 75,
    floorColor: '#5c4033',
    wallColor: '#292524',
    accentColor: '#fbbf24',
    variantWeights: { white: 0.25, clump: 0.35, golden: 0.4 },
    description: 'The CEO’s private Golden Goose Silo also burst! Packed with 3x-value Golden Plumes.',
  },
];

export const TRIGGERED_ANNOUNCEMENTS: Record<string, string> = {
  start:
    'Attention Intern #409: Silo #7 has experienced an unscheduled moulting. Please use your HR-issued lint roller and bill overtime to nobody.',
  zone2:
    'Conveyor Hall unlocked! Reminder: Static-Clump feathers are worth 2x—do not pet them, they bite.',
  zone3:
    'Cold Storage open! Management recommends unlocking the Feather-Zamboni before frostbite voids your internship.',
  zone4:
    'Executive Penthouse breached! The CEO is golfing, so please vacuum his Golden Goose Plumes before he notices.',
  zamboni:
    'Cluck-Master Z-9000 Feather-Zamboni keys issued! Press [E] to mount. Please avoid drifting into load-bearing columns.',
  uplink:
    'Pneumatic Uplink online! Collected feathers now beam directly to the baling press for instant cash.',
  bot:
    'Cluck-Vac Roomba deployed! Its googly eyes are strictly for morale and have zero navigational value.',
  pillow:
    'Luxury Pillow Press online! Guests at 5-star hotels will never know these came off Loading Dock concrete.',
  victory:
    'INCREDIBLE! 100% of Plant #4 is spotless! OSHA has downgraded our fines from "Felony" to "Sternly Worded Email."',
};

export const AMBIENT_ANNOUNCEMENTS: PAAnnouncement[] = [
  {
    id: 'a1',
    text: 'CluckCorp Safety Reminder: "Days Since Last Silo Rupture" sign has been laminated at 0 to save marker ink.',
  },
  {
    id: 'a2',
    text: 'Memo from Accounting: Every feather you recover is worth $1. Every feather you sneeze out is a payroll deduction.',
  },
  {
    id: 'a3',
    text: 'Attention: Whoever named the shop-vac "Suck-a-Duck" has been promoted to VP of Branding.',
  },
  {
    id: 'a4',
    text: 'HR Update: Free pizza Friday has been replaced by "Bring Your Own Dust Mask Tuesday."',
  },
  {
    id: 'a5',
    text: 'Pro Tip: Press [R] to toggle Plume-Finder Radar when hunting down the last few stubborn feathers.',
  },
  {
    id: 'a6',
    text: 'The OSHA Inspector is in the parking lot. Quick—upgrade the Baling Press and tell him it is "modern art."',
  },
  {
    id: 'a7',
    text: 'Reminder: Cluck-Vac bots are legally classified as unpaid interns and do not require lunch breaks.',
  },
  {
    id: 'a8',
    text: 'Fun Fact: 10,000 feathers compressed at 400 PSI technically qualifies as a "firm" hotel pillow.',
  },
];

export function getRadiusUpgradeCost(level: number): number {
  return Math.round(60 * Math.pow(2.15, level));
}

export function getPowerUpgradeCost(level: number): number {
  return Math.round(75 * Math.pow(2.2, level));
}

export function getPortableChuteCost(owned: number): number {
  return Math.round(PORTABLE_CHUTE_BASE_COST * Math.pow(2.1, owned));
}

export function getCluckVacCost(count: number): number {
  return Math.round(CLUCK_VAC_BASE_COST * Math.pow(1.55, count));
}

export function getCluckVacSpeedCost(level: number): number {
  return Math.round(CLUCK_VAC_SPEED_BASE_COST * Math.pow(2.2, level));
}

export function getSuctionVentCost(count: number): number {
  return Math.round(SUCTION_VENT_BASE_COST * Math.pow(1.75, count));
}
