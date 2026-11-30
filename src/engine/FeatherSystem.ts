import * as THREE from 'three';
import type { FeatherVariant } from '../types/game';
import { FeatherGrid } from './FeatherGrid';

interface AirborneFeather {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  age: number;
  maxAge: number;
  suckTarget: THREE.Vector3 | null;
  color: THREE.Color;
}

const AIRBORNE_POOL_SIZE = 460;
const RADAR_BEACON_MAX = 48;

const VARIANT_COLORS: Record<FeatherVariant, THREE.Color> = {
  white: new THREE.Color(0xf8fafc),
  clump: new THREE.Color(0xd8b4fe),
  grease: new THREE.Color(0x92400e),
  frost: new THREE.Color(0x67e8f9),
  golden: new THREE.Color(0xfacc15),
};

function createFeatherTuftGeometry(): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(0.46, 0.44, 6);
  geo.translate(0, 0.21, 0);
  return geo;
}

function createSingleFeatherGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.14, 0.42, 1, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setZ(i, Math.sin((y + 0.21) * 5) * 0.04);
  }
  geo.computeVertexNormals();
  return geo;
}

export class FeatherSystem {
  public readonly group = new THREE.Group();
  public readonly grid: FeatherGrid;

  private floorMesh: THREE.InstancedMesh;
  private airborneMesh: THREE.InstancedMesh;
  private radarMesh: THREE.InstancedMesh;
  private airbornePool: AirborneFeather[] = [];
  private poolCursor = 0;

  private dummy = new THREE.Object3D();
  private radarEnabled = false;
  private radarUpdateTimer = 0;
  private sweepRing: THREE.Mesh;

  constructor(grid: FeatherGrid) {
    this.grid = grid;

    const tuftGeo = createFeatherTuftGeometry();
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.08,
    });
    this.floorMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, grid.cells.length);
    this.floorMesh.receiveShadow = true;
    this.floorMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < grid.cells.length; i++) {
      this.floorMesh.setColorAt(i, VARIANT_COLORS[grid.cells[i].variant]);
      this.updateCellVisual(i);
    }
    this.floorMesh.instanceMatrix.needsUpdate = true;
    if (this.floorMesh.instanceColor) this.floorMesh.instanceColor.needsUpdate = true;
    this.group.add(this.floorMesh);

    const singleGeo = createSingleFeatherGeometry();
    const singleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      roughness: 0.7,
    });
    this.airborneMesh = new THREE.InstancedMesh(singleGeo, singleMat, AIRBORNE_POOL_SIZE);
    this.airborneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.airborneMesh.frustumCulled = false;

    for (let i = 0; i < AIRBORNE_POOL_SIZE; i++) {
      this.airbornePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        age: 0,
        maxAge: 0.6,
        suckTarget: null,
        color: VARIANT_COLORS.white,
      });
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.airborneMesh.setMatrixAt(i, this.dummy.matrix);
      this.airborneMesh.setColorAt(i, VARIANT_COLORS.white);
    }
    this.airborneMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.airborneMesh);

    const beaconGeo = new THREE.CylinderGeometry(0.14, 0.22, 6.0, 8, 1, true);
    beaconGeo.translate(0, 3.0, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.radarMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, RADAR_BEACON_MAX);
    this.radarMesh.visible = false;
    this.radarMesh.frustumCulled = false;
    this.group.add(this.radarMesh);

    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf5c518,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.sweepRing = new THREE.Mesh(ringGeo, ringMat);
    this.sweepRing.position.y = 0.04;
    this.group.add(this.sweepRing);
  }

  public setRadarEnabled(enabled: boolean): void {
    this.radarEnabled = enabled;
    this.radarMesh.visible = enabled;
    if (enabled) {
      this.refreshRadarBeacons();
    }
  }

  public isRadarEnabled(): boolean {
    return this.radarEnabled;
  }

  public updateSweepRing(x: number, z: number, radius: number, active: boolean, jammed = false): void {
    this.sweepRing.position.set(x, 0.04, z);
    this.sweepRing.scale.set(radius, 1, radius);
    const mat = this.sweepRing.material as THREE.MeshBasicMaterial;
    mat.opacity = active ? 0.78 : 0.34;
    mat.color.setHex(jammed ? 0xef4444 : active ? 0x34d399 : 0xf5c518);
  }

  public updateCellsVisual(indices: number[], suckTarget: THREE.Vector3 | null = null): void {
    if (indices.length === 0) return;

    for (const idx of indices) {
      const cell = this.grid.cells[idx];
      this.floorMesh.setColorAt(idx, VARIANT_COLORS[cell.variant]);
      this.updateCellVisual(idx);
      this.spawnAirborne(cell.x, cell.z, cell.variant, suckTarget);
    }
    this.floorMesh.instanceMatrix.needsUpdate = true;
    if (this.floorMesh.instanceColor) this.floorMesh.instanceColor.needsUpdate = true;
  }

  /** Spawns a burst of airborne fluttering feathers (used by valves, gusts, chickens, filter vents) */
  public spawnBurst(x: number, y: number, z: number, count: number, variant: FeatherVariant = 'white'): void {
    for (let i = 0; i < count; i++) {
      this.spawnAirborne(x, z, variant, null, y);
    }
  }

  private updateCellVisual(index: number): void {
    const cell = this.grid.cells[index];
    if (cell.count <= 0 || cell.blocked) {
      this.dummy.position.set(cell.x, -5, cell.z);
      this.dummy.scale.set(0, 0, 0);
    } else {
      const ratio = Math.min(1, cell.count / Math.max(1, cell.maxCount));
      const baseScale = 0.55 + ratio * 1.15;
      const heightScale = 0.35 + ratio * 1.6;
      const angle = (index * 1.618) % (Math.PI * 2);
      this.dummy.position.set(cell.x, 0.01, cell.z);
      this.dummy.rotation.set(0, angle, 0);
      this.dummy.scale.set(
        baseScale * this.grid.cellWidth * 0.9,
        heightScale,
        baseScale * this.grid.cellDepth * 0.9
      );
    }
    this.dummy.updateMatrix();
    this.floorMesh.setMatrixAt(index, this.dummy.matrix);
  }

  private spawnAirborne(
    x: number,
    z: number,
    variant: FeatherVariant,
    suckTarget: THREE.Vector3 | null,
    startY = 0.2
  ): void {
    const idx = this.poolCursor;
    const p = this.airbornePool[idx];
    this.poolCursor = (this.poolCursor + 1) % AIRBORNE_POOL_SIZE;

    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.55;
    p.y = startY + Math.random() * 0.25;
    p.z = z + (Math.random() - 0.5) * 0.55;
    p.vx = (Math.random() - 0.5) * 2.8;
    p.vy = 2.0 + Math.random() * 2.5;
    p.vz = (Math.random() - 0.5) * 2.8;
    p.rotX = Math.random() * Math.PI;
    p.rotY = Math.random() * Math.PI;
    p.rotZ = Math.random() * Math.PI;
    p.age = 0;
    p.maxAge = suckTarget ? 0.36 + Math.random() * 0.16 : 0.8 + Math.random() * 0.45;
    p.suckTarget = suckTarget ? suckTarget.clone() : null;
    p.color = VARIANT_COLORS[variant];

    this.airborneMesh.setColorAt(idx, p.color);
    if (this.airborneMesh.instanceColor) {
      this.airborneMesh.instanceColor.needsUpdate = true;
    }
  }

  public update(dt: number, liveNozzlePos: THREE.Vector3, windX = 0, windZ = 0): void {
    let anyActive = false;

    for (let i = 0; i < AIRBORNE_POOL_SIZE; i++) {
      const p = this.airbornePool[i];
      if (!p.active) continue;
      anyActive = true;

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.airborneMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      if (p.suckTarget) {
        const pull = 12 * dt;
        p.x += (liveNozzlePos.x - p.x) * pull + Math.sin(p.age * 20) * 0.02;
        p.y += (liveNozzlePos.y - p.y) * pull;
        p.z += (liveNozzlePos.z - p.z) * pull + Math.cos(p.age * 20) * 0.02;
      } else {
        p.vy -= 3.1 * dt;
        p.x += (p.vx + windX + Math.sin(p.age * 9 + i) * 0.9) * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += (p.vz + windZ + Math.cos(p.age * 8 + i) * 0.9) * dt;
      }

      p.rotX += 5 * dt;
      p.rotY += 7 * dt;
      p.rotZ += 4 * dt;

      const lifeFade = 1 - p.age / p.maxAge;
      const scale = 0.65 + lifeFade * 0.6;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.airborneMesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (anyActive) {
      this.airborneMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.radarEnabled) {
      this.radarUpdateTimer += dt;
      if (this.radarUpdateTimer >= 0.35) {
        this.radarUpdateTimer = 0;
        this.refreshRadarBeacons();
      }
    }
  }

  private refreshRadarBeacons(): void {
    const dirty = this.grid.getDirtyCellIndices();
    const count = Math.min(RADAR_BEACON_MAX, dirty.length);
    const step = dirty.length > RADAR_BEACON_MAX ? dirty.length / RADAR_BEACON_MAX : 1;

    for (let i = 0; i < RADAR_BEACON_MAX; i++) {
      if (i < count) {
        const cell = this.grid.cells[dirty[Math.floor(i * step)]];
        this.dummy.position.set(cell.x, 0, cell.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
      } else {
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.set(0, 0, 0);
      }
      this.dummy.updateMatrix();
      this.radarMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.radarMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.floorMesh.geometry.dispose();
    (this.floorMesh.material as THREE.Material).dispose();
    this.airborneMesh.geometry.dispose();
    (this.airborneMesh.material as THREE.Material).dispose();
    this.radarMesh.geometry.dispose();
    (this.radarMesh.material as THREE.Material).dispose();
    this.sweepRing.geometry.dispose();
    (this.sweepRing.material as THREE.Material).dispose();
  }
}
