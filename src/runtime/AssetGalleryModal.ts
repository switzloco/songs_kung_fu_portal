import * as THREE from 'three';
import { buildWeaponMesh } from './WeaponMeshes';
import type { AudioDirector } from './AudioDirector';
import type { ModelLibrary } from './ModelLibrary';

export interface ConceptEntry {
  id: string;
  title: string;
  category: string;
  source?: string;
  hanzi: string;
  pinyin: string;
  file: string;
  size_kb: number;
}

interface ConceptManifest {
  total: number;
  categories: Record<string, number>;
  sources?: Record<string, number>;
  items: ConceptEntry[];
}

const COLAB_NOTEBOOK_URL =
  'https://colab.research.google.com/github/switzloco/songs_kung_fu_portal/blob/main/colab/SongsKungFu_Portal_AI_Ultra_1000_Factory.ipynb';

/**
 * Interactive 57+ Concept Gallery & AI Ultra Colab Factory Modal
 * Includes an embedded live Three.js 3D turntable previewer for studio weapons & props!
 */
export class AssetGalleryModal {
  private el: HTMLElement;
  private gridEl: HTMLElement;
  private statsEl: HTMLElement;
  private manifest: ConceptManifest | null = null;
  private activeCat = 'all';
  private audio: AudioDirector;
  private models: ModelLibrary;

  private turntabRenderer: THREE.WebGLRenderer | null = null;
  private turntableScene: THREE.Scene | null = null;
  private turntableCam: THREE.PerspectiveCamera | null = null;
  private turntablePivot: THREE.Group | null = null;
  private rafId: number | null = null;

  constructor(audio: AudioDirector, models: ModelLibrary) {
    this.audio = audio;
    this.models = models;
    this.el = document.getElementById('gallery-modal')!;
    this.gridEl = document.getElementById('gallery-grid')!;
    this.statsEl = document.getElementById('gallery-stats')!;

    document.getElementById('btn-close-gallery')?.addEventListener('click', () => this.close());
    const colabLink = document.getElementById('btn-open-colab') as HTMLAnchorElement | null;
    if (colabLink) colabLink.href = COLAB_NOTEBOOK_URL;

    this.el.querySelectorAll<HTMLButtonElement>('[data-gcat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeCat = btn.dataset.gcat ?? 'all';
        this.el.querySelectorAll('[data-gcat]').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderGrid();
      });
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-preview-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.show3DPreview(btn.dataset.previewModel ?? 'weapon_broadsword_dao');
      });
    });
  }

  public async open(): Promise<void> {
    this.el.classList.remove('hidden');
    if (!this.manifest) {
      try {
        const res = await fetch('assets/concepts/manifest.json');
        this.manifest = await res.json() as ConceptManifest;
      } catch {
        this.statsEl.textContent = 'Could not load assets/concepts/manifest.json';
      }
    }
    if (this.manifest) {
      const aiCount = this.manifest.sources?.ai_concept ?? 0;
      const procCount = this.manifest.sources?.procedural_3d_render ?? 0;
      this.statsEl.textContent =
        `${this.manifest.total} 3D-ready concept assets (${aiCount} AI-illustrated + ${procCount} sculpted 3D renders) • 640-asset Google Colab AI Ultra Factory ready`;
    }
    this.renderGrid();
    this.initTurntable();
  }

  public close(): void {
    this.el.classList.add('hidden');
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderGrid(): void {
    this.gridEl.innerHTML = '';
    if (!this.manifest) return;
    const filtered = this.manifest.items.filter(
      (it) => this.activeCat === 'all' || it.category === this.activeCat,
    );
    for (const item of filtered) {
      const card = document.createElement('div');
      card.className = 'concept-card';
      const badge = item.source === 'procedural_3d_render' ? '3D RENDER' : 'AI CONCEPT';
      const badgeCls = item.source === 'procedural_3d_render' ? 'badge-3d' : 'badge-ai';
      card.innerHTML = `
        <div class="concept-img-wrap">
          <img src="${item.file}" alt="${item.title}" loading="lazy" />
          <span class="concept-badge ${badgeCls}">${badge}</span>
        </div>
        <div class="concept-meta">
          <div class="concept-title">${item.title}</div>
          <div class="concept-zh">${item.hanzi} <span>${item.pinyin}</span></div>
        </div>
      `;
      card.addEventListener('click', () => {
        this.audio.sfxReflect();
        const keyMap: Record<string, string> = {
          weapon_broadsword_dao: 'weapon_broadsword_dao',
          weapon_kungfu_fan_open: 'weapon_kungfu_fan_open',
          weapon_twin_daggers: 'weapon_twin_daggers',
          weapon_bostaff: 'weapon_bostaff',
          prop_weapons_rack_4tier: 'prop_weapons_rack',
          wooden_dummy: 'wooden_dummy',
          prop_wavemaster: 'prop_wavemaster',
          pickup_red_envelope: 'pickup_red_envelope',
        };
        if (keyMap[item.id]) this.show3DPreview(keyMap[item.id]);
      });
      this.gridEl.appendChild(card);
    }
  }

  private initTurntable(): void {
    const mount = document.getElementById('turntable-mount');
    if (!mount) return;
    if (!this.turntabRenderer) {
      this.turntabRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.turntabRenderer.setSize(280, 220);
      this.turntabRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      mount.innerHTML = '';
      mount.appendChild(this.turntabRenderer.domElement);

      this.turntableScene = new THREE.Scene();
      this.turntableCam = new THREE.PerspectiveCamera(42, 280 / 220, 0.1, 20);
      this.turntableCam.position.set(0, 1.0, 2.5);
      this.turntableCam.lookAt(0, 0.55, 0);

      this.turntableScene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.2));
      const key = new THREE.DirectionalLight(0xfff7ed, 2.1);
      key.position.set(2, 4, 3);
      this.turntableScene.add(key);

      this.turntablePivot = new THREE.Group();
      this.turntableScene.add(this.turntablePivot);
      this.show3DPreview('weapon_broadsword_dao');
    }
    const tick = () => {
      if (this.el.classList.contains('hidden')) return;
      if (this.turntablePivot) this.turntablePivot.rotation.y += 0.018;
      if (this.turntabRenderer && this.turntableScene && this.turntableCam) {
        this.turntabRenderer.render(this.turntableScene, this.turntableCam);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private show3DPreview(modelKey: string): void {
    if (!this.turntablePivot) return;
    this.turntablePivot.clear();
    const fallbackId =
      modelKey.includes('fan') ? 'fan'
        : modelKey.includes('dagger') ? 'daggers'
          : modelKey.includes('staff') ? 'staff'
            : 'broadsword';
    const fb = buildWeaponMesh(fallbackId);
    fb.position.y = 0.5;
    this.turntablePivot.add(fb);
    this.models.tryReplace(this.turntablePivot, modelKey, 1.2);
  }
}
