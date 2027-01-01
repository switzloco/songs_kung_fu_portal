import * as THREE from 'three';

/**
 * Generates crisp procedural CanvasTextures faithful to Song's Kung Fu Studio:
 * - Royal-blue & crimson-red interlocking jigsaw EVA foam puzzle mats
 * - Framed Wushu certificates & golden calligraphy crest banner
 * - Bold red vinyl station numbers 1..8 on studio mirrors
 * - World-space VR scoreboard & Mandarin banner texture helper
 */
export function makePuzzleMatTexture(isRed: boolean): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = isRed ? '#c82b3b' : '#1b5ec4';
  ctx.fillRect(0, 0, s, s);

  // Subtle EVA foam dimple grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % s;
    const y = (i * 151) % s;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Subtle bevelled border & jigsaw teeth marks along all 4 edges
  ctx.strokeStyle = isRed ? 'rgba(90,10,20,0.45)' : 'rgba(8,28,72,0.45)';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, s - 8, s - 8);

  const toothColor = isRed ? '#9e1d2b' : '#124696';
  ctx.fillStyle = toothColor;
  const teeth = 6;
  const step = (s - 64) / teeth;
  for (let i = 0; i < teeth; i++) {
    const pos = 32 + i * step + step * 0.5;
    // Top / Bottom notches
    ctx.beginPath();
    ctx.arc(pos, 10, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos, s - 10, 12, 0, Math.PI * 2);
    ctx.fill();
    // Left / Right notches
    ctx.beginPath();
    ctx.arc(10, pos, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s - 10, pos, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Yellow "+" tape crosses at mat lane corners (authentic dojo spacing markers!)
  ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.fillRect(4, 18, 22, 6);
  ctx.fillRect(12, 10, 6, 22);

  // Light specular sheen diamond inside mat
  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, 'rgba(255,255,255,0.09)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeStudioBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#8d111f');
  g.addColorStop(1, '#580a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  // Gold double border
  ctx.strokeStyle = '#e7bd54';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, c.width - 28, c.height - 28);
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, c.width - 56, c.height - 56);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd966';
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText('宋 氏 功 夫', c.width / 2, 102);

  ctx.fillStyle = '#fff3d1';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText("SONG'S KUNG FU STUDIO  •  MIRROR PORTAL", c.width / 2, 186);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeCertificateTexture(variant: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5c331c';
  ctx.fillRect(0, 0, 256, 320);

  ctx.fillStyle = variant % 2 === 0 ? '#f6efe0' : '#efe7d2';
  ctx.fillRect(18, 18, 220, 284);

  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 200, 264);

  ctx.fillStyle = '#8b1e28';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(variant === 0 ? 'WUSHU MASTER' : variant === 1 ? 'GOLD CHAMPION' : 'KUNG FU HONOR', 128, 76);

  ctx.fillStyle = '#5c4b37';
  for (let y = 116; y <= 200; y += 22) {
    const w = y === 138 ? 120 : 150;
    ctx.fillRect(128 - w / 2, y, w, 6);
  }

  // Red wax seal
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(172, 246, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e7bd54';
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeNumberDecalTexture(num: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 220;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.fillStyle = '#d62828';
  ctx.font = '900 175px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), c.width / 2, c.height / 2 + 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePortalVortexTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  const rg = ctx.createRadialGradient(cx, cy, 20, cx, cy, s * 0.5);
  rg.addColorStop(0, '#e6ffff');
  rg.addColorStop(0.22, '#22d3ee');
  rg.addColorStop(0.55, '#1d4ed8');
  rg.addColorStop(0.85, '#3b0764');
  rg.addColorStop(1, 'rgba(10, 12, 34, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, s, s);

  // Swirling cosmic arms
  ctx.save();
  ctx.translate(cx, cy);
  for (let arm = 0; arm < 5; arm++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.strokeStyle = arm % 2 === 0 ? 'rgba(165, 243, 252, 0.7)' : 'rgba(253, 224, 71, 0.45)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let t = 0; t < 50; t++) {
      const a = t * 0.14;
      const r = 12 + t * 4.5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Bright star flecks
  for (let i = 0; i < 80; i++) {
    const a = i * 2.39996;
    const r = ((i * 37) % 210) + 18;
    ctx.fillStyle = i % 3 === 0 ? '#fef08a' : '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, (i % 3) + 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeVrBannerTexture(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  draw: (title: string, mandarin: string, pinyin: string, score: number, hp: number, qi: number) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (title: string, mandarin: string, pinyin: string, score: number, hp: number, qi: number) => {
    ctx.fillStyle = 'rgba(10, 18, 36, 0.92)';
    ctx.fillRect(0, 0, 1024, 192);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 1016, 184);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(title, 34, 48);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 62px sans-serif';
    ctx.fillText(mandarin, 34, 118);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(pinyin, 34, 162);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(`SCORE ${score.toLocaleString()}`, 988, 62);

    // HP & Qi bars
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(680, 92, 308, 26);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(680, 92, Math.max(0, Math.min(1, hp / 100)) * 308, 26);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(680, 134, 308, 26);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(680, 134, Math.max(0, Math.min(1, qi / 100)) * 308, 26);

    tex.needsUpdate = true;
  };

  draw('SONG\'S KUNG FU PORTAL', '准备好了吗?', 'Ready to train!', 0, 100, 0);
  return { canvas, ctx, tex, draw };
}

export function makeMirrorVirtueTexture(word: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.fillStyle = '#c81e1e';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(word, c.width / 2, c.height / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeSongsWallMuralTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 768;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Cursive bold black brush "Song's Kung Fu" lettering
  ctx.fillStyle = '#18181b';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'italic bold 132px Georgia, serif';
  ctx.fillText("Song's", 46, 86);
  ctx.font = 'italic bold 118px Georgia, serif';
  ctx.fillText('Kung', 120, 260);
  ctx.fillText('Fu', 235, 396);

  // Dynamic black-ink silhouette of Wushu master crouching with sword raised overhead
  ctx.save();
  ctx.translate(680, 420);
  ctx.fillStyle = '#141418';
  // Head
  ctx.beginPath();
  ctx.arc(0, -142, 42, 0, Math.PI * 2);
  ctx.fill();
  // Torso (leaning forward)
  ctx.beginPath();
  ctx.moveTo(-42, -96);
  ctx.lineTo(52, -88);
  ctx.lineTo(74, 42);
  ctx.lineTo(-28, 56);
  ctx.closePath();
  ctx.fill();
  // Wide crouching Kung Fu legs
  ctx.beginPath();
  ctx.moveTo(-22, 44);
  ctx.lineTo(-148, 178);
  ctx.lineTo(-105, 196);
  ctx.lineTo(18, 72);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, 42);
  ctx.lineTo(148, 128);
  ctx.lineTo(126, 206);
  ctx.lineTo(86, 196);
  ctx.lineTo(98, 134);
  ctx.lineTo(12, 72);
  ctx.closePath();
  ctx.fill();
  // Raised sword arm & sweeping straight sword blade
  ctx.strokeStyle = '#141418';
  ctx.lineCap = 'round';
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(-26, -78);
  ctx.lineTo(-146, -158);
  ctx.stroke();
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(42, -74);
  ctx.lineTo(156, -24);
  ctx.stroke();
  // Sword blade slicing upward-left
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-146, -158);
  ctx.lineTo(-320, -245);
  ctx.stroke();
  // Brush sash accents
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#27272a';
  ctx.beginPath();
  ctx.moveTo(45, 22);
  ctx.quadraticCurveTo(130, 8, 185, 58);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeGongfuScrollTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#d4c3a3';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#f8f4e8';
  ctx.fillRect(28, 22, c.width - 56, c.height - 44);
  ctx.strokeStyle = '#8d7a5a';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 22, c.width - 56, c.height - 44);

  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 116px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('功 夫 之 夜', c.width / 2, c.height / 2 + 4);

  // Small red chop stamp
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(62, 134, 34, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeGiantCheckTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 280;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WORLD WUSHU OPEN CHAMPIONSHIPS', 34, 58);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText("Song's Kung Fu Team", 34, 152);

  ctx.fillStyle = '#047857';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(540, 110, 188, 66);
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('$1,000.00', 634, 156);

  ctx.fillStyle = '#64748b';
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('First Place Team Award • San Jose', 34, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWallClockTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92, i % 3 === 0 ? 7 : 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clock hands (~5:15 class time!)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 38, cy + 44);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 76, cy + 6);
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeOpenNeonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.ellipse(256, 128, 214, 92, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ff3b5c';
  ctx.shadowColor = '#ff2a55';
  ctx.shadowBlur = 22;
  ctx.font = '900 108px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OPEN', 256, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
