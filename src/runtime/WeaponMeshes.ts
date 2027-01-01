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

  // Realistic Chinese Wushu Oxtail Broadsword (刀 Dao) with Extrude curved blade, fuller groove & silk cloths
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.026, 0);
  bladeShape.quadraticCurveTo(-0.020, 0.36, 0.015, 0.72);
  bladeShape.quadraticCurveTo(0.048, 0.80, 0.098, 0.82); // swept tip
  bladeShape.quadraticCurveTo(0.118, 0.62, 0.068, 0.36);
  bladeShape.quadraticCurveTo(0.040, 0.16, 0.028, 0);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0.02, -0.005);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.94,
    roughness: 0.14,
  });
  const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
  bladeMesh.castShadow = true;

  // Engraved dark fuller groove along spine
  const fullerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.32 });
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.56, 0.018), fullerMat);
  fuller.position.set(0.012, 0.36, 0);
  fuller.rotation.z = -0.06;

  // Subtle heated edge sheen
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xd97706,
    emissiveIntensity: 0.25,
    metalness: 0.95,
    roughness: 0.1,
  });
  const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.68, 0.016), edgeMat);
  edgeStrip.position.set(0.056, 0.39, 0);
  edgeStrip.rotation.z = -0.09;

  // Cast antique-brass S-guard & pommel ring
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.052, 0.032, 18), matGold);
  guard.position.y = 0.015;
  const guardRim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.010, 8, 18), matGold);
  guardRim.rotation.x = Math.PI / 2;
  guardRim.position.y = 0.02;

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.023, 0.24, 14), matDarkGrip);
  hilt.position.y = -0.11;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.008, 8, 16), matGold);
  ring.position.y = -0.25;

  // Authentic flowing crimson-red & royal-blue Wushu silk broadsword cloths (刀彩 dāocǎi)
  const clothMatRed = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.45, side: THREE.DoubleSide });
  const clothMatBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, side: THREE.DoubleSide });
  const redRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.28), clothMatRed);
  redRibbon.position.set(-0.022, -0.39, 0.01);
  redRibbon.rotation.z = 0.16;
  const blueRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.24), clothMatBlue);
  blueRibbon.position.set(0.024, -0.37, -0.01);
  blueRibbon.rotation.z = -0.18;

  g.add(bladeMesh, fuller, edgeStrip, guard, guardRim, hilt, ring, redRibbon, blueRibbon);
  void matSteel;
  void matCyanGlow;
  return g;
}
