import { describe, expect, it } from 'vitest';
import {
  BASE_OSHA_VIOLATIONS,
  HOPPER_CAPACITIES,
  PNEUMATIC_UPLINK_COST,
  PROCESSING_TIERS,
  TOOL_TIERS,
  ZAMBONI_UNLOCK_COST,
  ZONES,
} from '../data/config';
import { GameState } from '../state/GameState';

describe('GameState Economy, Hazards & Prestige (v2.0)', () => {
  it('converts raw feathers at $1 each on deposit and respects hopper capacity', () => {
    const state = new GameState();
    const cap = HOPPER_CAPACITIES[0];

    const accepted = state.collectFeathers(80, 80, 0, false, false);
    expect(accepted).toBe(cap);
    expect(state.hopperFeathers).toBe(cap);
    expect(state.cash).toBe(0);

    const payout = state.depositHopper();
    expect(payout).toBe(cap);
    expect(state.cash).toBe(cap);
    expect(state.hopperFeathers).toBe(0);
  });

  it('applies processing tier multipliers and OSHA 2x surge', () => {
    const state = new GameState();
    state.cash = 10000;

    expect(state.buyProcessingUpgrade()).toBe(true);
    expect(state.getValuePerFeather()).toBe(PROCESSING_TIERS[1].valuePerFeather);
    expect(state.buyProcessingUpgrade()).toBe(true);
    expect(state.getValuePerFeather()).toBe(PROCESSING_TIERS[2].valuePerFeather);

    // Apply OSHA reward -> activates 2x value surge ($5 * 2 = $10/feather)
    state.applyOshaReward(500);
    expect(state.valueSurgeTimer).toBe(20);
    expect(state.getValuePerFeather()).toBe(10);

    // Collect 10 golden plumes (4x raw variant value = 40) * $10 = $400
    state.collectFeathers(10, 40, 0, false, false);
    const payout = state.depositHopper();
    expect(payout).toBe(400);
  });

  it('builds filter clog faster on grease and vents cleanly back to 0%', () => {
    const state = new GameState();
    expect(state.getFilterEfficiency()).toBe(1);

    state.addFilterClog(200, true);
    expect(state.filterClog).toBeGreaterThan(20);

    state.filterClog = 100;
    expect(state.getFilterEfficiency()).toBe(0);

    expect(state.ventFilter()).toBe(true);
    expect(state.filterClog).toBe(0);
    expect(state.getFilterEfficiency()).toBe(1);
  });

  it('auto-cashes collected feathers once Pneumatic Uplink is unlocked', () => {
    const state = new GameState();
    state.cash = PNEUMATIC_UPLINK_COST + 100;
    state.collectFeathers(20, 20, 0, false, false);

    expect(state.buyPneumaticUplink()).toBe(true);
    expect(state.hopperFeathers).toBe(0);

    const cashBefore = state.cash;
    state.collectFeathers(120, 120, 0, false, false);
    expect(state.hopperFeathers).toBe(0);
    expect(state.cash).toBe(cashBefore + 120);
  });

  it('requires both 85% clean AND sealed valves to auto-unlock Zone 2, and supports Prestige Perks', () => {
    const state = new GameState();
    expect(state.getOshaViolations()).toBe(BASE_OSHA_VIOLATIONS);

    state.cash = 10000;
    expect(state.buyNextTool()).toBe(true);
    expect(state.getCurrentTool().id).toBe(TOOL_TIERS[1].id);
    expect(state.buyZamboni()).toBe(true);
    expect(ZAMBONI_UNLOCK_COST).toBe(7500);

    // Clean 90% of Zone 1 without sealing valve -> Zone 2 stays locked
    const z0Total = ZONES[0].targetFeathers;
    state.collectFeathers(Math.ceil(z0Total * 0.9), Math.ceil(z0Total * 0.9), 0, false, true);
    expect(state.zones[1].unlocked).toBe(false);

    // Seal Zone 1 valve -> Zone 2 unlocks automatically!
    const bonus = state.sealValve(0, 0);
    expect(bonus).toBeGreaterThan(0);
    expect(state.zones[1].unlocked).toBe(true);

    // Trigger Silo Encore & buy Executive Nepotism prestige perk
    const gp = state.triggerSiloEncore();
    expect(gp).toBeGreaterThanOrEqual(2);
    expect(state.buyPrestigePerk('nepotism')).toBe(true);
    expect(state.prestigePerks.nepotism).toBe(1);
    expect(state.getValuePerFeather()).toBeGreaterThan(1.5);
  });
});
