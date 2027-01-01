/**
 * AudioDirector: layers authentic pre-generated native Mandarin & Master Song
 * `.mp3` voice clips (`public/assets/voice/manifest.json`) with crisp synthesized
 * Web Audio Kung Fu SFX + dynamic Wuxia taiko-pentatonic background beat.
 */
interface VoiceManifestEntry {
  id: string;
  file: string;
  hanzi: string;
  pinyin: string;
  en: string;
}

export class AudioDirector {
  private ctx: AudioContext | null = null;
  private muted = false;
  private voiceManifest: Record<string, VoiceManifestEntry> = {};
  private audioBuffers = new Map<string, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private musicTimer: number | null = null;
  private musicBeat = 0;
  private intensity: 'calm' | 'combat' | 'boss' = 'calm';
  private activeVoiceSource: AudioBufferSourceNode | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.loadingPromise) {
      this.loadingPromise = this.loadManifest();
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m && this.activeVoiceSource) {
      try { this.activeVoiceSource.stop(); } catch { /* noop */ }
      this.activeVoiceSource = null;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setIntensity(mode: 'calm' | 'combat' | 'boss'): void {
    this.intensity = mode;
  }

  public startMusic(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      this.playMusicStep();
    }, 240);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private async loadManifest(): Promise<void> {
    try {
      const res = await fetch('assets/voice/manifest.json');
      if (!res.ok) return;
      const data = await res.json() as { clips?: Record<string, VoiceManifestEntry> };
      this.voiceManifest = data.clips ?? {};
      // Preload core short Mandarin clips first
      const priority = [
        'shifu', 'mingbai', 'mabu', 'quan', 'ti', 'dang',
        'gun', 'shan', 'bishou', 'dao', 'jiayou', 'xiexie',
        'feng', 'kai', 'kuai', 'zhuan', 'coach_welcome', 'coach_l2_welcome',
      ];
      for (const id of priority) {
        if (this.voiceManifest[id]) void this.fetchBuffer(id);
      }
    } catch {
      // Gracefully keep SFX working if voice pack is missing
    }
  }

  private async fetchBuffer(id: string): Promise<AudioBuffer | null> {
    if (this.audioBuffers.has(id)) return this.audioBuffers.get(id)!;
    const entry = this.voiceManifest[id];
    if (!entry || !this.ctx) return null;
    try {
      const res = await fetch(entry.file);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this.audioBuffers.set(id, buf);
      return buf;
    } catch {
      return null;
    }
  }

  public playVoice(id: string, interrupt = true): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    void (async () => {
      const buf = await this.fetchBuffer(id);
      if (!buf || !this.ctx || this.muted) return;
      if (interrupt && this.activeVoiceSource) {
        try { this.activeVoiceSource.stop(); } catch { /* noop */ }
      }
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      gain.gain.value = 0.92;
      src.buffer = buf;
      src.connect(gain);
      gain.connect(this.ctx.destination);
      this.activeVoiceSource = src;
      src.onended = () => {
        if (this.activeVoiceSource === src) this.activeVoiceSource = null;
      };
      src.start();
    })();
  }

  private playMusicStep(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const step = this.musicBeat % 8;
    this.musicBeat += 1;

    // Soft taiko drum pulse
    const drumVol = this.intensity === 'boss' ? 0.14 : this.intensity === 'combat' ? 0.10 : 0.04;
    if (step === 0 || step === 4 || (this.intensity === 'boss' && (step === 2 || step === 6))) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step === 0 ? 115 : 88, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      gain.gain.setValueAtTime(drumVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    // Pentatonic Wuxia pluck (D minor pentatonic: D, F, G, A, C)
    if (this.intensity !== 'calm' && (step % 2 === 0 || (this.intensity === 'boss' && step === 7))) {
      const scale = this.intensity === 'boss' ? [293.66, 349.23, 392.0, 440.0, 523.25, 587.33] : [293.66, 349.23, 392.0, 440.0];
      const f = scale[(this.musicBeat * 3) % scale.length];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(this.intensity === 'boss' ? 0.05 : 0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  private noiseBurst(duration: number, filterHz: number, volume: number): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = filterHz;
    filt.Q.value = 1.2;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  private tone(freqStart: number, freqEnd: number, duration: number, type: OscillatorType, volume: number): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public sfxPunch(combo = 0): void {
    this.unlock();
    this.noiseBurst(0.11, 900 + Math.min(800, combo * 45), 0.24);
    this.tone(180 + combo * 4, 65, 0.1, 'sine', 0.2);
  }

  public sfxKick(): void {
    this.unlock();
    this.noiseBurst(0.18, 650, 0.30);
    this.tone(240, 48, 0.18, 'sawtooth', 0.16);
  }

  public sfxStaff(): void {
    this.unlock();
    this.noiseBurst(0.2, 1300, 0.22);
    this.tone(280, 120, 0.16, 'triangle', 0.18);
  }

  public sfxFan(combo = 0): void {
    this.unlock();
    const boost = Math.min(600, combo * 25);
    // Sharp bamboo clack snap + resonant silk wind sweep
    this.noiseBurst(0.055, 3400, 0.34);
    this.tone(1350, 480, 0.06, 'square', 0.14);
    window.setTimeout(() => {
      this.noiseBurst(0.32, 1800 + boost, 0.24);
      this.tone(740 + boost * 0.2, 260, 0.26, 'sine', 0.13);
    }, 35);
  }

  public sfxDaggers(): void {
    this.unlock();
    this.tone(1600, 920, 0.08, 'triangle', 0.12);
    this.noiseBurst(0.08, 3600, 0.18);
  }

  public sfxBroadsword(combo = 0): void {
    this.unlock();
    const boost = Math.min(480, combo * 22);
    this.noiseBurst(0.26, 1500 + boost * 0.6, 0.28);
    this.tone(540 + boost * 0.25, 140, 0.26, 'sawtooth', 0.16);
    this.tone(1120 + boost, 880 + boost * 0.5, 0.30, 'sine', 0.10);
  }

  public sfxComboMilestone(_combo: number): void {
    this.unlock();
    const notes = [587.33, 698.46, 880.0, 1174.66]; // D5 -> F5 -> A5 -> D6
    notes.forEach((f, i) => {
      window.setTimeout(() => this.tone(f, f * 1.01, 0.22, 'triangle', 0.16), i * 65);
    });
  }

  public sfxQuizCorrect(): void {
    this.unlock();
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.16);
    window.setTimeout(() => this.tone(659.25, 659.25, 0.14, 'triangle', 0.16), 80);
    window.setTimeout(() => this.tone(1046.5, 1046.5, 0.28, 'sine', 0.18), 160);
  }

  public sfxQuizWrong(): void {
    this.unlock();
    this.tone(240, 180, 0.18, 'triangle', 0.12);
  }

  public sfxWoodBreak(): void {
    this.unlock();
    this.noiseBurst(0.24, 1850, 0.36);
    this.tone(360, 90, 0.16, 'square', 0.12);
  }

  public sfxShieldBreak(): void {
    this.unlock();
    this.tone(920, 180, 0.32, 'sawtooth', 0.18);
    this.noiseBurst(0.28, 2600, 0.24);
  }

  public sfxReflect(): void {
    this.unlock();
    this.tone(520, 1280, 0.18, 'triangle', 0.2);
  }

  public sfxPortal(): void {
    this.unlock();
    this.tone(140, 420, 0.7, 'sawtooth', 0.16);
    this.noiseBurst(0.65, 500, 0.22);
  }

  public sfxQiWave(): void {
    this.unlock();
    this.tone(220, 880, 0.45, 'triangle', 0.24);
    this.tone(330, 1320, 0.55, 'sine', 0.18);
    this.noiseBurst(0.55, 1600, 0.22);
  }

  public sfxHurt(): void {
    this.unlock();
    this.tone(160, 58, 0.22, 'sawtooth', 0.22);
  }

  public sfxSuccess(): void {
    this.unlock();
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.16);
    window.setTimeout(() => this.tone(659.25, 659.25, 0.16, 'triangle', 0.16), 90);
    window.setTimeout(() => this.tone(783.99, 783.99, 0.28, 'triangle', 0.18), 180);
  }

  public sfxGong(): void {
    this.unlock();
    this.tone(196, 192, 1.3, 'triangle', 0.22);
    this.tone(294, 286, 1.1, 'sine', 0.12);
    this.tone(392, 378, 0.9, 'sine', 0.08);
  }
}
