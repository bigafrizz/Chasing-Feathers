import * as THREE from 'three';
import type { FeatherVariant, ValveMount, ZoneDef } from '../types/game';
import type { FeatherSystem } from './FeatherSystem';

interface ActiveValve {
  mount: ValveMount;
  group: THREE.Group;
  beacon: THREE.Mesh;
  wheel: THREE.Mesh;
  sealed: boolean;
  leakTimer: number;
}

interface StaticTumbleweed {
  mesh: THREE.Group;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  dropTimer: number;
}

interface EscapeChicken {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  turnTimer: number;
  dropTimer: number;
}

interface CornBaitTrap {
  group: THREE.Group;
  x: number;
  z: number;
}

export interface HazardInteractTarget {
  type: 'valve' | 'chicken';
  id: number;
  prompt: string;
}

export class HazardSystem {
  public readonly group = new THREE.Group();

  private valves: ActiveValve[] = [];
  private tumbleweeds: StaticTumbleweed[] = [];
  private chickens: EscapeChicken[] = [];
  private baitTraps: CornBaitTrap[] = [];

  private zoneDef!: ZoneDef;
  private hvacTimer = 18;
  private gustActiveTimer = 0;
  public currentWindX = 0;
  public currentWindZ = 0;

  private tumbleweedSpawnTimer = 10;
  private chickenSpawnTimer = 14;

  public setupZone(
    zoneDef: ZoneDef,
    valveMounts: ValveMount[],
    sealedValveIds: number[],
    cornBaitCount: number
  ): void {
    this.clear();
    this.zoneDef = zoneDef;
    this.hvacTimer = 20;
    this.gustActiveTimer = 0;
    this.currentWindX = 0;
    this.currentWindZ = 0;
    this.tumbleweedSpawnTimer = 8;
    this.chickenSpawnTimer = 12;

    // 1. Build Leaking Feather Valves
    for (const mount of valveMounts) {
      const sealed = sealedValveIds.includes(mount.id);
      const { group, beacon, wheel } = this.buildValveMesh(sealed);
      group.position.set(mount.x, 0, mount.z);
      group.rotation.y = mount.rotY;
      this.group.add(group);
      this.valves.push({
        mount,
        group,
        beacon,
        wheel,
        sealed,
        leakTimer: 4 + Math.random() * 4,
      });
    }

    // 2. Place owned Corn-Bait Traps around the floor
    this.syncCornBaits(cornBaitCount);
  }

  public syncCornBaits(count: number): void {
    if (!this.zoneDef) return;
    while (this.baitTraps.length < count) {
      const idx = this.baitTraps.length;
      const angle = (idx / Math.max(1, 5)) * Math.PI * 2 + 0.8;
      const x = Math.cos(angle) * (this.zoneDef.width * 0.24);
      const z = Math.sin(angle) * (this.zoneDef.depth * 0.22);
      const group = this.buildCornBaitMesh();
      group.position.set(x, 0, z);
      this.group.add(group);
      this.baitTraps.push({ group, x, z });
    }
  }

  private buildValveMesh(sealed: boolean): {
    group: THREE.Group;
    beacon: THREE.Mesh;
    wheel: THREE.Mesh;
  } {
    const g = new THREE.Group();

    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 })
    );
    pipe.position.y = 1.1;
    g.add(pipe);

    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.75, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 })
    );
    spout.rotation.x = Math.PI / 2;
    spout.position.set(0, 1.55, 0.45);
    g.add(spout);

    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.06, 8, 16),
      new THREE.MeshStandardMaterial({ color: sealed ? 0x10b981 : 0xef4444, roughness: 0.4 })
    );
    wheel.position.set(0, 1.55, 0.84);
    g.add(wheel);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      new THREE.MeshBasicMaterial({ color: sealed ? 0x34d399 : 0xf87171 })
    );
    beacon.position.y = 2.45;
    g.add(beacon);

    return { group: g, beacon, wheel };
  }

  private buildTumbleweedMesh(): THREE.Group {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.68, 1),
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.45,
        roughness: 0.85,
        wireframe: false,
      })
    );
    g.add(core);

    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.04, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xe879f9 })
    );
    g.add(arc);
    return g;
  }

  private buildChickenMesh(): { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh } {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.62), whiteMat);
    body.position.y = 0.42;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), whiteMat);
    head.position.set(0, 0.72, 0.3);
    g.add(head);

    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.18), redMat);
    comb.position.set(0, 0.9, 0.3);
    g.add(comb);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 4), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.7, 0.5);
    g.add(beak);

    const wingGeo = new THREE.BoxGeometry(0.1, 0.24, 0.38);
    const wingL = new THREE.Mesh(wingGeo, whiteMat);
    wingL.position.set(-0.28, 0.46, 0);
    g.add(wingL);

    const wingR = new THREE.Mesh(wingGeo, whiteMat);
    wingR.position.set(0.28, 0.46, 0);
    g.add(wingR);

    return { group: g, wingL, wingR };
  }

  private buildCornBaitMesh(): THREE.Group {
    const g = new THREE.Group();
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
    );
    bowl.position.y = 0.11;
    g.add(bowl);

    const corn = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.25 })
    );
    corn.position.y = 0.3;
    g.add(corn);
    return g;
  }

  public getNearestInteractTarget(px: number, pz: number): HazardInteractTarget | null {
    // Check unsealed valves first
    for (const v of this.valves) {
      if (v.sealed) continue;
      const dist = Math.hypot(px - v.mount.x, pz - v.mount.z);
      if (dist < 3.4) {
        return {
          type: 'valve',
          id: v.mount.id,
          prompt: '🔴 LEAKING FEATHER VALVE — Press [F] to weld shut!',
        };
      }
    }

    // Check nearby escape chickens
    for (let i = 0; i < this.chickens.length; i++) {
      const c = this.chickens[i];
      const dist = Math.hypot(px - c.x, pz - c.z);
      if (dist < 3.0) {
        return {
          type: 'chicken',
          id: i,
          prompt: '🐔 ROGUE ESCAPE CHICKEN — Press [F] to corral for bounty!',
        };
      }
    }

    return null;
  }

  public sealValveVisual(valveId: number): boolean {
    const v = this.valves.find((item) => item.mount.id === valveId);
    if (!v || v.sealed) return false;
    v.sealed = true;
    (v.beacon.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
    (v.wheel.material as THREE.MeshStandardMaterial).color.setHex(0x10b981);
    return true;
  }

  public corralChicken(index: number): boolean {
    const c = this.chickens[index];
    if (!c) return false;
    this.group.remove(c.group);
    this.chickens.splice(index, 1);
    return true;
  }

  /** Checks if player's active sweep hits a rolling Electro-Static Tumbleweed */
  public hitTumbleweeds(
    aimX: number,
    aimZ: number,
    radius: number,
    dt: number,
    toolPower: number
  ): { shredded: number; burstFeathers: number; burstRawValue: number } {
    let shredded = 0;
    let burstFeathers = 0;
    let burstRawValue = 0;

    for (let i = this.tumbleweeds.length - 1; i >= 0; i--) {
      const tw = this.tumbleweeds[i];
      const dist = Math.hypot(tw.x - aimX, tw.z - aimZ);
      if (dist <= radius + 0.9) {
        tw.hp -= dt * (1.2 + toolPower * 0.65);
        tw.mesh.scale.setScalar(Math.max(0.35, tw.hp / 1.5));
        if (tw.hp <= 0) {
          this.group.remove(tw.mesh);
          this.tumbleweeds.splice(i, 1);
          shredded++;
          const feathers = 120 + this.zoneDef.id * 90;
          burstFeathers += feathers;
          burstRawValue += feathers * 2;
        }
      }
    }

    return { shredded, burstFeathers, burstRawValue };
  }

  public update(
    dt: number,
    t: number,
    featherSystem: FeatherSystem,
    onPAAlert: (msg: string) => void,
    onChickenAutoCaught: (bounty: number) => void
  ): void {
    if (!this.zoneDef) return;
    const halfW = this.zoneDef.width / 2 - 2.2;
    const halfD = this.zoneDef.depth / 2 - 2.2;

    // 1. Update Leaking Valves
    let unsealedCount = 0;
    for (const v of this.valves) {
      if (v.sealed) continue;
      unsealedCount++;
      v.beacon.scale.setScalar(1 + Math.sin(t * 7) * 0.22);
      v.wheel.rotation.z += dt * 1.4;

      v.leakTimer -= dt;
      if (v.leakTimer <= 0) {
        v.leakTimer = 7.5;
        const sprayX = v.mount.x + Math.sin(v.mount.rotY) * 2.2;
        const sprayZ = v.mount.z + Math.cos(v.mount.rotY) * 2.2;
        const variant: FeatherVariant = this.zoneDef.id >= 4 ? 'grease' : 'white';
        const amount = 22 + this.zoneDef.id * 28;
        const affected = featherSystem.grid.depositFeathersAt(sprayX, sprayZ, 3.2, amount, variant);
        if (affected.length > 0) {
          featherSystem.updateCellsVisual(affected, null);
        }
        featherSystem.spawnBurst(v.mount.x, 1.5, v.mount.z, 10, variant);
      }
    }

    // 2. HVAC Blowback Gusts (only while unsealed valves exist in gust-enabled zones)
    if (this.zoneDef.hasHvacGusts && unsealedCount > 0) {
      if (this.gustActiveTimer > 0) {
        this.gustActiveTimer -= dt;
        if (this.gustActiveTimer <= 0) {
          this.currentWindX = 0;
          this.currentWindZ = 0;
        }
      } else {
        this.hvacTimer -= dt;
        if (this.hvacTimer <= 0) {
          this.hvacTimer = 34 + Math.random() * 14;
          this.gustActiveTimer = 5.5;
          const dir = Math.random() > 0.5 ? 1 : -1;
          this.currentWindX = dir * 6.5;
          this.currentWindZ = 1.8;
          onPAAlert('⚠️ HVAC BLOWBACK GUST! Seal all red valves with [F] to stabilize airflow!');

          // Scatter a drift across a random spot
          const gx = (Math.random() - 0.5) * halfW;
          const gz = (Math.random() - 0.5) * halfD;
          const affected = featherSystem.grid.depositFeathersAt(gx, gz, 4.0, 45 + this.zoneDef.id * 45, 'white');
          if (affected.length > 0) {
            featherSystem.updateCellsVisual(affected, null);
          }
          featherSystem.spawnBurst(gx, 2.2, gz, 24, 'white');
        }
      }
    } else {
      this.currentWindX = 0;
      this.currentWindZ = 0;
    }

    // 3. Static Tumbleweeds (Zone 3+)
    if (this.zoneDef.hasTumbleweeds && this.tumbleweeds.length < 2 && featherSystem.grid.remainingFeathers > 150) {
      this.tumbleweedSpawnTimer -= dt;
      if (this.tumbleweedSpawnTimer <= 0) {
        this.tumbleweedSpawnTimer = 26;
        const mesh = this.buildTumbleweedMesh();
        const x = (Math.random() - 0.5) * halfW * 1.2;
        const z = (Math.random() - 0.5) * halfD * 1.2;
        mesh.position.set(x, 0.72, z);
        this.group.add(mesh);
        const angle = Math.random() * Math.PI * 2;
        this.tumbleweeds.push({
          mesh,
          x,
          z,
          vx: Math.cos(angle) * 3.8,
          vz: Math.sin(angle) * 3.8,
          hp: 1.5,
          dropTimer: 1.4,
        });
      }
    }

    for (const tw of this.tumbleweeds) {
      tw.x += tw.vx * dt;
      tw.z += tw.vz * dt;
      if (tw.x < -halfW || tw.x > halfW) tw.vx *= -1;
      if (tw.z < -halfD || tw.z > halfD) tw.vz *= -1;
      tw.x = THREE.MathUtils.clamp(tw.x, -halfW, halfW);
      tw.z = THREE.MathUtils.clamp(tw.z, -halfD, halfD);

      tw.mesh.position.set(tw.x, 0.72 + Math.abs(Math.sin(t * 5)) * 0.32, tw.z);
      tw.mesh.rotation.x += dt * 4.5;
      tw.mesh.rotation.z += dt * 3.2;

      tw.dropTimer -= dt;
      if (tw.dropTimer <= 0) {
        tw.dropTimer = 1.6;
        const affected = featherSystem.grid.depositFeathersAt(tw.x, tw.z, 1.5, 10 + this.zoneDef.id * 6, 'clump');
        if (affected.length > 0) featherSystem.updateCellsVisual(affected, null);
      }
    }

    // 4. Rogue Escape Chickens (Zone 2+)
    if (this.zoneDef.hasChickens && this.chickens.length < 2 && featherSystem.grid.remainingFeathers > 100) {
      this.chickenSpawnTimer -= dt;
      if (this.chickenSpawnTimer <= 0) {
        this.chickenSpawnTimer = 32;
        const { group, wingL, wingR } = this.buildChickenMesh();
        const x = (Math.random() - 0.5) * halfW;
        const z = -halfD * 0.5;
        group.position.set(x, 0, z);
        this.group.add(group);
        this.chickens.push({
          group,
          wingL,
          wingR,
          x,
          z,
          vx: 3.4,
          vz: 2.2,
          turnTimer: 2.0,
          dropTimer: 1.2,
        });
        onPAAlert('🐔 ROGUE ESCAPE CHICKEN ON THE FLOOR! Chase it down & press [F] to corral for a bounty!');
      }
    }

    for (let i = this.chickens.length - 1; i >= 0; i--) {
      const c = this.chickens[i];

      // Check Corn-Bait Trap attraction!
      let luredTrap: CornBaitTrap | null = null;
      let bestTrapDist = 9.5;
      for (const trap of this.baitTraps) {
        const d = Math.hypot(trap.x - c.x, trap.z - c.z);
        if (d < bestTrapDist) {
          bestTrapDist = d;
          luredTrap = trap;
        }
      }

      if (luredTrap) {
        const dx = luredTrap.x - c.x;
        const dz = luredTrap.z - c.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.9) {
          // Auto-caught by Corn-Bait Trap!
          this.group.remove(c.group);
          this.chickens.splice(i, 1);
          const bounty = Math.round(250 * Math.pow(2.1, this.zoneDef.id));
          onChickenAutoCaught(bounty);
          continue;
        }
        c.vx = (dx / d) * 4.2;
        c.vz = (dz / d) * 4.2;
      } else {
        c.turnTimer -= dt;
        if (c.turnTimer <= 0) {
          c.turnTimer = 1.6 + Math.random() * 1.8;
          const a = Math.random() * Math.PI * 2;
          c.vx = Math.cos(a) * 4.1;
          c.vz = Math.sin(a) * 4.1;
        }
      }

      c.x += c.vx * dt;
      c.z += c.vz * dt;
      if (c.x < -halfW || c.x > halfW) c.vx *= -1;
      if (c.z < -halfD || c.z > halfD) c.vz *= -1;
      c.x = THREE.MathUtils.clamp(c.x, -halfW, halfW);
      c.z = THREE.MathUtils.clamp(c.z, -halfD, halfD);

      c.group.position.set(c.x, Math.abs(Math.sin(t * 14)) * 0.14, c.z);
      c.group.rotation.y = Math.atan2(c.vx, c.vz);
      const flap = Math.sin(t * 22) * 0.65;
      c.wingL.rotation.z = flap;
      c.wingR.rotation.z = -flap;

      c.dropTimer -= dt;
      if (c.dropTimer <= 0) {
        c.dropTimer = 1.4;
        const affected = featherSystem.grid.depositFeathersAt(c.x, c.z, 1.2, 8 + this.zoneDef.id * 5, 'white');
        if (affected.length > 0) featherSystem.updateCellsVisual(affected, null);
      }
    }
  }

  public clear(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.valves = [];
    this.tumbleweeds = [];
    this.chickens = [];
    this.baitTraps = [];
    this.currentWindX = 0;
    this.currentWindZ = 0;
  }
}
