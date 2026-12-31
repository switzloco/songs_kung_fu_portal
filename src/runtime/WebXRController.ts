import * as THREE from 'three';

export interface XrCallbacks {
  onSwing: (hand: 'left' | 'right', speed: number) => void;
  onTrigger: (hand: 'left' | 'right') => void;
  onGrip: () => void;
  onSquatChange: (squatting: boolean) => void;
}

/**
 * Meta Quest 3 / 3S WebXR Controller:
 * Mirrors REDLINE's Quest usability:
 * - Detects `navigator.xr.isSessionSupported('immersive-vr')`
 * - Tracks left/right 6DoF controller velocities (>1.35 m/s = punch/weapon slash + haptic!)
 * - Detects real-world Horse Stance squat (`马步 Mǎbù`) when headset Y drops below 78% of baseline
 * - Trigger fires Fan wind / Kick wave, Grip cycles weapons!
 */
export class WebXRController {
  public supported = false;
  public active = false;
  private renderer: THREE.WebGLRenderer;
  private callbacks: XrCallbacks;
  private controllers: THREE.XRTargetRaySpace[] = [];
  private prevPos: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3()];
  private lastSwingAt = [0, 0];
  private baselineHeadY: number | null = null;
  private squatting = false;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, callbacks: XrCallbacks) {
    this.renderer = renderer;
    this.callbacks = callbacks;

    for (let i = 0; i < 2; i++) {
      const c = renderer.xr.getController(i);
      const hand: 'left' | 'right' = i === 0 ? 'left' : 'right';
      c.addEventListener('selectstart', () => callbacks.onTrigger(hand));
      c.addEventListener('squeezestart', () => callbacks.onGrip());
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 8),
        new THREE.MeshStandardMaterial({ color: i === 0 ? 0x38bdf8 : 0xf43f5e, emissive: i === 0 ? 0x0284c7 : 0xbe123c, emissiveIntensity: 0.7 }),
      );
      c.add(marker);
      scene.add(c);
      this.controllers.push(c);
    }

    const nav = navigator as unknown as { xr?: { isSessionSupported: (mode: string) => Promise<boolean> } };
    if (nav.xr && typeof nav.xr.isSessionSupported === 'function') {
      void nav.xr.isSessionSupported('immersive-vr').then((ok) => {
        this.supported = ok;
      }).catch(() => {
        this.supported = false;
      });
    }
  }

  public async toggleSession(): Promise<string> {
    if (!this.supported) {
      return 'Meta Quest Browser (HTTPS) required for live 6DoF WebXR. Use the live GitHub Pages URL in your Quest headset!';
    }
    const nav = navigator as unknown as {
      xr: { requestSession: (mode: string, opts: object) => Promise<XRSession> };
    };
    if (this.active) {
      const current = this.renderer.xr.getSession();
      if (current) await current.end();
      this.active = false;
      return 'Exited VR mode.';
    }
    const session = await nav.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    this.renderer.xr.enabled = true;
    await this.renderer.xr.setSession(session);
    this.active = true;
    this.baselineHeadY = null;
    session.addEventListener('end', () => {
      this.active = false;
      this.baselineHeadY = null;
    });
    return 'Entered Meta Quest VR!';
  }

  public update(dt: number, elapsed: number, camera: THREE.Camera): void {
    if (!this.active) return;

    // 1. Track physical head Y height for real-world 马步 Squat detection
    const headY = camera.position.y;
    if (this.baselineHeadY === null || headY > this.baselineHeadY) {
      this.baselineHeadY = headY;
    }
    const isSquat = this.baselineHeadY > 0.9 && headY < this.baselineHeadY * 0.78;
    if (isSquat !== this.squatting) {
      this.squatting = isSquat;
      this.callbacks.onSquatChange(isSquat);
    }

    // 2. Track 6DoF controller swing speeds
    const safeDt = Math.max(dt, 0.008);
    this.controllers.forEach((ctrl, idx) => {
      const cur = ctrl.position;
      const spd = cur.distanceTo(this.prevPos[idx]) / safeDt;
      this.prevPos[idx].copy(cur);
      if (spd > 1.35 && elapsed - this.lastSwingAt[idx] > 0.24) {
        this.lastSwingAt[idx] = elapsed;
        this.callbacks.onSwing(idx === 0 ? 'left' : 'right', spd);
      }
    });
  }
}
