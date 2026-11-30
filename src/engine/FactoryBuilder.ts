import * as THREE from 'three';
import type { AABB, ChutePosition, ValveMount, ZoneDef } from '../types/game';

export interface BuiltFactoryZone {
  group: THREE.Group;
  obstacles: AABB[];
  chutes: ChutePosition[];
  valveMounts: ValveMount[];
  kioskPosition: THREE.Vector3;
  spawnPosition: THREE.Vector3;
  zamboniParkPosition: THREE.Vector3;
  animatedParts: Array<{ mesh: THREE.Object3D; update: (t: number, dt: number) => void }>;
}

/** Procedural CanvasTexture helper for crisp industrial surfaces without external assets */
function createFloorTexture(baseHex: string, accentHex: string, zoneId: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle industrial tile seams or wood planks for penthouse
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 3;
  if (zoneId === 3) {
    // Executive mahogany planks
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = y % 128 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, y, 512, 64);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }

  // Subtle epoxy speckle
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect((i * 73) % 512, (i * 137) % 512, 3, 3);
  }

  // Faint accent corner dot
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.16;
  ctx.fillRect(4, 4, 14, 14);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5c518';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#18181b';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 56, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPosterTexture(title: string, body: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 300);

  ctx.fillStyle = accent;
  ctx.fillRect(24, 24, 464, 64);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 66);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  const lines = body.split('\n');
  lines.forEach((line, i) => {
    ctx.fillText(line, 256, 148 + i * 42);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIntakeChuteMesh(isPortable = false): {
  group: THREE.Group;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Base pedestal
  const baseGeo = new THREE.CylinderGeometry(isPortable ? 1.0 : 1.45, isPortable ? 1.15 : 1.65, 0.55, 16);
  const baseMat = new THREE.MeshStandardMaterial({
    color: isPortable ? 0x0f766e : 0x1e293b,
    metalness: 0.6,
    roughness: 0.35,
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.275;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Glowing green intake funnel
  const funnelGeo = new THREE.CylinderGeometry(isPortable ? 0.85 : 1.25, isPortable ? 0.55 : 0.75, 0.9, 16, 1, true);
  const funnelMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
    metalness: 0.3,
    roughness: 0.3,
  });
  const funnel = new THREE.Mesh(funnelGeo, funnelMat);
  funnel.position.y = 0.95;
  group.add(funnel);

  // Overhead pneumatic pipe (main chute only)
  if (!isPortable) {
    const pipeGeo = new THREE.CylinderGeometry(0.45, 0.45, 7.5, 12);
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.75,
      roughness: 0.25,
    });
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.position.y = 5.0;
    group.add(pipe);
  }

  // Pulsing beacon ring
  const ringGeo = new THREE.TorusGeometry(isPortable ? 1.1 : 1.55, 0.08, 8, 28);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.45;
  group.add(ring);

  return { group, ring };
}

export class FactoryBuilder {
  public static buildZone(zoneDef: ZoneDef): BuiltFactoryZone {
    const group = new THREE.Group();
    const obstacles: AABB[] = [];
    const chutes: ChutePosition[] = [];
    const animatedParts: Array<{ mesh: THREE.Object3D; update: (t: number, dt: number) => void }> = [];

    const { width, depth, height } = zoneDef;
    const halfW = width / 2;
    const halfD = depth / 2;

    // 1. Floor
    const floorTex = createFloorTexture(zoneDef.floorColor, zoneDef.accentColor, zoneDef.id);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: zoneDef.id === 3 ? 0.35 : 0.55,
      metalness: zoneDef.id === 3 ? 0.1 : 0.18,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    // 2. Ceiling & Industrial Fluorescent Beams
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.9 });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = height;
    group.add(ceiling);

    // Fluorescent light fixtures
    const tubeMat = new THREE.MeshBasicMaterial({ color: zoneDef.id === 3 ? 0xfef3c7 : 0xe0f2fe });
    for (let z = -halfD + 6; z <= halfD - 6; z += 11) {
      for (let x = -halfW + 7; x <= halfW - 7; x += 13) {
        const fixture = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.45), tubeMat);
        fixture.position.set(x, height - 0.12, z);
        group.add(fixture);
      }
    }

    // 3. Perimeter Walls + Hazard Baseboard
    const wallMat = new THREE.MeshStandardMaterial({
      color: zoneDef.wallColor,
      roughness: 0.78,
      metalness: 0.25,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: createHazardTexture(),
      roughness: 0.6,
    });

    const addWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      group.add(m);
    };

    addWall(width, height, 0.6, 0, height / 2, -halfD);
    addWall(width, height, 0.6, 0, height / 2, halfD);
    addWall(0.6, height, depth, -halfW, height / 2, 0);
    addWall(0.6, height, depth, halfW, height / 2, 0);

    // Hazard trim along north & south walls
    const trimN = new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, 0.45, 0.12), hazardMat);
    trimN.position.set(0, 0.225, -halfD + 0.36);
    group.add(trimN);

    const trimS = new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, 0.45, 0.12), hazardMat);
    trimS.position.set(0, 0.225, halfD - 0.36);
    group.add(trimS);

    // 4. Witty Corporate Posters
    const posters: Array<{ title: string; body: string; x: number; z: number; ry: number }> = [
      {
        title: 'CLUCKCORP SAFETY NOTICE',
        body: 'DAYS SINCE SILO RUPTURE:\n[ 0 ]  (Previously: 412)\nKeep sweeping, intern!',
        x: -6,
        z: -halfD + 0.38,
        ry: 0,
      },
      {
        title: 'COMPENSATION POLICY',
        body: '1 FEATHER = $1.00 USD\nBaling Press Upgrades\nMultiply Your Payout!',
        x: 6,
        z: -halfD + 0.38,
        ry: 0,
      },
      {
        title: 'HR REMINDER',
        body: 'Press [TAB] anytime to\naccess the Upgrade Kiosk.\n(Unpaid break not included)',
        x: -halfW + 0.38,
        z: 0,
        ry: Math.PI / 2,
      },
    ];

    for (const p of posters) {
      const tex = createPosterTexture(p.title, p.body, zoneDef.accentColor);
      const poster = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 2.6),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      poster.position.set(p.x, 3.3, p.z);
      poster.rotation.y = p.ry;
      group.add(poster);
    }

    // 5. Main Intake Chute / Baling Press (near South spawn)
    const mainChutePos: ChutePosition = { x: -4.2, z: halfD - 4.2 };
    chutes.push(mainChutePos);
    const { group: chuteGroup, ring: chuteRing } = createIntakeChuteMesh(false);
    chuteGroup.position.set(mainChutePos.x, 0, mainChutePos.z);
    group.add(chuteGroup);
    obstacles.push({
      minX: mainChutePos.x - 1.5,
      maxX: mainChutePos.x + 1.5,
      minZ: mainChutePos.z - 1.5,
      maxZ: mainChutePos.z + 1.5,
    });
    animatedParts.push({
      mesh: chuteRing,
      update: (t) => {
        chuteRing.position.y = 1.45 + Math.sin(t * 3.5) * 0.14;
        const s = 1 + Math.sin(t * 3.5) * 0.06;
        chuteRing.scale.set(s, s, 1);
      },
    });

    // 6. Upgrade Kiosk Terminal (opposite side of spawn)
    const kioskPosition = new THREE.Vector3(4.2, 0, halfD - 4.2);
    const kiosk = new THREE.Group();
    const kioskBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 2.2, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
    );
    kioskBody.position.y = 1.1;
    kioskBody.castShadow = true;
    kiosk.add(kioskBody);

    const screenTex = createPosterTexture('UPGRADE KIOSK', 'Press [TAB] or [B]\nto buy Tools, Bots\n& Baling Press!', '#f5c518');
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.85),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 1.55, -0.46);
    screen.rotation.y = Math.PI;
    kiosk.add(screen);
    kiosk.position.copy(kioskPosition);
    group.add(kiosk);
    obstacles.push({
      minX: kioskPosition.x - 0.85,
      maxX: kioskPosition.x + 0.85,
      minZ: kioskPosition.z - 0.6,
      maxZ: kioskPosition.z + 0.6,
    });

    // 7. Zone-Specific Architectural Setpieces
    const addBoxObstacle = (
      w: number,
      h: number,
      d: number,
      x: number,
      z: number,
      color: number,
      metalness = 0.4
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.45 })
      );
      mesh.position.set(x, h / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      obstacles.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
      return mesh;
    };

    if (zoneDef.id === 0) {
      // ZONE 1: Ruptured Silo #7 in the back corner!
      const siloMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.3 });
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 7.6, 20), siloMat);
      silo.position.set(0, 3.8, -halfD + 4.4);
      silo.castShadow = true;
      group.add(silo);

      // Giant jagged rupture gash glowing softly with stuffed feathers
      const gash = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 })
      );
      gash.scale.set(1.2, 0.85, 0.9);
      gash.position.set(0, 2.2, -halfD + 6.9);
      group.add(gash);

      obstacles.push({
        minX: -3.4,
        maxX: 3.4,
        minZ: -halfD + 1.0,
        maxZ: -halfD + 7.8,
      });

      // Shipping crates along left/right edges
      addBoxObstacle(2.4, 1.8, 2.4, -halfW + 3.2, -5, 0xb45309, 0.1);
      addBoxObstacle(2.2, 1.6, 2.2, halfW - 3.2, -2, 0x92400e, 0.1);
    } else if (zoneDef.id === 1) {
      // ZONE 2: Two parallel stainless-steel conveyor lines
      addBoxObstacle(2.2, 1.25, 18, -7.5, -2, 0x64748b, 0.75);
      addBoxObstacle(2.2, 1.25, 18, 7.5, -2, 0x64748b, 0.75);

      // Dark rubber conveyor tops
      const beltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
      for (const bx of [-7.5, 7.5]) {
        const belt = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 17.6), beltMat);
        belt.position.set(bx, 1.31, -2);
        group.add(belt);
      }
    } else if (zoneDef.id === 2) {
      // ZONE 3: High-Bay Cold Storage Pallet Racks
      const rackCoords = [
        [-11, -9],
        [11, -9],
        [-11, 5],
        [11, 5],
      ];
      for (const [rx, rz] of rackCoords) {
        addBoxObstacle(2.6, 6.2, 8.5, rx, rz, 0x0284c7, 0.55);
      }
    } else if (zoneDef.id === 3) {
      // ZONE 4: Executive Penthouse — Conference Table & Ruptured Golden Silo
      addBoxObstacle(3.2, 1.0, 9.0, 0, 2.5, 0x78350f, 0.15);

      const goldSilo = new THREE.Mesh(
        new THREE.CylinderGeometry(3.0, 3.0, 8.0, 22),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
      );
      goldSilo.position.set(0, 4.0, -halfD + 4.8);
      goldSilo.castShadow = true;
      group.add(goldSilo);
      obstacles.push({
        minX: -3.2,
        maxX: 3.2,
        minZ: -halfD + 1.6,
        maxZ: -halfD + 8.0,
      });
    } else if (zoneDef.id === 4) {
      // ZONE 5: Sub-Basement Incinerator & Duct Maze
      addBoxObstacle(2.6, 4.8, 16, -12, -8, 0x44403c, 0.7);
      addBoxObstacle(2.6, 4.8, 16, 12, -8, 0x44403c, 0.7);
      addBoxObstacle(16, 4.2, 2.4, 0, -4, 0x57534e, 0.7);
      addBoxObstacle(2.4, 4.5, 11, -7, 10, 0x44403c, 0.7);
      addBoxObstacle(2.4, 4.5, 11, 7, 10, 0x44403c, 0.7);

      // Glowing incinerator furnace grate on north wall
      const furnace = new THREE.Mesh(
        new THREE.BoxGeometry(8, 3.2, 0.4),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      furnace.position.set(0, 1.8, -halfD + 0.55);
      group.add(furnace);
    } else if (zoneDef.id === 5) {
      // ZONE 6: The Mega-Silo Catwalk Dome (colossal central Master Silo + radial pillars)
      const megaSilo = new THREE.Mesh(
        new THREE.CylinderGeometry(5.2, 5.8, 13.5, 28),
        new THREE.MeshStandardMaterial({ color: 0x6366f1, metalness: 0.8, roughness: 0.25 })
      );
      megaSilo.position.set(0, 6.75, -2);
      megaSilo.castShadow = true;
      group.add(megaSilo);

      const ruptureRing = new THREE.Mesh(
        new THREE.TorusGeometry(5.6, 0.5, 10, 28),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.4 })
      );
      ruptureRing.rotation.x = Math.PI / 2;
      ruptureRing.position.set(0, 2.2, -2);
      group.add(ruptureRing);

      obstacles.push({
        minX: -5.8,
        maxX: 5.8,
        minZ: -7.8,
        maxZ: 3.8,
      });

      // Radial support pillars
      const pillarAngles = [0.7, 2.4, 3.8, 5.5];
      for (const a of pillarAngles) {
        const px = Math.cos(a) * 16;
        const pz = Math.sin(a) * 15 - 2;
        addBoxObstacle(2.2, 14, 2.2, px, pz, 0x334155, 0.65);
      }
    }

    // 8. Place Leaking Valve Mounts around the room perimeter according to zoneDef.valveCount
    const valveMounts: ValveMount[] = [];
    const candidateMounts: Array<{ x: number; z: number; rotY: number }> = [
      { x: -halfW + 1.1, z: -halfD + 6.5, rotY: Math.PI / 2 },
      { x: halfW - 1.1, z: -halfD + 6.5, rotY: -Math.PI / 2 },
      { x: -halfW + 1.1, z: 5.0, rotY: Math.PI / 2 },
      { x: halfW - 1.1, z: 5.0, rotY: -Math.PI / 2 },
    ];
    for (let i = 0; i < Math.min(zoneDef.valveCount, candidateMounts.length); i++) {
      const m = candidateMounts[i];
      valveMounts.push({ id: i, x: m.x, z: m.z, rotY: m.rotY });
      obstacles.push({
        minX: m.x - 0.65,
        maxX: m.x + 0.65,
        minZ: m.z - 0.65,
        maxZ: m.z + 0.65,
      });
    }

    const spawnPosition = new THREE.Vector3(0, 1.7, halfD - 4.2);
    const zamboniParkPosition = new THREE.Vector3(0, 0, halfD - 7.5);

    return {
      group,
      obstacles,
      chutes,
      valveMounts,
      kioskPosition,
      spawnPosition,
      zamboniParkPosition,
      animatedParts,
    };
  }
}
