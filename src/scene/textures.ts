import * as THREE from 'three';

/**
 * Procedural CanvasTexture generators for PBR materials.
 * Updated with stylized reference-matched textures: golden-yellow fleece hoodie,
 * cream waffle-woven shorts, quilted sky-blue bag bump, cedar bridge planks,
 * smooth white spotted puppy coat, and park surfaces.
 */

export interface ProceduralTextureSet {
  grassAlbedo: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  pathAlbedo: THREE.CanvasTexture;
  pathBump: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  hoodieAlbedo: THREE.CanvasTexture;
  hoodieBump: THREE.CanvasTexture;
  shortsAlbedo: THREE.CanvasTexture;
  shortsBump: THREE.CanvasTexture;
  bagQuiltBump: THREE.CanvasTexture;
  woodPlankAlbedo: THREE.CanvasTexture;
  woodPlankBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
}

let cachedTextures: ProceduralTextureSet | null = null;

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeGrassTextures(anisotropy: number) {
  const [c, ctx] = createCanvas(512);
  ctx.fillStyle = '#5c7c41';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const r = 24 + (i % 40);
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = i % 3 === 0 ? 'rgba(134, 158, 72, 0.24)' : 'rgba(65, 96, 44, 0.22)';
    grad.addColorStop(0, warm);
    grad.addColorStop(1, 'rgba(92, 124, 65, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const [bc, bctx] = createCanvas(512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 4 + Math.random() * 9;
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
    const shade = 75 + Math.floor(Math.random() * 55);
    const green = 105 + Math.floor(Math.random() * 55);
    const blue = 48 + Math.floor(Math.random() * 28);
    ctx.strokeStyle = `rgba(${shade}, ${green}, ${blue}, 0.45)`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    const bv = 110 + Math.floor(Math.random() * 90);
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bctx.stroke();
  }

  return {
    albedo: finalizeTexture(c, true, 26, 26, anisotropy),
    bump: finalizeTexture(bc, false, 26, 26, anisotropy),
  };
}

function makePathTextures(anisotropy: number) {
  const [c, ctx] = createCanvas(512);
  ctx.fillStyle = '#c5aa82';
  ctx.fillRect(0, 0, 512, 512);

  const edgeGrad = ctx.createLinearGradient(0, 0, 512, 0);
  edgeGrad.addColorStop(0, 'rgba(116, 94, 65, 0.55)');
  edgeGrad.addColorStop(0.14, 'rgba(197, 170, 130, 0)');
  edgeGrad.addColorStop(0.5, 'rgba(222, 198, 160, 0.22)');
  edgeGrad.addColorStop(0.86, 'rgba(197, 170, 130, 0)');
  edgeGrad.addColorStop(1, 'rgba(116, 94, 65, 0.55)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 512, 512);

  const [bc, bctx] = createCanvas(512);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const rx = 1 + Math.random() * 3.2;
    const ry = 0.8 + Math.random() * 2.4;
    const tone = Math.random();
    if (tone < 0.35) {
      ctx.fillStyle = 'rgba(146, 121, 90, 0.55)';
    } else if (tone < 0.72) {
      ctx.fillStyle = 'rgba(215, 192, 155, 0.55)';
    } else {
      ctx.fillStyle = 'rgba(176, 150, 118, 0.5)';
    }
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(85 + tone * 145);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    albedo: finalizeTexture(c, true, 1, 24, anisotropy),
    bump: finalizeTexture(bc, false, 1, 24, anisotropy),
  };
}

function makeBarkTextures(anisotropy: number) {
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#5c4433';
  ctx.fillRect(0, 0, 256, 256);

  const [bc, bctx] = createCanvas(256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const h = 18 + Math.random() * 64;
    const w = 1.5 + Math.random() * 3.8;
    const dark = Math.random() > 0.45;
    ctx.fillStyle = dark ? 'rgba(54, 37, 25, 0.55)' : 'rgba(116, 89, 68, 0.4)';
    ctx.fillRect(x, y, w, h);

    bctx.fillStyle = dark ? '#383838' : '#b8b8b8';
    bctx.fillRect(x, y, w, h);
  }

  return {
    albedo: finalizeTexture(c, true, 2, 3, anisotropy),
    bump: finalizeTexture(bc, false, 2, 3, anisotropy),
  };
}

/**
 * Warm golden-mustard soft fleece hoodie texture matching the reference character.
 */
function makeHoodieTextures(anisotropy: number) {
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#f7b240';
  ctx.fillRect(0, 0, 256, 256);

  const [bc, bctx] = createCanvas(256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const v = (Math.sin(x * 0.45) * Math.cos(y * 0.45) + (Math.random() - 0.5)) * 10;
      const r = Math.min(255, Math.max(0, 247 + v));
      const g = Math.min(255, Math.max(0, 178 + v * 0.9));
      const b = Math.min(255, Math.max(0, 64 + v * 0.6));
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(x, y, 2, 2);

      const bv = Math.min(255, Math.max(0, 128 + v * 2.4));
      bctx.fillStyle = `rgb(${bv | 0},${bv | 0},${bv | 0})`;
      bctx.fillRect(x, y, 2, 2);
    }
  }

  return {
    albedo: finalizeTexture(c, true, 3, 3, anisotropy),
    bump: finalizeTexture(bc, false, 3, 3, anisotropy),
  };
}

/**
 * Cream/off-white waffle-woven casual shorts texture matching the reference character.
 */
function makeShortsTextures(anisotropy: number) {
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#ede9df';
  ctx.fillRect(0, 0, 256, 256);

  const [bc, bctx] = createCanvas(256);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);

  const step = 12;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = 'rgba(210, 203, 190, 0.45)';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);

      bctx.fillStyle = '#555555';
      bctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      bctx.strokeStyle = '#d4d4d4';
      bctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  return {
    albedo: finalizeTexture(c, true, 3, 3, anisotropy),
    bump: finalizeTexture(bc, false, 3, 3, anisotropy),
  };
}

/**
 * Diamond-quilted puffy bump map for the bright sky-blue crossbody sling bag.
 */
function makeBagQuiltBump(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#e5e5e5';
  ctx.fillRect(0, 0, 256, 256);

  // Soft pillowy diamond grid
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 7;
  const step = 64;
  for (let i = -256; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }
  return finalizeTexture(c, false, 1.8, 1.3, anisotropy);
}

/**
 * Warm weathered cedar plank texture for the arched footbridge & lakeside dock.
 */
function makeWoodPlankTextures(anisotropy: number) {
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#9e6b43';
  ctx.fillRect(0, 0, 256, 256);

  const [bc, bctx] = createCanvas(256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 220; i++) {
    const y = Math.random() * 256;
    const h = 1 + Math.random() * 3.5;
    const dark = Math.random() > 0.45;
    ctx.fillStyle = dark ? 'rgba(92, 56, 32, 0.35)' : 'rgba(196, 146, 98, 0.28)';
    ctx.fillRect(0, y, 256, h);

    bctx.fillStyle = dark ? '#555555' : '#b2b2b2';
    bctx.fillRect(0, y, 256, h);
  }

  return {
    albedo: finalizeTexture(c, true, 1, 1, anisotropy),
    bump: finalizeTexture(bc, false, 1, 1, anisotropy),
  };
}

function makeRadialGradientTexture(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.55, innerColor.replace(/[\d.]+\)$/, '0.32)'));
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getProceduralTextures(maxAnisotropy = 8): ProceduralTextureSet {
  if (cachedTextures) return cachedTextures;
  const aniso = Math.min(maxAnisotropy, 8);
  const grass = makeGrassTextures(aniso);
  const path = makePathTextures(aniso);
  const bark = makeBarkTextures(aniso);
  const hoodie = makeHoodieTextures(aniso);
  const shorts = makeShortsTextures(aniso);
  const wood = makeWoodPlankTextures(aniso);

  cachedTextures = {
    grassAlbedo: grass.albedo,
    grassBump: grass.bump,
    pathAlbedo: path.albedo,
    pathBump: path.bump,
    barkAlbedo: bark.albedo,
    barkBump: bark.bump,
    hoodieAlbedo: hoodie.albedo,
    hoodieBump: hoodie.bump,
    shortsAlbedo: shorts.albedo,
    shortsBump: shorts.bump,
    bagQuiltBump: makeBagQuiltBump(aniso),
    woodPlankAlbedo: wood.albedo,
    woodPlankBump: wood.bump,
    contactShadow: makeRadialGradientTexture('rgba(20, 24, 16, 0.72)', 'rgba(20, 24, 16, 0)'),
    softGlow: makeRadialGradientTexture('rgba(255, 240, 190, 0.95)', 'rgba(255, 224, 140, 0)'),
  };
  return cachedTextures;
}
