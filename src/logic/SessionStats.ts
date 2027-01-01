import type { SavedStatsSnapshot } from './SaveState';

export class SessionStats {
  public score = 0;
  public combo = 0;
  public maxCombo = 0;
  public punches = 0;
  public weaponSlashes = 0;
  public kicks = 0;
  public squats = 0;
  public blocks = 0;
  public dodges = 0;
  public boardsBroken = 0;
  public aliensDefeated = 0;
  public mandarinHits = 0;
  public orbsReflected = 0;
  public qiWaves = 0;
  public envelopesCollected = 0;
  public damageTaken = 0;

  public reset(): void {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.punches = 0;
    this.weaponSlashes = 0;
    this.kicks = 0;
    this.squats = 0;
    this.blocks = 0;
    this.dodges = 0;
    this.boardsBroken = 0;
    this.aliensDefeated = 0;
    this.mandarinHits = 0;
    this.orbsReflected = 0;
    this.qiWaves = 0;
    this.envelopesCollected = 0;
    this.damageTaken = 0;
  }

  public addHit(points: number): void {
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const mult = 1 + Math.min(1.5, Math.floor(this.combo / 5) * 0.25);
    this.score += Math.round(points * mult);
  }

  public breakCombo(): void {
    this.combo = 0;
  }

  /** Friendly light-exercise estimate based on recorded movements. */
  public getEstimatedCalories(): number {
    const kcal =
      this.punches * 0.22 +
      this.weaponSlashes * 0.26 +
      this.kicks * 0.42 +
      this.squats * 0.65 +
      this.dodges * 0.30 +
      this.blocks * 0.14;
    return Math.round(kcal * 10) / 10;
  }

  public getTotalMoves(): number {
    return this.punches + this.weaponSlashes + this.kicks + this.squats + this.dodges + this.blocks;
  }

  public toSnapshot(): SavedStatsSnapshot {
    return {
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      punches: this.punches,
      weaponSlashes: this.weaponSlashes,
      kicks: this.kicks,
      squats: this.squats,
      blocks: this.blocks,
      dodges: this.dodges,
      boardsBroken: this.boardsBroken,
      aliensDefeated: this.aliensDefeated,
      mandarinHits: this.mandarinHits,
      orbsReflected: this.orbsReflected,
      qiWaves: this.qiWaves,
      envelopesCollected: this.envelopesCollected,
      damageTaken: this.damageTaken,
    };
  }

  public loadSnapshot(snap: Partial<SavedStatsSnapshot>): void {
    this.reset();
    for (const key of Object.keys(this.toSnapshot()) as Array<keyof SavedStatsSnapshot>) {
      const val = snap[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        this[key] = val;
      }
    }
  }
}
