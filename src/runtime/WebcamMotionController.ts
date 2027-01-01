import type { LaneIndex, Posture } from '../logic/CombatRules';
import {
  MotionClassifier,
  type MotionFrameResult,
  type MotionSensitivity,
} from '../logic/MotionClassifier';

export interface WebcamMotionCallbacks {
  onLane: (lane: LaneIndex) => void;
  onPosture: (posture: Posture) => void;
  onSlash: (heavy: boolean, side: -1 | 1) => void;
  onKick: () => void;
  onQiWave: () => void;
  isQiReady: () => boolean;
}

const PROC_W = 96;
const PROC_H = 72;

/**
 * WebcamMotionController: zero-dependency local 30 FPS webcam tracker with
 * mirrored arcade PiP HUD overlay (`#webcam-pip` / `#webcam-canvas`).
 * Also supports synthetic demo frames for camera-free testing and QA.
 */
export class WebcamMotionController {
  private callbacks: WebcamMotionCallbacks;
  private classifier = new MotionClassifier(PROC_W, PROC_H, 'medium');
  private video: HTMLVideoElement;
  private stream: MediaStream | null = null;
  private procCanvas: HTMLCanvasElement;
  private procCtx: CanvasRenderingContext2D | null;
  private lumaBuf = new Uint8Array(PROC_W * PROC_H);

  private active = false;
  private demoMode = false;
  private lastSampleAt = -1;
  private lastLane: LaneIndex = 0;
  private lastPosture: Posture = 'standing';
  private lastDemoLuma: Uint8Array | null = null;
  private lastResult: MotionFrameResult | null = null;

  constructor(callbacks: WebcamMotionCallbacks) {
    this.callbacks = callbacks;
    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.autoplay = true;

    this.procCanvas = document.createElement('canvas');
    this.procCanvas.width = PROC_W;
    this.procCanvas.height = PROC_H;
    this.procCtx = this.procCanvas.getContext('2d', { willReadFrequently: true });
  }

  public isActive(): boolean {
    return this.active;
  }

  public setPreviewVisible(visible: boolean): void {
    const pip = document.getElementById('webcam-pip');
    if (!pip) return;
    pip.classList.toggle('hidden', !visible || !this.active);
  }

  public setSensitivity(s: MotionSensitivity): void {
    this.classifier.setSensitivity(s);
  }

  public calibrate(): void {
    this.classifier.calibrate();
    this.lastLane = 0;
    this.lastPosture = 'standing';
    this.setStatus('CALIBRATED • STAND TALL');
  }

  public async start(): Promise<{ ok: boolean; message: string }> {
    if (this.active && !this.demoMode) {
      return { ok: true, message: 'Webcam Motion already active.' };
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return { ok: false, message: 'Camera unavailable — keyboard & mouse stay active!' };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: 'user',
        },
        audio: false,
      });
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();

      this.active = true;
      this.demoMode = false;
      this.lastSampleAt = -1;
      this.classifier.calibrate();
      document.getElementById('webcam-pip')?.classList.remove('hidden');
      this.setStatus('LIVE • STEP BACK');
      return { ok: true, message: '📷 Webcam Motion Active! Step back, slash, kick, or squat 马步!' };
    } catch {
      this.stop();
      return { ok: false, message: 'Camera unavailable — keyboard & mouse stay active!' };
    }
  }

  public startSyntheticDemo(): void {
    this.stop();
    this.active = true;
    this.demoMode = true;
    this.lastSampleAt = -1;
    this.classifier.calibrate();
    this.lastDemoLuma = new Uint8Array(PROC_W * PROC_H);
    this.lastDemoLuma.fill(26);
    // Neutral background baseline frame
    this.injectSyntheticFrame(this.lastDemoLuma, 0);
    document.getElementById('webcam-pip')?.classList.remove('hidden');
    this.setStatus('DEMO • READY');
  }

  public stop(): void {
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    this.video.srcObject = null;
    this.active = false;
    this.demoMode = false;
    this.lastSampleAt = -1;
    this.lastResult = null;
    document.getElementById('webcam-pip')?.classList.add('hidden');
  }

  public injectSyntheticFrame(luma: Uint8Array, nowSec: number, dispatch = true): MotionFrameResult {
    this.lastDemoLuma = new Uint8Array(luma);
    const res = this.classifier.processFrame(luma, nowSec, this.callbacks.isQiReady());
    this.lastResult = res;
    if (dispatch) this.dispatchResult(res);
    this.renderPreview(res);
    return res;
  }

  public update(nowSec: number, dispatch = true): void {
    if (!this.active || this.demoMode) return;
    if (this.lastSampleAt >= 0 && nowSec - this.lastSampleAt < 0.033) return;
    if (!this.procCtx || this.video.readyState < 2) return;
    this.lastSampleAt = nowSec;

    // Mirror horizontally so moving left in your room moves left on screen
    this.procCtx.save();
    this.procCtx.scale(-1, 1);
    this.procCtx.drawImage(this.video, -PROC_W, 0, PROC_W, PROC_H);
    this.procCtx.restore();

    const rgba = this.procCtx.getImageData(0, 0, PROC_W, PROC_H).data;
    for (let i = 0; i < PROC_W * PROC_H; i++) {
      const o = i * 4;
      this.lumaBuf[i] = (0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]) | 0;
    }

    const res = this.classifier.processFrame(this.lumaBuf, nowSec, this.callbacks.isQiReady());
    this.lastResult = res;
    if (dispatch) this.dispatchResult(res);
    this.renderPreview(res);
  }

  private dispatchResult(res: MotionFrameResult): void {
    if (res.lane !== this.lastLane) {
      this.lastLane = res.lane;
      this.callbacks.onLane(res.lane);
    }
    if (res.posture !== this.lastPosture) {
      this.lastPosture = res.posture;
      this.callbacks.onPosture(res.posture);
    }
    for (const ev of res.events) {
      if (ev.type === 'slash') this.callbacks.onSlash(false, ev.side);
      else if (ev.type === 'heavy_slash') this.callbacks.onSlash(true, ev.side);
      else if (ev.type === 'kick') this.callbacks.onKick();
      else if (ev.type === 'qi_wave') this.callbacks.onQiWave();
    }
  }

  private setStatus(text: string): void {
    const el = document.getElementById('webcam-status');
    if (el) el.textContent = text;
  }

  private renderPreview(res: MotionFrameResult): void {
    const canvas = document.getElementById('webcam-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    const t = res.telemetry;

    ctx.clearRect(0, 0, W, H);
    if (this.demoMode && this.lastDemoLuma) {
      const img = ctx.createImageData(PROC_W, PROC_H);
      for (let i = 0; i < PROC_W * PROC_H; i++) {
        const v = this.lastDemoLuma[i];
        const o = i * 4;
        img.data[o] = Math.min(255, v * 0.65);
        img.data[o + 1] = Math.min(255, v * 0.95);
        img.data[o + 2] = Math.min(255, v * 1.15);
        img.data[o + 3] = 255;
      }
      if (this.procCtx) {
        this.procCtx.putImageData(img, 0, 0);
        ctx.drawImage(this.procCanvas, 0, 0, W, H);
      }
    } else if (this.video.readyState >= 2) {
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(this.video, -W, 0, W, H);
      ctx.restore();
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, H);
    }

    // Active lane highlight tint
    const laneIdx = res.lane + 1;
    const laneW = W / 3;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.fillRect(laneIdx * laneW, 0, laneW, H);

    // Subtle 3-lane vertical dividers
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(laneW, 0);
    ctx.lineTo(laneW, H);
    ctx.moveTo(laneW * 2, 0);
    ctx.lineTo(laneW * 2, H);
    ctx.stroke();

    // Left & Right slash energy zones
    const drawZone = (x: number, y: number, w: number, h: number, energy: number, color: string, label: string) => {
      const alpha = Math.min(0.62, 0.08 + energy * 2.4);
      ctx.fillStyle = color.replace('ALPHA', alpha.toFixed(2));
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = color.replace('ALPHA', Math.min(1, 0.35 + energy * 2.5).toFixed(2));
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + h / 2 + 3);
    };

    drawZone(0, H * 0.12, W * 0.36, H * 0.52, t.leftEnergy, 'rgba(249, 115, 22, ALPHA)', '刀 SLASH');
    drawZone(W * 0.64, H * 0.12, W * 0.36, H * 0.52, t.rightEnergy, 'rgba(249, 115, 22, ALPHA)', '刀 SLASH');
    drawZone(W * 0.20, 0, W * 0.60, H * 0.24, t.highEnergy, 'rgba(250, 204, 21, ALPHA)', '⚡ QI / 挡');
    drawZone(W * 0.15, H * 0.70, W * 0.70, H * 0.30, t.lowEnergy, 'rgba(56, 189, 248, ALPHA)', '🦶 踢 KICK');

    // Dashed gold 马步 SQUAT threshold line
    const squatY = t.squatLineY * H;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = res.posture === 'squat_mabu' ? '#22c55e' : '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, squatY);
    ctx.lineTo(W, squatY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('马步 SQUAT', 4, Math.max(10, squatY - 3));

    // Live body center & head dot
    const bx = t.bodyX * W;
    const hy = t.headTopY * H;
    ctx.fillStyle = res.posture === 'squat_mabu' ? '#22c55e' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(bx, hy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const laneName = res.lane === -1 ? 'LEFT' : res.lane === 1 ? 'RIGHT' : 'CENTER';
    const tail = t.lastActionLabel ? ` • ${t.lastActionLabel}` : '';
    this.setStatus(`${laneName}${tail}`);
  }

  public getLastResult(): MotionFrameResult | null {
    return this.lastResult;
  }
}
