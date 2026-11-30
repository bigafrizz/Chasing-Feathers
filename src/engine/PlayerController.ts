import * as THREE from 'three';
import type { AABB } from '../types/game';

export class PlayerController {
  public readonly position = new THREE.Vector3(0, 1.7, 10);
  public yaw = 0;
  public pitch = -0.18;
  public isLocked = false;
  public inZamboni = false;
  public isSweeping = false;

  private keys = new Set<string>();
  private canvas: HTMLCanvasElement;
  private roomHalfW = 16;
  private roomHalfD = 16;
  private obstacles: AABB[] = [];

  private onLockChange?: (locked: boolean) => void;

  constructor(canvas: HTMLCanvasElement, onLockChange?: (locked: boolean) => void) {
    this.canvas = canvas;
    this.onLockChange = onLockChange;
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isSweeping = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === this.canvas;
      if (!this.isLocked) {
        this.isSweeping = false;
      }
      this.onLockChange?.(this.isLocked);
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked) return;
      const sensitivity = 0.0022;
      this.yaw -= e.movementX * sensitivity;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * sensitivity,
        -Math.PI / 2.2,
        Math.PI / 2.4
      );
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.isLocked) {
        this.isSweeping = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.isSweeping = false;
      }
    });
  }

  public requestLock(): void {
    if (document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock?.();
    }
  }

  public releaseLock(): void {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
  }

  public setZoneBounds(width: number, depth: number, obstacles: AABB[], spawn: THREE.Vector3): void {
    this.roomHalfW = width / 2 - 1.0;
    this.roomHalfD = depth / 2 - 1.0;
    this.obstacles = obstacles;
    this.position.copy(spawn);
    this.yaw = 0;
    this.pitch = -0.22;
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    speedMultiplier: number
  ): { isMoving: boolean; steerInput: number } {
    let forward = 0;
    let strafe = 0;

    if (this.isLocked) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    }

    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.4 : 1.0;
    const baseSpeed = this.inZamboni ? 8.2 : 6.2;
    const speed = baseSpeed * speedMultiplier * sprint;

    const isMoving = forward !== 0 || strafe !== 0;

    if (isMoving) {
      const len = Math.hypot(forward, strafe);
      const nf = forward / len;
      const ns = strafe / len;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      const dx = (-sinY * nf + cosY * ns) * speed * dt;
      const dz = (-cosY * nf - sinY * ns) * speed * dt;

      this.moveWithCollision(dx, dz);
    }

    // Eye height slightly higher in Zamboni
    const targetY = this.inZamboni ? 2.15 : 1.7;
    this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, dt * 8);

    camera.position.copy(this.position);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = this.yaw;
    camera.rotation.x = this.pitch;

    return { isMoving, steerInput: strafe };
  }

  private moveWithCollision(dx: number, dz: number): void {
    const pad = this.inZamboni ? 0.9 : 0.55;

    // Try X axis
    const nextX = THREE.MathUtils.clamp(this.position.x + dx, -this.roomHalfW, this.roomHalfW);
    if (!this.collides(nextX, this.position.z, pad)) {
      this.position.x = nextX;
    }

    // Try Z axis
    const nextZ = THREE.MathUtils.clamp(this.position.z + dz, -this.roomHalfD, this.roomHalfD);
    if (!this.collides(this.position.x, nextZ, pad)) {
      this.position.z = nextZ;
    }
  }

  private collides(x: number, z: number, pad: number): boolean {
    for (const b of this.obstacles) {
      if (x + pad > b.minX && x - pad < b.maxX && z + pad > b.minZ && z - pad < b.maxZ) {
        return true;
      }
    }
    return false;
  }

  /** Computes the floor point the player is aiming at (clamped to comfortable reach) */
  public getAimFloorPoint(): THREE.Vector3 {
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);

    if (this.inZamboni) {
      // Zamboni sweeps directly ahead of its front bumper
      return new THREE.Vector3(this.position.x + forwardX * 2.2, 0, this.position.z + forwardZ * 2.2);
    }

    // Project camera pitch onto y = 0 floor, clamped to [1.4m, 4.6m]
    const lookDown = Math.max(0.28, -Math.sin(this.pitch));
    const dist = THREE.MathUtils.clamp(this.position.y / lookDown, 1.4, 4.6);
    return new THREE.Vector3(this.position.x + forwardX * dist, 0, this.position.z + forwardZ * dist);
  }
}
