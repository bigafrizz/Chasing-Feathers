import {
  BASE_OSHA_VIOLATIONS,
  CURRENT_SAVE_VERSION,
  FILTER_COSTS,
  getCluckVacCost,
  getCluckVacSpeedCost,
  getCornBaitCost,
  getPortableChuteCost,
  getPowerUpgradeCost,
  getRadiusUpgradeCost,
  getSuctionVentCost,
  HOPPER_CAPACITIES,
  HOPPER_COSTS,
  PNEUMATIC_UPLINK_COST,
  POWER_BONUS_PER_LEVEL,
  PRESTIGE_PERKS,
  PROCESSING_TIERS,
  RADIUS_BONUS_PER_LEVEL,
  SAVE_STORAGE_KEY,
  SPEED_COSTS,
  SPEED_MULTIPLIERS,
  TOOL_TIERS,
  ZAMBONI_TURBO_COSTS,
  ZAMBONI_UNLOCK_COST,
  ZONES,
} from '../data/config';
import type {
  ChutePosition,
  PrestigePerks,
  SavePayload,
  ToolDef,
  ZoneDef,
  ZoneProgress,
} from '../types/game';

export type GameEventType =
  | 'stateChanged'
  | 'cashEarned'
  | 'toolChanged'
  | 'zoneChanged'
  | 'zoneUnlocked'
  | 'botPurchased'
  | 'ventPurchased'
  | 'chutePlaced'
  | 'valveSealed'
  | 'paTrigger'
  | 'victory';

export type GameEventListener = (payload?: unknown) => void;

export class GameState {
  public cash = 0;
  public totalEarned = 0;
  public totalFeathersCleaned = 0;
  public hopperFeathers = 0;
  public hopperValue = 0;

  // Filter clog (0..100%)
  public filterClog = 0;
  // Temporary 2x OSHA compliance surge timer (seconds)
  public valueSurgeTimer = 0;

  public currentZoneId = 0;
  public toolTier = 0;
  public radiusLevel = 0;
  public powerLevel = 0;
  public hopperLevel = 0;
  public speedLevel = 0;
  public processingLevel = 0;
  public filterLevel = 0;
  public cornBaitOwned = 0;

  public zamboniUnlocked = false;
  public zamboniTurboLevel = 0;
  public portableChutesOwned = 0;
  public pneumaticUplinkUnlocked = false;

  public cluckVacCount = 0;
  public cluckVacSpeedLevel = 0;
  public suctionVentCount = 0;

  public encoreCount = 0;
  public goldenPlumePoints = 0;
  public prestigePerks: PrestigePerks = {
    nepotism: 0,
    teflonNozzles: 0,
    bionicBots: 0,
    oshaBribery: 0,
  };

  public muted = false;
  public victoryShown = false;

  public zones: Record<number, ZoneProgress> = {};
  public portableChutePositions: Record<number, ChutePosition[]> = {};
  public sealedValvesByZone: Record<number, number[]> = {};

  private recentEarnings: Array<{ time: number; amount: number }> = [];
  private listeners = new Map<GameEventType, Set<GameEventListener>>();

  constructor() {
    this.initDefaultZones();
  }

  private initDefaultZones(): void {
    this.zones = {};
    this.portableChutePositions = {};
    this.sealedValvesByZone = {};
    for (const z of ZONES) {
      this.zones[z.id] = {
        zoneId: z.id,
        totalFeathers: z.targetFeathers,
        cleanedFeathers: 0,
        unlocked: z.id === 0,
      };
      this.portableChutePositions[z.id] = [];
      this.sealedValvesByZone[z.id] = [];
    }
  }

  public on(event: GameEventType, fn: GameEventListener): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(fn);
    return () => this.listeners.get(event)?.delete(fn);
  }

  public emit(event: GameEventType, payload?: unknown): void {
    this.listeners.get(event)?.forEach((fn) => fn(payload));
  }

  // ---- Computed stats ----

  public getCurrentTool(): ToolDef {
    return TOOL_TIERS[Math.min(this.toolTier, TOOL_TIERS.length - 1)];
  }

  public getCurrentZoneDef(): ZoneDef {
    return ZONES[this.currentZoneId] ?? ZONES[0];
  }

  public getProcessingTier() {
    return PROCESSING_TIERS[Math.min(this.processingLevel, PROCESSING_TIERS.length - 1)];
  }

  public getValuePerFeather(): number {
    const base = this.getProcessingTier().valuePerFeather;
    const encoreMult = 1 + this.encoreCount * 0.5;
    const perkMult = 1 + this.prestigePerks.nepotism * 0.5;
    const surgeMult = this.valueSurgeTimer > 0 ? 2 : 1;
    return Math.round(base * encoreMult * perkMult * surgeMult * 10) / 10;
  }

  public getFilterEfficiency(): number {
    if (this.filterClog >= 100) return 0; // Jammed until vented with [F]
    if (this.filterClog >= 75) return 0.45;
    if (this.filterClog >= 50) return 0.78;
    return 1.0;
  }

  public getSweepRadius(inZamboni = false): number {
    const tool = this.getCurrentTool();
    const base = inZamboni ? Math.max(4.6, tool.baseRadius * 1.35) : tool.baseRadius;
    const turboBonus = inZamboni ? 1 + this.zamboniTurboLevel * 0.2 : 1;
    return base * (1 + this.radiusLevel * RADIUS_BONUS_PER_LEVEL) * turboBonus;
  }

  public getSweepRate(inZamboni = false): number {
    const tool = this.getCurrentTool();
    const base = inZamboni ? Math.max(190, tool.baseRate * 2.1) : tool.baseRate;
    const turboBonus = inZamboni ? 1 + this.zamboniTurboLevel * 0.45 : 1;
    const filterEff = inZamboni ? Math.max(0.55, this.getFilterEfficiency()) : this.getFilterEfficiency();
    return base * (1 + this.powerLevel * POWER_BONUS_PER_LEVEL) * turboBonus * filterEff;
  }

  public getHopperCapacity(inZamboni = false): number {
    const base = HOPPER_CAPACITIES[Math.min(this.hopperLevel, HOPPER_CAPACITIES.length - 1)];
    return inZamboni ? base * 3 : base;
  }

  public getMoveSpeedMultiplier(inZamboni = false): number {
    const base = SPEED_MULTIPLIERS[Math.min(this.speedLevel, SPEED_MULTIPLIERS.length - 1)];
    if (inZamboni) {
      return Math.max(1.55, base * 1.25) * (1 + this.zamboniTurboLevel * 0.16);
    }
    return base;
  }

  public getZoneCleanPct(zoneId: number): number {
    const zp = this.zones[zoneId];
    if (!zp || zp.totalFeathers <= 0) return 0;
    return Math.min(100, (zp.cleanedFeathers / zp.totalFeathers) * 100);
  }

  public getFacilityCleanPct(): number {
    let total = 0;
    let cleaned = 0;
    for (const z of ZONES) {
      const zp = this.zones[z.id];
      if (zp) {
        total += zp.totalFeathers;
        cleaned += zp.cleanedFeathers;
      }
    }
    if (total <= 0) return 0;
    return Math.min(100, (cleaned / total) * 100);
  }

  public getOshaViolations(): number {
    const pct = this.getFacilityCleanPct() / 100;
    return Math.max(0, Math.round(BASE_OSHA_VIOLATIONS * (1 - pct)));
  }

  public getCashPerSecond(): number {
    const now = performance.now();
    const windowMs = 5000;
    this.recentEarnings = this.recentEarnings.filter((e) => now - e.time <= windowMs);
    const sum = this.recentEarnings.reduce((acc, e) => acc + e.amount, 0);
    return sum / (windowMs / 1000);
  }

  public getRemainingPortableChutes(): number {
    let placed = 0;
    for (const list of Object.values(this.portableChutePositions)) {
      placed += list.length;
    }
    return Math.max(0, this.portableChutesOwned - placed);
  }

  public isValveSealed(zoneId: number, valveId: number): boolean {
    return (this.sealedValvesByZone[zoneId] ?? []).includes(valveId);
  }

  public getSealedValveCount(zoneId: number): number {
    return (this.sealedValvesByZone[zoneId] ?? []).length;
  }

  public sealValve(zoneId: number, valveId: number): number {
    if (!this.sealedValvesByZone[zoneId]) this.sealedValvesByZone[zoneId] = [];
    if (this.sealedValvesByZone[zoneId].includes(valveId)) return 0;

    this.sealedValvesByZone[zoneId].push(valveId);
    const bonus = Math.round(120 * Math.pow(2.4, zoneId));
    this.addCash(bonus, true);
    this.emit('valveSealed', { zoneId, valveId, bonus });
    this.checkAutoUnlocksAndVictory();
    this.emit('stateChanged');
    return bonus;
  }

  // ---- Filter Clog ----

  public addFilterClog(feathersSwept: number, hasGrease: boolean): void {
    if (this.filterLevel >= 5) {
      // Lv 5 Self-Cleaning Cyclone auto-vents
      this.filterClog = 0;
      return;
    }
    const filterReduction = Math.max(0.2, 1 - this.filterLevel * 0.16);
    const perkReduction = Math.max(0.2, 1 - this.prestigePerks.teflonNozzles * 0.2);
    const greaseMult = hasGrease ? 2.4 : 1.0;
    const clogGain = (feathersSwept / Math.max(25, this.getCurrentTool().baseRate * 2.2)) * 12 * greaseMult * filterReduction * perkReduction;
    this.filterClog = Math.min(100, this.filterClog + clogGain);
  }

  public ventFilter(): boolean {
    if (this.filterClog < 15) return false;
    this.filterClog = 0;
    this.emit('stateChanged');
    return true;
  }

  public tickTimers(dt: number): void {
    if (this.valueSurgeTimer > 0) {
      this.valueSurgeTimer = Math.max(0, this.valueSurgeTimer - dt);
    }
  }

  // ---- OSHA Audit Rewards & Fines ----

  public applyOshaReward(baseReward: number): number {
    const mult = 1 + this.prestigePerks.oshaBribery * 0.5;
    const finalReward = Math.round(baseReward * mult);
    this.addCash(finalReward, true);
    this.valueSurgeTimer = 20; // 20s 2x feather value surge!
    this.emit('stateChanged');
    return finalReward;
  }

  public applyOshaFine(): number {
    if (this.prestigePerks.oshaBribery > 0) return 0;
    const fine = Math.min(Math.round(this.cash * 0.1), 25000);
    this.cash = Math.max(0, this.cash - fine);
    this.emit('stateChanged');
    return fine;
  }

  // ---- Collection & Cash ----

  public collectFeathers(
    count: number,
    rawVariantValue: number,
    zoneId: number,
    inZamboni = false,
    fromAutomation = false
  ): number {
    if (count <= 0) return 0;

    let accepted = count;
    let acceptedRawValue = rawVariantValue;

    if (!fromAutomation && !this.pneumaticUplinkUnlocked) {
      const cap = this.getHopperCapacity(inZamboni);
      const room = Math.max(0, cap - this.hopperFeathers);
      if (room <= 0) return 0;
      if (accepted > room) {
        const ratio = room / accepted;
        accepted = room;
        acceptedRawValue = rawVariantValue * ratio;
      }
      this.hopperFeathers += accepted;
      this.hopperValue += acceptedRawValue;
    } else {
      const earned = Math.max(1, Math.round(acceptedRawValue * this.getValuePerFeather()));
      this.addCash(earned, !fromAutomation);
    }

    this.totalFeathersCleaned += accepted;
    const zp = this.zones[zoneId];
    if (zp) {
      zp.cleanedFeathers = Math.min(zp.totalFeathers, zp.cleanedFeathers + accepted);
    }

    this.checkAutoUnlocksAndVictory();
    this.emit('stateChanged');
    return accepted;
  }

  public depositHopper(): number {
    if (this.hopperFeathers <= 0) return 0;
    const payout = Math.max(1, Math.round(this.hopperValue * this.getValuePerFeather()));
    this.hopperFeathers = 0;
    this.hopperValue = 0;
    this.addCash(payout, true);
    this.emit('stateChanged');
    return payout;
  }

  public addCash(amount: number, showPopup = true): void {
    if (amount <= 0) return;
    this.cash += amount;
    this.totalEarned += amount;
    this.recentEarnings.push({ time: performance.now(), amount });
    if (showPopup) {
      this.emit('cashEarned', amount);
    }
  }

  public syncZoneTotals(zoneId: number, totalFeathers: number, cleanedFeathers: number): void {
    const zp = this.zones[zoneId];
    if (zp) {
      zp.totalFeathers = totalFeathers;
      zp.cleanedFeathers = cleanedFeathers;
    }
  }

  private checkAutoUnlocksAndVictory(): void {
    for (let i = 1; i < ZONES.length; i++) {
      const z = ZONES[i];
      const prevDef = ZONES[i - 1];
      const prevClean = this.getZoneCleanPct(i - 1) >= z.unlockCleanPct;
      const prevValvesDone = this.getSealedValveCount(i - 1) >= prevDef.valveCount;
      if (!this.zones[z.id].unlocked && prevClean && prevValvesDone) {
        this.zones[z.id].unlocked = true;
        this.emit('zoneUnlocked', z.id);
        this.emit('paTrigger', `zone${z.id + 1}`);
      }
    }

    if (!this.victoryShown && this.getFacilityCleanPct() >= 99.8) {
      this.victoryShown = true;
      this.emit('paTrigger', 'victory');
      this.emit('victory');
    }
  }

  // ---- Purchases ----

  private spend(cost: number): boolean {
    if (this.cash < cost) return false;
    this.cash -= cost;
    return true;
  }

  public buyNextTool(): boolean {
    const next = TOOL_TIERS[this.toolTier + 1];
    if (!next || !this.spend(next.cost)) return false;
    this.toolTier = next.tier;
    this.emit('toolChanged', this.toolTier);
    this.emit('stateChanged');
    return true;
  }

  public buyRadiusUpgrade(): boolean {
    if (this.radiusLevel >= 10) return false;
    const cost = getRadiusUpgradeCost(this.radiusLevel);
    if (!this.spend(cost)) return false;
    this.radiusLevel++;
    this.emit('stateChanged');
    return true;
  }

  public buyPowerUpgrade(): boolean {
    if (this.powerLevel >= 10) return false;
    const cost = getPowerUpgradeCost(this.powerLevel);
    if (!this.spend(cost)) return false;
    this.powerLevel++;
    this.emit('stateChanged');
    return true;
  }

  public buyFilterUpgrade(): boolean {
    const nextIdx = this.filterLevel + 1;
    if (nextIdx >= FILTER_COSTS.length) return false;
    if (!this.spend(FILTER_COSTS[nextIdx])) return false;
    this.filterLevel = nextIdx;
    this.filterClog = 0;
    this.emit('stateChanged');
    return true;
  }

  public buyCornBait(): boolean {
    if (this.cornBaitOwned >= 5) return false;
    const cost = getCornBaitCost(this.cornBaitOwned);
    if (!this.spend(cost)) return false;
    this.cornBaitOwned++;
    this.emit('stateChanged');
    return true;
  }

  public buyHopperUpgrade(): boolean {
    const nextIdx = this.hopperLevel + 1;
    if (nextIdx >= HOPPER_COSTS.length) return false;
    if (!this.spend(HOPPER_COSTS[nextIdx])) return false;
    this.hopperLevel = nextIdx;
    this.emit('stateChanged');
    return true;
  }

  public buySpeedUpgrade(): boolean {
    const nextIdx = this.speedLevel + 1;
    if (nextIdx >= SPEED_COSTS.length) return false;
    if (!this.spend(SPEED_COSTS[nextIdx])) return false;
    this.speedLevel = nextIdx;
    this.emit('stateChanged');
    return true;
  }

  public buyProcessingUpgrade(): boolean {
    const next = PROCESSING_TIERS[this.processingLevel + 1];
    if (!next || !this.spend(next.cost)) return false;
    this.processingLevel = next.level;
    if (next.level === 2) {
      this.emit('paTrigger', 'pillow');
    }
    this.emit('stateChanged');
    return true;
  }

  public buyZamboni(): boolean {
    if (this.zamboniUnlocked || !this.spend(ZAMBONI_UNLOCK_COST)) return false;
    this.zamboniUnlocked = true;
    this.emit('paTrigger', 'zamboni');
    this.emit('stateChanged');
    return true;
  }

  public buyZamboniTurbo(): boolean {
    if (!this.zamboniUnlocked || this.zamboniTurboLevel >= ZAMBONI_TURBO_COSTS.length) return false;
    const cost = ZAMBONI_TURBO_COSTS[this.zamboniTurboLevel];
    if (!this.spend(cost)) return false;
    this.zamboniTurboLevel++;
    this.emit('stateChanged');
    return true;
  }

  public buyPneumaticUplink(): boolean {
    if (this.pneumaticUplinkUnlocked || !this.spend(PNEUMATIC_UPLINK_COST)) return false;
    this.pneumaticUplinkUnlocked = true;
    this.depositHopper();
    this.emit('paTrigger', 'uplink');
    this.emit('stateChanged');
    return true;
  }

  public buyPortableChute(): boolean {
    if (this.portableChutesOwned >= 8) return false;
    const cost = getPortableChuteCost(this.portableChutesOwned);
    if (!this.spend(cost)) return false;
    this.portableChutesOwned++;
    this.emit('stateChanged');
    return true;
  }

  public placePortableChute(zoneId: number, x: number, z: number): boolean {
    if (this.getRemainingPortableChutes() <= 0) return false;
    if (!this.portableChutePositions[zoneId]) {
      this.portableChutePositions[zoneId] = [];
    }
    this.portableChutePositions[zoneId].push({ x, z, isPortable: true });
    this.emit('chutePlaced', { zoneId, x, z });
    this.emit('stateChanged');
    return true;
  }

  public buyCluckVac(): boolean {
    if (this.cluckVacCount >= 16) return false;
    const cost = getCluckVacCost(this.cluckVacCount);
    if (!this.spend(cost)) return false;
    this.cluckVacCount++;
    if (this.cluckVacCount === 1) {
      this.emit('paTrigger', 'bot');
    }
    this.emit('botPurchased', this.cluckVacCount);
    this.emit('stateChanged');
    return true;
  }

  public buyCluckVacSpeed(): boolean {
    if (this.cluckVacSpeedLevel >= 8) return false;
    const cost = getCluckVacSpeedCost(this.cluckVacSpeedLevel);
    if (!this.spend(cost)) return false;
    this.cluckVacSpeedLevel++;
    this.emit('stateChanged');
    return true;
  }

  public buySuctionVent(): boolean {
    if (this.suctionVentCount >= 10) return false;
    const cost = getSuctionVentCost(this.suctionVentCount);
    if (!this.spend(cost)) return false;
    this.suctionVentCount++;
    this.emit('ventPurchased', this.suctionVentCount);
    this.emit('stateChanged');
    return true;
  }

  public unlockZoneWithCash(zoneId: number): boolean {
    const def = ZONES[zoneId];
    const zp = this.zones[zoneId];
    if (!def || !zp || zp.unlocked) return false;
    if (!this.spend(def.unlockCost)) return false;
    zp.unlocked = true;
    this.emit('zoneUnlocked', zoneId);
    this.emit('paTrigger', `zone${zoneId + 1}`);
    this.emit('stateChanged');
    return true;
  }

  public switchZone(zoneId: number): boolean {
    const zp = this.zones[zoneId];
    if (!zp || !zp.unlocked || zoneId === this.currentZoneId) return false;
    this.currentZoneId = zoneId;
    this.emit('zoneChanged', zoneId);
    this.emit('stateChanged');
    return true;
  }

  // ---- Prestige / Silo Encore ----

  public getPendingGoldenPlumePoints(): number {
    const pct = this.getFacilityCleanPct();
    if (pct < 50) return 0;
    return Math.max(1, Math.floor((pct / 100) * 4) + this.encoreCount);
  }

  public buyPrestigePerk(key: keyof PrestigePerks): boolean {
    const def = PRESTIGE_PERKS.find((p) => p.key === key);
    if (!def) return false;
    const rank = this.prestigePerks[key];
    if (rank >= def.maxRank) return false;
    const cost = def.baseCostGP + rank;
    if (this.goldenPlumePoints < cost) return false;
    this.goldenPlumePoints -= cost;
    this.prestigePerks[key] = rank + 1;
    if (key === 'bionicBots' && this.cluckVacCount < this.prestigePerks.bionicBots) {
      this.cluckVacCount = this.prestigePerks.bionicBots;
      this.emit('botPurchased', this.cluckVacCount);
    }
    this.emit('stateChanged');
    return true;
  }

  public triggerSiloEncore(): number {
    const earnedGP = Math.max(2, this.getPendingGoldenPlumePoints());
    this.goldenPlumePoints += earnedGP;
    this.encoreCount++;
    this.victoryShown = false;
    this.filterClog = 0;

    // Keep permanent Prestige Perks & GP, reset run progress for a fresh turbo-charged shift!
    this.cash = 0;
    this.hopperFeathers = 0;
    this.hopperValue = 0;
    this.currentZoneId = 0;
    this.toolTier = 0;
    this.radiusLevel = 0;
    this.powerLevel = 0;
    this.hopperLevel = 0;
    this.speedLevel = 0;
    this.processingLevel = 0;
    this.filterLevel = 0;
    this.cornBaitOwned = 0;
    this.zamboniUnlocked = false;
    this.zamboniTurboLevel = 0;
    this.portableChutesOwned = 0;
    this.pneumaticUplinkUnlocked = false;
    this.cluckVacCount = this.prestigePerks.bionicBots;
    this.cluckVacSpeedLevel = 0;
    this.suctionVentCount = 0;

    this.initDefaultZones();
    this.emit('toolChanged', 0);
    this.emit('zoneChanged', 0);
    this.emit('stateChanged');
    return earnedGP;
  }

  // ---- Save / Load ----

  public toSavePayload(cellCountsByZone?: Record<number, number[]>): SavePayload {
    const zonesCopy: Record<number, ZoneProgress> = {};
    for (const [idStr, zp] of Object.entries(this.zones)) {
      const id = Number(idStr);
      zonesCopy[id] = {
        ...zp,
        cellCounts: cellCountsByZone?.[id] ?? zp.cellCounts,
      };
    }

    return {
      version: CURRENT_SAVE_VERSION,
      cash: this.cash,
      totalEarned: this.totalEarned,
      totalFeathersCleaned: this.totalFeathersCleaned,
      hopperFeathers: this.hopperFeathers,
      hopperValue: this.hopperValue,
      currentZoneId: this.currentZoneId,
      toolTier: this.toolTier,
      radiusLevel: this.radiusLevel,
      powerLevel: this.powerLevel,
      hopperLevel: this.hopperLevel,
      speedLevel: this.speedLevel,
      processingLevel: this.processingLevel,
      filterLevel: this.filterLevel,
      cornBaitOwned: this.cornBaitOwned,
      zamboniUnlocked: this.zamboniUnlocked,
      zamboniTurboLevel: this.zamboniTurboLevel,
      portableChutesOwned: this.portableChutesOwned,
      pneumaticUplinkUnlocked: this.pneumaticUplinkUnlocked,
      cluckVacCount: this.cluckVacCount,
      cluckVacSpeedLevel: this.cluckVacSpeedLevel,
      suctionVentCount: this.suctionVentCount,
      encoreCount: this.encoreCount,
      goldenPlumePoints: this.goldenPlumePoints,
      prestigePerks: { ...this.prestigePerks },
      sealedValvesByZone: this.sealedValvesByZone,
      zones: zonesCopy,
      portableChutePositions: this.portableChutePositions,
      muted: this.muted,
      victoryShown: this.victoryShown,
    };
  }

  public saveToStorage(cellCountsByZone?: Record<number, number[]>): void {
    try {
      const payload = this.toSavePayload(cellCountsByZone);
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }

  public loadFromStorage(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as Partial<SavePayload>;
      if (!data || (data.version !== 1 && data.version !== CURRENT_SAVE_VERSION)) return false;

      const isV1Migration = data.version === 1;

      this.cash = data.cash ?? 0;
      this.totalEarned = data.totalEarned ?? 0;
      this.totalFeathersCleaned = data.totalFeathersCleaned ?? 0;
      this.hopperFeathers = data.hopperFeathers ?? 0;
      this.hopperValue = data.hopperValue ?? 0;
      this.currentZoneId = Math.min(data.currentZoneId ?? 0, ZONES.length - 1);
      this.toolTier = Math.min(data.toolTier ?? 0, TOOL_TIERS.length - 1);
      this.radiusLevel = data.radiusLevel ?? 0;
      this.powerLevel = data.powerLevel ?? 0;
      this.hopperLevel = Math.min(data.hopperLevel ?? 0, HOPPER_CAPACITIES.length - 1);
      this.speedLevel = Math.min(data.speedLevel ?? 0, SPEED_MULTIPLIERS.length - 1);
      this.processingLevel = Math.min(data.processingLevel ?? 0, PROCESSING_TIERS.length - 1);
      this.filterLevel = data.filterLevel ?? 0;
      this.cornBaitOwned = data.cornBaitOwned ?? 0;
      this.zamboniUnlocked = data.zamboniUnlocked ?? false;
      this.zamboniTurboLevel = data.zamboniTurboLevel ?? 0;
      this.portableChutesOwned = data.portableChutesOwned ?? 0;
      this.pneumaticUplinkUnlocked = data.pneumaticUplinkUnlocked ?? false;
      this.cluckVacCount = data.cluckVacCount ?? 0;
      this.cluckVacSpeedLevel = data.cluckVacSpeedLevel ?? 0;
      this.suctionVentCount = data.suctionVentCount ?? 0;
      this.encoreCount = data.encoreCount ?? 0;
      this.goldenPlumePoints = data.goldenPlumePoints ?? (isV1Migration ? 2 : 0);
      this.prestigePerks = {
        nepotism: data.prestigePerks?.nepotism ?? 0,
        teflonNozzles: data.prestigePerks?.teflonNozzles ?? 0,
        bionicBots: data.prestigePerks?.bionicBots ?? 0,
        oshaBribery: data.prestigePerks?.oshaBribery ?? 0,
      };
      this.muted = data.muted ?? false;
      this.victoryShown = isV1Migration ? false : (data.victoryShown ?? false);

      if (data.zones && !isV1Migration) {
        for (const z of ZONES) {
          if (data.zones[z.id]) {
            this.zones[z.id] = { ...data.zones[z.id] };
          }
        }
      }
      if (data.sealedValvesByZone && !isV1Migration) {
        for (const z of ZONES) {
          this.sealedValvesByZone[z.id] = data.sealedValvesByZone[z.id] ?? [];
        }
      }
      if (data.portableChutePositions) {
        this.portableChutePositions = data.portableChutePositions;
      }
      return true;
    } catch {
      return false;
    }
  }

  public clearSave(): void {
    try {
      localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
