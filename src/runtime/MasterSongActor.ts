import * as THREE from 'three';

export type CoachAnim = 'idle' | 'bow' | 'punch' | 'kick' | 'squat' | 'hold_board' | 'cheer';

/**
 * Photorealistic animated Master Song standing on the front-left mat near Mirror Station 2.
 * Uses our clean edge-feathered transparent studio cutout (`master_song_coach_cutout.png`)
 * with grounded contact shadow, golden martial coaching ring, lively squash/stretch/lunge/cheer
 * animations, and a painted wooden pine breaking board during Warmup!
 */
export class MasterSongActor {
  public group = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private coachMesh: THREE.Mesh;
  private auraRing: THREE.Mesh;
  private boardMesh: THREE.Group;

  private anim: CoachAnim = 'idle';
  private animTimer = 0;

  constructor() {
    this.group.position.set(-2.55, 0, -2.95);
    this.group.rotation.y = 0.42;

    // Grounded elliptical contact shadow disc on the mat
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 28),
      new THREE.MeshBasicMaterial({
        color: 0x050912,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.0, 0.56, 1.0);
    shadow.position.y = 0.014;
    this.group.add(shadow);

    // Golden-cyan martial coaching ring beneath sneakers (pulses on cheer / squat!)
    this.auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.64, 36),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.022;
    this.group.add(this.auraRing);

    // Photorealistic cutout standee inside animated pivot (feet at y=0)
    const loader = new THREE.TextureLoader();
    const tex = loader.load('assets/concepts/master_song_coach_cutout.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;

    const coachMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    this.coachMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.88), coachMat);
    this.coachMesh.position.y = 0.94;
    this.bodyPivot.add(this.coachMesh);
    this.group.add(this.bodyPivot);

    // Subtle crisp floating name badge anchored near feet
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 256;
    badgeCanvas.height = 64;
    const ctx = badgeCanvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(9, 16, 30, 0.85)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 8, 236, 48, 22);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 24px "Noto Sans SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde047';
    ctx.fillText('师父 • Master Song', 128, 33);
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
    badgeSprite.position.set(0, 2.02, 0.06);
    badgeSprite.scale.set(0.95, 0.24, 1);
    this.group.add(badgeSprite);

    // Pine breaking board with painted red target bullseye held out during Warmup!
    this.boardMesh = new THREE.Group();
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.50, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xdfb882, roughness: 0.72 }),
    );
    const boardRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.52, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x9a6d3b, roughness: 0.8 }),
    );
    boardRim.position.z = -0.015;
    const ringOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.11, 0.16, 24),
      new THREE.MeshBasicMaterial({ color: 0xd92638, side: THREE.DoubleSide }),
    );
    ringOuter.position.z = 0.026;
    const bull = new THREE.Mesh(
      new THREE.CircleGeometry(0.065, 20),
      new THREE.MeshBasicMaterial({ color: 0xd92638 }),
    );
    bull.position.z = 0.026;
    this.boardMesh.add(boardRim, plank, ringOuter, bull);
    this.boardMesh.position.set(0.32, 1.15, 0.62);
    this.boardMesh.rotation.y = -0.18;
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

    let posY = 0;
    let posZ = 0;
    let rotX = 0;
    let rotZ = Math.sin(elapsed * 2.0) * 0.018;
    let scaleX = 1;
    let scaleY = 1 + Math.sin(elapsed * 2.4) * 0.012;
    let auraTarget = 0.25 + Math.sin(elapsed * 3.0) * 0.08;

    switch (this.anim) {
      case 'bow':
        rotX = 0.24;
        posY = -0.05;
        scaleY = 0.96;
        auraTarget = 0.55;
        break;
      case 'squat':
        posY = -0.10;
        scaleX = 1.12;
        scaleY = 0.80;
        auraTarget = 0.88;
        break;
      case 'punch':
      case 'kick':
        posZ = 0.22;
        rotZ = 0.06;
        scaleX = 1.04;
        auraTarget = 0.72;
        break;
      case 'hold_board':
        posZ = 0.14;
        auraTarget = 0.48;
        break;
      case 'cheer':
        posY = Math.abs(Math.sin(elapsed * 9.0)) * 0.14;
        scaleY = 1.04;
        auraTarget = 0.92;
        break;
      default:
        break;
    }

    this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, posY, 10, dt);
    this.bodyPivot.position.z = THREE.MathUtils.damp(this.bodyPivot.position.z, posZ, 10, dt);
    this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, rotX, 10, dt);
    this.bodyPivot.rotation.z = THREE.MathUtils.damp(this.bodyPivot.rotation.z, rotZ, 10, dt);
    this.bodyPivot.scale.x = THREE.MathUtils.damp(this.bodyPivot.scale.x, scaleX, 10, dt);
    this.bodyPivot.scale.y = THREE.MathUtils.damp(this.bodyPivot.scale.y, scaleY, 10, dt);

    const auraMat = this.auraRing.material as THREE.MeshBasicMaterial;
    auraMat.opacity = THREE.MathUtils.damp(auraMat.opacity, auraTarget, 8, dt);
    this.auraRing.rotation.z += dt * 1.4;
    if (this.boardMesh.visible) {
      this.boardMesh.position.y = 1.15 + Math.sin(elapsed * 3.5) * 0.025;
    }
  }
}
