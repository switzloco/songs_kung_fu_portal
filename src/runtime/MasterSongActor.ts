import * as THREE from 'three';

export type CoachAnim = 'idle' | 'bow' | 'punch' | 'kick' | 'squat' | 'hold_board' | 'cheer';

/**
 * Articulated 3D Master Song standing on the front-left mat near Mirror Station 2.
 * Inspired by Song's Kung Fu Studio: black tee with gold chest crest, black Kung Fu
 * pants, black athletic sneakers, short high-fade hair, warm encouraging posture.
 * Holds pine breaking boards during the 40s Warmup!
 */
export class MasterSongActor {
  public group = new THREE.Group();
  private hips = new THREE.Group();
  private torso = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private boardMesh: THREE.Mesh;

  private anim: CoachAnim = 'idle';
  private animTimer = 0;

  constructor() {
    this.group.position.set(-2.75, 0, -3.15);
    this.group.rotation.y = 0.52;

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xefc098, roughness: 0.62 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x191b22, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe7bd54, metalness: 0.75, roughness: 0.28 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1f222b, roughness: 0.6 });

    this.hips.position.y = 0.92;
    this.group.add(this.hips);

    // Legs
    this.leftLeg.position.set(-0.14, 0, 0);
    this.rightLeg.position.set(0.14, 0, 0);
    const legGeo = new THREE.CylinderGeometry(0.09, 0.08, 0.80, 12);
    const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
    lLegMesh.position.y = -0.40;
    lLegMesh.castShadow = true;
    const rLegMesh = lLegMesh.clone();
    const shoeGeo = new THREE.BoxGeometry(0.13, 0.09, 0.24);
    const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
    lShoe.position.set(0, -0.84, 0.05);
    const rShoe = lShoe.clone();
    this.leftLeg.add(lLegMesh, lShoe);
    this.rightLeg.add(rLegMesh, rShoe);
    this.hips.add(this.leftLeg, this.rightLeg);

    // Torso
    this.torso.position.y = 0.02;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.26), shirtMat);
    chest.position.y = 0.28;
    chest.castShadow = true;
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 14), goldMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0.11, 0.36, 0.135);
    // Rounded shoulders, neck, and Kung Fu sash belt
    const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), shirtMat);
    shoulderL.position.set(-0.26, 0.50, 0);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.26;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.12, 12), skinMat);
    neck.position.set(0, 0.60, 0);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.28), pantsMat);
    belt.position.set(0, 0.02, 0);
    const beltKnot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.05), goldMat);
    beltKnot.position.set(0, -0.05, 0.145);
    this.torso.add(chest, crest, shoulderL, shoulderR, neck, belt, beltKnot);

    // Head with clean high-fade haircut + expressive eyebrows
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 16), skinMat);
    head.position.set(0, 0.75, 0);
    head.castShadow = true;
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.25), hairMat);
    hairTop.position.set(0, 0.89, -0.01);
    const browGeo = new THREE.BoxGeometry(0.055, 0.014, 0.015);
    const browL = new THREE.Mesh(browGeo, hairMat);
    browL.position.set(-0.055, 0.80, 0.15);
    browL.rotation.z = 0.12;
    const browR = browL.clone();
    browR.position.x = 0.055;
    browR.rotation.z = -0.12;
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.008, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.70, 0.15);
    const eyeGeo = new THREE.SphereGeometry(0.018, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x16161c });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.055, 0.76, 0.15);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.055;
    this.torso.add(head, hairTop, browL, browR, smile, eyeL, eyeR);

    // Arms + watch
    this.leftArm.position.set(-0.31, 0.48, 0);
    this.rightArm.position.set(0.31, 0.48, 0);
    const armGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.56, 10);
    const la = new THREE.Mesh(armGeo, skinMat);
    la.position.y = -0.25;
    const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.22, 10), shirtMat);
    sleeveL.position.y = -0.07;
    const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 }));
    watch.position.y = -0.44;
    this.leftArm.add(la, sleeveL, watch);

    const ra = la.clone();
    const sleeveR = sleeveL.clone();
    this.rightArm.add(ra, sleeveR);
    this.torso.add(this.leftArm, this.rightArm);
    this.hips.add(this.torso);

    // Pine breaking board held forward during Warmup!
    this.boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.48, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xdeb887, roughness: 0.75 }),
    );
    this.boardMesh.position.set(0, 1.18, 0.58);
    this.boardMesh.visible = false;
    this.group.add(this.boardMesh);
  }

  public play(anim: CoachAnim, duration = 1.1): void {
    this.anim = anim;
    this.animTimer = duration;
  }

  public setHoldingBoard(visible: boolean): void {
    this.boardMesh.visible = visible;
    if (visible && this.anim === 'idle') this.anim = 'hold_board';
  }

  public getBoardWorldPos(): THREE.Vector3 {
    const v = new THREE.Vector3();
    this.boardMesh.getWorldPosition(v);
    return v;
  }

  public update(dt: number, elapsed: number): void {
    if (this.animTimer > 0) {
      this.animTimer -= dt;
      if (this.animTimer <= 0) {
        this.anim = this.boardMesh.visible ? 'hold_board' : 'idle';
      }
    }

    let hipY = 0.92 + Math.sin(elapsed * 2.5) * 0.025;
    let torsoRx = 0;
    let lArmRx = -0.15;
    let rArmRx = -0.15;
    let lArmRz = 0.14;
    let rArmRz = -0.14;
    let lLegRx = 0;
    let rLegRx = 0;

    switch (this.anim) {
      case 'bow':
        torsoRx = 0.45;
        lArmRx = -1.1;
        rArmRx = -1.1;
        break;
      case 'squat':
        hipY = 0.64;
        lLegRx = -0.35;
        rLegRx = -0.35;
        lArmRx = -1.2;
        rArmRx = -1.2;
        break;
      case 'punch':
        rArmRx = -1.55;
        lArmRx = -0.9;
        break;
      case 'kick':
        rLegRx = -1.35;
        lArmRx = -0.6;
        rArmRx = -0.6;
        break;
      case 'hold_board':
        lArmRx = -1.42;
        rArmRx = -1.42;
        lArmRz = -0.18;
        rArmRz = 0.18;
        break;
      case 'cheer':
        lArmRx = -2.4 + Math.sin(elapsed * 12) * 0.25;
        rArmRx = -2.4 - Math.sin(elapsed * 12) * 0.25;
        hipY = 0.92 + Math.abs(Math.sin(elapsed * 8)) * 0.08;
        break;
      default:
        lArmRx = -0.5 + Math.sin(elapsed * 2.2) * 0.08;
        rArmRx = -0.5 - Math.sin(elapsed * 2.2) * 0.08;
        break;
    }

    this.hips.position.y = THREE.MathUtils.damp(this.hips.position.y, hipY, 10, dt);
    this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, torsoRx, 10, dt);
    this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, lArmRx, 12, dt);
    this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, rArmRx, 12, dt);
    this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, lArmRz, 12, dt);
    this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, rArmRz, 12, dt);
    this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, lLegRx, 10, dt);
    this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, rLegRx, 10, dt);
  }
}
