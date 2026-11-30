import * as THREE from 'three';
import { ZONES } from '../data/config';
import type { GameState } from '../state/GameState';
import type { ChutePosition, OshaAuditSnapshot } from '../types/game';
import type { AudioEngine } from './AudioEngine';
import { AutomationSystem } from './AutomationSystem';
import { type BuiltFactoryZone, FactoryBuilder } from './FactoryBuilder';
import { FeatherGrid } from './FeatherGrid';
import { FeatherSystem } from './FeatherSystem';
import { HazardSystem } from './HazardSystem';
import { OshaAuditSystem } from './OshaAuditSystem';
import { PlayerController } from './PlayerController';
import { ViewmodelSystem } from './ViewmodelSystem';

export interface EngineCallbacks {
  onLockChange: (locked: boolean) => void;
  onPromptChange: (text: string | null) => void;
  onPAAlert: (msg: string) => void;
  onOshaUpdate: (snapshot: OshaAuditSnapshot) => void;
}

export class GameEngine {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly player: PlayerController;
  public readonly viewmodel = new ViewmodelSystem();
  public readonly automation = new AutomationSystem();
  public readonly hazards = new HazardSystem();
  public readonly oshaAudit = new OshaAuditSystem();

  private state: GameState;
  private audio: AudioEngine;
  private callbacks: EngineCallbacks;

  private builtZone: BuiltFactoryZone | null = null;
  private featherSystem: FeatherSystem | null = null;
  private zoneGrids = new Map<number, FeatherGrid>();
  private parkedZamboniMesh: THREE.Group;

  private elapsed = 0;
  private sweepCarryover = 0;
  private depositCooldown = 0;
  private hardnessHintCooldown = 0;

  constructor(
    canvas: HTMLCanvasElement,
    state: GameState,
    audio: AudioEngine,
    callbacks: EngineCallbacks
  ) {
    this.state = state;
    this.audio = audio;
    this.callbacks = callbacks;

    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.FogExp2(0x0f172a, 0.013);

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 130);
    this.camera.add(this.viewmodel.root);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.95);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfffbeb, 1.05);
    dir.position.set(14, 24, 12);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 75;
    dir.shadow.camera.left = -32;
    dir.shadow.camera.right = 32;
    dir.shadow.camera.top = 32;
    dir.shadow.camera.bottom = -32;
    this.scene.add(dir);

    this.scene.add(this.automation.group);
    this.scene.add(this.hazards.group);

    this.parkedZamboniMesh = this.buildParkedZamboni();
    this.scene.add(this.parkedZamboniMesh);

    this.player = new PlayerController(canvas, callbacks.onLockChange);

    this.state.on('toolChanged', () => {
      this.viewmodel.setToolTier(this.state.toolTier);
    });
    this.state.on('zoneChanged', () => {
      this.loadZone(this.state.currentZoneId);
    });
    this.state.on('botPurchased', () => this.syncAutomation());
    this.state.on('ventPurchased', () => this.syncAutomation());
    this.state.on('chutePlaced', () => this.syncAutomation());
    this.state.on('stateChanged', () => {
      this.syncZamboniParkVisibility();
      this.hazards.syncCornBaits(this.state.cornBaitOwned);
    });

    this.viewmodel.setToolTier(this.state.toolTier);
    this.loadZone(this.state.currentZoneId);

    window.addEventListener('resize', this.handleResize);
  }

  private buildParkedZamboni(): THREE.Group {
    const g = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.95, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xf5c518, metalness: 0.35, roughness: 0.4 })
    );
    chassis.position.y = 0.65;
    chassis.castShadow = true;
    g.add(chassis);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.8, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    cab.position.set(0, 1.4, 0.45);
    g.add(cab);

    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.85 })
    );
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 0.3, -1.55);
    g.add(drum);

    g.visible = false;
    return g;
  }

  private syncZamboniParkVisibility(): void {
    this.parkedZamboniMesh.visible = this.state.zamboniUnlocked && !this.player.inZamboni;
  }

  public loadZone(zoneId: number): void {
    const zoneDef = ZONES[zoneId] ?? ZONES[0];

    if (this.builtZone) {
      this.scene.remove(this.builtZone.group);
    }
    if (this.featherSystem) {
      this.scene.remove(this.featherSystem.group);
      this.featherSystem.dispose();
    }
    this.automation.clear();

    this.builtZone = FactoryBuilder.buildZone(zoneDef);
    this.scene.add(this.builtZone.group);

    let grid = this.zoneGrids.get(zoneId);
    if (!grid) {
      const savedCounts = this.state.zones[zoneId]?.cellCounts;
      grid = new FeatherGrid(zoneDef, this.builtZone.obstacles, savedCounts);
      this.zoneGrids.set(zoneId, grid);
    }
    this.state.syncZoneTotals(zoneId, grid.totalInitialFeathers, grid.getCleanedFeathers());

    this.featherSystem = new FeatherSystem(grid);
    this.scene.add(this.featherSystem.group);

    this.hazards.setupZone(
      zoneDef,
      this.builtZone.valveMounts,
      this.state.sealedValvesByZone[zoneId] ?? [],
      this.state.cornBaitOwned
    );

    this.player.setZoneBounds(
      zoneDef.width,
      zoneDef.depth,
      this.builtZone.obstacles,
      this.builtZone.spawnPosition
    );

    this.parkedZamboniMesh.position.copy(this.builtZone.zamboniParkPosition);
    this.syncZamboniParkVisibility();
    this.syncAutomation();
  }

  public resetAllGrids(): void {
    this.zoneGrids.clear();
    this.loadZone(this.state.currentZoneId);
  }

  public exportAllCellCounts(): Record<number, number[]> {
    const out: Record<number, number[]> = {};
    for (const [id, grid] of this.zoneGrids.entries()) {
      out[id] = grid.exportCounts();
    }
    return out;
  }

  private syncAutomation(): void {
    if (!this.builtZone) return;
    const zoneDef = this.state.getCurrentZoneDef();
    const portable = this.state.portableChutePositions[zoneDef.id] ?? [];
    this.automation.syncEntities(
      this.state.cluckVacCount,
      this.state.suctionVentCount,
      portable,
      zoneDef.width,
      zoneDef.depth
    );
  }

  public toggleZamboni(): boolean {
    if (!this.state.zamboniUnlocked) return false;
    this.player.inZamboni = !this.player.inZamboni;
    this.viewmodel.setZamboniMode(this.player.inZamboni);
    this.syncZamboniParkVisibility();
    this.audio.playZamboniToggle(this.player.inZamboni);
    return this.player.inZamboni;
  }

  public toggleRadar(): boolean {
    if (!this.featherSystem) return false;
    const next = !this.featherSystem.isRadarEnabled();
    this.featherSystem.setRadarEnabled(next);
    return next;
  }

  public placePortableChuteAtPlayer(): boolean {
    const placed = this.state.placePortableChute(
      this.state.currentZoneId,
      this.player.position.x,
      this.player.position.z
    );
    if (placed) {
      this.audio.playUpgradeBuy();
    }
    return placed;
  }

  /** Context-sensitive [F] key: Seal Valve -> Corral Chicken -> Vent Filter */
  public triggerContextAction(): void {
    const target = this.hazards.getNearestInteractTarget(
      this.player.position.x,
      this.player.position.z
    );

    if (target?.type === 'valve') {
      if (this.hazards.sealValveVisual(target.id)) {
        const bonus = this.state.sealValve(this.state.currentZoneId, target.id);
        this.audio.playValveSeal();
        this.callbacks.onPAAlert(`✅ Valve #${target.id + 1} welded shut! +$${bonus.toLocaleString()} Maintenance Bonus!`);
      }
      return;
    }

    if (target?.type === 'chicken') {
      if (this.hazards.corralChicken(target.id)) {
        const bounty = Math.round(250 * Math.pow(2.1, this.state.currentZoneId));
        this.state.addCash(bounty, true);
        this.audio.playChickenSquawk();
        this.callbacks.onPAAlert(`🐔 Escape Chicken corralled! +$${bounty.toLocaleString()} HR Poultry Bounty!`);
      }
      return;
    }

    // Fallback: Vent clogged vacuum filter!
    if (this.state.ventFilter()) {
      this.audio.playFilterVent();
      const nozzle = this.viewmodel.getNozzleWorldPosition(this.camera);
      this.featherSystem?.spawnBurst(nozzle.x, nozzle.y, nozzle.z, 12, 'white');
      this.callbacks.onPAAlert('💨 Filter vented! Suction restored to 100%.');
    }
  }

  private getAllActiveChutes(): ChutePosition[] {
    const base = this.builtZone?.chutes ?? [];
    const portable = this.state.portableChutePositions[this.state.currentZoneId] ?? [];
    return [...base, ...portable];
  }

  private getOshaCallbacks() {
    return {
      onStart: (snap: OshaAuditSnapshot) => {
        this.audio.playOshaSiren();
        this.callbacks.onPAAlert(`🚨 ${snap.label} (45s for +$${snap.rewardCash.toLocaleString()} & 2x Value Surge!)`);
        this.callbacks.onOshaUpdate(snap);
      },
      onPass: (reward: number) => {
        const final = this.state.applyOshaReward(reward);
        this.audio.playUpgradeBuy();
        this.callbacks.onPAAlert(`✅ OSHA INSPECTION PASSED! +$${final.toLocaleString()} & 20s 2x Feather Value Surge!`);
        this.callbacks.onOshaUpdate(this.oshaAudit.getSnapshot());
      },
      onFail: () => {
        const fine = this.state.applyOshaFine();
        this.audio.playOshaSiren();
        this.callbacks.onPAAlert(
          fine > 0
            ? `❌ OSHA CITATION ISSUED! Inspector Barnaby deducted $${fine.toLocaleString()} from petty cash.`
            : `🤝 Inspector Barnaby accepted your Prestige Gift Basket — $0 fine!`
        );
        this.callbacks.onOshaUpdate(this.oshaAudit.getSnapshot());
      },
    };
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;
    if (this.depositCooldown > 0) this.depositCooldown -= clampedDt;
    if (this.hardnessHintCooldown > 0) this.hardnessHintCooldown -= clampedDt;

    this.state.tickTimers(clampedDt);

    // 1. Player movement & viewmodel
    const speedMult = this.state.getMoveSpeedMultiplier(this.player.inZamboni);
    const { isMoving, steerInput } = this.player.update(clampedDt, this.camera, speedMult);

    const isJammed = this.state.filterClog >= 100 && !this.player.inZamboni;
    const activelySweeping =
      this.player.isLocked &&
      !isJammed &&
      (this.player.isSweeping || (this.player.inZamboni && isMoving));

    this.viewmodel.update(clampedDt, isMoving, activelySweeping, steerInput);

    // 2. Animate factory props
    if (this.builtZone) {
      for (const part of this.builtZone.animatedParts) {
        part.update(this.elapsed, clampedDt);
      }
    }

    // 3. OSHA Timed Spot-Inspections
    const oshaCb = this.getOshaCallbacks();
    this.oshaAudit.update(
      clampedDt,
      this.player.isLocked,
      this.state.totalFeathersCleaned,
      this.state.getSweepRate(this.player.inZamboni),
      this.state.currentZoneId,
      oshaCb
    );
    this.callbacks.onOshaUpdate(this.oshaAudit.getSnapshot());

    // 4. Sweeping, Hazards & Feather Simulation
    if (this.featherSystem) {
      const aimPos = this.player.getAimFloorPoint();
      const radius = this.state.getSweepRadius(this.player.inZamboni);
      this.featherSystem.updateSweepRing(aimPos.x, aimPos.z, radius, activelySweeping, isJammed);

      const nozzlePos = this.viewmodel.getNozzleWorldPosition(this.camera);

      if (activelySweeping) {
        const toolPower = this.player.inZamboni ? 6 : this.state.getCurrentTool().minPower;

        // Shred rolling Electro-Static Tumbleweeds!
        const twHit = this.hazards.hitTumbleweeds(aimPos.x, aimPos.z, radius, clampedDt, toolPower);
        if (twHit.shredded > 0) {
          this.audio.playTumbleweedPop();
          this.featherSystem.spawnBurst(aimPos.x, 0.8, aimPos.z, 26, 'clump');
          this.state.collectFeathers(
            twHit.burstFeathers,
            twHit.burstRawValue,
            this.state.currentZoneId,
            this.player.inZamboni,
            false
          );
          this.oshaAudit.recordFeathersCollected(twHit.burstFeathers, oshaCb);
          this.callbacks.onPAAlert(`⚡ Static Tumbleweed shredded! +${twHit.burstFeathers} bonus feathers!`);
        }

        const cap = this.state.getHopperCapacity(this.player.inZamboni);
        const room = this.state.pneumaticUplinkUnlocked
          ? 999999
          : Math.max(0, cap - this.state.hopperFeathers);

        if (room > 0) {
          const rate = this.state.getSweepRate(this.player.inZamboni);
          this.sweepCarryover += rate * clampedDt;
          const budget = Math.min(room, Math.floor(this.sweepCarryover));

          if (budget >= 1) {
            this.sweepCarryover -= budget;
            const res = this.featherSystem.grid.sweepAt(
              aimPos.x,
              aimPos.z,
              radius,
              budget,
              toolPower,
              this.state.prestigePerks.teflonNozzles
            );
            if (res.collected > 0) {
              this.featherSystem.updateCellsVisual(res.affectedIndices, nozzlePos);
              this.state.collectFeathers(
                res.collected,
                res.rawValue,
                this.state.currentZoneId,
                this.player.inZamboni,
                false
              );
              this.state.addFilterClog(res.collected, res.hasGrease);
              this.oshaAudit.recordFeathersCollected(res.collected, oshaCb);
              this.audio.playFeatherPop(res.hasGolden);
            }
            if (res.blockedByHardness && this.hardnessHintCooldown <= 0) {
              this.hardnessHintCooldown = 12;
              this.callbacks.onPAAlert(
                '⚠️ Tough feathers detected! Upgrade to Shop-Vac (Grease) or Cyclone/Zamboni (Cryo-Frost)!'
              );
            }
          }
        }
      }

      // Update Hazards (Valves, HVAC Gusts, Tumbleweeds, Chickens)
      this.hazards.update(
        clampedDt,
        this.elapsed,
        this.featherSystem,
        this.callbacks.onPAAlert,
        (bounty) => {
          this.state.addCash(bounty, true);
          this.audio.playChickenSquawk();
          this.callbacks.onPAAlert(`🌽 Corn-Bait Trap caught a Rogue Chicken! +$${bounty.toLocaleString()}!`);
        }
      );

      // Sync zone cleanliness in case valves/hazards re-deposited feathers
      this.state.syncZoneTotals(
        this.state.currentZoneId,
        this.featherSystem.grid.totalInitialFeathers,
        this.featherSystem.grid.getCleanedFeathers()
      );

      this.featherSystem.update(
        clampedDt,
        nozzlePos,
        this.hazards.currentWindX,
        this.hazards.currentWindZ
      );

      // Automation bots & vents
      const chutes = this.getAllActiveChutes();
      const effectiveBotSpeedLvl =
        this.state.cluckVacSpeedLevel + this.state.prestigePerks.bionicBots;
      this.automation.update(
        clampedDt,
        this.elapsed,
        this.featherSystem,
        chutes,
        effectiveBotSpeedLvl,
        (count, rawValue) => {
          this.state.collectFeathers(count, rawValue, this.state.currentZoneId, false, true);
          this.oshaAudit.recordFeathersCollected(count, oshaCb);
        }
      );

      // Context Interaction Prompts
      let prompt: string | null = null;
      const hazardTarget = this.hazards.getNearestInteractTarget(
        this.player.position.x,
        this.player.position.z
      );
      if (hazardTarget) {
        prompt = hazardTarget.prompt;
      } else if (isJammed) {
        prompt = '🔥 FILTER JAMMED (100%) — Press [F] to vent filter!';
      }

      for (const c of chutes) {
        const dist = Math.hypot(this.player.position.x - c.x, this.player.position.z - c.z);
        if (dist < 3.4) {
          if (this.state.hopperFeathers > 0 && this.depositCooldown <= 0) {
            const earned = this.state.depositHopper();
            if (earned > 0) {
              this.audio.playDepositChime();
              this.depositCooldown = 0.25;
            }
          }
          if (!prompt) prompt = 'GREEN INTAKE CHUTE — Feathers auto-deposit here!';
          break;
        }
      }

      if (!prompt && this.builtZone) {
        const kioskDist = Math.hypot(
          this.player.position.x - this.builtZone.kioskPosition.x,
          this.player.position.z - this.builtZone.kioskPosition.z
        );
        if (kioskDist < 3.4) {
          prompt = 'UPGRADE KIOSK — Press [TAB] or [B] to spend your cash!';
        }
      }

      this.callbacks.onPromptChange(prompt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };
}
