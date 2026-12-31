import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * REDLINE-style hot-swappable 3D ModelLibrary:
 * Asynchronously loads `.glb` models from `public/assets/models/` (including any
 * assets generated later by the 640-asset Google Colab AI Ultra Factory!).
 * Procedural sculpted fallback meshes always render instantaneously at startup.
 */
export class ModelLibrary {
  private loader = new GLTFLoader();
  private cache = new Map<string, THREE.Object3D | null>();
  private loading = new Map<string, Promise<THREE.Object3D | null>>();

  public async loadGlb(name: string): Promise<THREE.Object3D | null> {
    if (this.cache.has(name)) {
      const c = this.cache.get(name);
      return c ? c.clone(true) : null;
    }
    if (this.loading.has(name)) {
      const res = await this.loading.get(name)!;
      return res ? res.clone(true) : null;
    }
    const promise = new Promise<THREE.Object3D | null>((resolve) => {
      this.loader.load(
        `assets/models/${name}.glb`,
        (gltf) => {
          gltf.scene.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
            }
          });
          this.cache.set(name, gltf.scene);
          resolve(gltf.scene);
        },
        undefined,
        () => {
          this.cache.set(name, null);
          resolve(null);
        },
      );
    });
    this.loading.set(name, promise);
    const loaded = await promise;
    return loaded ? loaded.clone(true) : null;
  }

  public tryReplace(target: THREE.Group, modelName: string, heightM: number): void {
    void this.loadGlb(modelName).then((obj) => {
      if (!obj) return;
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      box.getSize(size);
      const h = Math.max(size.y, 0.001);
      obj.scale.multiplyScalar(heightM / h);
      const scaledBox = new THREE.Box3().setFromObject(obj);
      obj.position.y -= scaledBox.min.y;
      target.clear();
      target.add(obj);
    });
  }
}
