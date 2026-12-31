import * as THREE from 'three';
import type { WeaponId } from '../logic/WeaponCatalog';

/**
 * Multi-part sculpted 3D Kung Fu weapon builders used in:
 * - First-person POV hands
 * - Third-person student rig
 * - 4-tier walnut weapons rack on the studio wall
 * - Flying unlock toss animations from Master Song!
 */
export function buildWeaponMesh(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  g.name = `weapon_${id}`;

  const matWood = new THREE.MeshStandardMaterial({ color: 0x6f4324, roughness: 0.55, metalness: 0.08 });
  const matDarkGrip = new THREE.MeshStandardMaterial({ color: 0x262124, roughness: 0.85, metalness: 0.1 });
  const matCrimson = new THREE.MeshStandardMaterial({ color: 0xc92a38, roughness: 0.5, metalness: 0.1 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.28, metalness: 0.85 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.22, metalness: 0.9 });
  const matCyanGlow = new THREE.MeshStandardMaterial({
    color: 0x38e8ff,
    emissive: 0x0ec6e8,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.7,
  });

  if (id === 'fists') {
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), matCrimson);
    g.add(glove);
    return g;
  }

  if (id === 'staff') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.75, 16), matWood);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.44, 16), matCrimson);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.09, 16), matGold);
    capTop.position.y = 0.86;
    const capBot = capTop.clone();
    capBot.position.y = -0.86;
    g.add(pole, grip, capTop, capBot);
    return g;
  }

  if (id === 'fan') {
    // Openable battle fan: ribs + bright crimson silk blade with gold rim!
    const numRibs = 11;
    const span = Math.PI * 0.82;
    for (let i = 0; i < numRibs; i++) {
      const a = -span / 2 + (span * i) / (numRibs - 1);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.42, 0.009), matDarkGrip);
      rib.position.set(Math.sin(a) * 0.20, Math.cos(a) * 0.20, 0);
      rib.rotation.z = -a;
      g.add(rib);

      if (i < numRibs - 1) {
        const a2 = -span / 2 + (span * (i + 0.5)) / (numRibs - 1);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.25, 0.006), matCrimson);
        leaf.position.set(Math.sin(a2) * 0.28, Math.cos(a2) * 0.28, 0.002);
        leaf.rotation.z = -a2;
        g.add(leaf);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.009), matGold);
        trim.position.set(Math.sin(a2) * 0.40, Math.cos(a2) * 0.40, 0.003);
        trim.rotation.z = -a2;
        g.add(trim);
      }
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 12), matGold);
    pin.rotation.x = Math.PI / 2;
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 10), matCrimson);
    tassel.position.y = -0.09;
    tassel.rotation.x = Math.PI;
    g.add(pin, tassel);
    return g;
  }

  if (id === 'daggers') {
    const makeBlade = (offsetX: number) => {
      const dg = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.012), matCyanGlow);
      blade.position.y = 0.21;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 4), matSteel);
      tip.position.y = 0.43;
      tip.rotation.y = Math.PI / 4;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.032), matGold);
      guard.position.y = 0.03;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 10), matDarkGrip);
      hilt.position.y = -0.06;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 8), matCrimson);
      tassel.position.y = -0.17;
      tassel.rotation.x = Math.PI;
      dg.add(blade, tip, guard, hilt, tassel);
      dg.position.x = offsetX;
      return dg;
    };
    g.add(makeBlade(-0.08), makeBlade(0.08));
    return g;
  }

  // Oxtail Broadsword (刀 Dao)
  const flameEdge = new THREE.MeshStandardMaterial({
    color: 0xff922b,
    emissive: 0xff5a1f,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.6,
  });
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const w = 0.065 + t * 0.065 * (1 - 0.55 * t * t);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.012), matSteel);
    seg.position.set(t * t * 0.075, 0.10 + t * 0.65, 0);
    seg.rotation.z = -t * 0.22;
    g.add(seg);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.015), flameEdge);
    edge.position.set(t * t * 0.075 + w * 0.45, 0.10 + t * 0.65, 0);
    edge.rotation.z = -t * 0.22;
    g.add(edge);
  }
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.028, 16), matGold);
  guard.position.y = 0.02;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 12), matDarkGrip);
  hilt.position.y = -0.11;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 16), matGold);
  ring.position.y = -0.25;
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.16, 10), matCrimson);
  tassel.position.y = -0.35;
  tassel.rotation.x = Math.PI;
  g.add(guard, hilt, ring, tassel);
  return g;
}
