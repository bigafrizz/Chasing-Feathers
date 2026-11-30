import {
  AMBIENT_ANNOUNCEMENTS,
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
  PRESTIGE_PERKS,
  PROCESSING_TIERS,
  SPEED_COSTS,
  SPEED_MULTIPLIERS,
  TOOL_TIERS,
  TRIGGERED_ANNOUNCEMENTS,
  ZAMBONI_TURBO_COSTS,
  ZAMBONI_UNLOCK_COST,
  ZONES,
} from '../data/config';
import type { AudioEngine } from '../engine/AudioEngine';
import type { GameEngine } from '../engine/GameEngine';
import type { GameState } from '../state/GameState';
import type { OshaAuditSnapshot } from '../types/game';

type ShopTab = 'tools' | 'gear' | 'processing' | 'automation' | 'zones' | 'prestige';

function fmt(n: number): string {
  return Math.floor(n).toLocaleString('en-US');
}

export class HudController {
  private state: GameState;
  private engine: GameEngine;
  private audio: AudioEngine;

  private activeTab: ShopTab = 'tools';
  private shopOpen = false;
  private paHideTimeout: number | null = null;
  private ambientIndex = 0;

  // DOM refs
  private crosshair = document.getElementById('crosshair')!;
  private hudTopLeft = document.getElementById('hud-top-left')!;
  private hudTopRight = document.getElementById('hud-top-right')!;
  private hudBottomLeft = document.getElementById('hud-bottom-left')!;
  private hudBottomRight = document.getElementById('hud-bottom-right')!;
  private paBanner = document.getElementById('pa-banner')!;
  private paText = document.getElementById('pa-text')!;
  private interactPrompt = document.getElementById('interact-prompt')!;
  private cashPopups = document.getElementById('cash-popups')!;

  private oshaAuditBanner = document.getElementById('osha-audit-banner')!;
  private oshaAuditLabel = document.getElementById('osha-audit-label')!;
  private oshaAuditTimer = document.getElementById('osha-audit-timer')!;
  private oshaAuditBar = document.getElementById('osha-audit-bar')!;
  private oshaAuditProgress = document.getElementById('osha-audit-progress')!;

  private oshaBadge = document.getElementById('osha-badge')!;
  private valveBadge = document.getElementById('valve-badge')!;
  private zoneName = document.getElementById('zone-name')!;
  private zonePct = document.getElementById('zone-pct')!;
  private zoneBar = document.getElementById('zone-bar')!;
  private facilityPct = document.getElementById('facility-pct')!;
  private facilityBar = document.getElementById('facility-bar')!;

  private cashDisplay = document.getElementById('cash-display')!;
  private rateDisplay = document.getElementById('rate-display')!;
  private processorBadge = document.getElementById('processor-badge')!;
  private surgeBadge = document.getElementById('surge-badge')!;
  private activeToolBadge = document.getElementById('active-tool-badge')!;

  private hopperLabel = document.getElementById('hopper-label')!;
  private hopperCount = document.getElementById('hopper-count')!;
  private hopperBar = document.getElementById('hopper-bar')!;
  private hopperFullAlert = document.getElementById('hopper-full-alert')!;
  private uplinkBadge = document.getElementById('uplink-badge')!;

  private filterPct = document.getElementById('filter-pct')!;
  private filterBar = document.getElementById('filter-bar')!;
  private filterJamAlert = document.getElementById('filter-jam-alert')!;

  private hkZamboni = document.getElementById('hk-zamboni')!;
  private hkChute = document.getElementById('hk-chute')!;
  private zoneTabs = document.getElementById('zone-tabs')!;

  private shopModal = document.getElementById('shop-modal')!;
  private shopCashVal = document.getElementById('shop-cash-val')!;
  private shopContent = document.getElementById('shop-content')!;
  private shopCloseBtn = document.getElementById('shop-close-btn')!;

  private startOverlay = document.getElementById('start-overlay')!;
  private playBtn = document.getElementById('play-btn')!;
  private resetSaveBtn = document.getElementById('reset-save-btn')!;
  private saveStatus = document.getElementById('save-status')!;

  private victoryModal = document.getElementById('victory-modal')!;
  private victoryStats = document.getElementById('victory-stats')!;
  private continueBtn = document.getElementById('continue-btn')!;
  private encoreBtn = document.getElementById('encore-btn')!;

  constructor(state: GameState, engine: GameEngine, audio: AudioEngine, hasLoadedSave: boolean) {
    this.state = state;
    this.engine = engine;
    this.audio = audio;

    if (hasLoadedSave) {
      this.resetSaveBtn.classList.remove('hidden');
      this.saveStatus.textContent = `Saved shift loaded · $${fmt(state.cash)} cash · ${state.getFacilityCleanPct().toFixed(1)}% facility clean · ${state.goldenPlumePoints} GP`;
      this.playBtn.textContent = 'RESUME SHIFT';
    }

    this.bindUIEvents();
    this.bindStateEvents();
    this.refreshHud();

    window.setInterval(() => {
      if (this.engine.player.isLocked && !this.shopOpen) {
        const msg = AMBIENT_ANNOUNCEMENTS[this.ambientIndex % AMBIENT_ANNOUNCEMENTS.length];
        this.ambientIndex++;
        this.showPA(msg.text);
      }
    }, 48000);
  }

  private bindUIEvents(): void {
    this.playBtn.addEventListener('click', () => {
      this.startOverlay.classList.add('hidden');
      this.showHud(true);
      this.engine.player.requestLock();
      if (this.state.totalFeathersCleaned === 0) {
        this.showPA(TRIGGERED_ANNOUNCEMENTS.start);
      }
    });

    this.resetSaveBtn.addEventListener('click', () => {
      this.state.clearSave();
      window.location.reload();
    });

    this.shopCloseBtn.addEventListener('click', () => {
      this.setShopOpen(false);
    });

    document.querySelectorAll<HTMLButtonElement>('.shop-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = (btn.dataset.tab as ShopTab) ?? 'tools';
        document.querySelectorAll('.shop-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderShop();
      });
    });

    this.continueBtn.addEventListener('click', () => {
      this.victoryModal.classList.add('hidden');
      this.engine.player.requestLock();
    });

    this.encoreBtn.addEventListener('click', () => {
      this.victoryModal.classList.add('hidden');
      const earnedGP = this.state.triggerSiloEncore();
      this.engine.resetAllGrids();
      this.showPA(
        `SILO ENCORE #${this.state.encoreCount}! Earned +${earnedGP} Golden Plume Points — spend them in the [TAB] Prestige tab!`
      );
      this.engine.player.requestLock();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'KeyB') {
        if (!this.startOverlay.classList.contains('hidden')) return;
        e.preventDefault();
        this.setShopOpen(!this.shopOpen);
        return;
      }

      if (!this.engine.player.isLocked) return;

      if (e.code === 'KeyF') {
        this.engine.triggerContextAction();
        this.refreshHud();
      } else if (e.code === 'KeyE') {
        if (this.state.zamboniUnlocked) {
          const mounted = this.engine.toggleZamboni();
          this.showPA(
            mounted
              ? 'Feather-Zamboni engaged! Smashes Cryo-Frost & shrugs off HVAC gusts!'
              : 'Dismounted Feather-Zamboni. Back on foot!'
          );
          this.refreshHud();
        }
      } else if (e.code === 'KeyQ') {
        if (this.state.getRemainingPortableChutes() > 0) {
          this.engine.placePortableChuteAtPlayer();
          this.showPA('Portable Mini-Chute deployed! Walk near it anytime to cash out.');
        } else {
          this.showPA('No Portable Mini-Chutes in stock. Buy one in the [TAB] Gear & Zamboni tab!');
        }
      } else if (e.code === 'KeyR') {
        const on = this.engine.toggleRadar();
        this.showPA(on ? 'Plume-Finder Radar ON — glowing golden beams mark stray feathers!' : 'Plume-Finder Radar OFF.');
      } else if (e.code === 'KeyM') {
        this.state.muted = !this.state.muted;
        this.audio.setMuted(this.state.muted);
        this.showPA(this.state.muted ? 'Audio muted.' : 'Audio unmuted.');
      } else if (e.code >= 'Digit1' && e.code <= 'Digit6') {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        this.state.switchZone(idx);
      }
    });
  }

  private bindStateEvents(): void {
    this.state.on('stateChanged', () => {
      this.refreshHud();
      if (this.shopOpen) this.renderShop();
    });

    this.state.on('cashEarned', (amount) => {
      if (typeof amount === 'number' && amount > 0) {
        this.spawnCashPopup(amount);
      }
    });

    this.state.on('paTrigger', (key) => {
      if (typeof key === 'string' && TRIGGERED_ANNOUNCEMENTS[key]) {
        this.showPA(TRIGGERED_ANNOUNCEMENTS[key]);
      }
    });

    this.state.on('victory', () => {
      this.engine.player.releaseLock();
      this.victoryStats.textContent = `Feathers Recovered: ${fmt(this.state.totalFeathersCleaned)} · Total Cash: $${fmt(this.state.totalEarned)} · Pending Prestige: +${this.state.getPendingGoldenPlumePoints()} GP`;
      this.victoryModal.classList.remove('hidden');
    });
  }

  public onPointerLockChange(locked: boolean): void {
    this.crosshair.classList.toggle('hidden', !locked);
    if (!locked && !this.shopOpen && this.victoryModal.classList.contains('hidden')) {
      this.startOverlay.classList.remove('hidden');
      this.playBtn.textContent = 'RESUME SHIFT';
      this.resetSaveBtn.classList.remove('hidden');
      this.saveStatus.textContent = `Auto-saved · $${fmt(this.state.cash)} cash · ${this.state.getFacilityCleanPct().toFixed(1)}% facility clean · ${this.state.goldenPlumePoints} GP`;
    }
  }

  public setShopOpen(open: boolean): void {
    this.shopOpen = open;
    this.shopModal.classList.toggle('hidden', !open);
    if (open) {
      this.engine.player.releaseLock();
      this.renderShop();
    } else {
      this.startOverlay.classList.add('hidden');
      this.engine.player.requestLock();
    }
  }

  public setInteractPrompt(text: string | null): void {
    if (!text || !this.engine.player.isLocked) {
      this.interactPrompt.classList.add('hidden');
      return;
    }
    this.interactPrompt.textContent = text;
    this.interactPrompt.classList.remove('hidden');
  }

  public updateOshaAuditBanner(snap: OshaAuditSnapshot): void {
    if (!snap.active) {
      this.oshaAuditBanner.classList.add('hidden');
      return;
    }
    this.oshaAuditBanner.classList.remove('hidden');
    this.oshaAuditLabel.textContent = `🚨 ${snap.label}`;
    this.oshaAuditTimer.textContent = `${Math.ceil(snap.timeRemaining)}s`;
    const pct = Math.min(100, (snap.collectedFeathers / Math.max(1, snap.targetFeathers)) * 100);
    this.oshaAuditBar.style.width = `${pct}%`;
    this.oshaAuditProgress.textContent = `${fmt(snap.collectedFeathers)} / ${fmt(snap.targetFeathers)} feathers · Bonus: +$${fmt(snap.rewardCash)}`;
  }

  public showHud(visible: boolean): void {
    const panels = [this.hudTopLeft, this.hudTopRight, this.hudBottomLeft, this.hudBottomRight];
    panels.forEach((p) => p.classList.toggle('hidden', !visible));
  }

  public showPA(message: string): void {
    this.paText.textContent = message;
    this.paBanner.classList.remove('hidden');
    this.audio.playPAChime();

    if (this.paHideTimeout !== null) {
      window.clearTimeout(this.paHideTimeout);
    }
    this.paHideTimeout = window.setTimeout(() => {
      this.paBanner.classList.add('hidden');
    }, 7500);
  }

  private spawnCashPopup(amount: number): void {
    const el = document.createElement('div');
    el.className = 'cash-pop';
    el.textContent = `+$${fmt(amount)}`;
    this.cashPopups.appendChild(el);
    window.setTimeout(() => el.remove(), 1100);
  }

  public refreshHud(): void {
    const zDef = this.state.getCurrentZoneDef();
    const zPct = this.state.getZoneCleanPct(zDef.id);
    const fPct = this.state.getFacilityCleanPct();
    const osha = this.state.getOshaViolations();

    this.zoneName.textContent = zDef.name;
    this.zonePct.textContent = `${zPct.toFixed(1)}%`;
    this.zoneBar.style.width = `${zPct}%`;

    const sealed = this.state.getSealedValveCount(zDef.id);
    this.valveBadge.textContent = `Valves: ${sealed}/${zDef.valveCount}`;
    this.valveBadge.classList.toggle('sealed', sealed >= zDef.valveCount);

    this.facilityPct.textContent = `${fPct.toFixed(1)}%`;
    this.facilityBar.style.width = `${fPct}%`;

    this.oshaBadge.textContent = `OSHA VIOLATIONS: ${osha}`;
    this.oshaBadge.classList.toggle('clean', osha === 0);

    this.cashDisplay.textContent = fmt(this.state.cash);
    this.shopCashVal.textContent = fmt(this.state.cash);
    this.rateDisplay.textContent = `+$${fmt(this.state.getCashPerSecond())}/s`;

    const proc = this.state.getProcessingTier();
    this.processorBadge.textContent = `$${this.state.getValuePerFeather()}/feather · ${proc.shortName}`;

    if (this.state.valueSurgeTimer > 0) {
      this.surgeBadge.classList.remove('hidden');
      this.surgeBadge.textContent = `⚡ 2x OSHA SURGE (${Math.ceil(this.state.valueSurgeTimer)}s)`;
    } else {
      this.surgeBadge.classList.add('hidden');
    }

    this.activeToolBadge.textContent = this.engine.player.inZamboni
      ? '🚜 Riding: Feather-Zamboni Z-9000'
      : `Tool: ${this.state.getCurrentTool().name}`;

    // Hopper gauge
    const cap = this.state.getHopperCapacity(this.engine.player.inZamboni);
    const fillPct = Math.min(100, (this.state.hopperFeathers / Math.max(1, cap)) * 100);
    this.hopperLabel.textContent = this.engine.player.inZamboni ? 'ZAMBONI HOPPER' : 'FEATHER HOPPER';
    this.hopperCount.textContent = this.state.pneumaticUplinkUnlocked
      ? 'AUTO-STREAMING'
      : `${fmt(this.state.hopperFeathers)} / ${fmt(cap)}`;
    this.hopperBar.style.width = this.state.pneumaticUplinkUnlocked ? '100%' : `${fillPct}%`;

    const isFull = !this.state.pneumaticUplinkUnlocked && this.state.hopperFeathers >= cap;
    this.hopperBar.classList.toggle('full', isFull);
    this.hopperFullAlert.classList.toggle('hidden', !isFull);
    this.uplinkBadge.classList.toggle('hidden', !this.state.pneumaticUplinkUnlocked);

    // Filter clog gauge
    const clog = Math.round(this.state.filterClog);
    this.filterPct.textContent = this.state.filterLevel >= 5 ? 'AUTO-VENT' : `${clog}%`;
    this.filterBar.style.width = `${clog}%`;
    this.filterJamAlert.classList.toggle('hidden', clog < 100);

    // Hotkey badges
    this.hkZamboni.style.opacity = this.state.zamboniUnlocked ? '1' : '0.4';
    const remChutes = this.state.getRemainingPortableChutes();
    this.hkChute.innerHTML = `<kbd>Q</kbd> Chute (${remChutes})`;
    this.hkChute.style.opacity = remChutes > 0 ? '1' : '0.4';

    // Quick 6-Zone Switcher Pills
    this.zoneTabs.innerHTML = '';
    for (const z of ZONES) {
      const zp = this.state.zones[z.id];
      const pill = document.createElement('button');
      pill.className = `zone-pill ${z.id === this.state.currentZoneId ? 'active' : ''} ${zp?.unlocked ? '' : 'locked'}`;
      pill.textContent = zp?.unlocked ? `${z.id + 1}: ${this.state.getZoneCleanPct(z.id).toFixed(0)}%` : `🔒 Z${z.id + 1}`;
      pill.title = z.name;
      pill.addEventListener('click', () => {
        if (zp?.unlocked) this.state.switchZone(z.id);
      });
      this.zoneTabs.appendChild(pill);
    }
  }

  private renderShop(): void {
    this.shopCashVal.textContent = fmt(this.state.cash);
    this.shopContent.innerHTML = '';

    const addCard = (opts: {
      name: string;
      badge: string;
      desc: string;
      stats: string;
      cost?: number;
      costLabel?: string;
      canAffordOverride?: boolean;
      maxed?: boolean;
      btnLabel?: string;
      onBuy?: () => boolean;
    }) => {
      const card = document.createElement('div');
      card.className = `upgrade-card ${opts.maxed ? 'maxed' : ''}`;

      const canAfford =
        opts.canAffordOverride !== undefined
          ? opts.canAffordOverride
          : opts.cost !== undefined && this.state.cash >= opts.cost;
      const btnText = opts.maxed
        ? 'MAXED / OWNED'
        : opts.btnLabel ?? (opts.costLabel ? `Purchase · ${opts.costLabel}` : `Purchase · $${fmt(opts.cost ?? 0)}`);

      card.innerHTML = `
        <div>
          <div class="upgrade-top">
            <div class="upgrade-name">${opts.name}</div>
            <div class="upgrade-lvl">${opts.badge}</div>
          </div>
          <div class="upgrade-desc">${opts.desc}</div>
          <div class="upgrade-stats">${opts.stats}</div>
        </div>
        <button class="upgrade-buy-btn" ${opts.maxed || (!canAfford && (opts.cost !== undefined || opts.canAffordOverride !== undefined)) ? 'disabled' : ''}>
          ${btnText}
        </button>
      `;

      const btn = card.querySelector('button')!;
      if (!opts.maxed && opts.onBuy) {
        btn.addEventListener('click', () => {
          if (opts.onBuy!()) {
            this.audio.playUpgradeBuy();
            this.renderShop();
          }
        });
      }
      this.shopContent.appendChild(card);
    };

    if (this.activeTab === 'tools') {
      const currTool = this.state.getCurrentTool();
      const nextTool = TOOL_TIERS[this.state.toolTier + 1];

      addCard({
        name: nextTool ? `Upgrade to ${nextTool.name}` : currTool.name,
        badge: `Tier ${this.state.toolTier + 1} / ${TOOL_TIERS.length}`,
        desc: nextTool ? nextTool.flavor : 'Quantum Singularity Plucker unlocked — max power!',
        stats: nextTool
          ? `Power: ${currTool.minPower} → ${nextTool.minPower} · Rate: ${currTool.baseRate}/s → ${nextTool.baseRate}/s`
          : `Current Radius: ${this.state.getSweepRadius().toFixed(1)}m · Rate: ${Math.round(this.state.getSweepRate())}/s`,
        cost: nextTool?.cost,
        maxed: !nextTool,
        onBuy: () => this.state.buyNextTool(),
      });

      const rCost = getRadiusUpgradeCost(this.state.radiusLevel);
      addCard({
        name: 'Wide-Swath Nozzle Extender',
        badge: `Lv ${this.state.radiusLevel} / 10`,
        desc: 'Duct-tapes extra wings onto your tool for +20% wider floor coverage per level.',
        stats: `Current Sweep Radius: ${this.state.getSweepRadius().toFixed(2)}m`,
        cost: rCost,
        maxed: this.state.radiusLevel >= 10,
        onBuy: () => this.state.buyRadiusUpgrade(),
      });

      const pCost = getPowerUpgradeCost(this.state.powerLevel);
      addCard({
        name: 'Overclocked Suction Motor',
        badge: `Lv ${this.state.powerLevel} / 10`,
        desc: 'Bypasses the factory fuse box to vacuum dense piles 34% faster per level.',
        stats: `Current Sweep Speed: ${Math.round(this.state.getSweepRate())} feathers/sec`,
        cost: pCost,
        maxed: this.state.powerLevel >= 10,
        onBuy: () => this.state.buyPowerUpgrade(),
      });

      const nextFilterCost = FILTER_COSTS[this.state.filterLevel + 1];
      addCard({
        name: '💨 Self-Cleaning Cyclone Filter',
        badge: `Lv ${this.state.filterLevel} / ${FILTER_COSTS.length - 1}`,
        desc: 'Reduces filter clog from Grease & heavy sweeping. Lv 5 automatically vents clogs!',
        stats: this.state.filterLevel >= 5 ? 'Auto-Venting Active (0% clog!)' : `Clog Reduction: -${this.state.filterLevel * 16}%`,
        cost: nextFilterCost,
        maxed: nextFilterCost === undefined,
        onBuy: () => this.state.buyFilterUpgrade(),
      });
    } else if (this.activeTab === 'gear') {
      const nextHopper = HOPPER_COSTS[this.state.hopperLevel + 1];
      addCard({
        name: 'Feather Hopper Backpack',
        badge: `Lv ${this.state.hopperLevel + 1} / ${HOPPER_CAPACITIES.length}`,
        desc: 'Carry way more feathers before trekking back to the green Intake Chute.',
        stats: nextHopper
          ? `Capacity: ${fmt(HOPPER_CAPACITIES[this.state.hopperLevel])} → ${fmt(HOPPER_CAPACITIES[this.state.hopperLevel + 1])}`
          : `Max Capacity: ${fmt(HOPPER_CAPACITIES[this.state.hopperLevel])} feathers`,
        cost: nextHopper,
        maxed: nextHopper === undefined,
        onBuy: () => this.state.buyHopperUpgrade(),
      });

      const nextSpeed = SPEED_COSTS[this.state.speedLevel + 1];
      addCard({
        name: 'Non-Slip Poultry Boots',
        badge: `Lv ${this.state.speedLevel + 1} / ${SPEED_MULTIPLIERS.length}`,
        desc: 'Extra grip on grease-slick epoxy concrete. Sprint faster across huge halls.',
        stats: `Move Speed Multiplier: ${(SPEED_MULTIPLIERS[this.state.speedLevel] * 100).toFixed(0)}%`,
        cost: nextSpeed,
        maxed: nextSpeed === undefined,
        onBuy: () => this.state.buySpeedUpgrade(),
      });

      addCard({
        name: '🚜 Cluck-Master Z-9000 Feather-Zamboni',
        badge: this.state.zamboniUnlocked ? 'OWNED [E]' : 'VEHICLE',
        desc: 'Rideable industrial sweeper! Smashes Cryo-Frost, ignores HVAC gusts, and carries 3x hopper.',
        stats: this.state.zamboniUnlocked ? 'Press [E] anytime to mount/dismount!' : 'Unlocks rideable factory vehicle',
        cost: ZAMBONI_UNLOCK_COST,
        maxed: this.state.zamboniUnlocked,
        onBuy: () => this.state.buyZamboni(),
      });

      if (this.state.zamboniUnlocked) {
        const tCost = ZAMBONI_TURBO_COSTS[this.state.zamboniTurboLevel];
        addCard({
          name: 'Zamboni Twin-Turbo Bristles',
          badge: `Lv ${this.state.zamboniTurboLevel} / ${ZAMBONI_TURBO_COSTS.length}`,
          desc: 'Supercharges Zamboni speed, sweep width, and suction rate for massive warehouses.',
          stats: `Zamboni Sweep Radius: ${this.state.getSweepRadius(true).toFixed(1)}m`,
          cost: tCost,
          maxed: tCost === undefined,
          onBuy: () => this.state.buyZamboniTurbo(),
        });
      }

      addCard({
        name: 'Portable Mini-Chute [Q]',
        badge: `Owned: ${this.state.portableChutesOwned} / 8`,
        desc: 'Press [Q] to drop an extra green Intake Chute right next to your work area!',
        stats: `Unplaced Chutes Ready: ${this.state.getRemainingPortableChutes()}`,
        cost: getPortableChuteCost(this.state.portableChutesOwned),
        maxed: this.state.portableChutesOwned >= 8,
        onBuy: () => this.state.buyPortableChute(),
      });

      addCard({
        name: '⚡ Pneumatic Uplink (Auto-Casher)',
        badge: this.state.pneumaticUplinkUnlocked ? 'ACTIVE' : 'ENDGAME',
        desc: 'Overhead vacuum tether streams collected feathers directly to the baler for instant cash!',
        stats: 'Eliminates hopper trips permanently',
        cost: PNEUMATIC_UPLINK_COST,
        maxed: this.state.pneumaticUplinkUnlocked,
        onBuy: () => this.state.buyPneumaticUplink(),
      });
    } else if (this.activeTab === 'processing') {
      const curr = this.state.getProcessingTier();
      const next = PROCESSING_TIERS[this.state.processingLevel + 1];

      addCard({
        name: next ? `Upgrade Baling Press → ${next.name}` : curr.name,
        badge: `$${this.state.getValuePerFeather()}/feather`,
        desc: next ? next.flavor : 'Maximum value-added Mythic Golden Comforters unlocked!',
        stats: next
          ? `Base Payout: $${curr.valuePerFeather} → $${next.valuePerFeather} per feather`
          : `All feathers convert at $${this.state.getValuePerFeather()} each (before variant bonuses)`,
        cost: next?.cost,
        maxed: !next,
        onBuy: () => this.state.buyProcessingUpgrade(),
      });

      for (const tier of PROCESSING_TIERS) {
        const unlocked = tier.level <= this.state.processingLevel;
        addCard({
          name: `${unlocked ? '✅' : '🔒'} ${tier.name}`,
          badge: `$${tier.valuePerFeather}/feather`,
          desc: tier.flavor,
          stats: unlocked ? 'Unlocked & active in Baling Press pipeline' : `Requires Processing Tier ${tier.level}`,
          maxed: true,
        });
      }
    } else if (this.activeTab === 'automation') {
      addCard({
        name: '🤖 Cluck-Vac Roomba Bot',
        badge: `${this.state.cluckVacCount} / 16 Active`,
        desc: 'Autonomous googly-eyed sweeper that hunts the nearest dirty tile and auto-cashes at chutes.',
        stats: `Bot Speed Lv ${this.state.cluckVacSpeedLevel + 1} · Works in your current zone`,
        cost: getCluckVacCost(this.state.cluckVacCount),
        maxed: this.state.cluckVacCount >= 16,
        onBuy: () => this.state.buyCluckVac(),
      });

      addCard({
        name: 'Cluck-Vac Overdrive Firmware',
        badge: `Lv ${this.state.cluckVacSpeedLevel} / 8`,
        desc: 'Increases Cluck-Vac movement speed, sweeping power, and onboard feather bin.',
        stats: `Speed: ${(3.8 + (this.state.cluckVacSpeedLevel + this.state.prestigePerks.bionicBots) * 1.15).toFixed(1)} m/s`,
        cost: getCluckVacSpeedCost(this.state.cluckVacSpeedLevel),
        maxed: this.state.cluckVacSpeedLevel >= 8,
        onBuy: () => this.state.buyCluckVacSpeed(),
      });

      addCard({
        name: '🌀 Industrial Floor Suction Vent',
        badge: `${this.state.suctionVentCount} / 10 Deployed`,
        desc: 'Stationary turbine vent that passively vacuums nearby feathers and beams cash straight to you.',
        stats: '5.5m suction radius · Instant auto-cash',
        cost: getSuctionVentCost(this.state.suctionVentCount),
        maxed: this.state.suctionVentCount >= 10,
        onBuy: () => this.state.buySuctionVent(),
      });

      addCard({
        name: '🌽 Corn-Bait Chicken Trap',
        badge: `${this.state.cornBaitOwned} / 5 Placed`,
        desc: 'Automatically lures and corrals Rogue Escape Chickens for instant HR Poultry Bounties!',
        stats: 'Deploys automatically across Zones 2–6',
        cost: getCornBaitCost(this.state.cornBaitOwned),
        maxed: this.state.cornBaitOwned >= 5,
        onBuy: () => this.state.buyCornBait(),
      });
    } else if (this.activeTab === 'zones') {
      for (const z of ZONES) {
        const zp = this.state.zones[z.id];
        const cleanPct = this.state.getZoneCleanPct(z.id);
        const isCurrent = this.state.currentZoneId === z.id;
        const sealed = this.state.getSealedValveCount(z.id);

        if (zp.unlocked) {
          addCard({
            name: z.name,
            badge: `${cleanPct.toFixed(1)}% · Valves ${sealed}/${z.valveCount}`,
            desc: z.description,
            stats: `Feathers: ${fmt(zp.cleanedFeathers)} / ${fmt(zp.totalFeathers)}`,
            maxed: isCurrent,
            btnLabel: isCurrent ? 'CURRENTLY HERE' : 'Teleport to Zone',
            onBuy: () => {
              this.state.switchZone(z.id);
              this.setShopOpen(false);
              return true;
            },
          });
        } else {
          addCard({
            name: `🔒 ${z.name}`,
            badge: `Keycard: $${fmt(z.unlockCost)}`,
            desc: `${z.description} Unlocks FREE at ${z.unlockCleanPct}% clean + all Valves sealed in Zone ${z.id}, or buy keycard!`,
            stats: `Est. ${fmt(z.targetFeathers)} feathers · ${z.valveCount} Leaking Valves`,
            cost: z.unlockCost,
            btnLabel: `Buy Keycard · $${fmt(z.unlockCost)}`,
            onBuy: () => this.state.unlockZoneWithCash(z.id),
          });
        }
      }
    } else if (this.activeTab === 'prestige') {
      const pendingGP = this.state.getPendingGoldenPlumePoints();
      addCard({
        name: '🏆 Silo Encore (Prestige Reset)',
        badge: `Wallet: ${this.state.goldenPlumePoints} GP`,
        desc: 'Re-rupture all 6 zones for a fresh high-speed shift! Keeps all Prestige Perks & grants permanent +50% Encore value.',
        stats:
          pendingGP > 0
            ? `Available Now: +${pendingGP} Golden Plume Points (Encores: ${this.state.encoreCount})`
            : 'Reach 50%+ Total Facility Clean to trigger a Silo Encore!',
        canAffordOverride: pendingGP > 0,
        btnLabel: pendingGP > 0 ? `Trigger Silo Encore (+${pendingGP} GP)` : 'Need 50% Facility Clean',
        onBuy: () => {
          if (pendingGP <= 0) return false;
          const earned = this.state.triggerSiloEncore();
          this.engine.resetAllGrids();
          this.showPA(`🏆 SILO ENCORE #${this.state.encoreCount}! Earned +${earned} Golden Plume Points!`);
          return true;
        },
      });

      for (const perk of PRESTIGE_PERKS) {
        const rank = this.state.prestigePerks[perk.key];
        const costGP = perk.baseCostGP + rank;
        addCard({
          name: perk.name,
          badge: `Rank ${rank} / ${perk.maxRank}`,
          desc: perk.flavor,
          stats: perk.effectDesc,
          costLabel: `${costGP} GP`,
          canAffordOverride: this.state.goldenPlumePoints >= costGP,
          maxed: rank >= perk.maxRank,
          onBuy: () => this.state.buyPrestigePerk(perk.key),
        });
      }
    }
  }
}
