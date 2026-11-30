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

describe('GameState Economy & Progression', () => {
  it('converts raw feathers at $1 each on deposit and respects hopper capacity', () => {
    const state = new GameState();
    const cap = HOPPER_CAPACITIES[0]; // 50

    // Attempt to collect more than hopper capacity
    const accepted = state.collectFeathers(80, 80, 0, false, false);
    expect(accepted).toBe(cap);
    expect(state.hopperFeathers).toBe(cap);
    expect(state.cash).toBe(0);

    // Deposit at Intake Chute -> $50
    const payout = state.depositHopper();
    expect(payout).toBe(cap);
    expect(state.cash).toBe(cap);
    expect(state.hopperFeathers).toBe(0);
  });

  it('applies processing tier multipliers (Down Fluff, Luxury Pillows, etc.)', () => {
    const state = new GameState();
    state.cash = 10000;

    // Upgrade to Down Fluff ($2) then Luxury Pillows ($5)
    expect(state.buyProcessingUpgrade()).toBe(true);
    expect(state.getValuePerFeather()).toBe(PROCESSING_TIERS[1].valuePerFeather);
    expect(state.buyProcessingUpgrade()).toBe(true);
    expect(state.getValuePerFeather()).toBe(PROCESSING_TIERS[2].valuePerFeather);

    // Collect 10 golden plumes (3x raw variant value = 30) * $5 = $150
    state.collectFeathers(10, 30, 0, false, false);
    const payout = state.depositHopper();
    expect(payout).toBe(150);
  });

  it('auto-cashes collected feathers once Pneumatic Uplink is unlocked', () => {
    const state = new GameState();
    state.cash = PNEUMATIC_UPLINK_COST + 100;
    state.collectFeathers(20, 20, 0, false, false);
    expect(state.hopperFeathers).toBe(20);

    expect(state.buyPneumaticUplink()).toBe(true);
    // Existing hopper flushed immediately
    expect(state.hopperFeathers).toBe(0);

    const cashBefore = state.cash;
    state.collectFeathers(120, 120, 0, false, false);
    expect(state.hopperFeathers).toBe(0);
    expect(state.cash).toBe(cashBefore + 120);
  });

  it('unlocks tools, Zamboni, and counts down OSHA violations as zones are cleaned', () => {
    const state = new GameState();
    expect(state.getOshaViolations()).toBe(BASE_OSHA_VIOLATIONS);

    state.cash = 5000;
    expect(state.buyNextTool()).toBe(true);
    expect(state.toolTier).toBe(1);
    expect(state.getCurrentTool().id).toBe(TOOL_TIERS[1].id);

    expect(state.buyZamboni()).toBe(true);
    expect(state.zamboniUnlocked).toBe(true);
    expect(state.getSweepRadius(true)).toBeGreaterThan(state.getSweepRadius(false));

    // Clean Zone 1 to 80% -> should auto-unlock Zone 2
    const z0Total = ZONES[0].targetFeathers;
    state.collectFeathers(Math.ceil(z0Total * 0.8), Math.ceil(z0Total * 0.8), 0, false, true);
    expect(state.zones[1].unlocked).toBe(true);
    expect(state.getOshaViolations()).toBeLessThan(BASE_OSHA_VIOLATIONS);
    expect(ZAMBONI_UNLOCK_COST).toBeGreaterThan(0);
  });
});
