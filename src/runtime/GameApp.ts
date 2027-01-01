import * as THREE from 'three';
import {
  CoachResponsePicker,
  type CoachResponsePool,
} from '../logic/CoachVoiceBank';
import {
  canHitEnemy,
  clampLane,
  COACH_COLLISION_RADIUS,
  COACH_SIDELINE_X,
  COACH_SIDELINE_Z,
  computeRank,
  laneToX,
  resolveEnemyAttackAgainstPlayer,
  resolveEnemyCoachSeparation,
  resolveStrike,
  type EnemyKind,
  type LaneIndex,
  type Posture,
} from '../logic/CombatRules';
import {
  getEpisode,
  getNextPhaseStartTime,
  getPhaseAtTime,
  type EpisodeDef,
  type LevelNumber,
} from '../logic/EpisodeCatalog';
import {
  buildQuizQuestions,
  formatScaffoldBadge,
  getMandarinWordsForLevel,
  getScaffoldStage,
  getToneColor,
  MandarinPromptScheduler,
  type ActionTrigger,
  type MandarinWord,
  type QuizQuestion,
} from '../logic/MandarinDeck';
import type { MotionSensitivity } from '../logic/MotionClassifier';
import {
  clearRunFromStorage,
  formatResumeSummary,
  loadPrefsFromStorage,
  loadRunFromStorage,
  savePrefsToStorage,
  saveRunToStorage,
  type SavedRunState,
} from '../logic/SaveState';
import { SessionStats } from '../logic/SessionStats';
import { STUDENT_LIST, STUDENT_PROFILES, type StudentId } from '../logic/StudentProfiles';
import {
  WEAPON_CATALOG,
  WEAPON_ORDER,
  type WeaponId,
} from '../logic/WeaponCatalog';
import {
  createPickupMesh,
  spawnEnemy,
  triggerEnemyHitFlash,
  updateEnemyHitFlash,
  type ActiveEnemy,
  type PickupItem,
  type Projectile,
} from './AlienActor';
import { AssetGalleryModal } from './AssetGalleryModal';
import { AudioDirector } from './AudioDirector';
import { FxKit } from './FxKit';
import { MasterSongActor } from './MasterSongActor';
import { ModelLibrary } from './ModelLibrary';
import { StudioWorld } from './StudioWorld';
import { StudentRig } from './StudentRig';
import { WebcamMotionController } from './WebcamMotionController';
import { WebXRController } from './WebXRController';

export type GameMode = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface SubtitleSettings {
  hanzi: boolean;
  pinyin: boolean;
  en: boolean;
}

export class GameApp {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private models = new ModelLibrary();
  private audio = new AudioDirector();
  private studio: StudioWorld;
  private masterSong: MasterSongActor;
  private studentRig: StudentRig;
  private fx = new FxKit();
  private xr: WebXRController;
  private webcam: WebcamMotionController;
  private gallery: AssetGalleryModal;
  private lastComboMilestone = 0;
  private hurtFlashTimer = 0;
  private quizQuestions: QuizQuestion[] = [];
  private quizIdx = 0;
  private quizPoints = 0;
  private quizAnswered = false;
  private quizShowHint = false;
  private scrollPlayTimer: number | null = null;
  private autosaveTimer = 0;

  private mode: GameMode = 'title';
  private levelNumber: LevelNumber = 1;
  private studentId: StudentId = 'hugo';
  private subs: SubtitleSettings = { hanzi: true, pinyin: true, en: true };
  private workoutIntensity: 'desk' | 'active' = 'active';
  private thirdPerson = false;

  private elapsed = 0; // Level clock (0..300s)
  private totalTime = 0;
  private currentPhaseIdx = -1;
  private hp = 100;
  private qi = 0;
  private lane: LaneIndex = 0;
  private targetX = 0;
  private posture: Posture = 'standing';
  private activeWeapon: WeaponId = 'fists';
  private unlockedWeapons: WeaponId[] = [];
  private attackCooldown = 0;
  private spawnCooldown = 0.7;
  private bossStrafeTimer = 3.2;
  private nextEntityId = 1;
  private boardReady = true;
  private boardRespawnTimer = 0;
  private vrBannerTimer = 0;
  private warmupBoardLane: LaneIndex = 0;
  private warmupDemoTimer = 4.2;
  private coachPaceTimer = 0;
  private coachDeflectCooldown = 0;
  private titleCoachSide: -1 | 1 = -1;
  private titleCoachTimer = 6.5;
  private tprSpotlight: { word: MandarinWord; trigger: ActionTrigger; expiresAt: number; mastered: boolean } | null = null;
  private taughtWords = new Set<string>();

  private enemies: ActiveEnemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: PickupItem[] = [];
  private stats = new SessionStats();
  private mandarin = new MandarinPromptScheduler();
  private coachPicker = new CoachResponsePicker();

  private keysDown = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos: { x: number; y: number; active: boolean; slashed: boolean } = {
    x: 0, y: 0, active: false, slashed: false,
  };
  private lastFrameTime = performance.now();
  private coachText = '';
  private coachZh = '';
  private coachPy = '';

  constructor() {
    const mount = document.getElementById('canvas-wrap')!;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    mount.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1526);
    this.scene.fog = new THREE.FogExp2(0x13203a, 0.025);

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 60);
    this.camera.position.set(0, 1.62, 2.8);
    this.scene.add(this.camera);

    // Bright studio lighting (matches Song's Kung Fu daylight LEDs!)
    const hemi = new THREE.HemisphereLight(0xffffff, 0x3b82f6, 1.38);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.95);
    sun.position.set(4, 7.5, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 22;
    const d = 8.5;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    const mirrorFill = new THREE.DirectionalLight(0xe0f2fe, 0.85);
    mirrorFill.position.set(0, 3.2, -3.5);
    this.scene.add(mirrorFill);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-4, 3, -5);
    this.scene.add(rim);

    this.studio = new StudioWorld(this.models);
    this.scene.add(this.studio.group);

    this.masterSong = new MasterSongActor();
    this.scene.add(this.masterSong.group);

    this.studentRig = new StudentRig();
    this.camera.add(this.studentRig.povGroup);
    this.scene.add(this.studentRig.bodyGroup);

    this.scene.add(this.fx.group);

    this.xr = new WebXRController(this.renderer, this.scene, {
      onSwing: (hand) => {
        if (this.mode === 'playing') this.performStrike(false, hand === 'left' ? -1 : 1);
      },
      onTrigger: () => {
        if (this.mode === 'playing') {
          if (this.activeWeapon === 'fan') this.performStrike(true);
          else this.performKick();
        }
      },
      onGrip: () => {
        if (this.mode === 'playing') this.cycleWeapon(1);
      },
      onSquatChange: (sq) => {
        if (this.mode === 'playing') this.setPosture(sq ? 'squat_mabu' : 'standing');
      },
    });

    this.gallery = new AssetGalleryModal(this.audio, this.models);

    this.webcam = new WebcamMotionController({
      onLane: (lane) => {
        if (this.mode === 'playing') this.setLaneDirect(lane);
      },
      onPosture: (posture) => {
        if (this.mode === 'playing') this.setPosture(posture);
      },
      onSlash: (heavy, side) => {
        if (this.mode === 'playing') this.performStrike(heavy, side);
      },
      onKick: () => {
        if (this.mode === 'playing') this.performKick();
      },
      onQiWave: () => {
        if (this.mode === 'playing') this.unleashQiWave();
      },
      isQiReady: () => this.qi >= 100,
    });

    this.studio.setActivePlayer(this.studentId);
    this.studentRig.setStudent(this.studentId);

    // Load saved user preferences before rendering controls
    const prefs = loadPrefsFromStorage();
    if (prefs) {
      this.studentId = prefs.studentId;
      this.subs = { ...prefs.subs };
      this.workoutIntensity = prefs.workoutIntensity;
      this.audio.setMuted(prefs.muted);
      const setChecked = (id: string, val: boolean) => {
        const el = document.getElementById(id) as HTMLInputElement | null;
        if (el) el.checked = val;
      };
      setChecked('tog-hanzi', this.subs.hanzi);
      setChecked('tog-pinyin', this.subs.pinyin);
      setChecked('tog-en', this.subs.en);
      const intEl = document.getElementById('tog-intensity') as HTMLSelectElement | null;
      if (intEl) intEl.value = this.workoutIntensity;
      const muteEl = document.getElementById('btn-mute');
      if (muteEl) muteEl.textContent = prefs.muted ? '🔇' : '🔊';
      this.studio.setActivePlayer(this.studentId);
      this.studentRig.setStudent(this.studentId);
    }

    this.bindUI();
    this.bindInputs();
    this.renderStudentCards();
    this.renderWeaponBar();
    this.syncGalleryCountLabels();
    this.exposeDebugHandle();

    // Auto-unlock audio on the very first user gesture anywhere in the app
    const unlockOnce = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    // Auto-save whenever the player refreshes, closes, or switches tabs
    window.addEventListener('beforeunload', () => this.saveCheckpoint());
    window.addEventListener('pagehide', () => this.saveCheckpoint());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saveCheckpoint();
    });

    // If a valid mid-run save exists, restore it straight into Paused mode
    const saved = loadRunFromStorage();
    this.refreshResumeButton(saved);
    if (saved) {
      this.restoreFromSave(saved, true);
    }

    // Handle ?fast=1 optional query param
    window.addEventListener('resize', () => this.onResize());
    this.renderer.setAnimationLoop(() => this.loop());
  }

  private syncGalleryCountLabels(): void {
    void fetch('assets/concepts/manifest.json')
      .then((r) => r.json())
      .then((m: { total?: number }) => {
        if (!m?.total) return;
        const b1 = document.getElementById('btn-gallery');
        if (b1) b1.textContent = `3D ASSET & COLAB FORGE (${m.total})`;
        const b2 = document.getElementById('btn-debrief-gallery');
        if (b2) b2.textContent = `3D Asset Forge (${m.total})`;
      })
      .catch(() => { /* noop */ });
  }

  private exposeDebugHandle(): void {
    // Helpful read-only hook for automated QA verification
    (window as unknown as Record<string, unknown>).__SKF_DEBUG__ = {
      getState: () => ({
        mode: this.mode,
        level: this.levelNumber,
        elapsed: Math.round(this.elapsed * 10) / 10,
        phase: getPhaseAtTime(this.elapsed, this.getEpisode()).kind,
        hp: this.hp,
        qi: Math.round(this.qi),
        score: this.stats.score,
        combo: this.stats.combo,
        lane: this.lane,
        posture: this.posture,
        weapon: this.activeWeapon,
        unlocked: [...this.unlockedWeapons],
        enemies: this.enemies.length,
        boardsBroken: this.stats.boardsBroken,
        aliensDefeated: this.stats.aliensDefeated,
        squats: this.stats.squats,
        weaponSlashes: this.stats.weaponSlashes,
        webcamActive: this.webcam.isActive(),
        quizPoints: this.quizPoints,
        coachPos: this.masterSong.getPosition(),
        coachPose: this.masterSong.getPose(),
        coachMoving: this.masterSong.isMoving(),
        voiceClipCount: this.audio.getClipCount(),
        lastCoachVoiceId: this.audio.getLastPlayedId(),
        coachBannerZh: this.coachZh,
        tprActiveWord: this.tprSpotlight?.word.id ?? null,
        weaknessEnemies: this.enemies.filter((e) => Boolean(e.state.weaknessWordId)).length,
        enemiesPos: this.enemies.map((e) => ({
          kind: e.state.kind,
          lane: e.state.lane,
          x: Math.round(e.group.position.x * 100) / 100,
          z: Math.round(e.state.z * 100) / 100,
        })),
      }),
      skipPhase: () => this.skipPhase(),
      saveNow: () => this.saveCheckpoint(),
      grantFullQi: () => { this.qi = 100; this.updateHud(); },
      startWebcamDemo: () => {
        this.webcam.startSyntheticDemo();
        this.syncWebcamButtons();
      },
      injectWebcamMotion: (kind: 'left' | 'right' | 'slash_right' | 'heavy_slash' | 'kick' | 'squat') => {
        const W = 96;
        const H = 72;
        const make = (rects: Array<{ x0: number; y0: number; x1: number; y1: number; val: number }>) => {
          const buf = new Uint8Array(W * H);
          buf.fill(26);
          for (const r of rects) {
            const x0 = Math.max(0, Math.floor(r.x0 * W));
            const x1 = Math.min(W, Math.ceil(r.x1 * W));
            const y0 = Math.max(0, Math.floor(r.y0 * H));
            const y1 = Math.min(H, Math.ceil(r.y1 * H));
            for (let y = y0; y < y1; y++) {
              for (let x = x0; x < x1; x++) buf[y * W + x] = r.val;
            }
          }
          return buf;
        };
        const t = this.totalTime + 1.0;
        if (kind === 'left') {
          for (let i = 0; i < 6; i++) this.webcam.injectSyntheticFrame(make([{ x0: 0.08, y0: 0.2, x1: 0.28, y1: 0.85, val: 215 }]), t + i * 0.05);
        } else if (kind === 'right') {
          for (let i = 0; i < 6; i++) this.webcam.injectSyntheticFrame(make([{ x0: 0.72, y0: 0.2, x1: 0.92, y1: 0.85, val: 215 }]), t + i * 0.05);
        } else if (kind === 'slash_right') {
          this.webcam.injectSyntheticFrame(make([{ x0: 0.66, y0: 0.16, x1: 0.96, y1: 0.62, val: 235 }]), t + 0.5);
        } else if (kind === 'heavy_slash') {
          this.webcam.injectSyntheticFrame(make([
            { x0: 0.04, y0: 0.16, x1: 0.34, y1: 0.62, val: 235 },
            { x0: 0.66, y0: 0.16, x1: 0.96, y1: 0.62, val: 235 },
          ]), t + 0.9);
        } else if (kind === 'kick') {
          this.webcam.injectSyntheticFrame(make([{ x0: 0.22, y0: 0.72, x1: 0.78, y1: 0.98, val: 235 }]), t + 1.4);
        } else if (kind === 'squat') {
          this.webcam.calibrate();
          this.webcam.injectSyntheticFrame(make([]), t);
          for (let i = 1; i <= 4; i++) this.webcam.injectSyntheticFrame(make([{ x0: 0.38, y0: 0.14, x1: 0.62, y1: 0.90, val: 210 }]), t + i * 0.05);
          for (let i = 5; i <= 9; i++) this.webcam.injectSyntheticFrame(make([{ x0: 0.38, y0: 0.44, x1: 0.62, y1: 0.95, val: 210 }]), t + i * 0.05);
        }
        this.totalTime = t + 2.0;
      },
      spawnTestEnemy: (kind: EnemyKind, lane: LaneIndex = 0, z = 0.2, variant?: number) => {
        const e = spawnEnemy(this.nextEntityId++, kind, lane, {
          variant: variant ?? this.nextEntityId,
          isLevel2: this.levelNumber === 2,
        });
        e.state.z = z;
        e.group.position.z = z;
        this.scene.add(e.group);
        this.enemies.push(e);
      },
      triggerVictory: () => this.finishLevel(true),
      startLevel: (n: 1 | 2) => this.startGame(n),
      damagePlayer: (dmg: number) => this.applyPlayerDamage(dmg, 0.3, true),
      spawnTestOrb: (lane: LaneIndex = 0, z = 2.4) => {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 12, 10),
          new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
        );
        orb.position.set(laneToX(lane), 1.15, z);
        this.scene.add(orb);
        this.projectiles.push({
          mesh: orb,
          lane,
          x: laneToX(lane),
          y: 1.15,
          z,
          velZ: 9.5,
          fromPlayer: false,
          isFanWave: false,
          damage: 10,
          dead: false,
        });
      },
    };
  }

  private getEpisode(): EpisodeDef {
    return getEpisode(this.levelNumber);
  }

  private syncLevelCards(): void {
    document.querySelectorAll('#level-cards .level-card').forEach((el) => {
      const btn = el as HTMLButtonElement;
      const lvl = Number(btn.dataset.level) === 2 ? 2 : 1;
      btn.classList.toggle('selected', lvl === this.levelNumber);
    });
    const startBtn = document.getElementById('btn-start');
    if (startBtn) {
      startBtn.textContent =
        this.levelNumber === 2
          ? 'PLAY LEVEL 2 (5:00) 扇'
          : 'START LEVEL 1 (5:00)';
    }
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private bindUI(): void {
    document.getElementById('btn-resume-save')?.addEventListener('click', () => {
      const saved = loadRunFromStorage();
      if (!saved) {
        this.refreshResumeButton(null);
        this.toast('No saved run found.');
        return;
      }
      this.audio.unlock();
      this.restoreFromSave(saved, false);
    });
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.audio.unlock();
      this.startGame(this.levelNumber);
    });
    document.querySelectorAll('#level-cards .level-card').forEach((el) => {
      el.addEventListener('click', () => {
        const lvl: LevelNumber = Number((el as HTMLElement).dataset.level) === 2 ? 2 : 1;
        this.levelNumber = lvl;
        this.syncLevelCards();
        this.audio.unlock();
        this.audio.playVoice(lvl === 2 ? 'shan' : 'dao', false);
      });
    });
    document.getElementById('btn-debrief-next-level')?.addEventListener('click', () => {
      this.audio.unlock();
      this.startGame(2);
    });
    document.getElementById('btn-gallery')?.addEventListener('click', () => {
      this.audio.unlock();
      void this.gallery.open();
    });
    document.getElementById('btn-vr')?.addEventListener('click', async () => {
      const msg = await this.xr.toggleSession();
      this.toast(msg);
    });
    document.getElementById('btn-webcam-title')?.addEventListener('click', () => {
      this.audio.unlock();
      void this.toggleWebcamMotion();
    });
    document.getElementById('btn-webcam')?.addEventListener('click', () => {
      this.audio.unlock();
      void this.toggleWebcamMotion();
    });
    document.getElementById('btn-webcam-cal')?.addEventListener('click', () => {
      this.webcam.calibrate();
      this.toast('🎯 Webcam standing height calibrated!');
    });
    document.getElementById('btn-webcam-close')?.addEventListener('click', () => {
      this.webcam.stop();
      this.syncWebcamButtons();
    });
    const sensEl = document.getElementById('webcam-sens') as HTMLSelectElement | null;
    sensEl?.addEventListener('change', () => {
      this.webcam.setSensitivity(sensEl.value as MotionSensitivity);
      this.toast(`Motion sensitivity: ${sensEl.value.toUpperCase()}`);
    });
    document.getElementById('btn-quiz-play')?.addEventListener('click', () => {
      const q = this.quizQuestions[this.quizIdx];
      if (q) this.audio.playVoice(q.target.voiceKey, true, 1.0);
    });
    document.getElementById('btn-quiz-slow')?.addEventListener('click', () => {
      const q = this.quizQuestions[this.quizIdx];
      if (q) this.audio.playVoice(q.target.voiceKey, true, 0.75);
    });
    document.getElementById('btn-quiz-hint')?.addEventListener('click', () => {
      this.quizShowHint = !this.quizShowHint;
      this.renderQuizQuestion();
    });
    document.getElementById('btn-quiz-next')?.addEventListener('click', () => {
      if (this.quizIdx + 1 >= this.quizQuestions.length) {
        this.initQuiz();
      } else {
        this.quizIdx += 1;
        this.quizAnswered = false;
        this.quizShowHint = false;
        this.renderQuizQuestion();
        const nextQ = this.quizQuestions[this.quizIdx];
        if (nextQ) this.audio.playVoice(nextQ.target.voiceKey);
      }
    });
    document.getElementById('btn-scroll-play-all')?.addEventListener('click', () => this.playAllMandarinScroll());
    document.getElementById('btn-mute')?.addEventListener('click', (e) => {
      const next = !this.audio.isMuted();
      this.audio.setMuted(next);
      (e.currentTarget as HTMLElement).textContent = next ? '🔇' : '🔊';
      this.persistPrefs();
    });
    document.getElementById('btn-cam')?.addEventListener('click', () => {
      this.thirdPerson = !this.thirdPerson;
      this.toast(this.thirdPerson ? '3rd-Person Hero Camera' : '1st-Person Kung Fu POV');
    });
    const doSaveAndReload = () => {
      this.saveCheckpoint();
      this.toast('💾 Spot saved — reloading...');
      window.setTimeout(() => window.location.reload(), 120);
    };
    document.getElementById('btn-save-refresh')?.addEventListener('click', doSaveAndReload);
    document.getElementById('btn-save-reload')?.addEventListener('click', doSaveAndReload);
    document.getElementById('btn-skip-phase')?.addEventListener('click', () => this.skipPhase());
    document.getElementById('btn-pause')?.addEventListener('click', () => this.togglePause());
    document.getElementById('btn-resume')?.addEventListener('click', () => this.togglePause());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.startGame());
    document.getElementById('btn-quit')?.addEventListener('click', () => this.showTitle());
    document.getElementById('btn-debrief-replay')?.addEventListener('click', () => this.startGame());
    document.getElementById('btn-debrief-title')?.addEventListener('click', () => this.showTitle());
    document.getElementById('btn-debrief-gallery')?.addEventListener('click', () => void this.gallery.open());

    const bindToggle = (id: string, key: keyof SubtitleSettings) => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      el?.addEventListener('change', () => {
        this.subs[key] = el.checked;
        this.persistPrefs();
        this.updateHud();
      });
    };
    bindToggle('tog-hanzi', 'hanzi');
    bindToggle('tog-pinyin', 'pinyin');
    bindToggle('tog-en', 'en');

    const intEl = document.getElementById('tog-intensity') as HTMLSelectElement | null;
    intEl?.addEventListener('change', () => {
      this.workoutIntensity = intEl.value === 'desk' ? 'desk' : 'active';
      this.persistPrefs();
    });
  }

  private renderStudentCards(): void {
    const wrap = document.getElementById('student-cards');
    if (!wrap) return;
    wrap.innerHTML = '';
    for (const s of STUDENT_LIST) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `student-card ${s.id === this.studentId ? 'selected' : ''}`;
      card.style.setProperty('--sash', s.sashHex);
      card.innerHTML = `
        <img src="${s.portrait}" alt="${s.name}" />
        <div class="st-info">
          <div class="st-name">${s.name}</div>
          <div class="st-zh">${s.hanzi} <span>${s.pinyin}</span></div>
          <div class="st-bonus">${s.bonusLabel}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        this.studentId = s.id;
        this.studio.setActivePlayer(s.id);
        this.studentRig.setStudent(s.id);
        this.audio.unlock();
        this.audio.playVoice(s.voiceKey);
        this.persistPrefs();
        this.renderStudentCards();
      });
      wrap.appendChild(card);
    }
  }

  private renderWeaponBar(): void {
    const bar = document.getElementById('weapon-bar');
    if (!bar) return;
    bar.innerHTML = '';
    for (const id of WEAPON_ORDER) {
      const w = WEAPON_CATALOG[id];
      const unlocked = this.unlockedWeapons.includes(id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wpn-slot ${unlocked ? 'unlocked' : 'locked'} ${this.activeWeapon === id ? 'active' : ''}`;
      btn.style.setProperty('--wpn-col', w.colorHex);
      btn.innerHTML = `
        <span class="wpn-key">${w.slot}</span>
        ${!unlocked ? `<span class="wpn-lock">${w.lockBadge}</span>` : `<span class="wpn-active-tag">LVL ${w.unlockLevel}</span>`}
        <img class="wpn-thumb" src="${w.thumb}" alt="${w.name}" />
        <div class="wpn-text">
          <span class="wpn-zh">${w.hanzi} <small>${w.pinyin}</small></span>
          <span class="wpn-en">${w.name}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        if (this.mode !== 'playing') return;
        this.equipWeapon(id);
      });
      bar.appendChild(btn);
    }
  }

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (this.keysDown.has(code)) return;
      this.keysDown.add(code);

      if (code === 'Escape' || code === 'KeyP') {
        if (!document.getElementById('gallery-modal')?.classList.contains('hidden')) {
          this.gallery.close();
          return;
        }
        if (this.mode === 'playing' || this.mode === 'paused') {
          this.togglePause();
        }
        return;
      }

      if (code === 'KeyM') {
        this.audio.unlock();
        void this.toggleWebcamMotion();
        return;
      }
      if (code === 'KeyC' && this.webcam.isActive()) {
        this.webcam.calibrate();
        this.toast('🎯 Webcam standing height calibrated!');
        return;
      }

      if (this.mode !== 'playing') return;

      if (code === 'KeyA' || code === 'ArrowLeft') this.stepLane(-1);
      else if (code === 'KeyD' || code === 'ArrowRight') this.stepLane(1);
      else if (code === 'KeyS' || code === 'ArrowDown') this.setPosture('squat_mabu');
      else if (code === 'KeyW' || code === 'ArrowUp' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.setPosture('guard');
      } else if (code === 'KeyJ') this.performStrike(false);
      else if (code === 'KeyL') this.performStrike(true);
      else if (code === 'Space' || code === 'KeyK') this.performKick();
      else if (code === 'KeyQ' || code === 'KeyE') this.unleashQiWave();
      else if (code === 'KeyV') {
        this.thirdPerson = !this.thirdPerson;
        this.toast(this.thirdPerson ? '3rd-Person Hero Cam' : '1st-Person Kung Fu POV');
      } else if (code === 'BracketRight') this.skipPhase();
      else if (code === 'Digit0') this.equipWeapon('fists');
      else if (code === 'Digit1') this.equipWeapon('broadsword');
      else if (code === 'Digit2') this.equipWeapon('fan');
      else if (code === 'Digit3') this.equipWeapon('staff');
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
      if (this.mode !== 'playing') return;
      if (
        (e.code === 'KeyS' || e.code === 'ArrowDown') &&
        !this.keysDown.has('KeyS') &&
        !this.keysDown.has('ArrowDown')
      ) {
        this.setPosture(this.keysDown.has('KeyW') || this.keysDown.has('ShiftLeft') ? 'guard' : 'standing');
      }
      if (
        (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') &&
        !this.keysDown.has('KeyW') &&
        !this.keysDown.has('ArrowUp') &&
        !this.keysDown.has('ShiftLeft') &&
        !this.keysDown.has('ShiftRight')
      ) {
        this.setPosture(this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown') ? 'squat_mabu' : 'standing');
      }
    });

    this.renderer.domElement.addEventListener('mousedown', (e) => {
      if (this.mode !== 'playing') return;
      this.audio.unlock();
      this.aimLaneFromPointer(e.clientX, e.clientY);
      if (e.button === 0) {
        this.pointerDownPos = { x: e.clientX, y: e.clientY, active: true, slashed: false };
        this.performStrike(false);
      } else if (e.button === 2) {
        this.performStrike(true);
      }
    });
    this.renderer.domElement.addEventListener('mousemove', (e) => {
      if (this.mode !== 'playing' || !this.pointerDownPos.active || this.pointerDownPos.slashed) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 80) {
        this.pointerDownPos.slashed = true;
        this.aimLaneFromPointer(e.clientX, e.clientY);
        this.performStrike(true, dx >= 0 ? 1 : -1);
      }
    });
    window.addEventListener('mouseup', () => {
      this.pointerDownPos.active = false;
    });
    this.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    this.renderer.domElement.addEventListener('wheel', (e) => {
      if (this.mode !== 'playing') return;
      this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });
  }

  private clearEntities(): void {
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    this.pickups = [];
  }

  public startGame(level?: LevelNumber): void {
    if (level === 1 || level === 2) {
      this.levelNumber = level;
    }
    this.syncLevelCards();
    this.clearEntities();
    this.mode = 'playing';
    this.elapsed = 0;
    this.currentPhaseIdx = -1;
    this.hp = 100;
    this.qi = 15;
    this.lane = 0;
    this.targetX = 0;
    this.posture = 'standing';
    const firstPhase = getPhaseAtTime(0, this.getEpisode());
    this.unlockedWeapons = [...firstPhase.unlockWeapons];
    this.activeWeapon = this.levelNumber === 2 ? 'fan' : 'fists';
    this.boardReady = true;
    this.boardRespawnTimer = 0;
    this.warmupBoardLane = 0;
    this.warmupDemoTimer = 4.2;
    this.coachPaceTimer = 5.5;
    this.coachDeflectCooldown = 0;
    this.spawnCooldown = 0.65;
    this.bossStrafeTimer = this.levelNumber === 2 ? 2.5 : 3.2;
    this.lastComboMilestone = 0;
    this.hurtFlashTimer = 0;
    this.autosaveTimer = 0;
    this.stopScrollPlayAll();
    clearRunFromStorage();
    this.refreshResumeButton(null);
    this.stats.reset();
    this.coachPicker.reset();
    this.tprSpotlight = null;
    this.taughtWords.clear();
    this.updateTprSpotlightDom();
    this.mandarin.setWordPool(getMandarinWordsForLevel(this.levelNumber));
    this.mandarin.reset();

    this.studio.setActivePlayer(this.studentId);
    this.studio.setPortalOpen(false);
    this.studio.setUnlockedRackVisibility(this.unlockedWeapons);
    this.studentRig.setStudent(this.studentId);
    this.studentRig.setWeapon(this.activeWeapon);
    // Start Master Song near the right doorway/mural so he briskly walks out to center mat!
    this.masterSong.teleportTo(2.45, -3.75, -0.55);

    document.getElementById('screen-title')?.classList.add('hidden');
    document.getElementById('screen-pause')?.classList.add('hidden');
    document.getElementById('screen-debrief')?.classList.add('hidden');
    document.getElementById('hud')?.classList.remove('hidden');
    this.webcam.setPreviewVisible(this.webcam.isActive());

    this.audio.unlock();
    this.audio.startMusic();
    this.renderWeaponBar();
    this.checkPhaseTransition();
    this.updateHud();
  }

  private showTitle(): void {
    this.mode = 'title';
    this.stopScrollPlayAll();
    this.clearEntities();
    this.studio.setPortalOpen(false);
    this.masterSong.setHoldingBoard(false);
    this.masterSong.teleportTo(-1.55, -2.2, 0.25);
    this.titleCoachSide = -1;
    this.titleCoachTimer = 6.5;
    this.audio.stopMusic();
    this.audio.setIntensity('calm');
    document.getElementById('hud')?.classList.add('hidden');
    document.getElementById('screen-pause')?.classList.add('hidden');
    document.getElementById('pause-subtitle')?.classList.add('hidden');
    document.getElementById('screen-debrief')?.classList.add('hidden');
    document.getElementById('screen-title')?.classList.remove('hidden');
    this.refreshResumeButton(loadRunFromStorage());
    this.webcam.setPreviewVisible(this.webcam.isActive());
  }

  private persistPrefs(): void {
    savePrefsToStorage({
      studentId: this.studentId,
      subs: { ...this.subs },
      workoutIntensity: this.workoutIntensity,
      muted: this.audio.isMuted(),
    });
  }

  private refreshResumeButton(saved: SavedRunState | null): void {
    const btn = document.getElementById('btn-resume-save');
    if (!btn) return;
    if (saved) {
      btn.textContent = `▶ RESUME (${formatResumeSummary(saved)})`;
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  }

  public saveCheckpoint(): void {
    if ((this.mode !== 'playing' && this.mode !== 'paused') || this.elapsed <= 0.5 || this.elapsed >= 299 || this.hp <= 0) {
      return;
    }
    const state: SavedRunState = {
      version: 1,
      savedAt: Date.now(),
      level: this.levelNumber,
      studentId: this.studentId,
      elapsed: this.elapsed,
      hp: this.hp,
      qi: this.qi,
      lane: this.lane,
      activeWeapon: this.activeWeapon,
      thirdPerson: this.thirdPerson,
      stats: this.stats.toSnapshot(),
      mandarinMastery: this.mandarin.getAllMastery(),
      enemies: this.enemies
        .filter((e) => !e.state.dead && e.state.hp > 0)
        .map((e) => ({
          kind: e.state.kind,
          lane: e.state.lane,
          z: e.state.z,
          hp: e.state.hp,
          maxHp: e.state.maxHp,
          shieldHp: e.state.shieldHp,
          staggerSec: e.state.staggerSec,
        })),
    };
    if (saveRunToStorage(state)) {
      this.refreshResumeButton(state);
    }
  }

  private restoreFromSave(saved: SavedRunState, startPaused: boolean): void {
    this.clearEntities();
    this.levelNumber = saved.level === 2 ? 2 : 1;
    this.syncLevelCards();
    this.studentId = saved.studentId;
    this.elapsed = saved.elapsed;
    this.hp = saved.hp;
    this.qi = saved.qi;
    this.lane = saved.lane;
    this.targetX = laneToX(saved.lane);
    this.posture = 'standing';
    const phase = getPhaseAtTime(saved.elapsed, this.getEpisode());
    this.unlockedWeapons = [...phase.unlockWeapons];
    this.activeWeapon =
      saved.activeWeapon === 'fists' || this.unlockedWeapons.includes(saved.activeWeapon)
        ? saved.activeWeapon
        : this.levelNumber === 2
          ? 'fan'
          : 'fists';
    this.thirdPerson = saved.thirdPerson;
    this.stats.loadSnapshot(saved.stats);
    this.mandarin.setWordPool(getMandarinWordsForLevel(this.levelNumber));
    this.mandarin.restoreMastery(saved.mandarinMastery);
    this.lastComboMilestone = Math.floor(this.stats.combo / 5) * 5;
    this.autosaveTimer = 0;

    this.currentPhaseIdx = phase.index;
    this.coachText = phase.subtitle;
    this.coachZh = phase.hanzi;
    this.coachPy = phase.pinyin;

    this.studio.setActivePlayer(this.studentId);
    this.studio.setPortalOpen(phase.portalOpen);
    this.studio.setUnlockedRackVisibility(this.unlockedWeapons);
    this.studentRig.setStudent(this.studentId);
    this.studentRig.setWeapon(this.activeWeapon);
    this.masterSong.setHoldingBoard(phase.kind === 'warmup');
    if (phase.kind === 'warmup') {
      this.masterSong.teleportTo(0.0, -1.25, 0.0);
    } else if (phase.kind === 'cooldown') {
      this.masterSong.teleportTo(0.0, -1.55, 0.0);
    } else {
      this.masterSong.teleportTo(COACH_SIDELINE_X, COACH_SIDELINE_Z, 0.48);
    }
    this.audio.setIntensity(phase.kind === 'boss_xingba' ? 'boss' : phase.portalOpen ? 'combat' : 'calm');

    for (const se of saved.enemies) {
      const e = spawnEnemy(this.nextEntityId++, se.kind, se.lane);
      e.state.z = se.z;
      e.state.hp = se.hp;
      e.state.maxHp = se.maxHp;
      e.state.shieldHp = se.shieldHp;
      e.state.staggerSec = se.staggerSec;
      e.group.position.set(laneToX(se.lane), 0, se.z);
      if (e.shieldMesh) e.shieldMesh.visible = se.shieldHp > 0;
      const frac = Math.max(0.01, se.hp / se.maxHp);
      e.hpBarFill.scale.x = frac;
      this.scene.add(e.group);
      this.enemies.push(e);
    }

    document.getElementById('screen-title')?.classList.add('hidden');
    document.getElementById('screen-debrief')?.classList.add('hidden');
    document.getElementById('hud')?.classList.remove('hidden');

    this.renderStudentCards();
    this.renderWeaponBar();
    this.updateHud();
    this.webcam.setPreviewVisible(this.webcam.isActive());

    const sub = document.getElementById('pause-subtitle');
    if (startPaused) {
      this.mode = 'paused';
      if (sub) {
        sub.textContent = `Saved spot restored (${formatResumeSummary(saved)}) — click Resume to continue!`;
        sub.classList.remove('hidden');
      }
      document.getElementById('screen-pause')?.classList.remove('hidden');
    } else {
      this.mode = 'playing';
      sub?.classList.add('hidden');
      document.getElementById('screen-pause')?.classList.add('hidden');
      this.audio.unlock();
      this.audio.startMusic();
      this.lastFrameTime = performance.now();
    }
  }

  private togglePause(): void {
    const sub = document.getElementById('pause-subtitle');
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.saveCheckpoint();
      sub?.classList.add('hidden');
      document.getElementById('screen-pause')?.classList.remove('hidden');
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      sub?.classList.add('hidden');
      document.getElementById('screen-pause')?.classList.add('hidden');
      this.audio.unlock();
      this.audio.startMusic();
      this.lastFrameTime = performance.now();
    }
  }

  private skipPhase(): void {
    if (this.mode !== 'playing') return;
    const ep = this.getEpisode();
    const next = getNextPhaseStartTime(this.elapsed, ep);
    if (next >= ep.totalDurationSec) {
      this.finishLevel(true);
      return;
    }
    this.elapsed = next + 0.05;
    const targetPhase = getPhaseAtTime(this.elapsed, ep);
    if (targetPhase.portalOpen && this.masterSong.getPosition().x > -3.1) {
      this.masterSong.teleportTo(COACH_SIDELINE_X, COACH_SIDELINE_Z, 0.48);
    }
    this.checkPhaseTransition();
    this.updateHud();
  }

  private checkPhaseTransition(): void {
    const ep = this.getEpisode();
    const phase = getPhaseAtTime(this.elapsed, ep);
    if (phase.index === this.currentPhaseIdx) return;
    this.currentPhaseIdx = phase.index;

    const prevUnlocked = new Set(this.unlockedWeapons);
    this.unlockedWeapons = [...phase.unlockWeapons];
    this.studio.setUnlockedRackVisibility(this.unlockedWeapons);
    this.studio.setPortalOpen(phase.portalOpen);

    // Auto-equip Broadsword the moment Master Song unlocks it in Phase 4!
    if (!prevUnlocked.has('broadsword') && this.unlockedWeapons.includes('broadsword') && this.levelNumber === 1) {
      this.activeWeapon = 'broadsword';
      this.studentRig.setWeapon('broadsword');
      this.audio.sfxSuccess();
      this.audio.sfxBroadsword(this.stats.combo);
      this.spawnBannerPop('BROADSWORD UNLOCKED!', '刀 dāo EQUIPPED! SMASH SHIELDS!');
      // Master Song steps forward along the safe left sideline, cheers & tosses the Broadsword!
      this.masterSong.moveTo(-3.45, -1.55, 4.6, null);
      this.masterSong.play('cheer', 1.8);
      this.fx.spawnRing(new THREE.Vector3(-3.45, 0.08, -1.55), 0xfacc15, 2.4);
      this.masterSong.scheduleMoveTo(2.0, COACH_SIDELINE_X, COACH_SIDELINE_Z, 3.6, null, 'ready');
      this.showTprSpotlight('dao', 'weapon_broadsword');
    }

    this.coachText = phase.subtitle;
    this.coachZh = phase.hanzi;
    this.coachPy = phase.pinyin;

    if (phase.kind === 'warmup') {
      this.audio.setIntensity('calm');
      this.warmupBoardLane = 0;
      this.masterSong.setHoldingBoard(true);
      this.masterSong.moveTo(0.0, -1.25, 3.8, null);
      this.masterSong.play('bow', 1.4);
      this.audio.playVoice(phase.coachVoiceKey);
      this.showTprSpotlight(
        this.levelNumber === 2 ? 'shan' : 'quan',
        this.levelNumber === 2 ? 'weapon_fan' : 'punch',
      );
    } else if (phase.kind === 'scouts') {
      this.audio.setIntensity('combat');
      this.masterSong.setHoldingBoard(false);
      // Glance toward Mirror 8, then dash briskly to the safe left-mat sideline well clear of Left Lane!
      this.masterSong.moveTo(COACH_SIDELINE_X, COACH_SIDELINE_Z, 6.8, null);
      this.masterSong.play('punch', 0.9);
      this.coachPaceTimer = 7.5;
      this.audio.sfxPortal();
      this.audio.playVoice(phase.coachVoiceKey);
      this.spawnBannerPop(
        this.levelNumber === 2 ? 'WIND GUST VOLLEY!' : 'PORTAL OPEN!',
        this.levelNumber === 2 ? '狂风来袭! SNAP 扇 FAN!' : '镜门开启! PUNCH (拳) & KICK (踢)!',
      );
      this.fx.addShake(0.35);
    } else if (phase.kind === 'imps_deflect') {
      this.audio.setIntensity('combat');
      this.audio.sfxGong();
      this.audio.playVoice(phase.coachVoiceKey);
      this.spawnBannerPop(
        this.levelNumber === 2 ? 'SKY SWARM STORM!' : 'FAST WAVE!',
        this.levelNumber === 2 ? '右击/L — 3-LANE HURRICANE 扇!' : '右击/拖拽 — QI PALM WAVE (气掌)!',
      );
    } else if (phase.kind === 'bruiser_rush') {
      this.audio.setIntensity('combat');
      this.audio.sfxGong();
      this.audio.playVoice(phase.coachVoiceKey);
      this.spawnBannerPop('SHIELD RUSH!', '踢 (KICK) & 刀 (DAO) SMASH SHIELDS!');
    } else if (phase.kind === 'boss_xingba') {
      this.audio.setIntensity('boss');
      this.audio.sfxGong();
      this.audio.playVoice(phase.coachVoiceKey);
      this.spawnBannerPop(
        this.levelNumber === 2 ? 'BOSS: FENG-MO!' : 'BOSS: XING-BA!',
        this.levelNumber === 2 ? '扇 风魔首领! DEFLECT & SQUAT 马步!' : '马步 SQUAT & 刀 CLEAVE!',
      );
      const boss = spawnEnemy(this.nextEntityId++, 'boss', 0, {
        isLevel2: this.levelNumber === 2,
      });
      if (this.levelNumber === 2) {
        boss.state.maxHp = 480;
        boss.state.hp = 480;
        boss.state.shieldHp = 100;
        boss.baseSpeed = 1.65;
      }
      this.scene.add(boss.group);
      this.enemies.push(boss);
    } else if (phase.kind === 'cooldown') {
      this.audio.setIntensity('calm');
      this.clearEntities();
      this.masterSong.moveTo(0.0, -1.55, 3.2, null);
      this.masterSong.play('cheer', 1.4);
      this.masterSong.scheduleMoveTo(1.5, 0.0, -1.55, 1.5, 0.0, 'ready');
      this.audio.sfxSuccess();
      this.audio.playVoice(phase.coachVoiceKey);
      this.spawnBannerPop(
        this.levelNumber === 2 ? 'WIND CALMED!' : 'MIRROR SEALED!',
        this.levelNumber === 2 ? '谢谢师父! Staff (棍) Unlocks Lvl 3!' : '谢谢师父! Fan (扇) Unlocks Lvl 2!',
      );
    }

    this.renderWeaponBar();
    this.saveCheckpoint();
  }

  private equipWeapon(id: WeaponId): void {
    const w = WEAPON_CATALOG[id];
    if (id !== 'fists' && !this.unlockedWeapons.includes(id)) {
      this.audio.sfxHurt();
      if (id === 'broadsword') {
        this.toast('🔒 刀 Dāo (Broadsword) unlocks in Phase 4 — fight with Punches (拳) & Kicks (踢) first!');
      } else if (id === 'fan') {
        this.toast('🔒 扇 Shàn (Kung Fu Fan) unlocks in Level 2 — master the Broadsword first!');
      } else {
        this.toast(`🔒 ${w.hanzi} ${w.pinyin} (${w.name}) unlocks in Level ${w.unlockLevel}!`);
      }
      return;
    }
    this.activeWeapon = id;
    this.studentRig.setWeapon(id);
    this.audio.playVoice(w.voiceKey, false);
    this.mandarin.markPracticed(
      id === 'staff' ? 'gun' : id === 'fan' ? 'shan' : id === 'broadsword' ? 'dao' : 'quan',
    );
    this.renderWeaponBar();
    this.checkMandarinTrigger(
      id === 'staff'
        ? 'weapon_staff'
        : id === 'fan'
          ? 'weapon_fan'
          : id === 'broadsword'
            ? 'weapon_broadsword'
            : 'punch',
    );
  }

  private aimLaneFromPointer(clientX: number, clientY: number): void {
    const phase = getPhaseAtTime(this.elapsed, this.getEpisode());
    if (phase.kind === 'warmup') {
      if (this.lane !== this.warmupBoardLane) {
        this.lane = this.warmupBoardLane;
        this.targetX = laneToX(this.warmupBoardLane);
      }
      return;
    }
    this.pointerNdc.set(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    let chosenLane: LaneIndex | null = null;
    for (const enemy of this.enemies) {
      if (enemy.state.dead) continue;
      if (this.raycaster.intersectObject(enemy.group, true).length > 0) {
        chosenLane = enemy.state.lane;
        break;
      }
    }
    if (chosenLane === null) {
      for (const pk of this.pickups) {
        if (pk.dead) continue;
        if (this.raycaster.intersectObject(pk.mesh, true).length > 0) {
          chosenLane = pk.lane;
          break;
        }
      }
    }
    if (chosenLane === null) {
      const nx = clientX / window.innerWidth;
      chosenLane = nx < 0.34 ? -1 : nx > 0.66 ? 1 : 0;
    }
    if (chosenLane !== this.lane) {
      this.lane = chosenLane;
      this.targetX = laneToX(chosenLane);
      this.stats.dodges += 1;
      this.checkMandarinTrigger('dodge');
    }
  }

  private cycleWeapon(dir: number): void {
    const idx = this.unlockedWeapons.indexOf(this.activeWeapon);
    const next = (idx + dir + this.unlockedWeapons.length) % this.unlockedWeapons.length;
    this.equipWeapon(this.unlockedWeapons[next]);
  }

  private async toggleWebcamMotion(): Promise<void> {
    if (this.webcam.isActive()) {
      this.webcam.stop();
      this.syncWebcamButtons();
      this.toast('Webcam Motion Mode turned off.');
      return;
    }
    const res = await this.webcam.start();
    this.syncWebcamButtons();
    this.toast(res.message);
  }

  private syncWebcamButtons(): void {
    const on = this.webcam.isActive();
    const titleBtn = document.getElementById('btn-webcam-title');
    if (titleBtn) {
      titleBtn.textContent = on ? '📷 WEBCAM MOTION: ON' : '📷 WEBCAM MOTION: OFF';
      titleBtn.classList.toggle('active', on);
    }
    const hudBtn = document.getElementById('btn-webcam');
    if (hudBtn) {
      hudBtn.textContent = on ? '📷 Motion ON' : '📷 Motion';
      hudBtn.classList.toggle('active', on);
    }
  }

  private setLaneDirect(next: LaneIndex): void {
    const clamped = clampLane(next);
    if (clamped !== this.lane) {
      this.lane = clamped;
      this.targetX = laneToX(clamped);
      this.stats.dodges += 1;
      this.checkMandarinTrigger('dodge');
    }
  }

  private speakCoachReaction(
    pool: CoachResponsePool,
    opts: { force?: boolean; minGapSec?: number } = {},
  ): void {
    if (!opts.force && this.audio.isVoicePlaying()) return;
    const resp = this.coachPicker.pick(pool, this.totalTime, {
      minGapSec: opts.minGapSec ?? 2.0,
      force: opts.force,
    });
    if (!resp) return;
    this.audio.playVoice(resp.id, Boolean(opts.force));
    this.coachZh = resp.hanzi;
    this.coachPy = resp.pinyin;
    this.coachText = resp.en;
    const cPos = this.masterSong.getPosition();
    this.fx.spawnCalloutSprite(
      new THREE.Vector3(cPos.x, 2.25, cPos.z + 0.2),
      resp.hanzi,
      resp.en,
      '#fde047',
    );
  }

  private showTprSpotlight(wordId: string, trigger: ActionTrigger): void {
    if (this.taughtWords.has(wordId)) return;
    const word = getMandarinWordsForLevel(this.levelNumber).find((w) => w.id === wordId);
    if (!word) return;
    this.taughtWords.add(wordId);
    this.tprSpotlight = {
      word,
      trigger,
      expiresAt: this.totalTime + 4.8,
      mastered: false,
    };
    this.updateTprSpotlightDom();
  }

  private updateTprSpotlightDom(): void {
    const el = document.getElementById('tpr-spotlight');
    if (!el) return;
    if (!this.tprSpotlight) {
      el.classList.add('hidden');
      el.classList.remove('mastered');
      return;
    }
    const { word, mastered } = this.tprSpotlight;
    el.classList.remove('hidden');
    el.classList.toggle('mastered', mastered);
    el.style.setProperty('--tone', mastered ? '#22c55e' : getToneColor(word.tone));
    if (mastered) {
      el.innerHTML = `<span class="tpr-icon">✅</span><div class="tpr-body"><span class="tpr-zh">明白! ${word.hanzi}</span><span class="tpr-py">${word.pinyin} = ${word.shortEn}</span><span class="tpr-en">MASTERED!</span></div>`;
    } else {
      el.innerHTML = `<span class="tpr-icon">${word.icon}</span><div class="tpr-body"><span class="tpr-zh">${word.hanzi}</span><span class="tpr-py">${word.pinyin}</span><span class="tpr-en">${word.shortEn.toUpperCase()} — DO IT NOW!</span></div>`;
    }
  }

  private applyPlayerDamage(amount: number, shake: number, breakCombo: boolean): boolean {
    if (amount <= 0 || this.mode !== 'playing') return false;
    this.hp = Math.max(0, this.hp - amount);
    this.stats.damageTaken += amount;
    if (breakCombo) {
      this.stats.breakCombo();
      this.lastComboMilestone = 0;
    }
    this.audio.sfxHurt();
    this.triggerHurtFlash();
    this.fx.addShake(shake);
    this.updateHud();
    if (this.hp <= 0) {
      this.audio.sfxDefeat();
      this.clearEntities();
      this.finishLevel(false);
      return true;
    }
    this.speakCoachReaction('coach_rally', { minGapSec: 3.5 });
    return false;
  }

  private triggerHurtFlash(): void {
    this.hurtFlashTimer = 0.28;
    document.getElementById('damage-vignette')?.classList.add('flash');
  }

  private stepLane(delta: -1 | 1): void {
    this.setLaneDirect(clampLane(this.lane + delta));
  }

  private setPosture(next: Posture): void {
    if (this.posture === next) return;
    this.posture = next;
    if (next === 'squat_mabu') {
      this.stats.squats += 1;
      this.mandarin.markPracticed('mabu');
      this.audio.playVoice('mabu', false);
      this.fx.spawnCalloutSprite(new THREE.Vector3(laneToX(this.lane), 1.55, 0.8), '马步!', 'mǎbù • +Qi', '#22c55e');
      this.spawnBannerPop('马步!', 'mǎbù • +Qi Charge');
      this.checkMandarinTrigger('squat');
    } else if (next === 'guard') {
      this.stats.blocks += 1;
      this.mandarin.markPracticed('dang');
      this.checkMandarinTrigger('guard');
    }
  }

  private checkMandarinTrigger(action: ActionTrigger): void {
    if (this.tprSpotlight && !this.tprSpotlight.mastered && this.tprSpotlight.trigger === action) {
      this.tprSpotlight.mastered = true;
      this.tprSpotlight.expiresAt = this.totalTime + 0.9;
      this.mandarin.markPracticed(this.tprSpotlight.word.id, 1);
      this.updateTprSpotlightDom();
    }
    const activeBefore = this.mandarin.getActiveCallout();
    const stage = activeBefore ? getScaffoldStage(this.mandarin.getMastery(activeBefore.word.id)) : 'full';
    const hit = this.mandarin.checkAction(action);
    if (!hit) return;
    const mult = stage === 'hanzi_recall' ? 3 : stage === 'pinyin_only' ? 2 : 1;
    const bonus = 250 * mult;
    this.stats.mandarinHits += 1;
    this.stats.addHit(bonus);
    this.qi = Math.min(100, this.qi + 22);
    this.hp = Math.min(100, this.hp + 8);
    this.audio.sfxSuccess();
    this.audio.playVoice('mingbai');
    this.spawnBannerPop(
      `明白! ${hit.hanzi}${mult > 1 ? ` ${mult}×` : ''}`,
      `${hit.pinyin} (${hit.shortEn}) • +${bonus} BONUS`,
    );
  }

  private performStrike(isHeavy: boolean, side?: number): void {
    if (this.attackCooldown > 0) return;
    const spec = WEAPON_CATALOG[this.activeWeapon];
    const student = STUDENT_PROFILES[this.studentId];
    this.attackCooldown = spec.cooldownSec / student.speedBonus;
    this.studentRig.triggerPunch(side);

    if (this.activeWeapon === 'fists') {
      this.stats.punches += 1;
      this.audio.sfxPunch(this.stats.combo);
      this.mandarin.markPracticed('quan');
    } else {
      this.stats.weaponSlashes += 1;
      if (this.activeWeapon === 'staff') {
        this.audio.sfxStaff();
        this.mandarin.markPracticed('gun');
        this.checkMandarinTrigger('weapon_staff');
      } else if (this.activeWeapon === 'fan') {
        this.audio.sfxFan(this.stats.combo);
        this.mandarin.markPracticed('shan');
        this.mandarin.markPracticed('feng');
        this.checkMandarinTrigger('weapon_fan');
      } else {
        this.audio.sfxBroadsword(this.stats.combo);
        this.mandarin.markPracticed('dao');
        this.checkMandarinTrigger('weapon_broadsword');
      }
    }
    this.checkMandarinTrigger('punch');

    // Warmup pine board break interaction!
    const phase = getPhaseAtTime(this.elapsed, this.getEpisode());
    if (phase.kind === 'warmup' && this.boardReady) {
      this.breakWarmupBoard();
      return;
    }

    // Reflect enemy plasma orbs fast!
    if (spec.reflectsOrb) {
      for (const proj of this.projectiles) {
        if (!proj.fromPlayer && !proj.dead && proj.z > -1.8 && proj.z < 3.4 && Math.abs(proj.lane - this.lane) <= 1) {
          proj.fromPlayer = true;
          proj.velZ = this.activeWeapon === 'fan' ? -19.5 : -16;
          proj.damage = 65;
          (proj.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x38e8ff);
          this.stats.orbsReflected += 1;
          this.stats.addHit(150);
          this.qi = Math.min(100, this.qi + 15);
          this.audio.sfxReflect();
          this.speakCoachReaction('technique', { minGapSec: 1.8 });
          this.fx.spawnBurst(proj.mesh.position, 0x38e8ff, 10, 4.5);
          this.fx.spawnCalloutSprite(proj.mesh.position, '反击!', 'REFLECT', '#38e8ff');
          this.spawnBannerPop('REFLECT!', '反击! +150');
        }
      }
    }

    // Spawn arc visual right after strike audio
    this.fx.spawnSlashArc(
      new THREE.Vector3(laneToX(this.lane), 1.32, 0.95),
      spec.colorInt,
      isHeavy ? 0.85 : (side ?? 1) * 0.55,
    );

    // Heavy Broadsword slash, Golden Qi Palm Wave (Fists), or Fan wind waves
    if (isHeavy || spec.firesProjectile) {
      const waveLanes: LaneIndex[] =
        this.activeWeapon === 'fan' && isHeavy ? [-1, 0, 1] : [this.lane];
      const waveColor =
        this.activeWeapon === 'fan' ? 0xfb7185 : this.activeWeapon === 'fists' ? 0x38bdf8 : 0xfb923c;
      const waveVel =
        this.activeWeapon === 'fan' ? (isHeavy ? -19.5 : -18.5) : this.activeWeapon === 'fists' ? -16.5 : -15.5;
      if (this.activeWeapon === 'fan' && isHeavy) {
        this.fx.spawnCalloutSprite(new THREE.Vector3(laneToX(this.lane), 1.65, 0.9), '风!', 'HURRICANE!', '#fb7185');
        this.spawnBannerPop('HURRICANE FAN!', '狂风! fēng • 3-LANE GUST!');
      } else if (this.activeWeapon === 'fists' && isHeavy) {
        this.fx.spawnCalloutSprite(new THREE.Vector3(laneToX(this.lane), 1.55, 0.9), '气掌!', 'QI PALM!', '#38bdf8');
      }
      for (const wLane of waveLanes) {
        const wave = new THREE.Mesh(
          new THREE.TorusGeometry(this.activeWeapon === 'fan' ? 0.58 : 0.52, 0.088, 8, 20, Math.PI),
          new THREE.MeshBasicMaterial({ color: waveColor }),
        );
        wave.position.set(laneToX(wLane), 1.38, 2.0);
        this.scene.add(wave);
        this.projectiles.push({
          mesh: wave,
          lane: wLane,
          x: laneToX(wLane),
          y: 1.38,
          z: 2.0,
          velZ: waveVel,
          fromPlayer: true,
          isFanWave: true,
          damage: isHeavy ? spec.heavyDamage : spec.damage,
          dead: false,
        });
      }
    }

    // Melee strike resolution across enemies
    let landed = false;
    const strikeTrigger: ActionTrigger =
      this.activeWeapon === 'broadsword'
        ? 'weapon_broadsword'
        : this.activeWeapon === 'fan'
          ? 'weapon_fan'
          : 'punch';
    for (const enemy of this.enemies) {
      if (!canHitEnemy(this.lane, enemy.state, this.activeWeapon, false)) continue;
      const matchedWeakness = Boolean(
        enemy.state.weaknessTrigger && enemy.state.weaknessTrigger === strikeTrigger,
      );
      const res = resolveStrike(enemy.state, this.activeWeapon, {
        isHeavy,
        kickMultiplier: student.kickPowerBonus,
        qiGainMultiplier: student.qiGainBonus,
        combo: this.stats.combo,
        matchedWeakness,
      });
      if (!res.hit) continue;
      landed = true;
      if (matchedWeakness) this.onWeaknessMatched(enemy);
      this.applyHitFeedback(enemy, res);
    }

    if (!landed && this.lane === -1) {
      this.studio.bumpNearestBag();
    }
  }

  private performKick(): void {
    if (this.attackCooldown > 0.08) return;
    const student = STUDENT_PROFILES[this.studentId];
    this.attackCooldown = 0.18;
    this.stats.kicks += 1;
    this.studentRig.triggerKick();
    this.audio.sfxKick();
    this.fx.spawnSlashArc(new THREE.Vector3(laneToX(this.lane), 0.98, 1.05), 0xfacc15, -0.5);
    this.mandarin.markPracticed('ti');
    this.checkMandarinTrigger('kick');

    const phase = getPhaseAtTime(this.elapsed, this.getEpisode());
    if (phase.kind === 'warmup' && this.boardReady) {
      this.breakWarmupBoard();
      return;
    }

    for (const enemy of this.enemies) {
      if (!canHitEnemy(this.lane, enemy.state, this.activeWeapon, true)) continue;
      const matchedWeakness = enemy.state.weaknessTrigger === 'kick';
      const res = resolveStrike(enemy.state, this.activeWeapon, {
        isKick: true,
        kickMultiplier: student.kickPowerBonus,
        qiGainMultiplier: student.qiGainBonus,
        combo: this.stats.combo,
        matchedWeakness,
      });
      if (res.hit) {
        if (matchedWeakness) this.onWeaknessMatched(enemy);
        this.applyHitFeedback(enemy, res, true);
      }
    }
  }

  private onWeaknessMatched(enemy: ActiveEnemy): void {
    const wid = enemy.state.weaknessWordId;
    enemy.state.weaknessWordId = undefined;
    enemy.state.weaknessTrigger = undefined;
    if (enemy.weaknessSprite) {
      enemy.group.remove(enemy.weaknessSprite);
      enemy.weaknessSprite = null;
    }
    if (!wid) return;
    const word = getMandarinWordsForLevel(this.levelNumber).find((w) => w.id === wid);
    if (!word) return;
    this.mandarin.markPracticed(word.id, 1);
    this.stats.mandarinHits += 1;
    this.stats.addHit(180);
    this.audio.sfxSuccess();
    this.spawnBannerPop(`MANDARIN CRIT! ${word.hanzi}`, `${word.pinyin} = ${word.shortEn} • +180`);
  }

  private breakWarmupBoard(): void {
    this.boardReady = false;
    this.boardRespawnTimer = 1.55;
    this.warmupDemoTimer = 4.2;
    this.masterSong.setHoldingBoard(false);
    this.masterSong.play('cheer', 1.0);
    // Cycle Master Song across lanes (0 → -1 → 1 → 0) for live board-holding footwork!
    const nextLane: LaneIndex =
      this.warmupBoardLane === 0 ? -1 : this.warmupBoardLane === -1 ? 1 : 0;
    this.warmupBoardLane = nextLane;
    this.masterSong.moveTo(laneToX(nextLane) * 0.82, -1.3, 3.6, null);

    this.stats.boardsBroken += 1;
    this.stats.addHit(120);
    this.qi = Math.min(100, this.qi + 14);
    this.audio.sfxWoodBreak();
    this.speakCoachReaction('praise_hit', { force: true, minGapSec: 0.4 });
    if (this.stats.boardsBroken === 1) {
      this.showTprSpotlight(
        this.levelNumber === 2 ? 'feng' : 'ti',
        this.levelNumber === 2 ? 'weapon_fan' : 'kick',
      );
    }
    const pos = this.masterSong.getBoardWorldPos();
    this.fx.spawnBurst(pos, 0xdeb887, 16, 4.8, true);
    this.fx.spawnRing(new THREE.Vector3(pos.x, 0.04, pos.z), 0xfacc15, 2.2);
    this.fx.addShake(0.22);
    this.fx.addHitStop(0.04);
    this.spawnBannerPop('BOARD SPLIT!', '明白! míngbai • +120');
  }

  private applyHitFeedback(
    enemy: ActiveEnemy,
    res: ReturnType<typeof resolveStrike>,
    isKick = false,
  ): void {
    const pos = enemy.group.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    this.qi = Math.min(100, this.qi + res.qiGain);
    this.stats.addHit(res.killed ? 180 : res.shieldBroken ? 140 : 60);
    triggerEnemyHitFlash(enemy);

    if (this.stats.combo > 0 && this.stats.combo % 5 === 0 && this.stats.combo > this.lastComboMilestone) {
      this.lastComboMilestone = this.stats.combo;
      this.audio.sfxComboMilestone(this.stats.combo);
      this.masterSong.play('cheer', 1.1);
      this.speakCoachReaction('combo_hype', { force: true, minGapSec: 1.0 });
      this.spawnBannerPop(`${this.stats.combo}× COMBO!`, '太棒了! tài bàng le!');
    }

    if (res.shieldBroken) {
      this.audio.sfxShieldBreak();
      this.speakCoachReaction('technique', { minGapSec: 1.8 });
      this.fx.spawnBurst(pos, 0xf59e0b, 18, 5.8);
      this.fx.spawnCalloutSprite(pos, '破盾!', 'BREAK!', '#fbbf24');
      this.fx.addHitStop(0.055);
      this.fx.addShake(0.30);
      this.spawnBannerPop('SHIELD CRACKED!', '破盾! +140');
    } else if (res.critical) {
      this.fx.spawnBurst(pos, 0x38e8ff, 12, 5.0);
      this.fx.spawnCalloutSprite(pos, '暴击!', `-${res.damage}`, '#38e8ff');
      this.fx.addHitStop(0.035);
      this.fx.addShake(0.18);
      this.spawnBannerPop(`CRIT ${res.damage}!`, '暴击!');
    } else {
      this.fx.spawnBurst(pos, isKick ? 0xfacc15 : 0x7dd3fc, 8, 3.8);
      this.fx.spawnCalloutSprite(
        pos,
        isKick ? '踢!' : this.activeWeapon === 'fists' ? '拳!' : this.activeWeapon === 'fan' ? '扇!' : '砍!',
        `-${res.damage}`,
        isKick ? '#facc15' : this.activeWeapon === 'fists' ? '#38bdf8' : this.activeWeapon === 'fan' ? '#fb7185' : '#fde68a',
      );
      this.fx.addShake(isKick ? 0.2 : 0.1);
    }

    // Push alien back toward the mirror!
    enemy.knockbackVel.z -= isKick ? 8.5 : 4.2;

    if (res.killed) {
      this.stats.aliensDefeated += 1;
      if (enemy.state.kind !== 'boss') {
        this.speakCoachReaction(
          isKick || this.activeWeapon !== 'fists' ? 'technique' : 'praise_hit',
          { minGapSec: 2.2 },
        );
      }
      this.fx.spawnBurst(pos, enemy.state.kind === 'boss' ? 0xfacc15 : 0x22d3ee, 24, 6.5);
      this.fx.spawnCalloutSprite(pos, '太棒了!', '+180', '#52d17c');
      this.fx.spawnRing(new THREE.Vector3(enemy.group.position.x, 0.05, enemy.group.position.z), 0x22d3ee, 3.5);
      this.scene.remove(enemy.group);

      // Drop a Red Envelope (红包) or Jade Tea (茶) pickup!
      if (enemy.state.kind === 'bruiser' || enemy.state.kind === 'boss' || Math.random() < 0.35) {
        const pkKind = Math.random() < 0.6 ? 'red_envelope' : 'jade_tea';
        const mesh = createPickupMesh(pkKind);
        mesh.position.set(enemy.group.position.x, 0.65, enemy.group.position.z);
        this.scene.add(mesh);
        this.pickups.push({
          id: this.nextEntityId++,
          kind: pkKind,
          mesh,
          lane: enemy.state.lane,
          x: enemy.group.position.x,
          z: enemy.group.position.z,
          life: 0,
          dead: false,
        });
      }
      if (enemy.state.kind === 'boss') {
        this.spawnBannerPop('XING-BA DEFEATED!', '太棒了! tài bàng le!');
        this.elapsed = Math.max(this.elapsed, 280.1);
        this.checkPhaseTransition();
      }
    }
  }

  private unleashQiWave(): void {
    if (this.qi < 100) {
      this.toast(`Charge Qi to 100% first! (${Math.round(this.qi)}%)`);
      return;
    }
    this.qi = 0;
    this.stats.qiWaves += 1;
    this.mandarin.markPracticed('jiayou', 2);
    this.checkMandarinTrigger('qi_wave');
    this.audio.sfxQiWave();
    this.audio.playVoice('jiayou');
    this.fx.addShake(0.42);
    this.fx.spawnRing(new THREE.Vector3(0, 0.25, 1.5), 0xfacc15, 11.5);
    this.spawnBannerPop('DRAGON QI WAVE!', '加油! jiāyóu! MASSIVE HIT!');

    for (const enemy of this.enemies) {
      if (enemy.state.dead) continue;
      enemy.state.shieldHp = 0;
      enemy.state.staggerSec = 2.6;
      const res = resolveStrike(enemy.state, 'broadsword', { isHeavy: true, combo: this.stats.combo });
      this.applyHitFeedback(enemy, res, true);
    }
  }

  private spawnWaveEnemy(): void {
    const phase = getPhaseAtTime(this.elapsed, this.getEpisode());
    if (!phase.portalOpen || this.enemies.length >= phase.maxConcurrent) return;

    const lanes: LaneIndex[] = [-1, 0, 1];
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    let kind: EnemyKind = 'scout';
    if (phase.kind === 'imps_deflect') {
      kind = Math.random() < 0.56 ? 'imp' : 'scout';
    } else if (phase.kind === 'bruiser_rush') {
      const r = Math.random();
      kind = r < 0.48 ? 'bruiser' : r < 0.78 ? 'imp' : 'scout';
    } else if (phase.kind === 'boss_xingba') {
      const hasBoss = this.enemies.some((e) => e.state.kind === 'boss' && !e.state.dead);
      if (!hasBoss) kind = 'boss';
      else kind = Math.random() < 0.55 ? 'imp' : 'scout';
    }

    // ~38% of non-boss enemies carry a Mandarin Word-Weakness Badge for active recall!
    let weaknessWordId: string | undefined;
    let weaknessTrigger: 'punch' | 'kick' | 'weapon_broadsword' | 'weapon_fan' | undefined;
    let weaknessBadge: { main: string; sub: string; colorHex: string } | undefined;
    if (kind !== 'boss' && Math.random() < 0.38) {
      const poolIds = ['quan', 'ti'];
      if (this.unlockedWeapons.includes('broadsword')) poolIds.push('dao');
      if (this.unlockedWeapons.includes('fan')) poolIds.push('shan');
      const pickId = poolIds[Math.floor(Math.random() * poolIds.length)];
      const word = getMandarinWordsForLevel(this.levelNumber).find((w) => w.id === pickId);
      if (word && (word.trigger === 'punch' || word.trigger === 'kick' || word.trigger === 'weapon_broadsword' || word.trigger === 'weapon_fan')) {
        weaknessWordId = word.id;
        weaknessTrigger = word.trigger;
        const badge = formatScaffoldBadge(word, this.mandarin.getMastery(word.id), this.subs.en);
        weaknessBadge = { main: badge.main, sub: badge.sub, colorHex: getToneColor(word.tone) };
      }
    }

    const e = spawnEnemy(this.nextEntityId++, kind, lane, {
      variant: this.nextEntityId,
      isLevel2: this.levelNumber === 2,
      weaknessWordId,
      weaknessTrigger,
      weaknessBadge,
    });
    this.scene.add(e.group);
    this.enemies.push(e);
    this.fx.spawnRing(new THREE.Vector3(laneToX(lane), 1.35, -5.2), 0x22d3ee, 2.2, false);
  }

  private finishLevel(won: boolean): void {
    this.mode = won ? 'victory' : 'defeat';
    this.audio.stopMusic();
    clearRunFromStorage();
    this.refreshResumeButton(null);
    this.webcam.setPreviewVisible(false);
    document.getElementById('toast-bar')?.classList.remove('show');
    document.getElementById('hud')?.classList.add('hidden');
    const debrief = document.getElementById('screen-debrief')!;
    debrief.classList.remove('hidden');

    const rank = computeRank(this.stats.score, this.stats.maxCombo, this.hp);
    const titleEl = document.getElementById('debrief-title')!;
    titleEl.classList.toggle('defeat', !won);
    titleEl.textContent = won
      ? this.levelNumber === 2
        ? 'LEVEL 2 COMPLETE — WIND CALMED!'
        : 'LEVEL 1 COMPLETE — MIRROR SEALED!'
      : 'DEFEATED — TRY AGAIN! • 再接再厉!';
    const replayBtn = document.getElementById('btn-debrief-replay');
    if (replayBtn) replayBtn.textContent = won ? 'Play Again' : 'Try Again';
    document.getElementById('btn-debrief-next-level')?.classList.toggle('hidden', !(won && this.levelNumber === 1));
    document.getElementById('debrief-rank')!.textContent = rank;
    document.getElementById('debrief-score')!.textContent = this.stats.score.toLocaleString();
    document.getElementById('debrief-combo')!.textContent = String(this.stats.maxCombo);
    document.getElementById('debrief-aliens')!.textContent = String(this.stats.aliensDefeated);
    document.getElementById('debrief-kcal')!.textContent = `${this.stats.getEstimatedCalories()} kcal`;
    document.getElementById('debrief-moves')!.textContent =
      `Punches: ${this.stats.punches} • Slashes: ${this.stats.weaponSlashes} • Kicks: ${this.stats.kicks} • 马步 Squats: ${this.stats.squats} • Dodges: ${this.stats.dodges}`;

    const words = getMandarinWordsForLevel(this.levelNumber);
    const scroll = document.getElementById('mandarin-scroll')!;
    scroll.innerHTML = '';
    for (const w of words) {
      const m = this.mandarin.getMastery(w.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'vocab-card';
      card.dataset.wordId = w.id;
      card.style.setProperty('--tone', getToneColor(w.tone));
      card.innerHTML = `
        <div class="vc-zh">${w.hanzi}</div>
        <div class="vc-py">${w.pinyin}</div>
        <div class="vc-en">${w.en}</div>
        <div class="vc-stars">${'★'.repeat(Math.min(3, Math.max(1, m)))}</div>
      `;
      card.addEventListener('click', () => this.audio.playVoice(w.voiceKey));
      scroll.appendChild(card);
    }
    this.initQuiz();
  }

  private initQuiz(): void {
    this.quizQuestions = buildQuizQuestions(3, Math.random, getMandarinWordsForLevel(this.levelNumber));
    this.quizIdx = 0;
    this.quizPoints = 0;
    this.quizAnswered = false;
    this.quizShowHint = false;
    this.renderQuizQuestion();
    const first = this.quizQuestions[0];
    if (first && !this.audio.isMuted()) {
      window.setTimeout(() => {
        if (this.mode === 'victory' || this.mode === 'defeat') {
          this.audio.playVoice(first.target.voiceKey);
        }
      }, 350);
    }
  }

  private renderQuizQuestion(): void {
    const q = this.quizQuestions[this.quizIdx];
    const progressEl = document.getElementById('quiz-progress');
    const scoreEl = document.getElementById('quiz-score');
    const promptEl = document.getElementById('quiz-prompt');
    const choicesEl = document.getElementById('quiz-choices');
    const feedbackEl = document.getElementById('quiz-feedback');
    const nextBtn = document.getElementById('btn-quiz-next');
    if (!q || !choicesEl) return;

    if (progressEl) progressEl.textContent = `${this.quizIdx + 1} / ${this.quizQuestions.length}`;
    if (scoreEl) scoreEl.textContent = `+${this.quizPoints} pts`;
    if (promptEl) {
      promptEl.textContent = this.quizShowHint
        ? `Hint: "${q.target.pinyin}" — which Kung Fu word matches?`
        : 'Listen carefully — which Kung Fu word did Master Song say?';
    }
    if (feedbackEl) feedbackEl.textContent = '';
    if (nextBtn) {
      nextBtn.classList.add('hidden');
      nextBtn.textContent = this.quizIdx + 1 >= this.quizQuestions.length ? 'Replay Quiz ↻' : 'Next Word →';
    }

    choicesEl.innerHTML = '';
    for (const c of q.choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-choice';
      btn.dataset.choiceId = c.id;
      btn.innerHTML = `${c.en} <span style="color:#fde047;margin-left:6px">${c.hanzi}</span>`;
      btn.addEventListener('click', () => this.answerQuiz(c.id, btn));
      choicesEl.appendChild(btn);
    }
  }

  private answerQuiz(choiceId: string, clickedBtn: HTMLButtonElement): void {
    if (this.quizAnswered) return;
    const q = this.quizQuestions[this.quizIdx];
    if (!q) return;
    this.quizAnswered = true;

    const correct = choiceId === q.target.id;
    const feedbackEl = document.getElementById('quiz-feedback');
    const scoreEl = document.getElementById('quiz-score');
    const nextBtn = document.getElementById('btn-quiz-next');

    document.querySelectorAll('#quiz-choices .quiz-choice').forEach((el) => {
      const b = el as HTMLButtonElement;
      b.disabled = true;
      if (b.dataset.choiceId === q.target.id) b.classList.add('correct');
    });

    if (correct) {
      this.quizPoints += 100;
      this.stats.addHit(100);
      this.audio.sfxQuizCorrect();
      this.speakCoachReaction('praise_hit', { force: true, minGapSec: 0.5 });
      if (feedbackEl) feedbackEl.textContent = `✅ 太棒了! ${q.target.hanzi} (${q.target.pinyin}) = ${q.target.en} (+100)`;
    } else {
      clickedBtn.classList.add('wrong');
      this.audio.sfxQuizWrong();
      if (feedbackEl) feedbackEl.textContent = `Nice try! That was ${q.target.hanzi} (${q.target.pinyin}) = ${q.target.en}`;
    }
    if (scoreEl) scoreEl.textContent = `+${this.quizPoints} pts`;
    if (nextBtn) nextBtn.classList.remove('hidden');
  }

  private stopScrollPlayAll(): void {
    if (this.scrollPlayTimer !== null) {
      window.clearInterval(this.scrollPlayTimer);
      this.scrollPlayTimer = null;
    }
    document.querySelectorAll('#mandarin-scroll .vocab-card.speaking').forEach((el) => el.classList.remove('speaking'));
  }

  private playAllMandarinScroll(): void {
    this.stopScrollPlayAll();
    const words = getMandarinWordsForLevel(this.levelNumber);
    let idx = 0;
    const playStep = () => {
      document.querySelectorAll('#mandarin-scroll .vocab-card.speaking').forEach((el) => el.classList.remove('speaking'));
      if (idx >= words.length || (this.mode !== 'victory' && this.mode !== 'defeat')) {
        this.stopScrollPlayAll();
        return;
      }
      const w = words[idx];
      idx += 1;
      const card = document.querySelector(`#mandarin-scroll .vocab-card[data-word-id="${w.id}"]`);
      card?.classList.add('speaking');
      this.audio.playVoice(w.voiceKey);
    };
    playStep();
    this.scrollPlayTimer = window.setInterval(playStep, 1450);
  }

  private toastTimer = 0;
  private bannerPopTimer = 0;

  private toast(msg: string): void {
    const el = document.getElementById('toast-bar');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    this.toastTimer = 2.6;
  }

  private spawnBannerPop(main: string, sub: string): void {
    const el = document.getElementById('impact-pop');
    if (!el) return;
    el.innerHTML = `<div class="ip-main">${main}</div><div class="ip-sub">${sub}</div>`;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    this.bannerPopTimer = 1.35;
  }

  private updateHud(): void {
    const ep = this.getEpisode();
    const phase = getPhaseAtTime(this.elapsed, ep);
    const remain = Math.max(0, ep.totalDurationSec - this.elapsed);
    const mm = Math.floor(remain / 60);
    const ss = String(Math.floor(remain % 60)).padStart(2, '0');

    const timeEl = document.getElementById('hud-time');
    if (timeEl) timeEl.textContent = `${mm}:${ss}`;
    const phaseEl = document.getElementById('hud-phase');
    if (phaseEl) {
      phaseEl.textContent = this.subs.hanzi ? `${phase.hanzi} • ${phase.title}` : phase.title;
    }
    const prog = document.getElementById('hud-progress-fill');
    if (prog) prog.style.width = `${(this.elapsed / ep.totalDurationSec) * 100}%`;

    const hpFill = document.getElementById('hud-hp-fill');
    if (hpFill) hpFill.style.width = `${Math.max(0, this.hp)}%`;
    const qiFill = document.getElementById('hud-qi-fill');
    if (qiFill) {
      qiFill.style.width = `${Math.min(100, this.qi)}%`;
      qiFill.classList.toggle('ready', this.qi >= 100);
    }
    document.getElementById('qi-vignette')?.classList.toggle('show', this.qi >= 100);

    const scoreEl = document.getElementById('hud-score');
    if (scoreEl) scoreEl.textContent = this.stats.score.toLocaleString();
    const comboEl = document.getElementById('hud-combo');
    if (comboEl) comboEl.textContent = this.stats.combo > 1 ? `${this.stats.combo}× COMBO` : '';

    const callout = this.mandarin.getActiveCallout();
    const pillEl = document.getElementById('mandarin-pill');
    if (pillEl) {
      const avatar = '<img class="coach-avatar" src="assets/concepts/master_song_coach.png" alt="Master Song" />';
      if (callout) {
        const stage = getScaffoldStage(this.mandarin.getMastery(callout.word.id));
        const stageBadge =
          stage === 'hanzi_recall'
            ? '<span class="mp-stage recall">MASTER 3×</span>'
            : stage === 'pinyin_only'
              ? '<span class="mp-stage recall">RECALL 2×</span>'
              : '<span class="mp-stage">LEARN</span>';
        pillEl.classList.add('active');
        pillEl.style.setProperty('--tone', getToneColor(callout.word.tone));
        const parts: string[] = [avatar];
        if (this.subs.hanzi || stage === 'hanzi_recall') {
          parts.push(`<span class="mp-zh">${stage === 'full' ? `${callout.word.icon} ` : ''}${callout.word.hanzi}</span>`);
        }
        if (this.subs.pinyin && stage !== 'hanzi_recall') {
          parts.push(`<span class="mp-py">${callout.word.pinyin}</span>`);
        }
        if (this.subs.en && stage === 'full') {
          parts.push(`<span class="mp-en">${callout.word.cuePrompt}</span>`);
        }
        parts.push(stageBadge);
        pillEl.innerHTML = parts.join(' ');
      } else {
        pillEl.classList.remove('active');
        pillEl.style.setProperty('--tone', '#38bdf8');
        const parts: string[] = [avatar];
        if (this.subs.hanzi && this.coachZh) parts.push(`<span class="mp-zh">${this.coachZh}</span>`);
        if (this.subs.pinyin && this.coachPy) parts.push(`<span class="mp-py">${this.coachPy}</span>`);
        if (this.subs.en) parts.push(`<span class="mp-en">${this.coachText}</span>`);
        pillEl.innerHTML = parts.join(' ');
      }
    }
  }

  private loop(): void {
    const now = performance.now();
    const rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.totalTime += rawDt;

    if (this.fx.hitStopSec > 0) {
      this.fx.hitStopSec -= rawDt;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const dt = rawDt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) document.getElementById('toast-bar')?.classList.remove('show');
    }
    if (this.bannerPopTimer > 0) {
      this.bannerPopTimer -= dt;
      if (this.bannerPopTimer <= 0) document.getElementById('impact-pop')?.classList.remove('pop');
    }
    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer -= dt;
      if (this.hurtFlashTimer <= 0) document.getElementById('damage-vignette')?.classList.remove('flash');
    }
    if (this.tprSpotlight && this.totalTime >= this.tprSpotlight.expiresAt) {
      this.tprSpotlight = null;
      this.updateTprSpotlightDom();
    }
    if (this.webcam.isActive()) {
      this.webcam.update(this.totalTime, this.mode === 'playing');
    }

    this.studio.update(dt, this.totalTime);
    this.masterSong.update(dt, this.totalTime);
    this.fx.update(dt);

    if (this.mode === 'title') {
      // Gentle scenic studio camera sweep behind Master Song & blue/red puzzle mats
      const sway = Math.sin(this.totalTime * 0.28) * 1.15;
      this.camera.position.set(sway, 1.78, 3.6);
      this.camera.lookAt(0, 1.28, -4.8);
      this.masterSong.setLookTarget(sway, 3.6);
      this.titleCoachTimer -= dt;
      if (this.titleCoachTimer <= 0) {
        this.titleCoachTimer = 6.5;
        this.titleCoachSide = this.titleCoachSide === -1 ? 1 : -1;
        this.masterSong.moveTo(this.titleCoachSide === -1 ? -1.55 : 1.35, -2.3, 2.2, null);
        this.masterSong.play('punch', 1.35);
      }
      this.studentRig.povGroup.visible = false;
      this.studentRig.bodyGroup.visible = false;
    } else if (this.mode === 'playing') {
      this.updatePlaying(dt);
    }

    this.xr.update(dt, this.totalTime, this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  private updatePlaying(dt: number): void {
    this.elapsed += dt;
    this.autosaveTimer += dt;
    if (this.autosaveTimer >= 2.0) {
      this.autosaveTimer = 0;
      this.saveCheckpoint();
    }
    if (this.elapsed >= this.getEpisode().totalDurationSec) {
      this.finishLevel(true);
      return;
    }
    this.checkPhaseTransition();

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.coachDeflectCooldown > 0) this.coachDeflectCooldown -= dt;

    // Gentle Horse Stance (马步) Qi regeneration
    if (this.posture === 'squat_mabu') {
      const rate = this.workoutIntensity === 'active' ? 22 : 14;
      this.qi = Math.min(100, this.qi + rate * dt);
    }

    // Warmup board respawn & lively coaching demo shifts
    const phase = getPhaseAtTime(this.elapsed, this.getEpisode());
    if (phase.kind === 'warmup') {
      if (!this.boardReady) {
        this.boardRespawnTimer -= dt;
        if (this.boardRespawnTimer <= 0) {
          this.boardReady = true;
          this.masterSong.setHoldingBoard(true);
        }
      } else if (!this.masterSong.isMoving()) {
        this.warmupDemoTimer -= dt;
        if (this.warmupDemoTimer <= 0) {
          this.warmupDemoTimer = 4.5;
          const baseX = laneToX(this.warmupBoardLane) * 0.82;
          const offset = Math.sin(this.elapsed * 1.3) >= 0 ? 0.32 : -0.32;
          this.masterSong.moveTo(baseX + offset, -1.28, 1.8, null);
          this.masterSong.play('punch', 0.9);
        }
      }
    } else if (phase.portalOpen && !this.masterSong.isMoving()) {
      // Gentle left-mat sideline pacing well outside Left Lane (-2.05) so aliens never clip Master Song
      this.coachPaceTimer -= dt;
      if (this.coachPaceTimer <= 0) {
        this.coachPaceTimer = 7.5;
        const px = -4.15 + Math.random() * 0.6;
        const pz = -2.95 + Math.random() * 1.0;
        this.masterSong.moveTo(px, pz, 1.6, null);
      }
    }

    // Mandarin call-and-response bonus scheduler
    const triggers: ActionTrigger[] = ['punch', 'kick', 'squat', 'guard', 'weapon_broadsword'];
    if (this.levelNumber === 2) triggers.push('weapon_fan', 'dodge');
    if (this.qi >= 100) triggers.push('qi_wave');
    const newCall = this.mandarin.update(this.elapsed, phase.index, triggers);
    if (newCall) {
      this.audio.playVoice(newCall.word.voiceKey, false);
    }
    const missedCall = this.mandarin.consumeExpired();
    if (missedCall) {
      this.toast(`💡 ${missedCall.hanzi} (${missedCall.pinyin}) = ${missedCall.en}!`);
    }

    // Wave spawner
    if (phase.portalOpen) {
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0) {
        this.spawnWaveEnemy();
        this.spawnCooldown = phase.spawnIntervalSec;
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.state.dead) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.state.staggerSec > 0) e.state.staggerSec -= dt;

      // Knockback integration & clamping inside studio
      e.state.z += e.knockbackVel.z * dt;
      e.knockbackVel.z = THREE.MathUtils.damp(e.knockbackVel.z, 0, 6.5, dt);

      const stopZ = e.state.kind === 'boss' ? -1.85 : e.state.kind === 'imp' ? -0.9 : e.state.kind === 'bruiser' ? -0.55 : -0.35;
      if (e.state.z < stopZ && e.state.staggerSec <= 0) {
        e.state.z += e.baseSpeed * dt;
      }
      e.state.z = Math.max(-5.1, Math.min(2.1, e.state.z));

      const x = laneToX(e.state.lane);
      // Boss actively strafes between lanes!
      if (e.state.kind === 'boss' && e.state.staggerSec <= 0) {
        this.bossStrafeTimer -= dt;
        if (this.bossStrafeTimer <= 0) {
          this.bossStrafeTimer = 3.2;
          const opts: LaneIndex[] = [-1, 0, 1];
          e.state.lane = opts[Math.floor(Math.random() * opts.length)];
        }
      }
      const bob = Math.sin(this.totalTime * 5.2 + e.phase) * (e.state.kind === 'imp' ? 0.24 : 0.09);
      e.group.position.x = THREE.MathUtils.damp(e.group.position.x, x, 9, dt);
      e.group.position.y = bob;
      e.group.position.z = e.state.z;

      // Martial repulsion: never allow aliens to pass through Master Song!
      const cPos = this.masterSong.getPosition();
      const sep = resolveEnemyCoachSeparation(
        e.group.position.x,
        e.state.z,
        cPos.x,
        cPos.z,
        COACH_COLLISION_RADIUS,
      );
      if (sep.collided) {
        e.group.position.x = sep.x;
        e.state.z = sep.z;
        e.group.position.z = sep.z;
        e.knockbackVel.z = Math.min(e.knockbackVel.z, sep.pushZ);
        if (this.coachDeflectCooldown <= 0) {
          this.coachDeflectCooldown = 0.55;
          this.masterSong.play('punch', 0.45);
          this.speakCoachReaction('encourage', { minGapSec: 2.4 });
          this.fx.spawnRing(new THREE.Vector3(cPos.x, 0.08, cPos.z), 0xfacc15, 2.0);
          this.fx.spawnCalloutSprite(
            new THREE.Vector3(sep.x, 1.45, sep.z),
            '挡!',
            'BLOCKED!',
            '#facc15',
          );
        }
      }

      e.body.rotation.z = e.state.staggerSec > 0 ? Math.sin(this.totalTime * 22) * 0.25 : 0;
      updateEnemyHitFlash(e, dt);

      if (e.shieldMesh) {
        e.shieldMesh.visible = e.state.shieldHp > 0;
      }

      // HP bar scaling
      const frac = Math.max(0.01, e.state.hp / e.state.maxHp);
      e.hpBarFill.scale.x = frac;
      (e.hpBarFill.material as THREE.MeshBasicMaterial).color.setHex(
        frac < 0.35 ? 0xef4444 : e.state.kind === 'boss' ? 0xf59e0b : 0x22c55e,
      );

      // Enemy telegraph attacks once near combat range
      if (e.state.z >= stopZ - 1.1 && e.state.staggerSec <= 0) {
        if (e.state.telegraphType === 'none') {
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.attackTimer = e.state.kind === 'boss' ? 1.45 : 1.65;
            if (e.state.kind === 'boss' || (e.state.kind === 'bruiser' && Math.random() < 0.5)) {
              e.state.telegraphType = 'high_beam';
              e.state.telegraphTimer = 1.05;
              this.masterSong.play('squat', 1.25);
              this.audio.playVoice('coach_mabu_dodge', false);
              this.showTprSpotlight('mabu', 'squat');
              this.fx.spawnCalloutSprite(
                e.group.position.clone().add(new THREE.Vector3(0, 1.9, 0)),
                '马步!',
                'SQUAT! (S)',
                '#ffd166',
              );
              this.spawnBannerPop('HIGH BEAM! SQUAT!', '马步 mǎbù (HOLD S)!');
            } else if (e.state.kind === 'scout' || e.state.kind === 'imp') {
              e.state.telegraphType = 'plasma_orb';
              e.state.telegraphTimer = 0.65;
            } else {
              e.state.telegraphType = 'lane_lunge';
              e.state.telegraphTimer = 0.85;
            }
          }
        } else {
          e.state.telegraphTimer -= dt;
          const ringMat = e.telegraphRing.material as THREE.MeshBasicMaterial;
          ringMat.opacity = 0.55 + Math.sin(this.totalTime * 22) * 0.35;
          ringMat.color.setHex(e.state.telegraphType === 'high_beam' ? 0xfacc15 : 0xff3b30);
          if (e.state.telegraphTimer <= 0) {
            const atk = e.state.telegraphType;
            e.state.telegraphType = 'none';
            ringMat.opacity = 0;

            if (atk === 'plasma_orb') {
              const orb = new THREE.Mesh(
                new THREE.SphereGeometry(0.18, 12, 10),
                new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
              );
              orb.position.set(x, e.state.kind === 'imp' ? 1.55 : 1.15, e.state.z + 0.3);
              this.scene.add(orb);
              this.projectiles.push({
                mesh: orb,
                lane: e.state.lane,
                x,
                y: orb.position.y,
                z: orb.position.z,
                velZ: 9.5,
                fromPlayer: false,
                isFanWave: false,
                damage: 10,
                dead: false,
              });
            } else {
              const res = resolveEnemyAttackAgainstPlayer(atk, this.lane, e.state.lane, this.posture);
              if (res.outcome === 'hit') {
                if (this.applyPlayerDamage(res.damage, 0.32, true)) return;
              } else if (res.outcome === 'blocked') {
                this.qi = Math.min(100, this.qi + res.qiGain);
                if (this.applyPlayerDamage(res.damage, 0.12, false)) return;
                this.speakCoachReaction('technique', { minGapSec: 2.4 });
                this.spawnBannerPop('BLOCKED! 挡!', `+${res.qiGain} Qi`);
              } else {
                this.qi = Math.min(100, this.qi + res.qiGain);
                this.stats.addHit(90);
                this.speakCoachReaction('technique', { minGapSec: 2.4 });
                this.spawnBannerPop(
                  res.outcome === 'dodged_squat' ? 'SQUAT DODGE!' : 'NICE DODGE!',
                  `+${res.qiGain} Qi`,
                );
              }
            }
          }
        }
      } else {
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    }

    // Update projectiles (both Fan wind waves & alien plasma orbs)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.dead) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }
      p.z += p.velZ * dt;
      p.mesh.position.z = p.z;
      if (p.isFanWave) p.mesh.rotation.z += dt * 10;

      if (p.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state.dead) continue;
          if (Math.abs(e.state.z - p.z) < 0.85 && Math.abs(e.state.lane - p.lane) <= 0) {
            const res = resolveStrike(e.state, this.activeWeapon, { combo: this.stats.combo });
            this.applyHitFeedback(e, res);
            if (!p.isFanWave) p.dead = true;
            break;
          }
        }
        if (p.z < -5.5) p.dead = true;
      } else {
        const cPos = this.masterSong.getPosition();
        if (Math.hypot(p.x - cPos.x, p.z - cPos.z) < 0.95) {
          p.dead = true;
          this.fx.spawnBurst(p.mesh.position, 0xfacc15, 8, 4.0);
        } else if (p.z >= 2.55) {
          const res = resolveEnemyAttackAgainstPlayer('plasma_orb', this.lane, p.lane, this.posture);
          p.dead = true;
          if (res.outcome === 'hit') {
            if (this.applyPlayerDamage(res.damage, 0.25, true)) return;
          } else if (res.outcome === 'blocked') {
            this.qi = Math.min(100, this.qi + res.qiGain);
            if (this.applyPlayerDamage(res.damage, 0.1, false)) return;
          } else {
            this.qi = Math.min(100, this.qi + res.qiGain);
          }
        }
      }
    }

    // Update floating Red Envelope & Jade Tea pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life += dt;
      pk.mesh.rotation.y += dt * 2.4;
      pk.mesh.position.y = 0.72 + Math.sin(this.totalTime * 4.5 + pk.id) * 0.14;
      pk.z += 1.45 * dt;
      pk.mesh.position.z = pk.z;
      if (pk.z >= 1.9 && Math.abs(pk.lane - this.lane) <= 1) {
        this.stats.envelopesCollected += 1;
        this.hp = Math.min(100, this.hp + 12);
        this.qi = Math.min(100, this.qi + 16);
        this.stats.addHit(200);
        this.audio.sfxSuccess();
        this.speakCoachReaction('encourage', { minGapSec: 2.0 });
        this.spawnBannerPop(pk.kind === 'red_envelope' ? '红包! HÓNGBĀO!' : '茶! JADE TEA!', '+12 HP • +16 Qi');
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      } else if (pk.z > 4.2 || pk.life > 12) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // Snappy arcade camera movement + posture height + shake
    const camX = THREE.MathUtils.damp(this.camera.position.x, this.targetX, 20, dt);
    const targetY = this.posture === 'squat_mabu' ? 1.12 : 1.62;
    const camY = THREE.MathUtils.damp(
      this.camera.position.y,
      this.thirdPerson ? targetY + 0.72 : targetY,
      18,
      dt,
    );
    const targetZ = this.thirdPerson ? 5.25 : 2.8;
    const camZ = THREE.MathUtils.damp(this.camera.position.z, targetZ, 9, dt);

    const sx = (Math.random() - 0.5) * this.fx.shakeAmount * 0.25;
    const sy = (Math.random() - 0.5) * this.fx.shakeAmount * 0.25;
    this.camera.position.set(camX + sx, camY + sy, camZ);
    this.camera.lookAt(camX * 0.35, 1.25, -5.0);
    this.masterSong.setLookTarget(camX, camZ);

    this.studentRig.update(dt, this.totalTime, this.posture, this.thirdPerson, camX);

    // Update VR world-space scoreboard banner ONLY while inside Meta Quest WebXR
    this.studio.setVrHudVisible(this.xr.active);
    if (this.xr.active) {
      this.vrBannerTimer -= dt;
      if (this.vrBannerTimer <= 0) {
        this.vrBannerTimer = 0.35;
        const callout = this.mandarin.getActiveCallout();
        this.studio.vrBanner.draw(
          `${phase.title.toUpperCase()}`,
          callout ? callout.word.hanzi : phase.hanzi,
          callout ? callout.word.pinyin : phase.pinyin,
          this.stats.score,
          this.hp,
          this.qi,
        );
      }
    }

    this.updateHud();
  }
}
