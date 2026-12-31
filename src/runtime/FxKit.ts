import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface RingWave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface SlashArc {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  spinDir: number;
}

/**
 * FxKit: juicy impact particles, splintering pine boards, shockwave rings,
 * glowing weapon slash crescents, and damped screen shake.
 */
export class FxKit {
  public group = new THREE.Group();
  private particles: Particle[] = [];
  private rings: RingWave[] = [];
  private slashes: SlashArc[] = [];
  private boxGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  private plankGeo = new THREE.BoxGeometry(0.28, 0.028, 0.11);
  private ringGeo = new THREE.RingGeometry(0.28, 0.40, 32);
  private slashGeo = new THREE.TorusGeometry(0.75, 0.036, 8, 24, Math.PI * 0.72);
  public shakeAmount = 0;
  public hitStopSec = 0;

  public addShake(amount: number): void {
    this.shakeAmount = Math.min(0.65, this.shakeAmount + amount);
  }

  public addHitStop(sec: number): void {
    this.hitStopSec = Math.max(this.hitStopSec, sec);
  }

  public spawnBurst(pos: THREE.Vector3, color: number, count = 14, speed = 5.2, isWood = false): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(isWood ? this.plankGeo : this.boxGeo, mat);
      m.position.copy(pos);
      const scale = isWood ? 0.8 + Math.random() * 0.55 : 0.65 + Math.random() * 0.9;
      m.scale.setScalar(scale);
      this.group.add(m);
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.9) * speed;
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          1.8 + Math.random() * speed * 0.85,
          Math.sin(angle) * spd,
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
        ),
        life: 0,
        maxLife: isWood ? 0.95 : 0.48 + Math.random() * 0.28,
        gravity: isWood ? 11.5 : 8.5,
      });
    }
  }

  public spawnRing(pos: THREE.Vector3, color: number, maxScale = 4.2, flat = true): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const m = new THREE.Mesh(this.ringGeo, mat);
    m.position.copy(pos);
    if (flat) m.rotation.x = -Math.PI / 2;
    this.group.add(m);
    this.rings.push({ mesh: m, life: 0, maxLife: 0.46, maxScale });
  }

  public spawnSlashArc(pos: THREE.Vector3, color: number, tiltZ = 0): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(this.slashGeo, mat);
    m.position.copy(pos);
    m.rotation.set(0.18, 0.0, tiltZ - Math.PI * 0.35);
    m.scale.setScalar(0.82);
    this.group.add(m);
    this.slashes.push({
      mesh: m,
      life: 0,
      maxLife: 0.22,
      spinDir: tiltZ >= 0 ? 1 : -1,
    });
  }

  public update(dt: number): void {
    this.shakeAmount = THREE.MathUtils.damp(this.shakeAmount, 0, 12, dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.multiplyScalar(Math.max(0.86, 0.96 + 0.03 * t));
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      const s = 0.5 + p * r.maxScale;
      r.mesh.scale.setScalar(s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.group.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      s.mesh.rotation.z += s.spinDir * dt * 11.5;
      s.mesh.scale.setScalar(0.82 + p * 0.72);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.95;
    }
  }
}
