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
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  spinDir: number;
}

interface CalloutSprite {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
  velY: number;
  baseScale: number;
}

/**
 * FxKit: juicy impact particles, splintering pine boards, shockwave rings,
 * double-layered weapon slash crescents, floating Mandarin calligraphy popups,
 * and damped screen shake.
 */
export class FxKit {
  public group = new THREE.Group();
  private particles: Particle[] = [];
  private rings: RingWave[] = [];
  private slashes: SlashArc[] = [];
  private callouts: CalloutSprite[] = [];
  private calloutTexCache = new Map<string, THREE.CanvasTexture>();
  private boxGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  private plankGeo = new THREE.BoxGeometry(0.28, 0.028, 0.11);
  private ringGeo = new THREE.RingGeometry(0.28, 0.40, 32);
  private slashOuterGeo = new THREE.TorusGeometry(0.78, 0.052, 8, 24, Math.PI * 0.78);
  private slashCoreGeo = new THREE.TorusGeometry(0.76, 0.020, 6, 24, Math.PI * 0.68);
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
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
    });
    const g = new THREE.Group();
    const outer = new THREE.Mesh(this.slashOuterGeo, outerMat);
    const core = new THREE.Mesh(this.slashCoreGeo, coreMat);
    core.rotation.z = 0.05;
    g.add(outer, core);
    g.position.copy(pos);
    g.rotation.set(0.18, 0.0, tiltZ - Math.PI * 0.35);
    g.scale.setScalar(0.84);
    this.group.add(g);
    this.slashes.push({
      group: g,
      outerMat,
      coreMat,
      life: 0,
      maxLife: 0.24,
      spinDir: tiltZ >= 0 ? 1 : -1,
    });
  }

  public spawnCalloutSprite(
    pos: THREE.Vector3,
    mainText: string,
    subText = '',
    colorHex = '#fde047',
  ): void {
    const key = `${mainText}|${subText}|${colorHex}`;
    let tex = this.calloutTexCache.get(key);
    if (!tex) {
      if (this.calloutTexCache.size >= 80) {
        const firstKey = this.calloutTexCache.keys().next().value;
        if (firstKey !== undefined) {
          this.calloutTexCache.get(firstKey)?.dispose();
          this.calloutTexCache.delete(firstKey);
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = 384;
      canvas.height = 144;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 384, 144);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.font = '900 54px "Noto Sans SC", system-ui, sans-serif';
      ctx.lineWidth = 11;
      ctx.strokeStyle = 'rgba(9, 16, 30, 0.92)';
      ctx.strokeText(mainText, 192, subText ? 52 : 72);
      ctx.fillStyle = colorHex;
      ctx.fillText(mainText, 192, subText ? 52 : 72);
      if (subText) {
        ctx.font = '800 28px system-ui, sans-serif';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(9, 16, 30, 0.9)';
        ctx.strokeText(subText, 192, 108);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(subText, 192, 108);
      }
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.calloutTexCache.set(key, tex);
    }
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.4, 0.25));
    sprite.renderOrder = 25;
    const baseScale = 1.28;
    sprite.scale.set(baseScale * 0.72, baseScale * 0.27, 1);
    this.group.add(sprite);
    this.callouts.push({
      sprite,
      mat,
      life: 0,
      maxLife: 0.85,
      velY: 1.65,
      baseScale,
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
        this.group.remove(s.group);
        s.outerMat.dispose();
        s.coreMat.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      s.group.rotation.z += s.spinDir * dt * 11.5;
      s.group.scale.setScalar(0.84 + p * 0.78);
      s.outerMat.opacity = (1 - p) * 0.92;
      s.coreMat.opacity = (1 - p) * 0.98;
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.group.remove(c.sprite);
        c.mat.dispose();
        this.callouts.splice(i, 1);
        continue;
      }
      const p = c.life / c.maxLife;
      c.sprite.position.y += c.velY * (1 - p * 0.55) * dt;
      const pop = p < 0.16 ? 0.55 + (p / 0.16) * 0.70 : 1.25 - Math.min(0.2, (p - 0.16) * 0.45);
      c.sprite.scale.set(c.baseScale * 1.38 * pop, c.baseScale * 0.52 * pop, 1);
      c.mat.opacity = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
    }
  }
}
