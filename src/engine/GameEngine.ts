import * as THREE from 'three';
import { ZONES } from '../data/config';
import type { GameState } from '../state/GameState';
import type { ChutePosition } from '../types/game';
import type { AudioEngine } from './AudioEngine';
import { AutomationSystem } from './AutomationSystem';
import { type BuiltFactoryZone, FactoryBuilder } from './FactoryBuilder';
import { FeatherGrid } from './FeatherGrid';
import { FeatherSystem } from './FeatherSystem';
import { PlayerController } from './PlayerController';
import { ViewmodelSystem } from './ViewmodelSystem';

export class GameEngine {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly player: PlayerController;
  public readonly viewmodel = new ViewmodelSystem();
  public readonly automation = new AutomationSystem();

  private state: GameState;
  private audio: AudioEngine;

  private builtZone: BuiltFactoryZone | null = null;
  private featherSystem: FeatherSystem | null = null;
  private zoneGrids = new Map<number, FeatherGrid>();
  private parkedZamboniMesh: THREE.Group;

  private elapsed = 0;
  private sweepCarryover = 0;
  private depositCooldown = 0;
  private onPromptChange?: (text: string | null) => void;

  constructor(
    canvas: HTMLCanvasElement,
    state: GameState,
    audio: AudioEngine,
    onLockChange: (locked: boolean) => void,
    onPromptChange: (text: string | null) => void
  ) {
    this.state = state;
    this.audio = audio;
    this.onPromptChange = onPromptChange;

    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.FogExp2(0x0f172a, 0.015);

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 120);
    this.camera.add(this.viewmodel.root);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    // Industrial lighting rig
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.95);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfffbeb, 1.05);
    dir.position.set(12, 22, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 65;
    dir.shadow.camera.left = -28;
    dir.shadow.camera.right = 28;
    dir.shadow.camera.top = 28;
    dir.shadow.camera.bottom = -28;
    this.scene.add(dir);

    this.scene.add(this.automation.group);

    this.parkedZamboniMesh = this.buildParkedZamboni();
    this.scene.add(this.parkedZamboniMesh);

    this.player = new PlayerController(canvas, onLockChange);

    // Sync tool & automation changes from state
    this.state.on('toolChanged', () => {
      this.viewmodel.setToolTier(this.state.toolTier);
    });
    this.state.on('zoneChanged', () => {
      this.loadZone(this.state.currentZoneId);
    });
    this.state.on('botPurchased', () => this.syncAutomation());
    this.state.on('ventPurchased', () => this.syncAutomation());
    this.state.on('chutePlaced', () => this.syncAutomation());
    this.state.on('stateChanged', () => this.syncZamboniParkVisibility());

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

    // Clear previous zone geometry
    if (this.builtZone) {
      this.scene.remove(this.builtZone.group);
    }
    if (this.featherSystem) {
      this.scene.remove(this.featherSystem.group);
      this.featherSystem.dispose();
    }
    this.automation.clear();

    // Build 3D factory room
    this.builtZone = FactoryBuilder.buildZone(zoneDef);
    this.scene.add(this.builtZone.group);

    // Get or create spatial feather grid
    let grid = this.zoneGrids.get(zoneId);
    if (!grid) {
      const savedCounts = this.state.zones[zoneId]?.cellCounts;
      grid = new FeatherGrid(zoneDef, this.builtZone.obstacles, savedCounts);
      this.zoneGrids.set(zoneId, grid);
    }
    this.state.syncZoneTotals(zoneId, grid.totalInitialFeathers, grid.getCleanedFeathers());

    this.featherSystem = new FeatherSystem(grid);
    this.scene.add(this.featherSystem.group);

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
    const x = this.player.position.x;
    const z = this.player.position.z;
    const placed = this.state.placePortableChute(this.state.currentZoneId, x, z);
    if (placed) {
      this.audio.playUpgradeBuy();
    }
    return placed;
  }

  private getAllActiveChutes(): ChutePosition[] {
    const base = this.builtZone?.chutes ?? [];
    const portable = this.state.portableChutePositions[this.state.currentZoneId] ?? [];
    return [...base, ...portable];
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;
    if (this.depositCooldown > 0) this.depositCooldown -= clampedDt;

    // 1. Player movement & viewmodel
    const speedMult = this.state.getMoveSpeedMultiplier(this.player.inZamboni);
    const { isMoving, steerInput } = this.player.update(clampedDt, this.camera, speedMult);

    const activelySweeping = this.player.isLocked && (this.player.isSweeping || (this.player.inZamboni && isMoving));
    this.viewmodel.update(clampedDt, isMoving, activelySweeping, steerInput);

    // 2. Animate factory props
    if (this.builtZone) {
      for (const part of this.builtZone.animatedParts) {
        part.update(this.elapsed, clampedDt);
      }
    }

    // 3. Sweeping & Feather Simulation
    if (this.featherSystem) {
      const aimPos = this.player.getAimFloorPoint();
      const radius = this.state.getSweepRadius(this.player.inZamboni);
      this.featherSystem.updateSweepRing(aimPos.x, aimPos.z, radius, activelySweeping);

      const nozzlePos = this.viewmodel.getNozzleWorldPosition(this.camera);

      if (activelySweeping) {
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
            const toolPower = this.player.inZamboni ? 5 : this.state.getCurrentTool().minPower;
            const res = this.featherSystem.grid.sweepAt(aimPos.x, aimPos.z, radius, budget, toolPower);
            if (res.collected > 0) {
              this.featherSystem.updateCellsVisual(res.affectedIndices, nozzlePos);
              this.state.collectFeathers(
                res.collected,
                res.rawValue,
                this.state.currentZoneId,
                this.player.inZamboni,
                false
              );
              this.audio.playFeatherPop(res.hasGolden);
            }
          }
        }
      }

      this.featherSystem.update(clampedDt, nozzlePos);

      // 4. Automation bots & suction vents
      const chutes = this.getAllActiveChutes();
      this.automation.update(
        clampedDt,
        this.elapsed,
        this.featherSystem,
        chutes,
        this.state.cluckVacSpeedLevel,
        (count, rawValue) => {
          this.state.collectFeathers(count, rawValue, this.state.currentZoneId, false, true);
        }
      );

      // 5. Proximity Intake Chute Deposit & Interaction Prompts
      let prompt: string | null = null;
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
          prompt = 'GREEN INTAKE CHUTE — Feathers auto-deposit here!';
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

      this.onPromptChange?.(prompt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };
}
