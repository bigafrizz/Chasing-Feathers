import * as THREE from 'three';

export class ViewmodelSystem {
  public readonly root = new THREE.Group();
  private toolGroups: THREE.Group[] = [];
  private zamboniCockpit: THREE.Group;
  private zamboniDrumL!: THREE.Mesh;
  private zamboniDrumR!: THREE.Mesh;
  private zamboniWheel!: THREE.Mesh;

  private activeToolTier = 0;
  private inZamboni = false;
  private bobPhase = 0;
  private sweepAnim = 0;

  constructor() {
    this.buildTools();
    this.zamboniCockpit = this.buildZamboniCockpit();
    this.root.add(this.zamboniCockpit);
    this.setToolTier(0);
    this.setZamboniMode(false);
  }

  private buildTools(): void {
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });

    // Tier 0: HR-Issued Lint Roller
    const t0 = new THREE.Group();
    const handle0 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.028, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
    );
    handle0.rotation.x = Math.PI / 3;
    t0.add(handle0);

    const roller0 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
    );
    roller0.rotation.z = Math.PI / 2;
    roller0.position.set(0, 0.14, -0.18);
    t0.add(roller0);
    t0.position.set(0.36, -0.34, -0.58);
    this.toolGroups.push(t0);

    // Tier 1: Dollar-Store Push Broom
    const t1 = new THREE.Group();
    const pole1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.85, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    pole1.rotation.x = Math.PI / 2.6;
    pole1.position.set(0, 0, -0.2);
    t1.add(pole1);

    const head1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.08, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
    );
    head1.position.set(0, -0.18, -0.58);
    t1.add(head1);

    const bristles1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.11, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.95 })
    );
    bristles1.position.set(0, -0.26, -0.58);
    t1.add(bristles1);
    t1.position.set(0.34, -0.32, -0.45);
    this.toolGroups.push(t1);

    // Tier 2: Suck-a-Duck 3000 Shop-Vac
    const t2 = new THREE.Group();
    const body2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.1, 0.44, 14),
      new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.35, roughness: 0.4 })
    );
    body2.rotation.x = Math.PI / 2;
    t2.add(body2);

    const nozzle2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.055, 0.36, 14), darkMetal);
    nozzle2.rotation.x = Math.PI / 2;
    nozzle2.position.set(0, -0.02, -0.38);
    t2.add(nozzle2);

    const stripe2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.015, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0xf5c518 })
    );
    stripe2.position.set(0, 0, -0.12);
    t2.add(stripe2);
    t2.position.set(0.38, -0.34, -0.55);
    this.toolGroups.push(t2);

    // Tier 3: Cyclone Vortex Extractor
    const t3 = new THREE.Group();
    const chamber3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.09, 0.48, 16),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.55, roughness: 0.3 })
    );
    chamber3.rotation.x = Math.PI / 2;
    t3.add(chamber3);

    const cone3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.09, 0.35, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.2, side: THREE.DoubleSide })
    );
    cone3.rotation.x = Math.PI / 2;
    cone3.position.set(0, 0, -0.4);
    t3.add(cone3);
    t3.position.set(0.4, -0.34, -0.55);
    this.toolGroups.push(t3);

    // Tier 4: Plasma-Static De-Plumer
    const t4 = new THREE.Group();
    const chassis4 = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.75, roughness: 0.25 })
    );
    t4.add(chassis4);

    const core4 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.42, 12),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    core4.rotation.x = Math.PI / 2;
    core4.position.set(0, 0.04, -0.34);
    t4.add(core4);

    const ring4 = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.02, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xe879f9 })
    );
    ring4.position.set(0, 0.02, -0.52);
    t4.add(ring4);
    t4.position.set(0.4, -0.32, -0.55);
    this.toolGroups.push(t4);

    // Tier 5: Quantum Singularity Plucker
    const t5 = new THREE.Group();
    const frame5 = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.18, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.2 })
    );
    t5.add(frame5);

    const orb5 = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x09090b })
    );
    orb5.position.set(0, 0.04, -0.52);
    t5.add(orb5);

    const halo5 = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.022, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    halo5.position.set(0, 0.04, -0.52);
    t5.add(halo5);
    t5.position.set(0.4, -0.32, -0.55);
    this.toolGroups.push(t5);

    for (const g of this.toolGroups) {
      this.root.add(g);
    }
  }

  private buildZamboniCockpit(): THREE.Group {
    const group = new THREE.Group();

    // Yellow industrial dashboard bar
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.24, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xf5c518, metalness: 0.3, roughness: 0.45 })
    );
    dash.position.set(0, -0.56, -0.82);
    group.add(dash);

    // Steering wheel
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.025, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 })
    );
    wheel.position.set(0, -0.38, -0.68);
    wheel.rotation.x = -0.35;
    group.add(wheel);
    this.zamboniWheel = wheel;

    // Twin front rotating bristle-drums visible out the windshield
    const drumGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.56, 12);
    drumGeo.rotateZ(Math.PI / 2);
    const drumMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.8 });

    this.zamboniDrumL = new THREE.Mesh(drumGeo, drumMat);
    this.zamboniDrumL.position.set(-0.42, -0.64, -1.22);
    group.add(this.zamboniDrumL);

    this.zamboniDrumR = new THREE.Mesh(drumGeo, drumMat);
    this.zamboniDrumR.position.set(0.42, -0.64, -1.22);
    group.add(this.zamboniDrumR);

    return group;
  }

  public setToolTier(tier: number): void {
    this.activeToolTier = Math.max(0, Math.min(this.toolGroups.length - 1, tier));
    this.syncVisibility();
  }

  public setZamboniMode(mounted: boolean): void {
    this.inZamboni = mounted;
    this.syncVisibility();
  }

  private syncVisibility(): void {
    this.zamboniCockpit.visible = this.inZamboni;
    this.toolGroups.forEach((g, idx) => {
      g.visible = !this.inZamboni && idx === this.activeToolTier;
    });
  }

  public getNozzleWorldPosition(camera: THREE.Camera): THREE.Vector3 {
    const localOffset = this.inZamboni
      ? new THREE.Vector3(0, -0.5, -1.4)
      : new THREE.Vector3(0.34, -0.25, -0.95);
    return localOffset.applyMatrix4(camera.matrixWorld);
  }

  public update(dt: number, isMoving: boolean, isSweeping: boolean, steerInput = 0): void {
    if (isMoving) {
      this.bobPhase += dt * (this.inZamboni ? 14 : 9.5);
    }

    if (this.inZamboni) {
      this.zamboniDrumL.rotation.x += dt * (isMoving ? 14 : 4);
      this.zamboniDrumR.rotation.x += dt * (isMoving ? 14 : 4);
      this.zamboniWheel.rotation.z = THREE.MathUtils.lerp(this.zamboniWheel.rotation.z, -steerInput * 0.6, dt * 8);
      this.zamboniCockpit.position.y = Math.sin(this.bobPhase) * 0.008;
      return;
    }

    const activeGroup = this.toolGroups[this.activeToolTier];
    if (!activeGroup) return;

    if (isSweeping) {
      this.sweepAnim += dt * 15;
    } else {
      this.sweepAnim = THREE.MathUtils.lerp(this.sweepAnim, 0, dt * 8);
    }

    const bobX = isMoving ? Math.cos(this.bobPhase * 0.5) * 0.018 : 0;
    const bobY = isMoving ? Math.sin(this.bobPhase) * 0.018 : 0;
    const sweepSwing = isSweeping ? Math.sin(this.sweepAnim) * (this.activeToolTier <= 1 ? 0.12 : 0.03) : 0;
    const vibrate = isSweeping && this.activeToolTier >= 2 ? (Math.random() - 0.5) * 0.01 : 0;

    activeGroup.position.x = 0.36 + bobX + sweepSwing + vibrate;
    activeGroup.position.y = -0.33 + bobY + vibrate;
    activeGroup.rotation.z = sweepSwing * 1.4;
  }
}
