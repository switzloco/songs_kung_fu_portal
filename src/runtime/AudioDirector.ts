/**
 * AudioDirector: layers authentic pre-generated native Mandarin & Master Song
 * `.mp3` voice clips (`public/assets/voice/manifest.json`) with punchy synthesized
 * Web Audio Kung Fu SFX + lively Wuxia taiko-pentatonic background beat.
 *
 * Fixes early voice race conditions by loading the manifest eagerly in the
 * constructor, routing through a master GainNode + DynamicsCompressorNode so
 * audio is crisp & loud without clipping, and falling back to HTMLAudioElement
 * if Web Audio context/decode is stalled.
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
  private masterGain: GainNode | null = null;
  private muted = false;
  private voiceManifest: Record<string, VoiceManifestEntry> = {};
  private audioBuffers = new Map<string, AudioBuffer>();
  private htmlAudioCache = new Map<string, HTMLAudioElement>();
  private loadingPromise: Promise<void> | null = null;
  private musicTimer: number | null = null;
  private musicBeat = 0;
  private intensity: 'calm' | 'combat' | 'boss' = 'calm';
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private lastPlayedVoiceId = '';

  constructor() {
    this.loadingPromise = this.loadManifest();
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 4;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.15;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private getOutput(): AudioNode | null {
    const ctx = this.ensureContext();
    return this.masterGain ?? ctx?.destination ?? null;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (!this.loadingPromise) {
      this.loadingPromise = this.loadManifest();
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m) {
      this.stopActiveVoice();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isVoicePlaying(): boolean {
    return (
      this.activeVoiceSource !== null ||
      (this.activeHtmlAudio !== null && !this.activeHtmlAudio.paused && !this.activeHtmlAudio.ended)
    );
  }

  public getClipCount(): number {
    return Object.keys(this.voiceManifest).length;
  }

  public getLastPlayedId(): string {
    return this.lastPlayedVoiceId;
  }

  public setIntensity(mode: 'calm' | 'combat' | 'boss'): void {
    this.intensity = mode;
  }

  public startMusic(): void {
    this.unlock();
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

  private stopActiveVoice(): void {
    if (this.activeVoiceSource) {
      try { this.activeVoiceSource.stop(); } catch { /* noop */ }
      this.activeVoiceSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch { /* noop */ }
      this.activeHtmlAudio = null;
    }
  }

  private async loadManifest(): Promise<void> {
    try {
      const res = await fetch('assets/voice/manifest.json');
      if (!res.ok) return;
      const data = (await res.json()) as { clips?: Record<string, VoiceManifestEntry> };
      this.voiceManifest = data.clips ?? {};
      const priority = [
        'shifu', 'mingbai', 'mabu', 'quan', 'ti', 'dang',
        'gun', 'shan', 'bishou', 'dao', 'jiayou', 'xiexie',
        'feng', 'kai', 'kuai', 'zhuan', 'coach_welcome', 'coach_l2_welcome',
        'resp_01', 'resp_02', 'resp_03', 'resp_04', 'resp_05', 'resp_06',
      ];
      if (this.ctx) {
        for (const id of priority) {
          if (this.voiceManifest[id]) void this.fetchBuffer(id);
        }
      }
    } catch {
      // Gracefully keep SFX working if voice pack is unavailable
    }
  }

  private async fetchBuffer(id: string): Promise<AudioBuffer | null> {
    if (this.loadingPromise) await this.loadingPromise;
    else {
      this.loadingPromise = this.loadManifest();
      await this.loadingPromise;
    }
    if (this.audioBuffers.has(id)) return this.audioBuffers.get(id)!;
    const entry = this.voiceManifest[id];
    const ctx = this.ensureContext();
    if (!entry || !ctx) return null;
    try {
      const res = await fetch(entry.file);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr);
      this.audioBuffers.set(id, buf);
      return buf;
    } catch {
      return null;
    }
  }

  private playHtmlFallback(id: string, interrupt: boolean, playbackRate = 1.0): void {
    const entry = this.voiceManifest[id];
    if (!entry || this.muted) return;
    if (interrupt) this.stopActiveVoice();
    let el = this.htmlAudioCache.get(id);
    if (!el) {
      el = new Audio(entry.file);
      this.htmlAudioCache.set(id, el);
    }
    el.volume = 1.0;
    el.playbackRate = playbackRate;
    el.currentTime = 0;
    this.activeHtmlAudio = el;
    el.onended = () => {
      if (this.activeHtmlAudio === el) this.activeHtmlAudio = null;
    };
    void el.play().catch(() => { /* Autoplay blocked before gesture */ });
  }

  public playVoice(id: string, interrupt = true, playbackRate = 1.0): void {
    this.lastPlayedVoiceId = id;
    if (this.muted) return;
    this.unlock();
    void (async () => {
      if (this.loadingPromise) await this.loadingPromise;
      const ctx = this.ensureContext();
      const out = this.getOutput();
      if (!ctx || !out || ctx.state !== 'running') {
        this.playHtmlFallback(id, interrupt, playbackRate);
        return;
      }
      const buf = await this.fetchBuffer(id);
      if (this.muted) return;
      if (!buf) {
        this.playHtmlFallback(id, interrupt, playbackRate);
        return;
      }
      if (interrupt) this.stopActiveVoice();
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = 1.0;
      src.buffer = buf;
      src.playbackRate.value = playbackRate;
      src.connect(gain);
      gain.connect(out);
      this.activeVoiceSource = src;
      src.onended = () => {
        if (this.activeVoiceSource === src) this.activeVoiceSource = null;
      };
      src.start();
    })();
  }

  private playMusicStep(): void {
    const ctx = this.ctx!;
    const out = this.getOutput();
    if (!out) return;
    const now = ctx.currentTime;
    const step = this.musicBeat % 8;
    this.musicBeat += 1;

    // Lively taiko drum pulse
    const drumVol = this.intensity === 'boss' ? 0.30 : this.intensity === 'combat' ? 0.24 : 0.14;
    if (step === 0 || step === 4 || (this.intensity === 'boss' && (step === 2 || step === 6))) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step === 0 ? 118 : 90, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.17);
      gain.gain.setValueAtTime(drumVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    // Pentatonic Wuxia pluck (D minor pentatonic: D, F, G, A, C)
    if (this.intensity !== 'calm' && (step % 2 === 0 || (this.intensity === 'boss' && step === 7))) {
      const scale =
        this.intensity === 'boss'
          ? [293.66, 349.23, 392.0, 440.0, 523.25, 587.33]
          : [293.66, 349.23, 392.0, 440.0];
      const f = scale[(this.musicBeat * 3) % scale.length];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(this.intensity === 'boss' ? 0.15 : 0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  private noiseBurst(duration: number, filterHz: number, volume: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out) return;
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
    gain.connect(out);
    src.start(now);
  }

  private tone(freqStart: number, freqEnd: number, duration: number, type: OscillatorType, volume: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const out = this.getOutput();
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public sfxPunch(combo = 0): void {
    this.unlock();
    this.noiseBurst(0.12, 920 + Math.min(800, combo * 45), 0.42);
    this.tone(210 + combo * 5, 62, 0.12, 'sine', 0.38);
  }

  public sfxKick(): void {
    this.unlock();
    this.noiseBurst(0.19, 680, 0.48);
    this.tone(250, 48, 0.20, 'sawtooth', 0.34);
  }

  public sfxStaff(): void {
    this.unlock();
    this.noiseBurst(0.22, 1300, 0.38);
    this.tone(280, 120, 0.18, 'triangle', 0.30);
  }

  public sfxFan(combo = 0): void {
    this.unlock();
    const boost = Math.min(600, combo * 25);
    this.noiseBurst(0.055, 3400, 0.48);
    this.tone(1350, 480, 0.06, 'square', 0.24);
    window.setTimeout(() => {
      this.noiseBurst(0.32, 1800 + boost, 0.36);
      this.tone(740 + boost * 0.2, 260, 0.26, 'sine', 0.22);
    }, 35);
  }

  public sfxDaggers(): void {
    this.unlock();
    this.tone(1600, 920, 0.08, 'triangle', 0.24);
    this.noiseBurst(0.08, 3600, 0.30);
  }

  public sfxBroadsword(combo = 0): void {
    this.unlock();
    const boost = Math.min(480, combo * 22);
    this.noiseBurst(0.26, 1500 + boost * 0.6, 0.42);
    this.tone(540 + boost * 0.25, 140, 0.26, 'sawtooth', 0.26);
    this.tone(1120 + boost, 880 + boost * 0.5, 0.30, 'sine', 0.18);
  }

  public sfxComboMilestone(_combo: number): void {
    this.unlock();
    const notes = [587.33, 698.46, 880.0, 1174.66];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.tone(f, f * 1.01, 0.22, 'triangle', 0.24), i * 65);
    });
  }

  public sfxQuizCorrect(): void {
    this.unlock();
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.24);
    window.setTimeout(() => this.tone(659.25, 659.25, 0.14, 'triangle', 0.24), 80);
    window.setTimeout(() => this.tone(1046.5, 1046.5, 0.28, 'sine', 0.28), 160);
  }

  public sfxQuizWrong(): void {
    this.unlock();
    this.tone(240, 180, 0.18, 'triangle', 0.20);
  }

  public sfxWoodBreak(): void {
    this.unlock();
    this.noiseBurst(0.24, 1850, 0.55);
    this.tone(360, 90, 0.18, 'square', 0.24);
  }

  public sfxShieldBreak(): void {
    this.unlock();
    this.tone(920, 180, 0.32, 'sawtooth', 0.30);
    this.noiseBurst(0.28, 2600, 0.40);
  }

  public sfxReflect(): void {
    this.unlock();
    this.tone(520, 1280, 0.18, 'triangle', 0.34);
  }

  public sfxPortal(): void {
    this.unlock();
    this.tone(140, 420, 0.7, 'sawtooth', 0.28);
    this.noiseBurst(0.65, 500, 0.36);
  }

  public sfxQiWave(): void {
    this.unlock();
    this.tone(220, 880, 0.45, 'triangle', 0.36);
    this.tone(330, 1320, 0.55, 'sine', 0.28);
    this.noiseBurst(0.55, 1600, 0.34);
  }

  public sfxHurt(): void {
    this.unlock();
    this.tone(160, 52, 0.24, 'sawtooth', 0.42);
  }

  public sfxDefeat(): void {
    this.unlock();
    this.tone(220, 110, 0.9, 'sawtooth', 0.36);
    this.tone(146, 55, 1.25, 'triangle', 0.40);
    window.setTimeout(() => this.tone(98, 42, 1.1, 'sine', 0.34), 220);
  }

  public sfxSuccess(): void {
    this.unlock();
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.26);
    window.setTimeout(() => this.tone(659.25, 659.25, 0.16, 'triangle', 0.26), 90);
    window.setTimeout(() => this.tone(783.99, 783.99, 0.28, 'triangle', 0.30), 180);
  }

  public sfxGong(): void {
    this.unlock();
    this.tone(196, 192, 1.3, 'triangle', 0.38);
    this.tone(294, 286, 1.1, 'sine', 0.22);
    this.tone(392, 378, 0.9, 'sine', 0.14);
  }
}
