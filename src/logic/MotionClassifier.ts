import type { LaneIndex, Posture } from './CombatRules';

export type MotionSensitivity = 'low' | 'medium' | 'high';

export type MotionEvent =
  | { type: 'slash'; side: -1 | 1 }
  | { type: 'heavy_slash'; side: -1 | 1 }
  | { type: 'kick' }
  | { type: 'qi_wave' };

export interface MotionTelemetry {
  leftEnergy: number;
  rightEnergy: number;
  highEnergy: number;
  lowEnergy: number;
  bodyX: number;
  headTopY: number;
  baselineHeadY: number;
  squatLineY: number;
  calibrated: boolean;
  fgRatio: number;
  lastActionLabel: string;
}

export interface MotionFrameResult {
  lane: LaneIndex;
  posture: Posture;
  events: MotionEvent[];
  telemetry: MotionTelemetry;
}

interface SensitivityPreset {
  strike: number;
  heavy: number;
  kick: number;
  high: number;
  squatDrop: number;
}

const SENSITIVITY_PRESETS: Record<MotionSensitivity, SensitivityPreset> = {
  high: { strike: 0.09, heavy: 0.075, kick: 0.085, high: 0.09, squatDrop: 0.12 },
  medium: { strike: 0.13, heavy: 0.105, kick: 0.12, high: 0.12, squatDrop: 0.15 },
  low: { strike: 0.18, heavy: 0.145, kick: 0.16, high: 0.16, squatDrop: 0.19 },
};

/**
 * Pure, zero-dependency computer vision motion classifier for Webcam Motion Mode.
 * Processes mirrored grayscale luminance frames (default 96x72) to emit
 * lanes (-1/0/+1), posture (standing/guard/squat_mabu), and discrete kung fu strikes.
 */
export class MotionClassifier {
  public readonly width: number;
  public readonly height: number;
  private sensitivity: MotionSensitivity;

  private bgLuma: Float32Array | null = null;
  private prevLuma: Uint8Array | null = null;
  private smoothX = 0.5;
  private currentLane: LaneIndex = 0;
  private currentPosture: Posture = 'standing';
  private headTopY = 0.18;
  private baselineHeadY = 0.18;
  private calibrated = false;
  private warmupFrames = 0;
  private squatHoldFrames = 0;
  private highHoldFrames = 0;

  private lastSlashAt = -10;
  private lastKickAt = -10;
  private lastQiAt = -10;
  private lastActionLabel = '';
  private lastActionUntil = 0;

  constructor(width = 96, height = 72, sensitivity: MotionSensitivity = 'medium') {
    this.width = width;
    this.height = height;
    this.sensitivity = sensitivity;
  }

  public setSensitivity(s: MotionSensitivity): void {
    this.sensitivity = s;
  }

  public getSensitivity(): MotionSensitivity {
    return this.sensitivity;
  }

  public calibrate(): void {
    this.calibrated = false;
    this.bgLuma = null;
    this.prevLuma = null;
    this.warmupFrames = 0;
    this.squatHoldFrames = 0;
    this.highHoldFrames = 0;
    this.currentPosture = 'standing';
    this.baselineHeadY = 0.18;
    this.headTopY = 0.18;
    this.lastActionLabel = 'CALIBRATED';
    this.lastActionUntil = 0;
  }

  public processFrame(luma: Uint8Array, nowSec: number, qiReady = false): MotionFrameResult {
    const W = this.width;
    const H = this.height;
    const total = W * H;
    const preset = SENSITIVITY_PRESETS[this.sensitivity];

    if (!this.bgLuma || !this.prevLuma || this.bgLuma.length !== total || luma.length !== total) {
      this.bgLuma = new Float32Array(total);
      this.prevLuma = new Uint8Array(total);
      for (let i = 0; i < total; i++) {
        this.bgLuma[i] = luma[i];
        this.prevLuma[i] = luma[i];
      }
      this.calibrated = true;
      this.warmupFrames = 0;
      this.baselineHeadY = 0.18;
      this.headTopY = 0.18;
      this.lastActionLabel = 'READY';
      this.lastActionUntil = nowSec + 1.0;

      return {
        lane: this.currentLane,
        posture: this.currentPosture,
        events: [],
        telemetry: {
          leftEnergy: 0,
          rightEnergy: 0,
          highEnergy: 0,
          lowEnergy: 0,
          bodyX: this.smoothX,
          headTopY: this.headTopY,
          baselineHeadY: this.baselineHeadY,
          squatLineY: Math.min(0.85, this.baselineHeadY + preset.squatDrop),
          calibrated: true,
          fgRatio: 0,
          lastActionLabel: this.lastActionLabel,
        },
      };
    }

    const bg = this.bgLuma;
    const prev = this.prevLuma;

    let fgCount = 0;
    let fgSumX = 0;
    let motCount = 0;
    let motSumX = 0;

    let leftMot = 0;
    let leftTot = 0;
    let rightMot = 0;
    let rightTot = 0;
    let highMot = 0;
    let highTot = 0;
    let lowMot = 0;
    let lowTot = 0;

    let detectedHeadY: number | null = null;
    const headRowThreshold = Math.max(4, Math.floor(W * 0.08));

    const leftXMax = Math.floor(W * 0.36);
    const rightXMin = Math.floor(W * 0.64);
    const strikeYMin = Math.floor(H * 0.12);
    const strikeYMax = Math.floor(H * 0.64);

    const highXMin = Math.floor(W * 0.20);
    const highXMax = Math.floor(W * 0.80);
    const highYMax = Math.floor(H * 0.24);

    const lowXMin = Math.floor(W * 0.15);
    const lowXMax = Math.floor(W * 0.85);
    const lowYMin = Math.floor(H * 0.70);

    for (let y = 0; y < H; y++) {
      let rowActive = 0;
      const rowOffset = y * W;
      const inStrikeY = y >= strikeYMin && y < strikeYMax;
      const inHighY = y < highYMax;
      const inLowY = y >= lowYMin;

      for (let x = 0; x < W; x++) {
        const i = rowOffset + x;
        const curr = luma[i];
        const fg = Math.abs(curr - bg[i]) > 22;
        const mot = Math.abs(curr - prev[i]) > 18;

        // Slowly adapt background to absorb lighting drift without erasing player
        bg[i] += (curr - bg[i]) * 0.012;

        if (fg) {
          fgCount += 1;
          fgSumX += x;
          rowActive += 1;
        } else if (mot) {
          rowActive += 1;
        }
        if (mot) {
          motCount += 1;
          motSumX += x;
        }

        if (inStrikeY) {
          if (x < leftXMax) {
            leftTot += 1;
            if (mot) leftMot += 1;
          } else if (x >= rightXMin) {
            rightTot += 1;
            if (mot) rightMot += 1;
          }
        }
        if (inHighY && x >= highXMin && x < highXMax) {
          highTot += 1;
          if (mot) highMot += 1;
        }
        if (inLowY && x >= lowXMin && x < lowXMax) {
          lowTot += 1;
          if (mot) lowMot += 1;
        }
      }

      if (detectedHeadY === null && rowActive >= headRowThreshold) {
        detectedHeadY = y / H;
      }
    }

    // Horizontal centroid smoothing & lane hysteresis
    if (fgCount >= 40) {
      const rawX = fgSumX / (fgCount * W);
      this.smoothX = this.smoothX * 0.65 + rawX * 0.35;
    } else if (motCount >= 20) {
      const rawX = motSumX / (motCount * W);
      this.smoothX = this.smoothX * 0.65 + rawX * 0.35;
    }

    if (this.smoothX < 0.36) this.currentLane = -1;
    else if (this.smoothX > 0.64) this.currentLane = 1;
    else if (this.smoothX >= 0.40 && this.smoothX <= 0.60) this.currentLane = 0;

    // Head height tracking & initial standing baseline anchor (never pull baseline down into a squat!)
    if (detectedHeadY !== null) {
      this.headTopY = this.headTopY * 0.55 + detectedHeadY * 0.45;
      if (this.warmupFrames < 8 && fgCount >= 40) {
        const clamped = Math.min(0.45, Math.max(0.06, this.headTopY));
        if (this.warmupFrames === 0) {
          this.baselineHeadY = clamped;
          this.warmupFrames = 1;
        } else if (clamped <= this.baselineHeadY + 0.06) {
          this.baselineHeadY = this.baselineHeadY * 0.65 + clamped * 0.35;
          this.warmupFrames += 1;
        }
      }
    }

    const leftEnergy = leftTot > 0 ? leftMot / leftTot : 0;
    const rightEnergy = rightTot > 0 ? rightMot / rightTot : 0;
    const highEnergy = highTot > 0 ? highMot / highTot : 0;
    const lowEnergy = lowTot > 0 ? lowMot / lowTot : 0;

    const events: MotionEvent[] = [];

    // Squat (马步) detection
    const headDrop = this.headTopY - this.baselineHeadY;
    if (fgCount >= 40 && headDrop >= preset.squatDrop) {
      this.squatHoldFrames += 1;
      if (this.squatHoldFrames >= 2) {
        this.currentPosture = 'squat_mabu';
        this.lastActionLabel = '马步 SQUAT!';
        this.lastActionUntil = nowSec + 0.45;
      }
    } else if (headDrop < preset.squatDrop * 0.55 || fgCount < 25) {
      this.squatHoldFrames = 0;
      if (this.currentPosture === 'squat_mabu') {
        this.currentPosture = 'standing';
      }
    }

    // Overhead Guard / Dragon Qi Wave
    if (highEnergy >= preset.high) {
      if (qiReady && nowSec - this.lastQiAt >= 1.2) {
        events.push({ type: 'qi_wave' });
        this.lastQiAt = nowSec;
        this.lastActionLabel = '⚡ QI WAVE!';
        this.lastActionUntil = nowSec + 0.9;
      } else if (this.currentPosture !== 'squat_mabu') {
        this.highHoldFrames += 1;
        if (this.highHoldFrames >= 2) {
          this.currentPosture = 'guard';
          this.lastActionLabel = '🛡 挡 GUARD';
          this.lastActionUntil = nowSec + 0.35;
        }
      }
    } else {
      this.highHoldFrames = 0;
      if (this.currentPosture === 'guard') {
        this.currentPosture = 'standing';
      }
    }

    // Discrete weapon slash / wide two-hand wind wave / kick
    if (leftEnergy >= preset.heavy && rightEnergy >= preset.heavy && nowSec - this.lastSlashAt >= 0.34) {
      events.push({ type: 'heavy_slash', side: rightEnergy >= leftEnergy ? 1 : -1 });
      this.lastSlashAt = nowSec;
      this.lastActionLabel = '🌀 WIND WAVE!';
      this.lastActionUntil = nowSec + 0.65;
    } else if ((leftEnergy >= preset.strike || rightEnergy >= preset.strike) && nowSec - this.lastSlashAt >= 0.24) {
      const side: -1 | 1 = rightEnergy >= leftEnergy ? 1 : -1;
      events.push({ type: 'slash', side });
      this.lastSlashAt = nowSec;
      this.lastActionLabel = '⚔️ 刀 SLASH!';
      this.lastActionUntil = nowSec + 0.45;
    }

    if (lowEnergy >= preset.kick && nowSec - this.lastKickAt >= 0.38 && this.currentPosture !== 'squat_mabu') {
      events.push({ type: 'kick' });
      this.lastKickAt = nowSec;
      this.lastActionLabel = '🦶 踢 KICK!';
      this.lastActionUntil = nowSec + 0.5;
    }

    // Copy current frame for next frame motion differencing
    prev.set(luma);

    if (nowSec > this.lastActionUntil && this.currentPosture === 'standing') {
      this.lastActionLabel = '';
    }

    return {
      lane: this.currentLane,
      posture: this.currentPosture,
      events,
      telemetry: {
        leftEnergy,
        rightEnergy,
        highEnergy,
        lowEnergy,
        bodyX: this.smoothX,
        headTopY: this.headTopY,
        baselineHeadY: this.baselineHeadY,
        squatLineY: Math.min(0.85, this.baselineHeadY + preset.squatDrop),
        calibrated: this.calibrated,
        fgRatio: fgCount / total,
        lastActionLabel: this.lastActionLabel,
      },
    };
  }
}
