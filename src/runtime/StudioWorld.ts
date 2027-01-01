import * as THREE from 'three';
import {
  makeCertificateTexture,
  makeGiantCheckTexture,
  makeGongfuScrollTexture,
  makeMirrorVirtueTexture,
  makeNumberDecalTexture,
  makeOpenNeonTexture,
  makePortalVortexTexture,
  makePuzzleMatTexture,
  makeSongsWallMuralTexture,
  makeStudioBannerTexture,
  makeVrBannerTexture,
  makeWallClockTexture,
} from './Textures';
import { buildWeaponMesh } from './WeaponMeshes';
import { STUDENT_LIST, type StudentId } from '../logic/StudentProfiles';
import type { ModelLibrary } from './ModelLibrary';
import type { WeaponId } from '../logic/WeaponCatalog';

export class StudioWorld {
  public group = new THREE.Group();
  public portalGroup = new THREE.Group();
  private portalVortex!: THREE.Mesh;
  private portalRing!: THREE.Mesh;
  private portalLight!: THREE.PointLight;
  private crackLines: THREE.Line[] = [];
  private portalIntensity = 0;

  private heavyBags: { pivot: THREE.Group; wobble: number; wobbleVel: number }[] = [];
  private ceilingFans: THREE.Group[] = [];
  private rackWeapons = new Map<WeaponId, THREE.Group>();
  private cheeringStudents: { id: StudentId; group: THREE.Group; baseY: number; phase: number }[] = [];
  private vrBannerMesh!: THREE.Mesh;
  public vrBanner = makeVrBannerTexture();

  constructor(models: ModelLibrary) {
    this.buildRoom();
    this.buildMats();
    this.buildMirrorWall();
    this.buildPortal();
    this.buildHeavyBags();
    this.buildStudioProps(models);
    this.buildWeaponsRack();
    this.buildSideStudents();
    this.buildVrBanner();
  }

  private buildRoom(): void {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.88, metalness: 0.02 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 });
    void ceilingMat;
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.3 });

    // Front upper drywall above mirrors (z = -5.6)
    const upperFront = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.0, 0.25), wallMat);
    upperFront.position.set(0, 3.45, -5.6);
    this.group.add(upperFront);

    // Side walls
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.6, 13.5), wallMat);
    leftWall.position.set(-7.5, 2.25, 0.8);
    leftWall.receiveShadow = true;
    const rightWall = leftWall.clone();
    rightWall.position.x = 7.5;
    this.group.add(leftWall, rightWall);

    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.2, 4.6, 0.25), wallMat);
    backWall.position.set(0, 2.25, 7.5);
    this.group.add(backWall);

    // White 6-panel studio door on left-front wall with "Song's KUNG FU" sign + analog wall clock above!
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.22, 1.08), trimMat);
    doorFrame.position.set(-7.36, 1.11, -3.5);
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 2.12, 0.94),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }),
    );
    doorLeaf.position.set(-7.33, 1.08, -3.5);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.25 }),
    );
    knob.position.set(-7.26, 1.0, -3.14);
    const clockMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 24),
      new THREE.MeshBasicMaterial({ map: makeWallClockTexture(), transparent: true }),
    );
    clockMesh.rotation.y = Math.PI / 2;
    clockMesh.position.set(-7.31, 2.66, -3.5);
    this.group.add(doorFrame, doorLeaf, knob, clockMesh);

    // Signature "Song's Kung Fu" black-ink sword-master wall mural on left wall
    const muralMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 2.85),
      new THREE.MeshBasicMaterial({ map: makeSongsWallMuralTexture(), transparent: true }),
    );
    muralMesh.rotation.y = Math.PI / 2;
    muralMesh.position.set(-7.33, 2.55, 0.2);
    this.group.add(muralMesh);

    // Two red-and-gold Lion Dance mask wall plaques high on right white wall
    const plaqueMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.15 });
    const plaqueGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.85 });
    for (const pz of [-2.4, 0.6]) {
      const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.08, 18), plaqueMat);
      plaque.rotation.z = Math.PI / 2;
      plaque.position.set(7.34, 3.05, pz);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 20), plaqueGold);
      trim.rotation.y = Math.PI / 2;
      trim.position.set(7.29, 3.05, pz);
      const crest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), plaqueGold);
      crest.position.set(7.25, 3.08, pz);
      this.group.add(plaque, trim, crest);
    }

    // Back wall storefront glass window & glowing red/blue "OPEN" neon sign
    const glassBack = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.65 }),
    );
    glassBack.position.set(0, 1.45, 7.34);
    glassBack.rotation.y = Math.PI;
    const openSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.56),
      new THREE.MeshBasicMaterial({ map: makeOpenNeonTexture() }),
    );
    openSign.position.set(-1.1, 2.15, 7.30);
    openSign.rotation.y = Math.PI;
    this.group.add(glassBack, openSign);

    // Ceiling with two continuous front-to-back LED strip rows + two 5-blade dark-wood ceiling fans!
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(15.4, 13.8),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 4.45, 0.9);
    this.group.add(ceil);

    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const x of [-2.6, 2.6]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 11.4), ledMat);
      strip.position.set(x, 4.40, 0.6);
      this.group.add(strip);
    }
    const fanWood = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.55 });
    const fanMetal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    for (const fz of [-1.8, 2.2]) {
      const hub = new THREE.Group();
      hub.position.set(0, 4.18, fz);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.30, 10), fanMetal);
      rod.position.y = 0.16;
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 16), fanMetal);
      hub.add(rod, motor);
      for (let b = 0; b < 5; b++) {
        const ba = (b / 5) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.72), fanWood);
        blade.position.set(Math.sin(ba) * 0.44, -0.02, Math.cos(ba) * 0.44);
        blade.rotation.y = ba;
        hub.add(blade);
      }
      this.ceilingFans.push(hub);
      this.group.add(hub);
    }

    // Centerpiece crimson/gold "宋氏功夫" banner above Mirror Wall (cleanly separated from VR bar!)
    const bannerTex = makeStudioBannerTexture();
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 1.05),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.45, metalness: 0.1 }),
    );
    banner.position.set(-0.35, 3.74, -5.44);
    this.group.add(banner);

    // Real studio calligraphy scroll "功夫之夜" + World Wushu Open Championships giant check on upper left!
    const scrollMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 0.76),
      new THREE.MeshStandardMaterial({ map: makeGongfuScrollTexture(), roughness: 0.65 }),
    );
    scrollMesh.position.set(-4.55, 3.86, -5.44);
    const checkMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.95, 0.70),
      new THREE.MeshStandardMaterial({ map: makeGiantCheckTexture(), roughness: 0.5 }),
    );
    checkMesh.position.set(-4.55, 3.04, -5.44);
    this.group.add(scrollMesh, checkMesh);

    // Framed Wushu certificates cluster above right stations (6-8)
    for (let i = 0; i < 4; i++) {
      const certTex = makeCertificateTexture(i);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.84, 0.04),
        new THREE.MeshStandardMaterial({ map: certTex, roughness: 0.4 }),
      );
      frame.position.set(3.25 + i * 0.82, 3.15 + (i % 2) * 0.08, -5.45);
      this.group.add(frame);
    }

    // Red-and-gold Wushu wall pennant banners on side walls
    const pennantMat = new THREE.MeshStandardMaterial({ color: 0xa61c2b, roughness: 0.65 });
    for (const z of [-0.5, 3.0]) {
      const lp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.75), pennantMat);
      lp.position.set(-7.34, 2.55, z);
      const rp = lp.clone();
      rp.position.x = 7.34;
      this.group.add(lp, rp);
    }
  }

  private buildMats(): void {
    const texBlue = makePuzzleMatTexture(false);
    const texRed = makePuzzleMatTexture(true);
    const matBlue = new THREE.MeshStandardMaterial({ map: texBlue, roughness: 0.68, metalness: 0.04 });
    const matRed = new THREE.MeshStandardMaterial({ map: texRed, roughness: 0.68, metalness: 0.04 });
    const tileGeo = new THREE.BoxGeometry(1.02, 0.05, 1.02);

    // 14m × 12m interlocking royal-blue & crimson-red training lanes
    for (let ix = -7; ix <= 6; ix++) {
      for (let iz = -5; iz <= 6; iz++) {
        // Center lane strip + outer framing stripe in crimson red (mirrors Song's Studio!)
        const x = ix + 0.5;
        const z = iz + 0.5;
        const isRedLane =
          (Math.abs(x) < 1.02 && iz >= -4 && iz <= 4) ||
          Math.abs(ix + 0.5) >= 3.5 && Math.abs(ix + 0.5) <= 4.6;
        const isBorder = iz === -5 || iz === 6;
        const useRed = isRedLane && !isBorder;
        const tile = new THREE.Mesh(tileGeo, useRed ? matRed : matBlue);
        tile.position.set(x, -0.025, z);
        tile.receiveShadow = true;
        this.group.add(tile);
      }
    }

    // Crisp subtle lane marker pads at player combat position (z = +2.8)
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    for (const lane of [-1, 0, 1]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.50, 28), padMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(lane * 2.05, 0.008, 2.8);
      this.group.add(ring);
    }
  }

  private buildMirrorWall(): void {
    const mirrorMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.52,
      roughness: 0.20,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.82,
      roughness: 0.28,
    });

    const panelCount = 8;
    const panelW = 1.75;
    const totalW = panelCount * panelW;
    for (let i = 0; i < panelCount; i++) {
      const px = -totalW / 2 + panelW / 2 + i * panelW;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(panelW - 0.05, 2.42), mirrorMat);
      glass.position.set(px, 1.24, -5.48);
      this.group.add(glass);

      // Aluminum divider strip
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.48, 0.06), frameMat);
      seam.position.set(px - panelW / 2, 1.24, -5.47);
      this.group.add(seam);

      // Bold red vinyl station number (1..8) near lower edge of each mirror!
      const numTex = makeNumberDecalTexture(i + 1);
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.48),
        new THREE.MeshBasicMaterial({ map: numTex, transparent: true }),
      );
      decal.position.set(px + 0.52, 0.55, -5.45);
      this.group.add(decal);
    }

    // Final right divider + top/bottom aluminum rails
    const rightSeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.48, 0.06), frameMat);
    rightSeam.position.set(totalW / 2, 1.24, -5.47);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.12, 0.08, 0.08), frameMat);
    topRail.position.set(0, 2.47, -5.47);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.12, 0.08, 0.08), frameMat);
    botRail.position.set(0, 0.04, -5.47);
    this.group.add(rightSeam, topRail, botRail);

    // Bold red dojo virtue decals across the top edge of the mirrors (from real studio photos!)
    const virtues: [string, number][] = [
      ['Discipline', -5.1],
      ['Self-Confidence', -1.8],
      ['Respect', 1.8],
      ['Honesty', 5.1],
    ];
    for (const [word, vx] of virtues) {
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, 0.40),
        new THREE.MeshBasicMaterial({ map: makeMirrorVirtueTexture(word), transparent: true }),
      );
      decal.position.set(vx, 2.24, -5.44);
      this.group.add(decal);
    }
  }

  private buildPortal(): void {
    this.portalGroup.position.set(0, 1.38, -5.36);

    // Glowing swirling vortex plane inside mirror portal
    const vortexTex = makePortalVortexTexture();
    this.portalVortex = new THREE.Mesh(
      new THREE.CircleGeometry(1.85, 40),
      new THREE.MeshBasicMaterial({ map: vortexTex, transparent: true, opacity: 0.0, side: THREE.DoubleSide }),
    );
    this.portalGroup.add(this.portalVortex);

    // Ornate cyan-and-gold Chinese cloud portal frame
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe7bd54,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.25,
    });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.1,
      metalness: 0.5,
      roughness: 0.2,
    });

    this.portalRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.09, 14, 48), cyanMat);
    this.portalGroup.add(this.portalRing);

    const frameOuter = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.045, 10, 48), goldMat);
    this.portalGroup.add(frameOuter);

    // Corner cloud brackets
    for (const [cx, cy] of [[-1.7, 1.1], [1.7, 1.1], [-1.7, -1.1], [1.7, -1.1]]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.14), goldMat);
      cap.position.set(cx, cy, 0.04);
      this.portalGroup.add(cap);
    }

    // Cracks radiating from Mirror 8
    const crackMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(0, 0, 0.02),
        new THREE.Vector3(Math.cos(a) * 0.9, Math.sin(a) * 0.7, 0.03),
        new THREE.Vector3(Math.cos(a + 0.18) * 1.9, Math.sin(a - 0.12) * 1.4, 0.04),
      ];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), crackMat.clone());
      this.crackLines.push(line);
      this.portalGroup.add(line);
    }

    this.portalLight = new THREE.PointLight(0x22d3ee, 0, 14);
    this.portalLight.position.set(0, 0, 1.4);
    this.portalGroup.add(this.portalLight);

    this.portalGroup.scale.setScalar(0.01);
    this.group.add(this.portalGroup);
  }

  private buildHeavyBags(): void {
    const blackLeather = new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: 0.48, metalness: 0.15 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.72, metalness: 0.1 });
    const silverBand = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.75 });

    const positions: [number, number][] = [
      [-5.3, -2.5],
      [-5.45, -0.6],
      [-5.3, 1.3],
    ];
    for (const [x, z] of positions) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.34, 18), baseMat);
      base.position.set(x, 0.17, z);
      base.castShadow = true;
      this.group.add(base);

      const pivot = new THREE.Group();
      pivot.position.set(x, 0.34, z);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.32, 12), baseMat);
      neck.position.y = 0.16;
      const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.18, 20), blackLeather);
      bag.position.y = 0.90;
      bag.castShadow = true;
      const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.224, 0.011, 8, 22), silverBand);
      band1.rotation.x = Math.PI / 2;
      band1.position.y = 1.28;
      const band2 = band1.clone();
      band2.position.y = 1.20;
      pivot.add(neck, bag, band1, band2);
      this.group.add(pivot);
      this.heavyBags.push({ pivot, wobble: 0, wobbleVel: 0 });
    }
  }

  public bumpNearestBag(): void {
    for (const b of this.heavyBags) {
      b.wobbleVel += 2.2 + Math.random() * 1.4;
    }
  }

  private buildStudioProps(models: ModelLibrary): void {
    // Stacked navy-blue landing/crash mats on right floor (authentic studio detail!)
    const crashMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.62 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 1.2), crashMat);
      m.position.set(5.45, 0.11 + i * 0.225, -3.5 + (i % 2) * 0.05);
      m.castShadow = true;
      m.receiveShadow = true;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.35), strapMat);
      handle.position.set(4.59, 0.11 + i * 0.225, -3.5);
      this.group.add(m, handle);
    }

    // Pine breaking board stack beside Master Song
    const pineMat = new THREE.MeshStandardMaterial({ color: 0xdeb887, roughness: 0.78 });
    for (let i = 0; i < 5; i++) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.24), pineMat);
      board.position.set(-3.9, 0.02 + i * 0.032, -3.45);
      board.rotation.y = (i - 2) * 0.06;
      this.group.add(board);
    }

    // Wing Chun Wooden Dummy (loads GLB if ready, crisp procedural fallback!)
    const dummyAnchor = new THREE.Group();
    dummyAnchor.position.set(4.6, 0, -0.9);
    dummyAnchor.rotation.y = -0.65;
    const dummyWood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.52 });
    const dBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.08, 16), dummyWood);
    dBase.position.y = 0.04;
    const dPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.56, 16), dummyWood);
    dPost.position.y = 0.84;
    dPost.castShadow = true;
    dummyAnchor.add(dBase, dPost);
    for (const [ax, ay, az, ry] of [[-0.08, 1.18, 0.22, -0.18], [0.08, 1.14, 0.22, 0.18], [0, 0.94, 0.24, 0]]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 10), dummyWood);
      arm.rotation.set(Math.PI / 2, 0, ry);
      arm.position.set(ax, ay, az);
      dummyAnchor.add(arm);
    }
    this.group.add(dummyAnchor);
    models.tryReplace(dummyAnchor, 'wooden_dummy', 1.65);

    // Gold Wushu Trophy Stand
    const trophyStand = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.88, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x4b2c1a, roughness: 0.6 }),
    );
    trophyStand.position.set(5.9, 0.44, 0.6);
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.28, 16), cupMat);
    cup.position.set(5.9, 1.06, 0.6);
    this.group.add(trophyStand, cup);
  }

  private buildWeaponsRack(): void {
    const rack = new THREE.Group();
    rack.position.set(3.55, 0, -2.65);
    rack.rotation.y = -0.58;
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d361d, roughness: 0.55 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.56, 0.09), woodMat);
    p1.position.set(-0.52, 0.78, 0);
    const p2 = p1.clone();
    p2.position.x = 0.52;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.07), woodMat);
    b1.position.set(0, 1.38, 0);
    const b2 = b1.clone();
    b2.position.y = 0.35;
    rack.add(p1, p2, b1, b2);

    // Display the 4 unlockable weapons visibly on the rack!
    const layout: { id: WeaponId; y: number; scale: number; rotZ: number }[] = [
      { id: 'staff', y: 1.35, scale: 0.78, rotZ: Math.PI / 2 },
      { id: 'broadsword', y: 1.05, scale: 0.92, rotZ: Math.PI / 2 },
      { id: 'fan', y: 0.76, scale: 0.9, rotZ: Math.PI / 2 },
      { id: 'daggers', y: 0.48, scale: 0.95, rotZ: Math.PI / 2 },
    ];
    for (const item of layout) {
      const m = buildWeaponMesh(item.id);
      m.position.set(0, item.y, 0.14);
      m.rotation.z = item.rotZ;
      m.scale.setScalar(item.scale);
      rack.add(m);
      this.rackWeapons.set(item.id, m);
    }

    this.group.add(rack);
  }

  public setUnlockedRackVisibility(unlocked: WeaponId[]): void {
    for (const [id, mesh] of this.rackWeapons.entries()) {
      mesh.visible = !unlocked.includes(id);
    }
  }

  private buildSideStudents(): void {
    const slots: [number, number][] = [
      [-4.2, 2.3],
      [4.2, 2.3],
    ];
    STUDENT_LIST.forEach((s, idx) => {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.72 });
      const sashMat = new THREE.MeshStandardMaterial({ color: s.sashColor, roughness: 0.45 });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.65 });

      const scale = s.heightM / 1.55;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36 * scale, 0.48 * scale, 0.22 * scale), bodyMat);
      torso.position.y = 0.88 * scale;
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.39 * scale, 0.09 * scale, 0.25 * scale), sashMat);
      sash.position.y = 0.66 * scale;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * scale, 0.068 * scale, 0.56 * scale, 10), bodyMat);
      legL.position.set(-0.11 * scale, 0.30 * scale, 0);
      const legR = legL.clone();
      legR.position.x = 0.11 * scale;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15 * scale, 14, 12), skinMat);
      head.position.y = 1.28 * scale;
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.155 * scale, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0x1f1918, roughness: 0.85 }),
      );
      hair.scale.set(1, 0.68, 1);
      hair.position.set(0, 1.35 * scale, -0.02 * scale);

      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.05 * scale, 0.42 * scale, 8), bodyMat);
      armL.position.set(-0.26 * scale, 0.94 * scale, 0.06 * scale);
      armL.rotation.z = 0.6;
      const armR = armL.clone();
      armR.position.x = 0.26 * scale;
      armR.rotation.z = -0.6;

      g.add(torso, sash, legL, legR, head, hair, armL, armR);
      const pos = slots[idx % slots.length];
      g.position.set(pos[0], 0, pos[1]);
      g.rotation.y = pos[0] < 0 ? 1.15 : -1.15;
      this.group.add(g);
      this.cheeringStudents.push({ id: s.id, group: g, baseY: 0, phase: idx * 1.9 });
    });
  }

  public setActivePlayer(studentId: StudentId): void {
    const others = this.cheeringStudents.filter((c) => c.id !== studentId);
    const posSlots: [number, number][] = [[-4.15, 2.35], [4.15, 2.35]];
    this.cheeringStudents.forEach((c) => {
      if (c.id === studentId) {
        c.group.visible = false;
      } else {
        const slotIdx = others.indexOf(c);
        c.group.visible = true;
        c.group.position.set(posSlots[slotIdx][0], 0, posSlots[slotIdx][1]);
        c.group.rotation.y = posSlots[slotIdx][0] < 0 ? 1.15 : -1.15;
      }
    });
  }

  private buildVrBanner(): void {
    this.vrBannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 0.56),
      new THREE.MeshBasicMaterial({ map: this.vrBanner.tex }),
    );
    this.vrBannerMesh.position.set(-0.35, 2.86, -5.41);
    this.vrBannerMesh.visible = false;
    this.group.add(this.vrBannerMesh);
  }

  public setVrHudVisible(visible: boolean): void {
    if (this.vrBannerMesh) this.vrBannerMesh.visible = visible;
  }

  public setPortalOpen(open: boolean): void {
    this.portalIntensity = open ? 1 : 0;
  }

  public update(dt: number, elapsed: number): void {
    // Animate portal reveal, spin, and glowing energy pulse
    const targetScale = this.portalIntensity > 0 ? 1.0 : 0.01;
    const s = THREE.MathUtils.damp(this.portalGroup.scale.x, targetScale, 3.8, dt);
    this.portalGroup.scale.setScalar(s);
    this.portalGroup.visible = s > 0.03;

    const vortexMat = this.portalVortex.material as THREE.MeshBasicMaterial;
    vortexMat.opacity = THREE.MathUtils.damp(vortexMat.opacity, this.portalIntensity * 0.94, 4.0, dt);
    this.portalVortex.rotation.z -= dt * 1.15;
    this.portalRing.rotation.z += dt * 0.45;
    this.portalLight.intensity = THREE.MathUtils.damp(
      this.portalLight.intensity,
      this.portalIntensity * (18 + Math.sin(elapsed * 5.2) * 5),
      4.5,
      dt,
    );
    for (const ln of this.crackLines) {
      const m = ln.material as THREE.LineBasicMaterial;
      m.opacity = THREE.MathUtils.damp(m.opacity, this.portalIntensity * 0.85, 4.0, dt);
    }

    // Spring wobble on Wavemaster heavy bags
    for (const b of this.heavyBags) {
      const acc = -b.wobble * 22 - b.wobbleVel * 3.8;
      b.wobbleVel += acc * dt;
      b.wobble += b.wobbleVel * dt;
      b.pivot.rotation.z = b.wobble * 0.25;
      b.pivot.rotation.x = Math.sin(elapsed * 1.1) * b.wobble * 0.08;
    }

    // Subtle cheer bobbing on side sibling students
    for (const c of this.cheeringStudents) {
      if (!c.group.visible) continue;
      c.group.position.y = Math.abs(Math.sin(elapsed * 3.1 + c.phase)) * 0.06;
    }

    // Gentle spin on the two real-studio 5-blade ceiling fans
    for (const fan of this.ceilingFans) {
      fan.rotation.y += dt * 1.4;
    }
  }
}
