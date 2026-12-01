import * as THREE from 'three';
import { WheelSlice } from '../types/roleta';

export function createWheelFaceTexture(
  slices: WheelSlice[],
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.49;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const count = Math.max(1, slices.length);
  const arc = (Math.PI * 2) / count;
  // Start slice 0 at top (-PI/2) so slice angle math aligns cleanly with 12 o'clock pointer
  const startOffset = -Math.PI / 2;

  for (let i = 0; i < count; i++) {
    const slice = slices[i];
    const a0 = startOffset + i * arc;
    const a1 = a0 + arc;
    const mid = (a0 + a1) / 2;

    // Wedge fill with satin radial depth gradient
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, a0, a1);
    ctx.closePath();

    const grad = ctx.createRadialGradient(cx, cy, radius * 0.18, cx, cy, radius);
    grad.addColorStop(0, shadeHex(slice.color, -8));
    grad.addColorStop(0.42, shadeHex(slice.color, 10));
    grad.addColorStop(0.82, slice.color);
    grad.addColorStop(1, shadeHex(slice.color, -24));
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle inner filigree highlight arc inside each wedge
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.905, a0 + arc * 0.1, a1 - arc * 0.1);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255, 244, 196, 0.34)';
    ctx.stroke();

    // Crisp gold divider stroke
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, a0, a1);
    ctx.closePath();
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = '#dfb84a';
    ctx.stroke();
    ctx.restore();

    // Radial label text along the slice centerline (multi-line auto-fit for maximum legibility)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(mid);

    const isRightHalf = Math.cos(mid) >= 0;
    const textAngleFlip = isRightHalf ? 0 : Math.PI;
    ctx.rotate(textAngleFlip);

    const rInner = radius * 0.325;
    const rOuter = radius * 0.89;
    const maxRadialW = rOuter - rInner;
    const rCenter = (rInner + rOuter) * 0.5;
    const textCenterX = isRightHalf ? rCenter : -rCenter;

    const layout = fitSliceLabel(ctx, slice.label, maxRadialW, rCenter, rInner, arc, count);

    ctx.font = `700 ${layout.fontSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    const isLightBg = isLightColor(slice.color);
    const fillCol = isLightBg ? '#18100c' : '#ffffff';
    const strokeCol = isLightBg ? 'rgba(255, 250, 240, 0.85)' : 'rgba(12, 8, 6, 0.9)';

    const lineStep = layout.fontSize * 1.12;
    const startY = -((layout.lines.length - 1) * lineStep) / 2;

    for (let li = 0; li < layout.lines.length; li++) {
      const line = layout.lines[li];
      const ly = startY + li * lineStep;

      // Draw soft shadow + crisp outer outline BEFORE fill so letter stems stay thick and sharp
      ctx.save();
      ctx.shadowColor = isLightBg ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = isLightBg ? 4 : 10;
      ctx.shadowOffsetY = isLightBg ? 1 : 3;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = Math.max(4, layout.fontSize * (isLightBg ? 0.1 : 0.16));
      ctx.strokeText(line, textCenterX, ly);
      ctx.restore();

      ctx.fillStyle = fillCol;
      ctx.fillText(line, textCenterX, ly);
    }

    ctx.restore();
  }

  // Outer double gold pinstripes + delicate gold diamond ticks at slice boundaries
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.968, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#e7c55a';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.938, 0, Math.PI * 2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(243, 214, 120, 0.82)';
  ctx.stroke();

  // Inner hub collar ring around center medallion
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.252, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#e5c158';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.272, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(245, 224, 150, 0.65)';
  ctx.stroke();

  // Gold diamond studs along outer border track at slice midpoints & dividers
  for (let i = 0; i < count; i++) {
    const aMid = startOffset + (i + 0.5) * arc;
    const dx = cx + Math.cos(aMid) * (radius * 0.953);
    const dy = cy + Math.sin(aMid) * (radius * 0.953);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(aMid + Math.PI / 4);
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createHubButtonTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep royal ruby enamel with convex 3D dome gloss
  const bg = ctx.createRadialGradient(cx, cy - 42, 24, cx, cy, 252);
  bg.addColorStop(0, '#f87171');
  bg.addColorStop(0.24, '#ef4444');
  bg.addColorStop(0.58, '#b91c1c');
  bg.addColorStop(0.85, '#881337');
  bg.addColorStop(1, '#4c0519');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 250, 0, Math.PI * 2);
  ctx.fill();

  // Concentric double gold rim & beaded filigree ring
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(cx, cy, 230, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.stroke();

  // 28 fine golden pearls around the outer bezel track
  ctx.fillStyle = '#fef08a';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 221, cy + Math.sin(a) * 221, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft upper curved gloss reflection for a polished crystal dome appearance
  const gloss = ctx.createRadialGradient(cx, cy - 85, 12, cx, cy - 70, 160);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  gloss.addColorStop(0.45, 'rgba(255, 255, 255, 0.15)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 70, 140, 75, 0, 0, Math.PI * 2);
  ctx.fill();

  // Centered Christmas Golden Star / Present Motif in upper half
  ctx.save();
  ctx.translate(cx, cy - 46);

  // Present box body
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(-36, -22, 72, 52);
  // Gold lid
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-40, -32, 80, 14);
  // Festive red ribbon cross
  ctx.fillStyle = '#be123c';
  ctx.fillRect(-6.5, -32, 13, 62);
  ctx.fillRect(-36, -2, 72, 11);
  // Gold bow loops
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(-15, -40, 14, 9, -0.28, 0, Math.PI * 2);
  ctx.ellipse(15, -40, 14, 9, 0.28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Flanking sparkling 8-point stars
  const drawSparkle = (sx: number, sy: number, r: number) => {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawSparkle(cx - 96, cy - 44, 15);
  drawSparkle(cx + 96, cy - 44, 15);
  drawSparkle(cx - 142, cy + 62, 8);
  drawSparkle(cx + 142, cy + 62, 8);

  // Horizontal gold divider ribbon under the icon
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy + 18);
  ctx.lineTo(cx + 72, cy + 18);
  ctx.stroke();

  // Perfectly horizontal, upright, high-contrast GIRAR typography
  ctx.save();
  ctx.font = '700 66px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 8;
  ctx.strokeText('GIRAR', cx, cy + 76);
  ctx.restore();

  ctx.fillStyle = '#fffdf0';
  ctx.fillText('GIRAR', cx, cy + 76);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createWoodTexture(
  baseHex: string,
  grainHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 140; i++) {
    const y = (i / 140) * 512;
    ctx.lineWidth = 1 + Math.random() * 2.5;
    ctx.globalAlpha = 0.14 + Math.random() * 0.22;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      170,
      y + (Math.random() - 0.5) * 18,
      340,
      y + (Math.random() - 0.5) * 18,
      512,
      y
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createStumpTopTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9c6e3e';
  ctx.fillRect(0, 0, 512, 512);

  for (let r = 240; r > 12; r -= 14) {
    ctx.beginPath();
    ctx.arc(256, 256, r + (Math.random() - 0.5) * 5, 0, Math.PI * 2);
    ctx.strokeStyle = r % 28 === 0 ? '#694422' : '#85582e';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createCandyStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich glossy peppermint cream-white base
  ctx.fillStyle = '#f5efe6';
  ctx.fillRect(0, 0, size, size);

  // Seamless 1:1 diagonal stripe helper wrapping across all edges cleanly
  const drawDiagonalBand = (offsetPx: number, widthPx: number, color: string) => {
    ctx.fillStyle = color;
    for (let shift = -size; shift <= size; shift += size) {
      const x0 = offsetPx + shift;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + widthPx, 0);
      ctx.lineTo(x0 + widthPx + size, size);
      ctx.lineTo(x0 + size, size);
      ctx.closePath();
      ctx.fill();
    }
  };

  // Classic bold peppermint crimson band + crisp delicate mint-green accent pinstripe
  drawDiagonalBand(0, 112, '#c8141e');
  drawDiagonalBand(134, 18, '#15803d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // 1 seamless wrap around circumference (U) x 7 spiral turns along cane length (V)
  texture.repeat.set(1, 7);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSignpostTexture(
  label: string,
  maxAnisotropy: number,
  arrow: 'left' | 'right' | 'none' = 'none'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Weathered rustic cedar plank base
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#532f1a');
  bg.addColorStop(0.5, '#3e2213');
  bg.addColorStop(1, '#2c160b');
  ctx.fillStyle = bg;

  // Draw arrow signboard shape
  ctx.beginPath();
  if (arrow === 'right') {
    ctx.moveTo(14, 14);
    ctx.lineTo(440, 14);
    ctx.lineTo(498, 80);
    ctx.lineTo(440, 146);
    ctx.lineTo(14, 146);
  } else if (arrow === 'left') {
    ctx.moveTo(72, 14);
    ctx.lineTo(498, 14);
    ctx.lineTo(498, 146);
    ctx.lineTo(72, 146);
    ctx.lineTo(14, 80);
  } else {
    ctx.roundRect(14, 14, 484, 132, 10);
  }
  ctx.closePath();
  ctx.fill();

  // Fine realistic wood grain striations
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(25, 12, 5, 0.42)';
  for (let y = 8; y < 155; y += 7) {
    ctx.lineWidth = 1 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      160,
      y + (Math.random() - 0.5) * 8,
      340,
      y + (Math.random() - 0.5) * 8,
      512,
      y
    );
    ctx.stroke();
  }

  // Inner gold filigree border following the arrow contour
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (arrow === 'right') {
    ctx.moveTo(22, 22);
    ctx.lineTo(434, 22);
    ctx.lineTo(486, 80);
    ctx.lineTo(434, 138);
    ctx.lineTo(22, 138);
  } else if (arrow === 'left') {
    ctx.moveTo(78, 22);
    ctx.lineTo(490, 22);
    ctx.lineTo(490, 138);
    ctx.lineTo(78, 138);
    ctx.lineTo(26, 80);
  } else {
    ctx.roundRect(22, 22, 468, 116, 8);
  }
  ctx.closePath();
  ctx.stroke();

  // Subtle inner pinstripe
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Crisp, embossed festive typography with drop shadow
  ctx.save();
  const textX = arrow === 'right' ? 236 : arrow === 'left' ? 276 : 256;
  let signFont = 44;
  ctx.font = `700 ${signFont}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  while (ctx.measureText(label).width > 395 && signFont > 28) {
    signFont -= 2;
    ctx.font = `700 ${signFont}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // Deep shadow + dark outline BEFORE fill for outdoor wood plaque legibility
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = '#1f0e06';
  ctx.lineWidth = 5;
  ctx.strokeText(label, textX, 82);
  ctx.restore();

  ctx.fillStyle = '#fffdf0';
  ctx.fillText(label, textX, 82);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSnowflakeSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(232, 244, 255, 0.72)');
  grad.addColorStop(1, 'rgba(232, 244, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createSnowGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.24, 'rgba(224, 242, 254, 0.72)');
  grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.28)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createSnowballTrailPuffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const puffs = [
    { x: 64, y: 64, r: 48, a: 0.85 },
    { x: 50, y: 54, r: 38, a: 0.68 },
    { x: 78, y: 56, r: 35, a: 0.65 },
    { x: 58, y: 76, r: 39, a: 0.68 },
    { x: 74, y: 74, r: 34, a: 0.62 },
  ];
  for (const p of puffs) {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
    grad.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
    grad.addColorStop(0.45, `rgba(240, 248, 255, ${p.a * 0.72})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createStarSparkleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const cx = 32;
  const cy = 32;

  // Center radial glow
  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 26);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.32, 'rgba(235, 248, 255, 0.75)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // 4-point diamond star cross
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 28);
  ctx.quadraticCurveTo(cx, cy, cx + 28, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + 28);
  ctx.quadraticCurveTo(cx, cy, cx - 28, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - 28);
  ctx.fill();

  // Diagonal mini points
  ctx.fillStyle = 'rgba(224, 242, 254, 0.68)';
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - 13);
  ctx.quadraticCurveTo(cx, cy, cx + 13, cy - 13);
  ctx.quadraticCurveTo(cx, cy, cx + 13, cy + 13);
  ctx.quadraticCurveTo(cx, cy, cx - 13, cy + 13);
  ctx.quadraticCurveTo(cx, cy, cx - 13, cy - 13);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createMistSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(182, 214, 232, 0.42)');
  grad.addColorStop(0.45, 'rgba(130, 174, 200, 0.20)');
  grad.addColorStop(1, 'rgba(130, 174, 200, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createAlpineStoneTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm stone mortar base
  ctx.fillStyle = '#3d454f';
  ctx.fillRect(0, 0, size, size);

  const stonePalette = ['#5e6773', '#6b727d', '#545b66', '#756e65', '#646c76'];
  const rows = 8;
  const rowH = size / rows;
  let idx = 0;

  for (let r = 0; r < rows; r++) {
    const cols = 5 + (r % 2);
    const colW = size / cols;
    const xOff = (r % 2) * (colW * 0.48);

    for (let c = -1; c <= cols; c++) {
      idx++;
      const jitterW = ((idx * 17) % 14) - 7;
      const sx = c * colW + xOff + 4;
      const sy = r * rowH + 4;
      const sw = colW - 8 + jitterW * 0.25;
      const sh = rowH - 8;

      ctx.fillStyle = stonePalette[(r * 7 + c * 3 + 20) % stonePalette.length];
      ctx.beginPath();
      ctx.roundRect(sx, sy, Math.max(20, sw), sh, 12);
      ctx.fill();

      // Subtle top stone highlight
      ctx.strokeStyle = 'rgba(220, 232, 244, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 8, sy + 4);
      ctx.lineTo(sx + Math.max(20, sw) - 8, sy + 4);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1.5);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createPathBrickTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Bright neutral-warm clay base so InstancedMesh per-brick tints stay rich & accurate
  ctx.fillStyle = '#ece3dc';
  ctx.fillRect(0, 0, size, size);

  // Subtle kiln-baked clay mottled bands
  for (let i = 0; i < 48; i++) {
    const h1 = Math.sin(i * 19.31) * 43758.5453;
    const h2 = Math.sin(i * 47.17) * 43758.5453;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const cx = r1 * size;
    const cy = r2 * size;
    const rad = 18 + (i % 5) * 9;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(255, 250, 245, 0.22)' : 'rgba(182, 164, 152, 0.16)');
    g.addColorStop(1, 'rgba(236, 227, 220, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine mineral grain & clay pores
  for (let i = 0; i < 650; i++) {
    const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const ry = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
    const x = rx * size;
    const y = ry * size;
    const w = 1.2 + (i % 3) * 0.9;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(255, 252, 248, 0.32)'
        : i % 3 === 0
          ? 'rgba(145, 126, 115, 0.22)'
          : 'rgba(176, 158, 146, 0.18)';
    ctx.fillRect(x, y, w, w);
  }

  // Subtle weathered frost/chisel rim darkening around edges
  const edgeGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.28,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  edgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  edgeGrad.addColorStop(1, 'rgba(164, 148, 138, 0.28)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export interface ShinglePalette {
  bg: string;
  shingles: string[];
  stroke: string;
}

export function createRoofShingleTexture(
  maxAnisotropy = 4,
  palette?: ShinglePalette
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const pal: ShinglePalette = palette ?? {
    bg: '#8b141b',
    shingles: ['#a61820', '#96141c', '#b41d26', '#8d131a'],
    stroke: 'rgba(35, 4, 8, 0.42)',
  };

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;

  for (let r = 0; r < rows; r++) {
    const cols = 8;
    const colW = size / cols;
    const xShift = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + xShift;
      const y = r * rowH;
      ctx.fillStyle = pal.shingles[(r * 5 + c * 3 + 16) % pal.shingles.length];
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 1, colW - 4, rowH + 6, [4, 4, 14, 14]);
      ctx.fill();

      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.5, 2.5);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62;
}

function splitBalancedWords(
  ctx: CanvasRenderingContext2D,
  words: string[],
  maxLines: number
): string[] {
  if (words.length <= 1 || maxLines <= 1) {
    return [words.join(' ')];
  }

  if (maxLines === 2) {
    let bestSplit = 1;
    let bestMaxW = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width);
      if (w < bestMaxW) {
        bestMaxW = w;
        bestSplit = i;
      }
    }
    return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
  }

  // 3-line balanced split
  let bestI = 1;
  let bestJ = 2;
  let bestMaxW = Infinity;
  for (let i = 1; i < words.length - 1; i++) {
    for (let j = i + 1; j < words.length; j++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i, j).join(' ');
      const l3 = words.slice(j).join(' ');
      const w = Math.max(
        ctx.measureText(l1).width,
        ctx.measureText(l2).width,
        ctx.measureText(l3).width
      );
      if (w < bestMaxW) {
        bestMaxW = w;
        bestI = i;
        bestJ = j;
      }
    }
  }
  return [
    words.slice(0, bestI).join(' '),
    words.slice(bestI, bestJ).join(' '),
    words.slice(bestJ).join(' '),
  ];
}

function fitSliceLabel(
  ctx: CanvasRenderingContext2D,
  rawLabel: string,
  maxRadialW: number,
  rCenter: number,
  rInner: number,
  arc: number,
  sliceCount: number
): { fontSize: number; lines: string[] } {
  const cleaned = rawLabel.trim() || 'Item';
  const words = cleaned.split(/\s+/);
  const maxAllowedSize = sliceCount <= 6 ? 88 : sliceCount <= 9 ? 78 : 62;

  let best: { fontSize: number; lines: string[] } | null = null;
  const lineOptions = words.length >= 4 ? [1, 2, 3] : words.length >= 2 ? [1, 2] : [1];

  for (const numLines of lineOptions) {
    for (let fontSize = maxAllowedSize; fontSize >= 26; fontSize -= 2) {
      ctx.font = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
      const lines = splitBalancedWords(ctx, words, numLines);
      const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      if (maxW > maxRadialW) continue;

      const blockH = lines.length * fontSize * 1.12;
      const rAtInnerEdge = Math.max(rInner, rCenter - maxW * 0.5);
      const chordH = 2 * rAtInnerEdge * Math.sin(arc * 0.43);
      if (blockH > chordH) continue;

      if (!best || fontSize > best.fontSize) {
        best = { fontSize, lines };
      }
      break;
    }
  }

  if (best) return best;

  // Fallback for exceptionally long single words or huge strings
  let fallbackSize = 32;
  let fallbackLines = splitBalancedWords(ctx, words, Math.min(3, words.length));
  while (fallbackSize > 18) {
    ctx.font = `700 ${fallbackSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
    const maxW = Math.max(...fallbackLines.map((l) => ctx.measureText(l).width));
    if (maxW <= maxRadialW) break;
    fallbackSize -= 2;
  }
  ctx.font = `700 ${fallbackSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  fallbackLines = fallbackLines.map((l) => {
    let s = l;
    while (s.length > 4 && ctx.measureText(s + '…').width > maxRadialW) {
      s = s.slice(0, -1);
    }
    return s === l ? s : s.trimEnd() + '…';
  });
  return { fontSize: fallbackSize, lines: fallbackLines };
}

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function fitCouponLabel(
  ctx: CanvasRenderingContext2D,
  rawLabel: string,
  maxWidth: number,
  maxHeight: number
): { fontSize: number; lines: string[] } {
  const cleaned = rawLabel.trim() || 'Prêmio Especial';
  const words = cleaned.split(/\s+/);
  const lineOptions = words.length >= 4 ? [1, 2, 3] : words.length >= 2 ? [1, 2] : [1];

  let best: { fontSize: number; lines: string[] } | null = null;
  for (const numLines of lineOptions) {
    for (let fontSize = 78; fontSize >= 28; fontSize -= 2) {
      ctx.font = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
      const lines = splitBalancedWords(ctx, words, numLines);
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const totalH = lines.length * fontSize * 1.18;
      if (widest <= maxWidth && totalH <= maxHeight) {
        if (!best || fontSize > best.fontSize) {
          best = { fontSize, lines };
        }
        break;
      }
    }
  }

  if (best) return best;

  let fallbackSize = 34;
  let lines = splitBalancedWords(ctx, words, Math.min(3, words.length));
  while (fallbackSize > 20) {
    ctx.font = `700 ${fallbackSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest <= maxWidth) break;
    fallbackSize -= 2;
  }
  ctx.font = `700 ${fallbackSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  lines = lines.map((l) => {
    let s = l;
    while (s.length > 4 && ctx.measureText(s + '…').width > maxWidth) {
      s = s.slice(0, -1);
    }
    return s === l ? s : s.trimEnd() + '…';
  });
  return { fontSize: fallbackSize, lines };
}

export function createGoldenCouponTexture(
  slice: WheelSlice,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 1280;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Rich 24k brushed-gold bullion gradient base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#d99b1e');
  bg.addColorStop(0.22, '#fde68a');
  bg.addColorStop(0.48, '#f5c23b');
  bg.addColorStop(0.75, '#fef08a');
  bg.addColorStop(1, '#b47409');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed-gold micro-grain + diagonal sheen bands
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#78350f';
  for (let y = 0; y < h; y += 4) {
    if (y % 8 === 0) ctx.fillRect(0, y, w, 1);
  }
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  for (let i = -h; i < w + h; i += 110) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 38, 0);
    ctx.lineTo(i - 190 + 38, h);
    ctx.lineTo(i - 190, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Fine guilloché sunburst engraving radiating behind the plaque
  ctx.save();
  ctx.translate(w * 0.5, h * 0.52);
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.14)';
  ctx.lineWidth = 1.5;
  const rayCount = 64;
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 90, Math.sin(ang) * 55);
    ctx.lineTo(Math.cos(ang) * 620, Math.sin(ang) * 340);
    ctx.stroke();
  }
  for (let r = 160; r <= 520; r += 72) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Warm central radial spotlight on the coupon face
  const centerGlow = ctx.createRadialGradient(w * 0.5, h * 0.5, 45, w * 0.5, h * 0.5, w * 0.48);
  centerGlow.addColorStop(0, 'rgba(255, 253, 240, 0.78)');
  centerGlow.addColorStop(0.55, 'rgba(254, 243, 199, 0.34)');
  centerGlow.addColorStop(1, 'rgba(146, 64, 14, 0.22)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, w, h);

  // 3. Double ornate border + engraved pearl dots + crimson ticket perforation
  ctx.save();
  ctx.strokeStyle = '#6b2e07';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(24, 24, w - 48, h - 48, 28);
  ctx.stroke();

  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(33, 33, w - 66, h - 66, 23);
  ctx.stroke();

  ctx.strokeStyle = '#881313';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.roundRect(48, 48, w - 96, h - 96, 18);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Corner gold scroll filigree, 8-point sparkle star & holly accent
  const drawCornerOrnament = (cx: number, cy: number, sx: number, sy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    // Filigree curved gold scroll bracket
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.quadraticCurveTo(4, 6, 44, 0);
    ctx.moveTo(10, 32);
    ctx.quadraticCurveTo(14, 14, 32, 10);
    ctx.stroke();

    // Crisp 4-point star
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 13 : 4.5;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r + 24, Math.sin(a) * r + 24);
      else ctx.lineTo(Math.cos(a) * r + 24, Math.sin(a) * r + 24);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Holly leaves & ruby berries tucked inside bracket
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.ellipse(48, 22, 12, 5.5, 0.35, 0, Math.PI * 2);
    ctx.ellipse(22, 48, 12, 5.5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b91c1c';
    for (const [bx, by] of [
      [38, 34],
      [44, 38],
      [34, 42],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawCornerOrnament(62, 62, 1, 1);
  drawCornerOrnament(w - 62, 62, -1, 1);
  drawCornerOrnament(62, h - 62, 1, -1);
  drawCornerOrnament(w - 62, h - 62, -1, -1);

  // 4. Sculpted Crimson Velvet Swallowtail Banner Header
  ctx.save();
  const bannerW = 680;
  const bannerH = 60;
  const bannerX = (w - bannerW) / 2;
  const bannerY = 64;

  // Banner ribbon tails behind
  ctx.fillStyle = '#5c0b0b';
  ctx.beginPath();
  ctx.moveTo(bannerX - 36, bannerY + 8);
  ctx.lineTo(bannerX + 18, bannerY + 8);
  ctx.lineTo(bannerX + 18, bannerY + bannerH + 6);
  ctx.lineTo(bannerX - 36, bannerY + bannerH + 6);
  ctx.lineTo(bannerX - 16, bannerY + bannerH * 0.5 + 7);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(bannerX + bannerW + 36, bannerY + 8);
  ctx.lineTo(bannerX + bannerW - 18, bannerY + 8);
  ctx.lineTo(bannerX + bannerW - 18, bannerY + bannerH + 6);
  ctx.lineTo(bannerX + bannerW + 36, bannerY + bannerH + 6);
  ctx.lineTo(bannerX + bannerW + 16, bannerY + bannerH * 0.5 + 7);
  ctx.closePath();
  ctx.fill();

  const bannerGrad = ctx.createLinearGradient(bannerX, bannerY, bannerX + bannerW, bannerY + bannerH);
  bannerGrad.addColorStop(0, '#7f1d1d');
  bannerGrad.addColorStop(0.5, '#b91c1c');
  bannerGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = bannerGrad;
  ctx.beginPath();
  ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 12);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '700 27px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef9c3';
  ctx.fillText('★   CUPOM NATALINO DOURADO   ★', w / 2, bannerY + bannerH / 2 + 1);
  ctx.restore();

  // 5. Creamy Ivory Parchment Medallion Plaque with Inner Bevel & Snowflake Watermark
  ctx.save();
  const pqX = 114;
  const pqY = 152;
  const pqW = w - 228;
  const pqH = 344;
  const pqGrad = ctx.createLinearGradient(pqX, pqY, pqX, pqY + pqH);
  pqGrad.addColorStop(0, 'rgba(255, 252, 240, 0.92)');
  pqGrad.addColorStop(0.5, 'rgba(254, 249, 226, 0.86)');
  pqGrad.addColorStop(1, 'rgba(253, 238, 186, 0.9)');
  ctx.fillStyle = pqGrad;
  ctx.beginPath();
  ctx.roundRect(pqX, pqY, pqW, pqH, 24);
  ctx.fill();

  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pqX + 8, pqY + 8, pqW - 16, pqH - 16, 18);
  ctx.stroke();

  // Delicate snowflake watermarks left & right inside plaque
  for (const sx of [pqX + 58, pqX + pqW - 58]) {
    ctx.save();
    ctx.translate(sx, pqY + pqH * 0.5);
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.14)';
    ctx.lineWidth = 2;
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * 28, Math.sin(ang) * 28);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // 6. Slice Color Jewel Badge + Subtitle
  ctx.save();
  const jewelX = w / 2 - 150;
  const jewelY = 196;
  ctx.fillStyle = slice.color || '#dc2626';
  ctx.beginPath();
  ctx.arc(jewelX, jewelY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(jewelX - 3, jewelY - 3, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(jewelX, jewelY, 11, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '700 23px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#92400e';
  ctx.fillText('PRÊMIO SORTEADO', w / 2 + 14, 197);

  // Subtle decorative divider line under header
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 200, 224);
  ctx.lineTo(w / 2 + 200, 224);
  ctx.stroke();
  ctx.restore();

  // 7. Main Winner Challenge Text — sharp, rich espresso with gold rim
  ctx.save();
  const fitted = fitCouponLabel(ctx, slice.label, w - 300, 224);
  ctx.font = `700 ${fitted.fontSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const lineStep = fitted.fontSize * 1.15;
  const centerY = 348;
  const startY = centerY - ((fitted.lines.length - 1) * lineStep) / 2;

  for (let i = 0; i < fitted.lines.length; i++) {
    const ly = startY + i * lineStep;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.95)';
    ctx.lineWidth = Math.max(4, fitted.fontSize * 0.08);
    ctx.strokeText(fitted.lines[i], w / 2, ly);
    ctx.restore();

    ctx.fillStyle = '#1c0d04';
    ctx.fillText(fitted.lines[i], w / 2, ly);
  }
  ctx.restore();

  // 8. Bottom Engraved Ticket Stamp
  ctx.save();
  ctx.font = '700 22px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6b2e07';
  ctx.fillText('✦   VALE-PRÊMIO ESPECIAL DO POLO NORTE   ✦', w / 2, 540);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createEnergyGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(254, 240, 138, 0.92)');
  grad.addColorStop(0.52, 'rgba(250, 204, 21, 0.36)');
  grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createGiftWrapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich royal crimson velvet brocade gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#7c0c15');
  grad.addColorStop(0.45, '#b81822');
  grad.addColorStop(0.75, '#991119');
  grad.addColorStop(1, '#6a0911');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine woven velvet diagonal damask grain
  ctx.strokeStyle = 'rgba(255, 215, 205, 0.06)';
  ctx.lineWidth = 1.25;
  for (let i = -size; i < size * 2; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }

  // Subtle darker crimson diamond lattice framing the gold snowflakes
  ctx.strokeStyle = 'rgba(65, 5, 10, 0.24)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  // Ornate 6-pointed crystalline gold foil snowflakes + diamond sparkle dots
  for (let y = step / 2; y < size; y += step) {
    for (let x = step / 2; x < size; x += step) {
      const ox = ((y / step) | 0) % 2 === 1 ? step * 0.5 : 0;
      const cx = (x + ox) % size;
      ctx.save();
      ctx.translate(cx, y);

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.34)';
      ctx.lineWidth = 1.5;
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(cos * 13, sin * 13);
        ctx.stroke();

        // Delicate crystalline V-branch on each snowflake arm
        const bx = cos * 8;
        const by = sin * 8;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(ang + 0.65) * 4.5, by + Math.sin(ang + 0.65) * 4.5);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang - 0.65) * 4.5, by + Math.sin(ang - 0.65) * 4.5);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(254, 240, 138, 0.52)';
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Tiny offset starlight pinprick between snowflakes
      ctx.fillStyle = 'rgba(254, 249, 195, 0.38)';
      ctx.beginPath();
      ctx.arc(step * 0.25, step * 0.25, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface OwlPlumagePalette {
  top: string;
  mid: string;
  bottom: string;
  grainLight: string;
  grainDark: string;
  barRgb: string;
  tipRgb?: string;
  discCenter?: string;
  discMid?: string;
  discRim?: string;
  quillRgb?: string;
  barDensity?: number;
  keepFrontClean?: boolean;
}

export function createSnowOwlPlumageTexture(
  maxAnisotropy = 4,
  palette?: OwlPlumagePalette
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const pal: OwlPlumagePalette = palette ?? {
    top: '#eef4fa',
    mid: '#e2eaf3',
    bottom: '#d2dde9',
    grainLight: 'rgba(255,255,255,0.34)',
    grainDark: 'rgba(130,148,168,0.20)',
    barRgb: '56, 66, 82',
    tipRgb: '255, 255, 255',
    barDensity: 0.78,
    keepFrontClean: true,
  };

  // Rich base plumage gradient
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, pal.top);
  bg.addColorStop(0.5, pal.mid);
  bg.addColorStop(1, pal.bottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle darker dorsal shading along the back (u around 0.5) & warmer bright chest (u near 0/1)
  const dorsalShade = ctx.createLinearGradient(0, 0, size, 0);
  dorsalShade.addColorStop(0.0, 'rgba(255, 252, 246, 0.16)');
  dorsalShade.addColorStop(0.24, 'rgba(0, 0, 0, 0.04)');
  dorsalShade.addColorStop(0.5, 'rgba(18, 22, 30, 0.18)');
  dorsalShade.addColorStop(0.76, 'rgba(0, 0, 0, 0.04)');
  dorsalShade.addColorStop(1.0, 'rgba(255, 252, 246, 0.16)');
  ctx.fillStyle = dorsalShade;
  ctx.fillRect(0, 0, size, size);

  // Fine feather-barbule vertical grain
  for (let i = 0; i < 1100; i++) {
    const h1 = Math.sin(i * 17.31) * 43758.5453;
    const h2 = Math.sin(i * 53.17) * 43758.5453;
    const x = (h1 - Math.floor(h1)) * size;
    const y = (h2 - Math.floor(h2)) * size;
    ctx.strokeStyle = i % 2 === 0 ? pal.grainLight : pal.grainDark;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 2.5, y + 12);
    ctx.stroke();
  }

  // Layered overlapping scalloped contour feathers (wrap seamlessly around U = 0/1)
  const rows = 18;
  const cols = 20;
  const skipCutoff = 1 - (pal.barDensity ?? 0.78);
  const keepFront = pal.keepFrontClean !== false;
  const tipRgb = pal.tipRgb ?? '255, 252, 248';

  for (let r = 1; r < rows; r++) {
    const v = 1 - r / rows;
    if (v > 0.92 || v < 0.08) continue;
    const cy = (r / rows) * size;
    const rowShift = (r % 2) * (size / cols) * 0.5;
    const featherW = (size / cols) * 1.18;
    const featherH = (size / rows) * 1.48;

    for (let c = -1; c <= cols; c++) {
      const cx = (c / cols) * size + rowShift;
      const u = ((cx / size) % 1 + 1) % 1;
      const distFromFront = Math.min(u, 1 - u);
      const hash = Math.sin((r * 29 + ((c + cols) % cols) * 47) * 12.9898) * 43758.5453;
      const rnd = hash - Math.floor(hash);

      // Soft scalloped feather shadow base
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, featherW * 0.52, featherH * 0.56, 0, 0, Math.PI);
      ctx.strokeStyle = `rgba(${pal.barRgb}, ${(0.12 + distFromFront * 0.16).toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Delicate pale frosted feather edge & central shaft
      ctx.beginPath();
      ctx.ellipse(cx, cy - 1.5, featherW * 0.48, featherH * 0.5, 0, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.strokeStyle = `rgba(${tipRgb}, ${(0.22 + rnd * 0.2).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.strokeStyle = `rgba(${tipRgb}, 0.24)`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(cx, cy - featherH * 0.35);
      ctx.lineTo(cx, cy + featherH * 0.42);
      ctx.stroke();

      // Distinctive owl crescent barring / heart-flecks
      const allowBar = !keepFront || distFromFront >= 0.12;
      if (allowBar && rnd >= skipCutoff) {
        const barAlpha = keepFront
          ? Math.min(0.84, 0.36 + Math.max(0, distFromFront - 0.1) * 0.9)
          : Math.min(0.82, 0.32 + distFromFront * 0.72);
        ctx.strokeStyle = `rgba(${pal.barRgb}, ${barAlpha.toFixed(2)})`;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(
          cx,
          cy - featherH * 0.08,
          featherW * (0.28 + rnd * 0.14),
          0.22 * Math.PI,
          0.78 * Math.PI
        );
        ctx.stroke();

        // Subtle dark fleck tip on chest/flank feathers for tawny/ash/barred owls
        if (!keepFront && distFromFront < 0.22 && rnd > 0.45) {
          ctx.fillStyle = `rgba(${pal.barRgb}, ${(barAlpha * 0.65).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(cx, cy + featherH * 0.36);
          ctx.lineTo(cx - 3.2, cy + featherH * 0.14);
          ctx.lineTo(cx + 3.2, cy + featherH * 0.14);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createOwlFacialDiscTexture(
  maxAnisotropy = 4,
  palette?: OwlPlumagePalette
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const centerCol = palette?.discCenter ?? '#f7f9fc';
  const midCol = palette?.discMid ?? '#e4ebf2';
  const rimCol = palette?.discRim ?? '#647082';
  const barRgb = palette?.barRgb ?? '56, 66, 82';

  // Soft concave orbital shading -> bright feather ring -> dark facial disc border
  const radGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.49);
  radGrad.addColorStop(0.0, centerCol);
  radGrad.addColorStop(0.45, midCol);
  radGrad.addColorStop(0.76, centerCol);
  radGrad.addColorStop(0.92, rimCol);
  radGrad.addColorStop(1.0, midCol);
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine radiating facial-disc feather rays fanning outward from the eye socket
  const rayCount = 84;
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2;
    const h = Math.sin(i * 31.7) * 43758.5453;
    const rnd = h - Math.floor(h);
    const r0 = 18 + rnd * 12;
    const r1 = 104 + rnd * 16;
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(255, 255, 255, ${(0.18 + rnd * 0.18).toFixed(2)})`
        : `rgba(${barRgb}, ${(0.14 + rnd * 0.18).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }

  // Subtle speckled dark outer ruff ring
  ctx.strokeStyle = `rgba(${barRgb}, 0.42)`;
  ctx.lineWidth = 6;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createOwlWingFeatherTexture(
  maxAnisotropy = 4,
  palette?: OwlPlumagePalette
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseTop = palette?.top ?? '#eef3f9';
  const baseMid = palette?.mid ?? '#dce4ee';
  const baseBot = palette?.bottom ?? '#c4cfdd';
  const barRgb = palette?.barRgb ?? '52, 60, 74';
  const quillRgb = palette?.quillRgb ?? '240, 236, 228';

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, baseTop);
  grad.addColorStop(0.6, baseMid);
  grad.addColorStop(1.0, baseBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle pale feather vane margin highlights
  const sideGrad = ctx.createLinearGradient(0, 0, size, 0);
  sideGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.22)');
  sideGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.0)');
  sideGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.0)');
  sideGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.22)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, size, size);

  // Natural raptor barring bands across the feather blade
  const bandCount = 5;
  for (let b = 0; b < bandCount; b++) {
    const by = size * (0.18 + b * 0.175);
    const bandH = 14 + (b % 2) * 5;
    const g = ctx.createLinearGradient(0, by - bandH, 0, by + bandH);
    g.addColorStop(0, `rgba(${barRgb}, 0)`);
    g.addColorStop(0.35, `rgba(${barRgb}, 0.56)`);
    g.addColorStop(0.65, `rgba(${barRgb}, 0.62)`);
    g.addColorStop(1, `rgba(${barRgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, by + 6);
    ctx.quadraticCurveTo(size * 0.5, by - 10, size, by + 6);
    ctx.lineTo(size, by + bandH);
    ctx.quadraticCurveTo(size * 0.5, by + bandH - 12, 0, by + bandH);
    ctx.closePath();
    ctx.fill();
  }

  // Fine diagonal feather barbules angling cleanly from the central quill shaft
  ctx.strokeStyle = `rgba(${barRgb}, 0.20)`;
  ctx.lineWidth = 1.2;
  for (let y = 12; y < size - 8; y += 5) {
    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(8, y + 18);
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size - 8, y + 18);
    ctx.stroke();
  }

  // Crisp central feather shaft (rachis)
  const shaftGrad = ctx.createLinearGradient(size * 0.47, 0, size * 0.53, 0);
  shaftGrad.addColorStop(0, `rgba(${barRgb}, 0.25)`);
  shaftGrad.addColorStop(0.5, `rgba(${quillRgb}, 0.92)`);
  shaftGrad.addColorStop(1, `rgba(${barRgb}, 0.25)`);
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(size * 0.482, 0, size * 0.036, size * 0.94);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCarvedWheelBackTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const rMax = size * 0.49;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich walnut timber base
  ctx.fillStyle = '#3b1e0f';
  ctx.fillRect(0, 0, size, size);

  // 24 radial marquetry / parquetry wood staves
  const staves = 24;
  const stavePalette = ['#5e341c', '#4c2814', '#693c21', '#532c17'];
  for (let i = 0; i < staves; i++) {
    const a0 = (i / staves) * Math.PI * 2;
    const a1 = ((i + 1) / staves) * Math.PI * 2;
    const mid = (a0 + a1) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rMax, a0, a1);
    ctx.closePath();
    ctx.fillStyle = stavePalette[i % stavePalette.length];
    ctx.fill();

    // Subtle wood grain lines following each stave direction
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(mid);
    for (let g = -6; g <= 6; g++) {
      const yOff = g * 11;
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(28, 12, 5, 0.24)' : 'rgba(148, 92, 52, 0.14)';
      ctx.lineWidth = 1.6 + (Math.abs(g) % 3) * 0.6;
      ctx.beginPath();
      ctx.moveTo(40, yOff);
      ctx.bezierCurveTo(180, yOff + 4, 340, yOff - 4, rMax, yOff);
      ctx.stroke();
    }
    ctx.restore();

    // Dark recessed plank joinery seam
    ctx.strokeStyle = 'rgba(18, 7, 3, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * rMax, cy + Math.sin(a0) * rMax);
    ctx.stroke();
  }

  // Concentric wood-carved groove rings & subtle darker stained bands
  const grooveRadii = [
    { r: rMax * 0.94, w: 12, col: 'rgba(18, 7, 3, 0.65)' },
    { r: rMax * 0.64, w: 10, col: 'rgba(22, 9, 4, 0.58)' },
    { r: rMax * 0.61, w: 4, col: 'rgba(165, 106, 62, 0.22)' },
    { r: rMax * 0.26, w: 14, col: 'rgba(18, 7, 3, 0.68)' },
  ];
  for (const gr of grooveRadii) {
    ctx.beginPath();
    ctx.arc(cx, cy, gr.r, 0, Math.PI * 2);
    ctx.lineWidth = gr.w;
    ctx.strokeStyle = gr.col;
    ctx.stroke();
  }

  // Subtle carved wood-burnt rosette notches around the mid ring
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(24, 10, 4, 0.45)';
    ctx.beginPath();
    ctx.moveTo(rMax * 0.64 - 14, 0);
    ctx.lineTo(rMax * 0.64, -7);
    ctx.lineTo(rMax * 0.64 + 14, 0);
    ctx.lineTo(rMax * 0.64, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Warm radial shading for depth beneath the carved 3D ribs & hub
  const vig = ctx.createRadialGradient(cx, cy, rMax * 0.14, cx, cy, rMax);
  vig.addColorStop(0, 'rgba(16, 7, 3, 0.48)');
  vig.addColorStop(0.28, 'rgba(120, 72, 38, 0.08)');
  vig.addColorStop(0.85, 'rgba(24, 11, 5, 0.12)');
  vig.addColorStop(1, 'rgba(12, 5, 2, 0.48)');
  ctx.fillStyle = vig;
  ctx.beginPath();
  ctx.arc(cx, cy, rMax, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPlazaFloorTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const rMax = size * 0.49;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark slate stone mortar base
  ctx.fillStyle = '#2c3138';
  ctx.fillRect(0, 0, size, size);

  const hash01 = (seed: number) => {
    const h = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return h - Math.floor(h);
  };

  // Concentric radial grey bloquete rings harmonized with the village street pavers
  const stonePalette = ['#737a84', '#818892', '#686f78', '#8f96a0', '#5e646d', '#7b8087'];
  const rings = [
    { rIn: 0.85, rOut: 0.985, count: 48, palette: ['#828993', '#757c86', '#8d949e'] },
    { rIn: 0.7, rOut: 0.84, count: 40, palette: stonePalette },
    { rIn: 0.55, rOut: 0.69, count: 32, palette: stonePalette },
    { rIn: 0.4, rOut: 0.54, count: 26, palette: ['#606670', '#6d747e', '#7b828c', '#888f98'] },
    { rIn: 0.25, rOut: 0.39, count: 18, palette: ['#858c96', '#79808a', '#6d737d'] },
  ];

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    const r0 = ring.rIn * rMax;
    const r1 = ring.rOut * rMax;
    const phase = (rIdx % 2) * 0.5;
    const step = (Math.PI * 2) / ring.count;

    for (let i = 0; i < ring.count; i++) {
      const rnd = hash01(rIdx * 97 + i * 31);
      const rnd2 = hash01(rIdx * 53 + i * 71);
      const a0 = (i + phase) * step + 0.011;
      const a1 = (i + 1 + phase) * step - 0.011;

      ctx.beginPath();
      ctx.arc(cx, cy, r1 - 2, a0, a1);
      ctx.arc(cx, cy, r0 + 2, a1, a0, true);
      ctx.closePath();

      const col = ring.palette[Math.floor(rnd * ring.palette.length) % ring.palette.length];
      ctx.fillStyle = col;
      ctx.fill();

      // Subtle inner stone bevel highlight & shade
      ctx.strokeStyle =
        rnd2 > 0.5 ? 'rgba(236, 242, 250, 0.16)' : 'rgba(18, 22, 28, 0.22)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  // Center compass stone medallion
  ctx.beginPath();
  ctx.arc(cx, cy, rMax * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = '#6f7680';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#2c3138';
  ctx.stroke();

  // Subtle weathered granite speckles across the entire courtyard
  for (let i = 0; i < 1600; i++) {
    const u = hash01(i * 19.3) * size;
    const v = hash01(i * 43.7) * size;
    const r = 1 + hash01(i * 11.1) * 2.4;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(240, 246, 255, 0.08)' : 'rgba(16, 20, 26, 0.11)';
    ctx.fillRect(u, v, r, r);
  }

  // Soft radial grounding shade near the center stage footprint
  const ao = ctx.createRadialGradient(cx, cy, rMax * 0.08, cx, cy, rMax * 0.98);
  ao.addColorStop(0, 'rgba(14, 18, 24, 0.34)');
  ao.addColorStop(0.55, 'rgba(14, 18, 24, 0.10)');
  ao.addColorStop(0.92, 'rgba(14, 18, 24, 0.04)');
  ao.addColorStop(1, 'rgba(14, 18, 24, 0.28)');
  ctx.fillStyle = ao;
  ctx.beginPath();
  ctx.arc(cx, cy, rMax, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCobblePathTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark slate mortar joints between interlocking grey bloquete blocks
  ctx.fillStyle = '#2c3138';
  ctx.fillRect(0, 0, size, size);

  const hash01 = (seed: number) => {
    const h = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return h - Math.floor(h);
  };

  // Multi-tone cool & warm-neutral grey granite/concrete bloquete palette
  const stonePalette = [
    '#79808a',
    '#878e98',
    '#6c737d',
    '#949ba5',
    '#616872',
    '#7e848b',
    '#73787f',
    '#8d9299',
  ];

  const rows = 12;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;
  const pad = 2.6;

  const drawBloquete = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    col: string,
    shadeSeed: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = col;
    ctx.fill();

    // Top-left bevel highlight + bottom-right chamfer shadow for crisp bloquete relief
    ctx.strokeStyle =
      shadeSeed > 0.45 ? 'rgba(240, 246, 255, 0.22)' : 'rgba(220, 228, 238, 0.14)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + r, y + h - 1);
    ctx.lineTo(x + w - r, y + h - 1);
    ctx.lineTo(x + w - 1, y + h - r);
    ctx.lineTo(x + w - 1, y + r);
    ctx.strokeStyle = 'rgba(14, 18, 24, 0.30)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  for (let row = 0; row < rows; row++) {
    const stagger = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const wrapCol = ((col % cols) + cols) % cols;
      const rnd = hash01(row * 97 + wrapCol * 31 + 17);
      const rnd2 = hash01(row * 53 + wrapCol * 71 + 41);
      const jitterW = (rnd2 - 0.5) * 2.4;
      const sx = col * colW + stagger + pad;
      const sy = row * rowH + pad;
      const sw = colW - pad * 2 + jitterW;
      const sh = rowH - pad * 2;
      const stoneCol = stonePalette[Math.floor(rnd * stonePalette.length) % stonePalette.length];
      drawBloquete(sx, sy, sw, sh, 4.5, stoneCol, rnd2);
    }
  }

  // Subtle granite mineral grain speckles across the entire tile (seamlessly wrapped)
  for (let i = 0; i < 1600; i++) {
    const u = hash01(i * 19.3) * size;
    const v = hash01(i * 43.7) * size;
    const r = 1 + hash01(i * 11.1) * 1.9;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(240, 246, 255, 0.085)' : 'rgba(16, 20, 26, 0.11)';
    ctx.fillRect(u, v, r, r);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}



