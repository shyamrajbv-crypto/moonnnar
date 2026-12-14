import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface PbrTexPair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function toTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodTextures(baseHex = '#7a4f2d', grainHex = '#4a2c16', repeatX = 2, repeatY = 2): PbrTexPair {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rand = seededRand(101);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Plank seams
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(22,12,14,0.45)';
    ctx.fillRect(0, y, 256, 3);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, y, 256, 3);
  }

  // Wood grain streaks
  for (let i = 0; i < 140; i++) {
    const y = rand() * 256;
    const h = 1 + rand() * 2.5;
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = 0.14 + rand() * 0.22;
    ctx.fillRect(0, y, 256, h);
    bctx.fillStyle = rand() > 0.5 ? '#a0a0a0' : '#585858';
    bctx.globalAlpha = 0.25;
    bctx.fillRect(0, y, 256, h);
  }
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(b, repeatX, repeatY, false),
  };
}

export function createRustIronTextures(repeatX = 1, repeatY = 1): PbrTexPair {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rand = seededRand(202);

  ctx.fillStyle = '#4e443e';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 3 + rand() * 18;
    ctx.fillStyle = rand() > 0.4 ? '#7c3f23' : '#352f2c';
    ctx.globalAlpha = 0.18 + rand() * 0.28;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = rand() > 0.5 ? '#b4b4b4' : '#4a4a4a';
    bctx.globalAlpha = 0.25;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    bctx.fill();
  }
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(b, repeatX, repeatY, false),
  };
}

export function createStoneTextures(baseHex = '#6c6f68', repeatX = 2, repeatY = 2): PbrTexPair {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rand = seededRand(303);

  ctx.fillStyle = '#3b3c37';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let x = -32; x < 256; x += 64) {
      const shade = Math.floor((rand() - 0.5) * 28);
      ctx.fillStyle = baseHex;
      ctx.fillRect(x + offset + 3, r * rowH + 3, 58, rowH - 6);
      ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
      ctx.fillRect(x + offset + 3, r * rowH + 3, 58, rowH - 6);

      bctx.fillStyle = '#b0b0b0';
      bctx.fillRect(x + offset + 3, r * rowH + 3, 58, rowH - 6);
    }
  }

  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(b, repeatX, repeatY, false),
  };
}

export function createTeaTextures(repeatX = 4, repeatY = 4): PbrTexPair {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rand = seededRand(404);

  ctx.fillStyle = '#215c38';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, 256, 256);

  const colors = ['#2c7a47', '#358f52', '#1c4d2e', '#46a35e'];
  for (let i = 0; i < 360; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const rx = 5 + rand() * 10;
    const ry = 3 + rand() * 6;
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = rand() > 0.4 ? '#c4c4c4' : '#7a7a7a';
    bctx.beginPath();
    bctx.ellipse(x, y, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(b, repeatX, repeatY, false),
  };
}

export function createMudTrackTextures(repeatX = 4, repeatY = 4): PbrTexPair {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rand = seededRand(505);

  ctx.fillStyle = '#6e4f37';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 280; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 2 + rand() * 10;
    ctx.fillStyle = rand() > 0.5 ? '#583d29' : '#856247';
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = rand() > 0.5 ? '#a8a8a8' : '#555555';
    bctx.globalAlpha = 0.35;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(b, repeatX, repeatY, false),
  };
}

export function createCorrugatedTinTextures(baseHex = '#6c7a82', repeatX = 2, repeatY = 2): PbrTexPair {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);

  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 256) * Math.PI * 2 * 16);
    const shade = Math.round(wave * 24);
    ctx.fillStyle = baseHex;
    ctx.fillRect(x, 0, 1, 256);
    ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
    ctx.fillRect(x, 0, 1, 256);

    const bVal = Math.round(128 + wave * 90);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.fillRect(x, 0, 1, 256);
  }

  return {
    map: toTex(c, repeatX, repeatY, true),
    bumpMap: toTex(b, repeatX, repeatY, false),
  };
}

export function createGlowSpriteTexture(colorHex = '#ffcf7d'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, colorHex);
  g.addColorStop(0.6, colorHex + '55');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createAoStripTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(15,10,12,0.58)');
  g.addColorStop(1, 'rgba(15,10,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
