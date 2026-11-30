import type { OshaAuditSnapshot } from '../types/game';

export interface OshaCallbacks {
  onStart: (snapshot: OshaAuditSnapshot) => void;
  onPass: (rewardCash: number) => void;
  onFail: () => void;
}

export class OshaAuditSystem {
  private cooldown = 115; // first audit after ~2 mins of play
  private active = false;
  private label = '';
  private targetFeathers = 0;
  private collectedFeathers = 0;
  private timeRemaining = 0;
  private duration = 45;
  private rewardCash = 0;

  public getSnapshot(): OshaAuditSnapshot {
    return {
      active: this.active,
      label: this.label,
      targetFeathers: this.targetFeathers,
      collectedFeathers: this.collectedFeathers,
      timeRemaining: this.timeRemaining,
      duration: this.duration,
      rewardCash: this.rewardCash,
    };
  }

  public recordFeathersCollected(count: number, callbacks: OshaCallbacks): void {
    if (!this.active || count <= 0) return;
    this.collectedFeathers += count;
    if (this.collectedFeathers >= this.targetFeathers) {
      const reward = this.rewardCash;
      this.active = false;
      this.cooldown = 140;
      callbacks.onPass(reward);
    }
  }

  public update(
    dt: number,
    isPlaying: boolean,
    totalCleaned: number,
    currentSweepRate: number,
    currentZoneId: number,
    callbacks: OshaCallbacks
  ): void {
    if (!isPlaying || totalCleaned < 120) return;

    if (!this.active) {
      this.cooldown -= dt;
      if (this.cooldown <= 0) {
        this.startAudit(currentSweepRate, currentZoneId, callbacks);
      }
      return;
    }

    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.active = false;
      this.cooldown = 145;
      callbacks.onFail();
    }
  }

  private startAudit(currentSweepRate: number, zoneId: number, callbacks: OshaCallbacks): void {
    this.active = true;
    this.duration = 45;
    this.timeRemaining = this.duration;
    this.collectedFeathers = 0;

    // Scale target smoothly to player's current sweep rate (~14 seconds of active sweeping)
    this.targetFeathers = Math.max(85, Math.round(currentSweepRate * 14));
    this.rewardCash = Math.max(150, Math.round(280 * Math.pow(2.5, zoneId)));
    this.label = `OSHA SPOT-INSPECTION: Clean ${this.targetFeathers.toLocaleString()} feathers!`;

    callbacks.onStart(this.getSnapshot());
  }
}
