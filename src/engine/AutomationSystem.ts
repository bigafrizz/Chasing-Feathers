import * as THREE from 'three';
import type { ChutePosition } from '../types/game';
import { createIntakeChuteMesh } from './FactoryBuilder';
import type { FeatherSystem } from './FeatherSystem';

interface CluckVacBot {
  group: THREE.Group;
  duster: THREE.Mesh;
  x: number;
  z: number;
  targetCellIndex: number | null;
  targetX: number;
  targetZ: number;
  carryFeathers: number;
  carryRawValue: number;
  returning: boolean;
}

interface SuctionVent {
  group: THREE.Group;
  blades: THREE.Mesh;
  x: number;
  z: number;
  timer: number;
}

export class AutomationSystem {
  public readonly group = new THREE.Group();
  private bots: CluckVacBot[] = [];
  private vents: SuctionVent[] = [];
  private portableChuteMeshes: Array<{ group: THREE.Group; ring: THREE.Mesh }> = [];
  private claimedCells = new Set<number>();

  private buildCluckVacMesh(): { group: THREE.Group; duster: THREE.Mesh } {
    const g = new THREE.Group();

    // Cute yellow-and-black roomba puck
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.48, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0xf5c518, metalness: 0.35, roughness: 0.4 })
    );
    body.position.y = 0.12;
    body.castShadow = true;
    g.add(body);

    const bumper = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 })
    );
    bumper.rotation.x = Math.PI / 2;
    bumper.position.y = 0.09;
    g.add(bumper);

    // Googly eyes (for corporate morale!)
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
    for (const sx of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), whiteMat);
      eye.position.set(sx, 0.26, 0.22);
      g.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), pupilMat);
      pupil.position.set(sx, 0.27, 0.28);
      g.add(pupil);
    }

    // Spinning feather duster dome on top
    const duster = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.26, 6),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 })
    );
    duster.position.y = 0.34;
    g.add(duster);

    return { group: g, duster };
  }

  private buildSuctionVentMesh(): { group: THREE.Group; blades: THREE.Mesh } {
    const g = new THREE.Group();
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
    );
    housing.position.y = 0.15;
    g.add(housing);

    const blades = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 })
    );
    blades.position.y = 0.34;
    g.add(blades);

    return { group: g, blades };
  }

  public syncEntities(
    botCount: number,
    ventCount: number,
    portableChutes: ChutePosition[],
    roomWidth: number,
    roomDepth: number
  ): void {
    // Sync Cluck-Vac bots
    while (this.bots.length < botCount) {
      const { group, duster } = this.buildCluckVacMesh();
      const idx = this.bots.length;
      const x = ((idx % 4) - 1.5) * 2.2;
      const z = roomDepth / 2 - 6.5 - Math.floor(idx / 4) * 2.0;
      group.position.set(x, 0, z);
      this.group.add(group);
      this.bots.push({
        group,
        duster,
        x,
        z,
        targetCellIndex: null,
        targetX: x,
        targetZ: z,
        carryFeathers: 0,
        carryRawValue: 0,
        returning: false,
      });
    }

    // Sync Suction Vents (spread evenly across the room)
    while (this.vents.length < ventCount) {
      const idx = this.vents.length;
      const { group, blades } = this.buildSuctionVentMesh();
      const angle = (idx / Math.max(1, 8)) * Math.PI * 2 + 0.4;
      const rx = Math.cos(angle) * (roomWidth * 0.28);
      const rz = Math.sin(angle) * (roomDepth * 0.26);
      group.position.set(rx, 0, rz);
      this.group.add(group);
      this.vents.push({ group, blades, x: rx, z: rz, timer: 0 });
    }

    // Rebuild portable chutes for this zone
    for (const pc of this.portableChuteMeshes) {
      this.group.remove(pc.group);
    }
    this.portableChuteMeshes = [];
    for (const pos of portableChutes) {
      const built = createIntakeChuteMesh(true);
      built.group.position.set(pos.x, 0, pos.z);
      this.group.add(built.group);
      this.portableChuteMeshes.push(built);
    }
  }

  public update(
    dt: number,
    t: number,
    featherSystem: FeatherSystem,
    allChutes: ChutePosition[],
    botSpeedLevel: number,
    onAutoCollect: (count: number, rawValue: number) => void
  ): void {
    // Animate portable chute rings
    for (const pc of this.portableChuteMeshes) {
      pc.ring.position.y = 1.45 + Math.sin(t * 4) * 0.12;
    }

    const botSpeed = 3.8 + botSpeedLevel * 1.15;
    const botCapacity = 30 + botSpeedLevel * 20;

    // Update Cluck-Vac bots
    for (const bot of this.bots) {
      bot.duster.rotation.y += dt * 10;

      if (bot.returning && allChutes.length > 0) {
        // Find nearest chute
        let nearest = allChutes[0];
        let bestD = Infinity;
        for (const c of allChutes) {
          const d = Math.hypot(c.x - bot.x, c.z - bot.z);
          if (d < bestD) {
            bestD = d;
            nearest = c;
          }
        }
        const dx = nearest.x - bot.x;
        const dz = nearest.z - bot.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.8) {
          if (bot.carryFeathers > 0) {
            onAutoCollect(bot.carryFeathers, bot.carryRawValue);
            bot.carryFeathers = 0;
            bot.carryRawValue = 0;
          }
          bot.returning = false;
        } else {
          bot.x += (dx / dist) * botSpeed * dt;
          bot.z += (dz / dist) * botSpeed * dt;
          bot.group.rotation.y = Math.atan2(dx, dz);
        }
        bot.group.position.set(bot.x, 0, bot.z);
        continue;
      }

      // Acquire nearest unclaimed dirty cell
      if (
        bot.targetCellIndex === null ||
        featherSystem.grid.cells[bot.targetCellIndex]?.count <= 0
      ) {
        if (bot.targetCellIndex !== null) {
          this.claimedCells.delete(bot.targetCellIndex);
          bot.targetCellIndex = null;
        }
        const nextCell = featherSystem.grid.findNearestDirtyCell(bot.x, bot.z, this.claimedCells);
        if (nextCell) {
          bot.targetCellIndex = nextCell.index;
          bot.targetX = nextCell.x;
          bot.targetZ = nextCell.z;
          this.claimedCells.add(nextCell.index);
        } else if (bot.carryFeathers > 0) {
          bot.returning = true;
        }
      }

      if (bot.targetCellIndex !== null) {
        const dx = bot.targetX - bot.x;
        const dz = bot.targetZ - bot.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.75) {
          const swept = featherSystem.grid.sweepAt(
            bot.x,
            bot.z,
            1.35,
            Math.max(2, Math.ceil((18 + botSpeedLevel * 10) * dt)),
            2 + botSpeedLevel
          );
          if (swept.collected > 0) {
            featherSystem.updateCellsVisual(swept.affectedIndices, null);
            bot.carryFeathers += swept.collected;
            bot.carryRawValue += swept.rawValue;
          }
          if (bot.carryFeathers >= botCapacity) {
            this.claimedCells.delete(bot.targetCellIndex);
            bot.targetCellIndex = null;
            bot.returning = true;
          }
        } else {
          bot.x += (dx / dist) * botSpeed * dt;
          bot.z += (dz / dist) * botSpeed * dt;
          bot.group.rotation.y = Math.atan2(dx, dz);
        }
      }
      bot.group.position.set(bot.x, 0, bot.z);
    }

    // Update Suction Vents (passive area vacuum + instant cash)
    for (const vent of this.vents) {
      vent.blades.rotation.y += dt * 12;
      vent.timer += dt;
      if (vent.timer >= 0.4) {
        vent.timer = 0;
        const swept = featherSystem.grid.sweepAt(vent.x, vent.z, 5.5, 16, 4);
        if (swept.collected > 0) {
          featherSystem.updateCellsVisual(swept.affectedIndices, null);
          onAutoCollect(swept.collected, swept.rawValue);
        }
      }
    }
  }

  public clear(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.bots = [];
    this.vents = [];
    this.portableChuteMeshes = [];
    this.claimedCells.clear();
  }
}
