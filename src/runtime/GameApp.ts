import * as THREE from 'three';
import {
  canHitEnemy,
  clampLane,
  computeRank,
  laneToX,
  resolveEnemyAttackAgainstPlayer,
  resolveStrike,
  type EnemyKind,
  type LaneIndex,
  type Posture,
} from '../logic/CombatRules';
import {
  getNextPhaseStartTime,
  getPhaseAtTime,
  LEVEL_1_EPISODE,
} from '../logic/EpisodeCatalog';
import {
  getToneColor,
  LEVEL1_MANDARIN_WORDS,
  MandarinPromptScheduler,
  type ActionTrigger,
} from '../logic/MandarinDeck';
import { SessionStats } from '../logic/SessionStats';
import { STUDENT_LIST, STUDENT_PROFILES, type StudentId } from '../logic/StudentProfiles';
import {
  getUnlockedWeaponsForLevel,
  WEAPON_CATALOG,
  WEAPON_ORDER,
  type WeaponId,
} from '../logic/WeaponCatalog';
import { createPickupMesh, spawnEnemy, type ActiveEnemy, type PickupItem, type Projectile } from './AlienActor';
import { AssetGalleryModal } from './AssetGalleryModal';
import { AudioDirector } from './AudioDirector';
import { FxKit } from './FxKit';
import { MasterSongActor } from './MasterSongActor';
import { ModelLibrary } from './ModelLibrary';
import { StudioWorld } from './StudioWorld';
import { StudentRig } from './StudentRig';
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
  private gallery: AssetGalleryModal;

  private mode: GameMode = 'title';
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
  private activeWeapon: WeaponId = 'broadsword';
  private unlockedWeapons: WeaponId[] = getUnlockedWeaponsForLevel(1);
  private attackCooldown = 0;
  private spawnCooldown = 0.7;
  private bossStrafeTimer = 3.2;
  private nextEntityId = 1;
  private boardReady = true;
  private boardRespawnTimer = 0;
  private vrBannerTimer = 0;

  private enemies: ActiveEnemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: PickupItem[] = [];
  private stats = new SessionStats();
  private mandarin = new MandarinPromptScheduler();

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

    this.studio.setActivePlayer(this.studentId);
    this.studentRig.setStudent(this.studentId);

    this.bindUI();
    this.bindInputs();
    this.renderStudentCards();
    this.renderWeaponBar();
    this.syncGalleryCountLabels();
    this.exposeDebugHandle();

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
        elapsed: Math.round(this.elapsed * 10) / 10,
        phase: getPhaseAtTime(this.elapsed).kind,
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
      }),
      skipPhase: () => this.skipPhase(),
      grantFullQi: () => { this.qi = 100; this.updateHud(); },
      spawnTestEnemy: (kind: EnemyKind, lane: LaneIndex = 0, z = 0.2) => {
        const e = spawnEnemy(this.nextEntityId++, kind, lane);
        e.state.z = z;
        e.group.position.z = z;
        this.scene.add(e.group);
        this.enemies.push(e);
      },
      triggerVictory: () => this.finishLevel(true),
    };
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private bindUI(): void {
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.audio.unlock();
      this.startGame();
    });
    document.getElementById('btn-gallery')?.addEventListener('click', () => {
      this.audio.unlock();
      void this.gallery.open();
    });
    document.getElementById('btn-vr')?.addEventListener('click', async () => {
      const msg = await this.xr.toggleSession();
      this.toast(msg);
    });
    document.getElementById('btn-mute')?.addEventListener('click', (e) => {
      const next = !this.audio.isMuted();
      this.audio.setMuted(next);
      (e.currentTarget as HTMLElement).textContent = next ? '🔇' : '🔊';
    });
    document.getElementById('btn-cam')?.addEventListener('click', () => {
      this.thirdPerson = !this.thirdPerson;
      this.toast(this.thirdPerson ? '3rd-Person Hero Camera' : '1st-Person Kung Fu POV');
    });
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
        this.updateHud();
      });
    };
    bindToggle('tog-hanzi', 'hanzi');
    bindToggle('tog-pinyin', 'pinyin');
    bindToggle('tog-en', 'en');

    const intEl = document.getElementById('tog-intensity') as HTMLSelectElement | null;
    intEl?.addEventListener('change', () => {
      this.workoutIntensity = intEl.value === 'desk' ? 'desk' : 'active';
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
        ${!unlocked ? `<span class="wpn-lock">${w.lockBadge}</span>` : `<span class="wpn-active-tag">LVL 1</span>`}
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

  public startGame(): void {
    this.clearEntities();
    this.mode = 'playing';
    this.elapsed = 0;
    this.currentPhaseIdx = -1;
    this.hp = 100;
    this.qi = 15;
    this.lane = 0;
    this.targetX = 0;
    this.posture = 'standing';
    this.activeWeapon = 'broadsword';
    this.unlockedWeapons = getUnlockedWeaponsForLevel(1);
    this.boardReady = true;
    this.boardRespawnTimer = 0;
    this.spawnCooldown = 0.65;
    this.bossStrafeTimer = 3.2;
    this.stats.reset();
    this.mandarin.reset();

    this.studio.setActivePlayer(this.studentId);
    this.studio.setPortalOpen(false);
    this.studio.setUnlockedRackVisibility(this.unlockedWeapons);
    this.studentRig.setStudent(this.studentId);
    this.studentRig.setWeapon('broadsword');

    document.getElementById('screen-title')?.classList.add('hidden');
    document.getElementById('screen-pause')?.classList.add('hidden');
    document.getElementById('screen-debrief')?.classList.add('hidden');
    document.getElementById('hud')?.classList.remove('hidden');

    this.audio.unlock();
    this.audio.startMusic();
    this.renderWeaponBar();
    this.checkPhaseTransition();
    this.updateHud();
  }

  private showTitle(): void {
    this.mode = 'title';
    this.clearEntities();
    this.studio.setPortalOpen(false);
    this.masterSong.setHoldingBoard(false);
    this.audio.stopMusic();
    this.audio.setIntensity('calm');
    document.getElementById('hud')?.classList.add('hidden');
    document.getElementById('screen-pause')?.classList.add('hidden');
    document.getElementById('screen-debrief')?.classList.add('hidden');
    document.getElementById('screen-title')?.classList.remove('hidden');
  }

  private togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      document.getElementById('screen-pause')?.classList.remove('hidden');
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      document.getElementById('screen-pause')?.classList.add('hidden');
      this.lastFrameTime = performance.now();
    }
  }

  private skipPhase(): void {
    if (this.mode !== 'playing') return;
    const next = getNextPhaseStartTime(this.elapsed);
    if (next >= LEVEL_1_EPISODE.totalDurationSec) {
      this.finishLevel(true);
      return;
    }
    this.elapsed = next + 0.05;
    this.checkPhaseTransition();
    this.updateHud();
  }

  private checkPhaseTransition(): void {
    const phase = getPhaseAtTime(this.elapsed);
    if (phase.index === this.currentPhaseIdx) return;
    this.currentPhaseIdx = phase.index;

    this.unlockedWeapons = getUnlockedWeaponsForLevel(1);
    this.studio.setUnlockedRackVisibility(this.unlockedWeapons);
    this.studio.setPortalOpen(phase.portalOpen);

    this.coachText = phase.subtitle;
    this.coachZh = phase.hanzi;
    this.coachPy = phase.pinyin;

    if (phase.kind === 'warmup') {
      this.audio.setIntensity('calm');
      this.masterSong.setHoldingBoard(true);
      this.masterSong.play('bow', 1.2);
      this.audio.playVoice('coach_welcome');
    } else if (phase.kind === 'scouts') {
      this.audio.setIntensity('combat');
      this.masterSong.setHoldingBoard(false);
      this.audio.sfxPortal();
      this.audio.playVoice('coach_breach');
      this.spawnBannerPop('PORTAL OPEN!', '镜门开启! SLASH WITH 刀!');
      this.fx.addShake(0.35);
    } else if (phase.kind === 'imps_deflect') {
      this.audio.setIntensity('combat');
      this.audio.sfxGong();
      this.audio.playVoice('coach_scout_intro');
      this.spawnBannerPop('FAST WAVE!', '右击/拖拽 — BROADSWOARD WIND WAVE!');
    } else if (phase.kind === 'bruiser_rush') {
      this.audio.setIntensity('combat');
      this.audio.sfxGong();
      this.audio.playVoice('coach_mabu_dodge');
      this.spawnBannerPop('SHIELD RUSH!', '踢 (KICK) & 刀 (DAO) SMASH SHIELDS!');
    } else if (phase.kind === 'boss_xingba') {
      this.audio.setIntensity('boss');
      this.audio.sfxGong();
      this.audio.playVoice('coach_broadsword_unlock');
      this.spawnBannerPop('BOSS: XING-BA!', '马步 SQUAT & 刀 CLEAVE!');
      const boss = spawnEnemy(this.nextEntityId++, 'boss', 0);
      this.scene.add(boss.group);
      this.enemies.push(boss);
    } else if (phase.kind === 'cooldown') {
      this.audio.setIntensity('calm');
      this.clearEntities();
      this.masterSong.play('bow', 2.4);
      this.audio.sfxSuccess();
      this.audio.playVoice('coach_victory');
      this.spawnBannerPop('MIRROR SEALED!', '谢谢师父! Fan (扇) Unlocks Lvl 2!');
    }

    this.renderWeaponBar();
  }

  private equipWeapon(id: WeaponId): void {
    const w = WEAPON_CATALOG[id];
    if (!this.unlockedWeapons.includes(id)) {
      this.audio.sfxHurt();
      if (id === 'fan') {
        this.toast('🔒 扇 Shàn (Kung Fu Fan) unlocks in Level 2 — master the Broadsword first!');
      } else {
        this.toast(`🔒 ${w.hanzi} ${w.pinyin} (${w.name}) unlocks in Level ${w.unlockLevel}!`);
      }
      return;
    }
    this.activeWeapon = id;
    this.studentRig.setWeapon(id);
    this.audio.playVoice(w.voiceKey, false);
    this.mandarin.markPracticed(id === 'staff' ? 'gun' : id === 'fan' ? 'shan' : 'dao');
    this.renderWeaponBar();
    this.checkMandarinTrigger(
      id === 'staff' ? 'weapon_staff' : id === 'fan' ? 'weapon_fan' : 'weapon_broadsword',
    );
  }

  private aimLaneFromPointer(clientX: number, clientY: number): void {
    const phase = getPhaseAtTime(this.elapsed);
    if (phase.kind === 'warmup') return;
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

  private stepLane(delta: -1 | 1): void {
    const next = clampLane(this.lane + delta);
    if (next !== this.lane) {
      this.lane = next;
      this.targetX = laneToX(next);
      this.stats.dodges += 1;
      this.checkMandarinTrigger('dodge');
    }
  }

  private setPosture(next: Posture): void {
    if (this.posture === next) return;
    this.posture = next;
    if (next === 'squat_mabu') {
      this.stats.squats += 1;
      this.mandarin.markPracticed('mabu');
      this.audio.playVoice('mabu', false);
      this.spawnBannerPop('马步!', 'mǎbù • +Qi Charge');
      this.checkMandarinTrigger('squat');
    } else if (next === 'guard') {
      this.stats.blocks += 1;
      this.mandarin.markPracticed('dang');
      this.checkMandarinTrigger('guard');
    }
  }

  private checkMandarinTrigger(action: ActionTrigger): void {
    const hit = this.mandarin.checkAction(action);
    if (!hit) return;
    this.stats.mandarinHits += 1;
    this.stats.addHit(250);
    this.qi = Math.min(100, this.qi + 22);
    this.hp = Math.min(100, this.hp + 8);
    this.audio.sfxSuccess();
    this.audio.playVoice('mingbai');
    this.spawnBannerPop(`明白! ${hit.hanzi}`, `${hit.pinyin} • +250 BONUS`);
  }

  private performStrike(isHeavy: boolean, side?: number): void {
    if (this.attackCooldown > 0) return;
    const spec = WEAPON_CATALOG[this.activeWeapon];
    const student = STUDENT_PROFILES[this.studentId];
    this.attackCooldown = spec.cooldownSec / student.speedBonus;
    this.studentRig.triggerPunch(side);

    this.stats.weaponSlashes += 1;
    this.fx.spawnSlashArc(
      new THREE.Vector3(laneToX(this.lane), 1.32, 0.95),
      spec.colorInt,
      isHeavy ? 0.85 : (side ?? 1) * 0.55,
    );
    if (this.activeWeapon === 'staff') this.audio.sfxStaff();
    else if (this.activeWeapon === 'fan') this.audio.sfxFan();
    else this.audio.sfxBroadsword();
    this.mandarin.markPracticed('dao');
    this.checkMandarinTrigger('weapon_broadsword');
    this.checkMandarinTrigger('punch');

    // Warmup pine board break interaction!
    const phase = getPhaseAtTime(this.elapsed);
    if (phase.kind === 'warmup' && this.boardReady) {
      this.breakWarmupBoard();
      return;
    }

    // Reflect enemy plasma orbs fast!
    if (spec.reflectsOrb) {
      for (const proj of this.projectiles) {
        if (!proj.fromPlayer && !proj.dead && proj.z > -1.8 && proj.z < 3.4 && Math.abs(proj.lane - this.lane) <= 1) {
          proj.fromPlayer = true;
          proj.velZ = -16;
          proj.damage = 65;
          (proj.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x38e8ff);
          this.stats.orbsReflected += 1;
          this.stats.addHit(150);
          this.qi = Math.min(100, this.qi + 15);
          this.audio.sfxReflect();
          this.fx.spawnBurst(proj.mesh.position, 0x38e8ff, 10, 4.5);
          this.spawnBannerPop('REFLECT!', '反击! +150');
        }
      }
    }

    // Heavy Broadsword slash (Right-Click / Drag-Slash / L) or Fan fires a fast wind wave!
    if (isHeavy || spec.firesProjectile) {
      const wave = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.085, 8, 20, Math.PI),
        new THREE.MeshBasicMaterial({ color: this.activeWeapon === 'fan' ? 0x34d399 : 0xfb923c }),
      );
      wave.position.set(laneToX(this.lane), 1.38, 2.0);
      this.scene.add(wave);
      this.projectiles.push({
        mesh: wave,
        lane: this.lane,
        x: laneToX(this.lane),
        y: 1.38,
        z: 2.0,
        velZ: -15.5,
        fromPlayer: true,
        isFanWave: true,
        damage: isHeavy ? spec.heavyDamage : spec.damage,
        dead: false,
      });
    }

    // Melee strike resolution across enemies
    let landed = false;
    for (const enemy of this.enemies) {
      if (!canHitEnemy(this.lane, enemy.state, this.activeWeapon, false)) continue;
      const res = resolveStrike(enemy.state, this.activeWeapon, {
        isHeavy,
        kickMultiplier: student.kickPowerBonus,
        qiGainMultiplier: student.qiGainBonus,
        combo: this.stats.combo,
      });
      if (!res.hit) continue;
      landed = true;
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

    const phase = getPhaseAtTime(this.elapsed);
    if (phase.kind === 'warmup' && this.boardReady) {
      this.breakWarmupBoard();
      return;
    }

    for (const enemy of this.enemies) {
      if (!canHitEnemy(this.lane, enemy.state, this.activeWeapon, true)) continue;
      const res = resolveStrike(enemy.state, this.activeWeapon, {
        isKick: true,
        kickMultiplier: student.kickPowerBonus,
        qiGainMultiplier: student.qiGainBonus,
        combo: this.stats.combo,
      });
      if (res.hit) this.applyHitFeedback(enemy, res, true);
    }
  }

  private breakWarmupBoard(): void {
    this.boardReady = false;
    this.boardRespawnTimer = 2.0;
    this.masterSong.setHoldingBoard(false);
    this.stats.boardsBroken += 1;
    this.stats.addHit(120);
    this.qi = Math.min(100, this.qi + 14);
    this.audio.sfxWoodBreak();
    this.audio.playVoice('coach_board_break');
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

    if (res.shieldBroken) {
      this.audio.sfxShieldBreak();
      this.fx.spawnBurst(pos, 0xf59e0b, 18, 5.8);
      this.fx.addHitStop(0.055);
      this.fx.addShake(0.30);
      this.spawnBannerPop('SHIELD CRACKED!', '破盾! +140');
    } else if (res.critical) {
      this.fx.spawnBurst(pos, 0x38e8ff, 12, 5.0);
      this.fx.addHitStop(0.035);
      this.fx.addShake(0.18);
      this.spawnBannerPop(`CRIT ${res.damage}!`, '暴击!');
    } else {
      this.fx.spawnBurst(pos, isKick ? 0xfacc15 : 0x7dd3fc, 8, 3.8);
      this.fx.addShake(isKick ? 0.2 : 0.1);
    }

    // Push alien back toward the mirror!
    enemy.knockbackVel.z -= isKick ? 8.5 : 4.2;

    if (res.killed) {
      this.stats.aliensDefeated += 1;
      this.fx.spawnBurst(pos, enemy.state.kind === 'boss' ? 0xfacc15 : 0x22d3ee, 24, 6.5);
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
    const phase = getPhaseAtTime(this.elapsed);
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

    const e = spawnEnemy(this.nextEntityId++, kind, lane);
    this.scene.add(e.group);
    this.enemies.push(e);
    this.fx.spawnRing(new THREE.Vector3(laneToX(lane), 1.35, -5.2), 0x22d3ee, 2.2, false);
  }

  private finishLevel(won: boolean): void {
    this.mode = won ? 'victory' : 'defeat';
    this.audio.stopMusic();
    document.getElementById('hud')?.classList.add('hidden');
    const debrief = document.getElementById('screen-debrief')!;
    debrief.classList.remove('hidden');

    const rank = computeRank(this.stats.score, this.stats.maxCombo, this.hp);
    document.getElementById('debrief-title')!.textContent = won
      ? 'LEVEL 1 COMPLETE — MIRROR SEALED!'
      : 'GOOD EFFORT — TRY AGAIN!';
    document.getElementById('debrief-rank')!.textContent = rank;
    document.getElementById('debrief-score')!.textContent = this.stats.score.toLocaleString();
    document.getElementById('debrief-combo')!.textContent = String(this.stats.maxCombo);
    document.getElementById('debrief-aliens')!.textContent = String(this.stats.aliensDefeated);
    document.getElementById('debrief-kcal')!.textContent = `${this.stats.getEstimatedCalories()} kcal`;
    document.getElementById('debrief-moves')!.textContent =
      `Punches: ${this.stats.punches} • Slashes: ${this.stats.weaponSlashes} • Kicks: ${this.stats.kicks} • 马步 Squats: ${this.stats.squats} • Dodges: ${this.stats.dodges}`;

    const scroll = document.getElementById('mandarin-scroll')!;
    scroll.innerHTML = '';
    for (const w of LEVEL1_MANDARIN_WORDS) {
      const m = this.mandarin.getMastery(w.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'vocab-card';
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
    const phase = getPhaseAtTime(this.elapsed);
    const remain = Math.max(0, LEVEL_1_EPISODE.totalDurationSec - this.elapsed);
    const mm = Math.floor(remain / 60);
    const ss = String(Math.floor(remain % 60)).padStart(2, '0');

    const timeEl = document.getElementById('hud-time');
    if (timeEl) timeEl.textContent = `${mm}:${ss}`;
    const phaseEl = document.getElementById('hud-phase');
    if (phaseEl) {
      phaseEl.textContent = this.subs.hanzi ? `${phase.hanzi} • ${phase.title}` : phase.title;
    }
    const prog = document.getElementById('hud-progress-fill');
    if (prog) prog.style.width = `${(this.elapsed / LEVEL_1_EPISODE.totalDurationSec) * 100}%`;

    const hpFill = document.getElementById('hud-hp-fill');
    if (hpFill) hpFill.style.width = `${Math.max(0, this.hp)}%`;
    const qiFill = document.getElementById('hud-qi-fill');
    if (qiFill) {
      qiFill.style.width = `${Math.min(100, this.qi)}%`;
      qiFill.classList.toggle('ready', this.qi >= 100);
    }

    const scoreEl = document.getElementById('hud-score');
    if (scoreEl) scoreEl.textContent = this.stats.score.toLocaleString();
    const comboEl = document.getElementById('hud-combo');
    if (comboEl) comboEl.textContent = this.stats.combo > 1 ? `${this.stats.combo}× COMBO` : '';

    const callout = this.mandarin.getActiveCallout();
    const pillEl = document.getElementById('mandarin-pill');
    if (pillEl) {
      const avatar = '<img class="coach-avatar" src="assets/concepts/master_song_coach.png" alt="Master Song" />';
      if (callout) {
        pillEl.classList.add('active');
        pillEl.style.setProperty('--tone', getToneColor(callout.word.tone));
        const parts: string[] = [avatar];
        if (this.subs.hanzi) parts.push(`<span class="mp-zh">${callout.word.hanzi}</span>`);
        if (this.subs.pinyin) parts.push(`<span class="mp-py">${callout.word.pinyin}</span>`);
        if (this.subs.en) parts.push(`<span class="mp-en">${callout.word.cuePrompt}</span>`);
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

    this.studio.update(dt, this.totalTime);
    this.masterSong.update(dt, this.totalTime);
    this.fx.update(dt);

    if (this.mode === 'title') {
      // Gentle scenic studio camera sweep behind Master Song & blue/red puzzle mats
      const sway = Math.sin(this.totalTime * 0.28) * 1.15;
      this.camera.position.set(sway, 1.78, 3.6);
      this.camera.lookAt(0, 1.28, -4.8);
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
    if (this.elapsed >= LEVEL_1_EPISODE.totalDurationSec) {
      this.finishLevel(true);
      return;
    }
    this.checkPhaseTransition();

    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    // Gentle Horse Stance (马步) Qi regeneration
    if (this.posture === 'squat_mabu') {
      const rate = this.workoutIntensity === 'active' ? 22 : 14;
      this.qi = Math.min(100, this.qi + rate * dt);
    }

    // Warmup board respawn
    const phase = getPhaseAtTime(this.elapsed);
    if (phase.kind === 'warmup' && !this.boardReady) {
      this.boardRespawnTimer -= dt;
      if (this.boardRespawnTimer <= 0) {
        this.boardReady = true;
        this.masterSong.setHoldingBoard(true);
      }
    }

    // Mandarin call-and-response bonus scheduler (Level 1 focuses on Broadsword + core moves!)
    const triggers: ActionTrigger[] = ['punch', 'kick', 'squat', 'guard', 'weapon_broadsword'];
    if (this.qi >= 100) triggers.push('qi_wave');
    const newCall = this.mandarin.update(this.elapsed, phase.index, triggers);
    if (newCall) {
      this.audio.playVoice(newCall.word.voiceKey, false);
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
      e.body.rotation.z = e.state.staggerSec > 0 ? Math.sin(this.totalTime * 22) * 0.25 : 0;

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
              this.audio.playVoice('coach_mabu_dodge', false);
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
                this.hp = Math.max(0, this.hp - res.damage);
                this.stats.damageTaken += res.damage;
                this.stats.breakCombo();
                this.audio.sfxHurt();
                this.fx.addShake(0.32);
                if (this.hp <= 0) {
                  this.finishLevel(false);
                  return;
                }
              } else {
                this.qi = Math.min(100, this.qi + res.qiGain);
                this.stats.addHit(90);
                this.spawnBannerPop(
                  res.outcome === 'dodged_squat' ? 'SQUAT DODGE!' : res.outcome === 'blocked' ? 'BLOCKED! 挡!' : 'NICE DODGE!',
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
      } else if (p.z >= 2.55) {
        const res = resolveEnemyAttackAgainstPlayer('plasma_orb', this.lane, p.lane, this.posture);
        if (res.outcome === 'hit') {
          this.hp = Math.max(0, this.hp - res.damage);
          this.stats.damageTaken += res.damage;
          this.stats.breakCombo();
          this.audio.sfxHurt();
          this.fx.addShake(0.25);
        } else {
          this.qi = Math.min(100, this.qi + res.qiGain);
        }
        p.dead = true;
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
