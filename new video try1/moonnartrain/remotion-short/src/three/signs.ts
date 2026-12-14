import * as THREE from 'three';

export interface SignStyle {
  bg?: string;
  border?: string;
  fg?: string;
  sub?: string;
  w?: number;
  h?: number;
}

export function createSignTexture(
  title: string,
  subtitle = '',
  style: SignStyle = {}
): THREE.CanvasTexture {
  const w = style.w ?? 512;
  const h = style.h ?? 220;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = style.bg ?? '#f4ead2';
  const border = style.border ?? '#241814';
  const fg = style.fg ?? '#1c120e';

  // Painted board background with subtle wood/enamel grain
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Rivets in corners
  ctx.fillStyle = border;
  for (const [rx, ry] of [
    [32, 32],
    [w - 32, 32],
    [32, h - 32],
    [w - 32, h - 32],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (subtitle) {
    ctx.font = '900 48px "Arial Black", "Helvetica Neue", sans-serif';
    ctx.fillText(title, w / 2, h * 0.42, w - 64);
    ctx.font = '700 28px "Helvetica Neue", Arial, sans-serif';
    ctx.fillStyle = style.sub ?? '#6b2f1c';
    ctx.fillText(subtitle, w / 2, h * 0.72, w - 64);
  } else {
    ctx.font = '900 54px "Arial Black", "Helvetica Neue", sans-serif';
    ctx.fillText(title, w / 2, h * 0.52, w - 64);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
