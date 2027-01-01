import * as THREE from 'three';

export type CoachAnim = 'idle' | 'bow' | 'punch' | 'kick' | 'squat' | 'hold_board' | 'cheer';
export type CoachPose = 'ready' | 'stance' | 'cheer';

interface QueuedMove {
  x: number;
  z: number;
  yaw: number | null;
  speed: number;
  delay: number;
  pose?: CoachPose;
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Photorealistic animated Master Song (宋春旭) with real-likeness multi-pose cutouts
 * (`ready`, `stance`, `cheer`), smooth mat locomotion & stride footwork, player-facing yaw,
 * grounded contact shadow, golden martial coaching ring, and a painted wooden pine breaking board!
 */
export class MasterSongActor {
  public group = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private coachMesh: THREE.Mesh;
  private coachMat: THREE.MeshBasicMaterial;
  private poseTextures: Record<CoachPose, THREE.Texture>;
  private auraRing: THREE.Mesh;
  private boardMesh: THREE.Group;

  private anim: CoachAnim = 'idle';
  private animTimer = 0;
  private pose: CoachPose = 'ready';
  private manualPoseOverride: CoachPose | null = null;

  private targetPos = new THREE.Vector3(-1.55, 0, -2.2);
  private targetYaw: number | null = null;
  private lookTarget = new THREE.Vector2(0, 2.8);
  private moveSpeed = 3.4;
  private walkPhase = 0;
  private moving = false;
  private queuedTarget: QueuedMove | null = null;

  constructor() {
    this.group.position.copy(this.targetPos);
    this.group.rotation.y = 0.25;

    // Grounded elliptical contact shadow disc on the mat
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 28),
      new THREE.MeshBasicMaterial({
        color: 0x050912,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.05, 0.56, 1.0);
    shadow.position.y = 0.014;
    this.group.add(shadow);

    // Golden-cyan martial coaching ring beneath sneakers (pulses on move / cheer / squat!)
    this.auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.69, 36),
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

    // Load all 3 clean feet-aligned 768x1024 transparent cutouts
    const loader = new THREE.TextureLoader();
    const loadTex = (url: string) => {
      const tex = loader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return tex;
    };
    this.poseTextures = {
      ready: loadTex('assets/concepts/master_song_coach_cutout.png'),
      stance: loadTex('assets/sprites/master_song_stance_cutout.png'),
      cheer: loadTex('assets/sprites/master_song_cheer_cutout.png'),
    };

    this.coachMat = new THREE.MeshBasicMaterial({
      map: this.poseTextures.ready,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    // 3:4 aspect matching 768x1024 canvas so wide bow stances never clip horizontally
    this.coachMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.92), this.coachMat);
    this.coachMesh.position.y = 0.96;
    this.bodyPivot.add(this.coachMesh);
    this.group.add(this.bodyPivot);

    // Subtle crisp floating name badge anchored above head
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 288;
    badgeCanvas.height = 64;
    const ctx = badgeCanvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(9, 16, 30, 0.85)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 8, 268, 48, 22);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 24px "Noto Sans SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde047';
    ctx.fillText('宋师父 • Master Song', 144, 33);
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
    badgeSprite.position.set(0, 2.04, 0.06);
    badgeSprite.scale.set(1.06, 0.24, 1);
    this.group.add(badgeSprite);

    // Pine breaking board with painted red target bullseye held directly in front during Warmup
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
    this.boardMesh.position.set(0.0, 1.16, 0.58);
    this.boardMesh.rotation.y = 0;
    this.boardMesh.visible = false;
    this.group.add(this.boardMesh);
  }

  public setPose(pose: CoachPose): void {
    this.manualPoseOverride = pose;
    this.applyPoseTexture(pose);
  }

  private applyPoseTexture(pose: CoachPose): void {
    if (this.pose === pose) return;
    this.pose = pose;
    this.coachMat.map = this.poseTextures[pose];
    this.coachMat.needsUpdate = true;
  }

  public moveTo(x: number, z: number, speed = 3.4, yaw: number | null = null): void {
    this.queuedTarget = null;
    this.targetPos.set(x, 0, z);
    this.moveSpeed = Math.max(0.5, speed);
    this.targetYaw = yaw;
  }

  public scheduleMoveTo(
    delay: number,
    x: number,
    z: number,
    speed = 3.4,
    yaw: number | null = null,
    pose?: CoachPose,
  ): void {
    this.queuedTarget = { x, z, yaw, speed, delay, pose };
  }

  public teleportTo(x: number, z: number, yaw = 0): void {
    this.queuedTarget = null;
    this.group.position.set(x, 0, z);
    this.targetPos.set(x, 0, z);
    this.targetYaw = yaw;
    this.group.rotation.y = yaw;
    this.moving = false;
  }

  public setLookTarget(x: number, z: number): void {
    this.lookTarget.set(x, z);
  }

  public getPosition(): { x: number; z: number } {
    return {
      x: Math.round(this.group.position.x * 100) / 100,
      z: Math.round(this.group.position.z * 100) / 100,
    };
  }

  public getPose(): CoachPose {
    return this.pose;
  }

  public isMoving(): boolean {
    return this.moving;
  }

  public play(anim: CoachAnim, duration = 1.1): void {
    this.anim = anim;
    this.animTimer = duration;
    this.manualPoseOverride = null;
  }

  public setHoldingBoard(visible: boolean): void {
    this.boardMesh.visible = visible;
    if (visible && this.anim === 'idle') this.anim = 'hold_board';
    if (!visible && this.anim === 'hold_board') this.anim = 'idle';
  }

  public getBoardWorldPos(): THREE.Vector3 {
    const v = new THREE.Vector3();
    this.boardMesh.getWorldPosition(v);
    return v;
  }

  public update(dt: number, elapsed: number): void {
    // 1. Handle scheduled follow-up movement
    if (this.queuedTarget) {
      this.queuedTarget.delay -= dt;
      if (this.queuedTarget.delay <= 0) {
        const q = this.queuedTarget;
        this.queuedTarget = null;
        this.targetPos.set(q.x, 0, q.z);
        this.moveSpeed = Math.max(0.5, q.speed);
        this.targetYaw = q.yaw;
        if (q.pose) this.setPose(q.pose);
      }
    }

    // 2. Smooth waypoint locomotion with gentle arrival deceleration
    const dx = this.targetPos.x - this.group.position.x;
    const dz = this.targetPos.z - this.group.position.z;
    const dist = Math.hypot(dx, dz);
    let strideBounce = 0;
    let strideTilt = 0;

    if (dist > 0.04) {
      this.moving = true;
      const arrivalScale = dist < 0.45 ? Math.max(0.35, dist / 0.45) : 1.0;
      const step = Math.min(dist, this.moveSpeed * arrivalScale * dt);
      this.group.position.x += (dx / dist) * step;
      this.group.position.z += (dz / dist) * step;

      this.walkPhase += dt * (8.5 + this.moveSpeed * 1.1);
      strideBounce = Math.abs(Math.sin(this.walkPhase)) * 0.095;
      strideTilt = Math.sin(this.walkPhase) * 0.048 * (dx >= 0 ? -1 : 1);
    } else {
      this.moving = false;
    }

    // 3. Smooth shortest-angle yaw toward explicit targetYaw or live player position
    const desiredYaw =
      this.targetYaw !== null
        ? this.targetYaw
        : Math.atan2(
            this.lookTarget.x - this.group.position.x,
            this.lookTarget.y - this.group.position.z,
          );
    const angleDiff = shortestAngleDiff(this.group.rotation.y, desiredYaw);
    this.group.rotation.y += angleDiff * (1 - Math.exp(-8.5 * dt));

    // 4. Animation timer & pose texture selection
    if (this.animTimer > 0) {
      this.animTimer -= dt;
      if (this.animTimer <= 0) {
        this.anim = this.boardMesh.visible ? 'hold_board' : 'idle';
        this.manualPoseOverride = null;
      }
    }

    if (this.manualPoseOverride) {
      this.applyPoseTexture(this.manualPoseOverride);
    } else if (this.anim === 'squat' || this.anim === 'punch' || this.anim === 'kick') {
      this.applyPoseTexture('stance');
    } else if (this.anim === 'cheer' || this.anim === 'hold_board') {
      this.applyPoseTexture('cheer');
    } else {
      this.applyPoseTexture('ready');
    }

    let posY = strideBounce;
    let posZ = 0;
    let rotX = 0;
    let rotZ = Math.sin(elapsed * 2.0) * 0.016 + strideTilt;
    let scaleX = 1;
    let scaleY = 1 + Math.sin(elapsed * 2.4) * 0.012;
    let auraTarget = this.moving ? 0.72 : 0.25 + Math.sin(elapsed * 3.0) * 0.08;

    switch (this.anim) {
      case 'bow':
        rotX = 0.24;
        posY += -0.04;
        scaleY = 0.96;
        auraTarget = 0.58;
        break;
      case 'squat':
        posY += -0.08;
        scaleX = 1.08;
        scaleY = 0.88;
        auraTarget = 0.90;
        break;
      case 'punch':
      case 'kick':
        posZ = 0.22;
        rotZ += 0.05;
        scaleX = 1.04;
        auraTarget = 0.78;
        break;
      case 'hold_board':
        posZ = 0.12;
        auraTarget = this.moving ? 0.76 : 0.52;
        break;
      case 'cheer':
        posY += Math.abs(Math.sin(elapsed * 9.0)) * 0.14;
        scaleY = 1.04;
        auraTarget = 0.94;
        break;
      default:
        break;
    }

    this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, posY, 12, dt);
    this.bodyPivot.position.z = THREE.MathUtils.damp(this.bodyPivot.position.z, posZ, 10, dt);
    this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, rotX, 10, dt);
    this.bodyPivot.rotation.z = THREE.MathUtils.damp(this.bodyPivot.rotation.z, rotZ, 10, dt);
    this.bodyPivot.scale.x = THREE.MathUtils.damp(this.bodyPivot.scale.x, scaleX, 10, dt);
    this.bodyPivot.scale.y = THREE.MathUtils.damp(this.bodyPivot.scale.y, scaleY, 10, dt);

    const auraMat = this.auraRing.material as THREE.MeshBasicMaterial;
    auraMat.opacity = THREE.MathUtils.damp(auraMat.opacity, auraTarget, 8, dt);
    this.auraRing.rotation.z += dt * (this.moving ? 3.2 : 1.4);
    if (this.boardMesh.visible) {
      this.boardMesh.position.y = 1.16 + Math.sin(elapsed * 3.5) * 0.025;
    }
  }
}
