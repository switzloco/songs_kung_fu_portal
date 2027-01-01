import * as THREE from 'three';
import { buildWeaponMesh } from './WeaponMeshes';
import { STUDENT_PROFILES, type StudentId } from '../logic/StudentProfiles';
import type { Posture } from '../logic/CombatRules';
import type { WeaponId } from '../logic/WeaponCatalog';

/**
 * Player Kung Fu Rig:
 * - First-Person POV (default, Meta Quest ready): visible 3D hands with student sash
 *   wristbands, active weapon mesh swinging across view, and kicking sneaker arc!
 * - Third-Person Hero Cam (`V` key toggle): full articulated 3D Hugo / Alma / Valentine
 *   body standing on the blue/red mats performing punches, kicks, and horse-stance squats!
 */
export class StudentRig {
  public povGroup = new THREE.Group();
  public bodyGroup = new THREE.Group();

  private leftHand = new THREE.Group();
  private rightHand = new THREE.Group();
  private kickFoot = new THREE.Mesh();
  private leftWeaponMount = new THREE.Group();
  private weaponMount = new THREE.Group();
  private currentWeaponMesh: THREE.Group | null = null;
  private currentWeaponId: WeaponId = 'fists';

  private bodyTorso = new THREE.Mesh();
  private bodySash = new THREE.Mesh();
  private wristMatL = new THREE.MeshStandardMaterial({ color: 0x2e7bff, roughness: 0.4 });
  private wristMatR = new THREE.MeshStandardMaterial({ color: 0x2e7bff, roughness: 0.4 });

  private punchTimer = 0;
  private punchSide = 1;
  private comboStep = 0;
  private kickTimer = 0;
  private swingTimer = 0;
  private mabuAura: THREE.Mesh;

  constructor() {
    this.buildPov();
    this.buildThirdPersonBody();

    // Glowing gold ring on floor underneath player during Horse Stance (马步) squat!
    this.mabuAura = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, side: THREE.DoubleSide }),
    );
    this.mabuAura.rotation.x = -Math.PI / 2;
    this.mabuAura.position.y = 0.02;
    this.bodyGroup.add(this.mabuAura);
  }

  private buildPov(): void {
    const skin = new THREE.MeshStandardMaterial({ color: 0xefc098, roughness: 0.56 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1b1e28, roughness: 0.78 });
    const makeHand = (wristMat: THREE.MeshStandardMaterial, side: -1 | 1) => {
      const h = new THREE.Group();
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), skin);
      fist.scale.set(1.06, 0.92, 1.18);
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skin);
      thumb.position.set(-side * 0.052, 0.012, -0.02);
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.050, 0.085, 14), wristMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.z = 0.085;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.24, 14), sleeveMat);
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.z = 0.22;
      h.add(fist, thumb, wrap, sleeve);
      return h;
    };

    this.leftHand = makeHand(this.wristMatL, -1);
    this.leftHand.position.set(-0.38, -0.31, -0.62);
    this.rightHand = makeHand(this.wristMatR, 1);
    this.rightHand.position.set(0.38, -0.31, -0.62);

    this.leftWeaponMount.position.set(-0.02, 0.04, -0.06);
    this.leftHand.add(this.leftWeaponMount);
    this.weaponMount.position.set(0.02, 0.04, -0.06);
    this.rightHand.add(this.weaponMount);

    // Kicking boot sweeping up from bottom of view on Space/K
    this.kickFoot = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }),
    );
    this.kickFoot.position.set(0.08, -0.95, -0.35);
    this.kickFoot.visible = false;

    this.povGroup.add(this.leftHand, this.rightHand, this.kickFoot);
    this.setWeapon('fists');
  }

  private buildThirdPersonBody(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x181a22, roughness: 0.72 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xefc098, roughness: 0.62 });
    this.bodyTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), bodyMat);
    this.bodyTorso.position.y = 0.96;
    this.bodyTorso.castShadow = true;

    this.bodySash = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.11, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x2e7bff, roughness: 0.45 }),
    );
    this.bodySash.position.y = 0.72;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), skinMat);
    head.position.y = 1.40;
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.8 }),
    );
    hair.scale.set(1, 0.68, 1);
    hair.position.set(0, 1.47, 0.02);

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.64, 10), bodyMat);
    legL.position.set(-0.13, 0.34, 0);
    const legR = legL.clone();
    legR.position.x = 0.13;

    this.bodyGroup.add(this.bodyTorso, this.bodySash, head, hair, legL, legR);
    this.bodyGroup.visible = false;
  }

  public setStudent(id: StudentId): void {
    const p = STUDENT_PROFILES[id];
    this.wristMatL.color.setHex(p.sashColor);
    this.wristMatR.color.setHex(p.sashColor);
    (this.bodySash.material as THREE.MeshStandardMaterial).color.setHex(p.sashColor);
  }

  public setWeapon(id: WeaponId): void {
    if (this.currentWeaponId === id && (id === 'fists' || this.currentWeaponMesh)) return;
    this.currentWeaponId = id;
    this.leftWeaponMount.clear();
    this.weaponMount.clear();
    if (id === 'fists') {
      this.currentWeaponMesh = null;
      return;
    }
    const mesh = buildWeaponMesh(id);
    if (id === 'staff') {
      mesh.rotation.set(0.35, 0, Math.PI / 2.2);
      mesh.position.set(-0.28, 0.04, -0.18);
      mesh.scale.setScalar(0.68);
    } else if (id === 'fan') {
      mesh.rotation.set(-0.3, 0.15, 0.15);
      mesh.position.set(0.02, -0.02, -0.14);
      mesh.scale.setScalar(0.95);
    } else {
      // Broadsword angled forward cleanly in hero combat ready stance
      mesh.rotation.set(-0.42, -0.18, 0.22);
      mesh.position.set(0.02, -0.05, -0.16);
      mesh.scale.setScalar(1.06);
    }
    this.currentWeaponMesh = mesh;
    this.weaponMount.add(mesh);
  }

  public triggerPunch(side?: number): void {
    this.comboStep = (this.comboStep + 1) % 3;
    this.punchSide = side ?? -this.punchSide;
    this.punchTimer = 0.13;
    this.swingTimer = 0.14;
  }

  public triggerKick(): void {
    this.kickTimer = 0.20;
  }

  public update(dt: number, elapsed: number, posture: Posture, thirdPerson: boolean, playerX: number): void {
    this.povGroup.visible = !thirdPerson;
    this.bodyGroup.visible = thirdPerson;
    this.bodyGroup.position.set(playerX, posture === 'squat_mabu' ? -0.32 : 0, 2.8);

    const auraMat = this.mabuAura.material as THREE.MeshBasicMaterial;
    auraMat.opacity = THREE.MathUtils.damp(auraMat.opacity, posture === 'squat_mabu' ? 0.85 : 0, 10, dt);
    this.mabuAura.rotation.z += dt * 2.2;

    if (this.punchTimer > 0) this.punchTimer = Math.max(0, this.punchTimer - dt);
    if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
    if (this.kickTimer > 0) this.kickTimer = Math.max(0, this.kickTimer - dt);

    const pNorm = this.punchTimer > 0 ? Math.sin((this.punchTimer / 0.13) * Math.PI) : 0;
    const sNorm = this.swingTimer > 0 ? Math.sin((this.swingTimer / 0.14) * Math.PI) : 0;
    const kNorm = this.kickTimer > 0 ? Math.sin((this.kickTimer / 0.20) * Math.PI) : 0;
    const bob = Math.sin(elapsed * 5.6) * 0.015;
    const guardBoost = posture === 'guard' ? 0.16 : 0;

    // Fast 3-hit alternating Broadsword combo arcs
    const lp = this.punchSide < 0 ? pNorm : 0;
    const rp = this.punchSide > 0 ? pNorm : 0;
    const swingDir = this.comboStep === 1 ? -1 : 1;

    const isFists = this.currentWeaponId === 'fists';
    this.leftHand.position.set(
      THREE.MathUtils.damp(this.leftHand.position.x, -0.38 + guardBoost + lp * (isFists ? 0.22 : 0.14), 24, dt),
      THREE.MathUtils.damp(this.leftHand.position.y, -0.31 + bob + guardBoost * 0.85 + lp * (isFists ? 0.18 : 0.10), 24, dt),
      THREE.MathUtils.damp(this.leftHand.position.z, -0.62 - lp * (isFists ? 0.62 : 0.48), 28, dt),
    );
    this.leftHand.rotation.set(0, 0, isFists ? -lp * 0.5 : 0);
    this.rightHand.position.set(
      THREE.MathUtils.damp(this.rightHand.position.x, 0.38 - guardBoost - rp * (isFists ? 0.22 : 0.12) - (isFists ? 0 : sNorm * 0.38 * swingDir), 24, dt),
      THREE.MathUtils.damp(this.rightHand.position.y, -0.31 + bob + guardBoost * 0.85 + (isFists ? rp * 0.18 : sNorm * (this.comboStep === 2 ? 0.22 : 0.08)), 24, dt),
      THREE.MathUtils.damp(this.rightHand.position.z, -0.62 - rp * (isFists ? 0.62 : 0.44) - (isFists ? 0 : sNorm * 0.38), 28, dt),
    );
    this.rightHand.rotation.set(
      isFists ? -rp * 0.25 : -sNorm * (this.comboStep === 2 ? 1.25 : 0.85),
      isFists ? 0 : sNorm * 1.15 * swingDir,
      isFists ? rp * 0.5 : sNorm * 0.72 * swingDir,
    );
    if (this.currentWeaponMesh) {
      if (this.currentWeaponId === 'fan') {
        this.currentWeaponMesh.scale.setScalar(0.95 + sNorm * 0.28);
        this.currentWeaponMesh.rotation.z = 0.15 + sNorm * 0.55 * swingDir;
      } else if (this.currentWeaponId === 'broadsword') {
        this.currentWeaponMesh.scale.setScalar(1.06);
      }
    }

    // Kicking boot sweep
    this.kickFoot.visible = kNorm > 0.04;
    if (this.kickFoot.visible) {
      this.kickFoot.position.set(0.06, -0.82 + kNorm * 0.72, -0.38 - kNorm * 0.95);
      this.kickFoot.rotation.x = -kNorm * 0.55;
    }
  }
}
