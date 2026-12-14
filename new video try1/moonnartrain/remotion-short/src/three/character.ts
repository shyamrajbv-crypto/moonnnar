export type HeadShape = 'bean' | 'square' | 'egg';
export type BodyShape = 'barrel' | 'bell';
export type EyeMode = 'default' | 'happy' | 'shock' | 'laugh' | 'blink' | 'squint';
export type MouthMode = 'neutral' | 'smirk' | 'o' | 'grin' | 'worry';

export interface CharacterCard {
  id: string;
  headShape: HeadShape;
  bodyShape: BodyShape;
  headTiltDeg: number;
  coatColor: string;
  coatDark: string;
  accentColor: string;
  hat?: 'pith' | 'turban' | 'cap' | 'none';
  mustache?: boolean;
  facing?: 1 | -1;
}

export interface CharacterPose {
  lean: number; // radians, + leans screen-right
  bodyX: number; // px offset
  bodyY: number; // px dip (+)
  sq: number; // squash/stretch (1 = normal, <1 squash, >1 stretch)
  headRot: number; // radians
  headDX: number;
  headDY: number;
  armL: number; // angle offset
  armR: number; // angle offset (e.g. pointing/hammering)
  step: number; // -1..1 stride
  eye: EyeMode;
  mouth: MouthMode;
  sweat?: boolean;
}

const OUTLINE = '#160C0E';
const HEAD_FILL = '#FCF9F4';
const HEAD_SHADE = '#E2D3DB';

/**
 * Deterministic 2nd-order step response (rise 2-3f, ~7% overshoot, settled ~10f).
 */
export function secondOrderStep(framesSinceStep: number): number {
  if (framesSinceStep <= 0) return 0;
  if (framesSinceStep >= 14) return 1;
  const t = framesSinceStep / 10;
  const zeta = 0.64; // ~7% overshoot
  const wn = 4.6;
  const wd = wn * Math.sqrt(1 - zeta * zeta);
  const env = Math.exp(-zeta * wn * t);
  return 1 - env * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
}

export function drawCharacterToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  card: CharacterCard,
  pose: CharacterPose
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.save();

  // Anchor at feet center
  const cx = w * 0.5 + pose.bodyX;
  const footY = h * 0.92;
  ctx.translate(cx, footY);
  if (card.facing === -1) {
    ctx.scale(-1, 1);
  }

  // Head radius r = 80 in 512x1024 space (2x crisp)
  const r = 88;
  const legLen = r * 1.65;
  const bodyH = r * 1.45;
  const bodyW = r * 1.18;

  const hipY = -legLen + pose.bodyY;
  const sqX = 1 / Math.max(0.75, pose.sq);
  const sqY = pose.sq;

  // --- LEGS (long thin curved noodle strokes, S-curve) ---
  const kneeBend = Math.max(0, pose.bodyY * 0.55) + 12;
  const drawLeg = (side: -1 | 1, stride: number) => {
    const hx = side * bodyW * 0.22;
    const hy = hipY;
    const fx = side * bodyW * 0.26 + stride * 28;
    const fy = 0;
    const kx = (hx + fx) * 0.5 + side * (kneeBend + 8);
    const ky = (hy + fy) * 0.52;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Outer outline
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(kx, ky, fx, fy);
    ctx.stroke();

    // Foot mitten
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(fx + 6, fy - 4, 15, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  drawLeg(-1, -pose.step);
  drawLeg(1, pose.step);

  // --- BODY (lean + squash/stretch around hips) ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.lean);
  ctx.scale(sqX, sqY);

  // Back arm
  const drawArm = (side: -1 | 1, angle: number) => {
    const sx = side * bodyW * 0.44;
    const sy = -bodyH * 0.82;
    const len = r * 1.25;
    const ex = sx + side * 24 + Math.sin(angle) * len * 0.55;
    const ey = sy + len * 0.48 - Math.cos(angle) * 14;
    const hx = sx + Math.sin(angle) * len;
    const hy = sy + Math.cos(angle) * len * 0.72;

    ctx.lineCap = 'round';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.stroke();

    // Mitten hand
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(hx, hy, 12, 0, Math.PI * 2);
    ctx.fill();
  };

  drawArm(-1, pose.armL);

  // Torso path (barrel or bell coat)
  const buildBodyPath = () => {
    ctx.beginPath();
    if (card.bodyShape === 'bell') {
      ctx.moveTo(-bodyW * 0.38, -bodyH);
      ctx.quadraticCurveTo(0, -bodyH - 10, bodyW * 0.38, -bodyH);
      ctx.quadraticCurveTo(bodyW * 0.58, -bodyH * 0.45, bodyW * 0.62, 0);
      ctx.quadraticCurveTo(0, 12, -bodyW * 0.62, 0);
      ctx.quadraticCurveTo(-bodyW * 0.58, -bodyH * 0.45, -bodyW * 0.38, -bodyH);
    } else {
      ctx.moveTo(-bodyW * 0.42, -bodyH);
      ctx.quadraticCurveTo(0, -bodyH - 12, bodyW * 0.42, -bodyH);
      ctx.quadraticCurveTo(bodyW * 0.56, -bodyH * 0.5, bodyW * 0.42, 0);
      ctx.quadraticCurveTo(0, 10, -bodyW * 0.42, 0);
      ctx.quadraticCurveTo(-bodyW * 0.56, -bodyH * 0.5, -bodyW * 0.42, -bodyH);
    }
    ctx.closePath();
  };

  buildBodyPath();
  const grad = ctx.createLinearGradient(-bodyW * 0.6, 0, bodyW * 0.6, 0);
  grad.addColorStop(0, card.coatColor);
  grad.addColorStop(0.68, card.coatColor);
  grad.addColorStop(1, card.coatDark);
  ctx.fillStyle = grad;
  ctx.fill();

  // Accent sash / collar / buttons (solid line color, never semi-transparent)
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -bodyH + 10);
  ctx.lineTo(0, -10);
  ctx.stroke();

  ctx.fillStyle = card.accentColor;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, -bodyH * 0.72 + i * 24, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom-heavy outline on body
  buildBodyPath();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 17;
  ctx.stroke();

  // Front arm
  drawArm(1, pose.armR);

  // --- HEAD (attached straight under/on torso, no neck) ---
  ctx.save();
  ctx.translate(pose.headDX, -bodyH - r * 0.78 + pose.headDY);
  ctx.rotate((card.headTiltDeg * Math.PI) / 180 + pose.headRot);

  const buildHeadPath = () => {
    ctx.beginPath();
    if (card.headShape === 'bean') {
      ctx.moveTo(0, -r * 1.02);
      ctx.bezierCurveTo(r * 1.05, -r * 1.02, r * 1.08, r * 0.42, r * 0.62, r * 0.85);
      ctx.quadraticCurveTo(0, r * 1.05, -r * 0.62, r * 0.85);
      ctx.bezierCurveTo(-r * 1.08, r * 0.42, -r * 1.05, -r * 1.02, 0, -r * 1.02);
    } else if (card.headShape === 'square') {
      const rw = r * 0.94;
      const rh = r * 0.96;
      ctx.moveTo(-rw * 0.55, -rh);
      ctx.quadraticCurveTo(0, -rh * 1.06, rw * 0.55, -rh);
      ctx.quadraticCurveTo(rw, -rh, rw, -rh * 0.35);
      ctx.quadraticCurveTo(rw * 1.02, rh * 0.65, rw * 0.62, rh * 0.92);
      ctx.quadraticCurveTo(0, rh * 1.02, -rw * 0.62, rh * 0.92);
      ctx.quadraticCurveTo(-rw * 1.02, rh * 0.65, -rw, -rh * 0.35);
      ctx.quadraticCurveTo(-rw, -rh, -rw * 0.55, -rh);
    } else {
      // egg
      ctx.moveTo(0, -r * 1.08);
      ctx.bezierCurveTo(r * 0.92, -r * 1.02, r * 1.0, r * 0.55, r * 0.55, r * 0.9);
      ctx.quadraticCurveTo(0, r * 1.06, -r * 0.55, r * 0.9);
      ctx.bezierCurveTo(-r * 1.0, r * 0.55, -r * 0.92, -r * 1.02, 0, -r * 1.08);
    }
    ctx.closePath();
  };

  // Fill off-white #FCF9F4 + clipped lilac-grey side shadow #E2D3DB
  buildHeadPath();
  ctx.fillStyle = HEAD_FILL;
  ctx.fill();

  ctx.save();
  buildHeadPath();
  ctx.clip();
  ctx.fillStyle = HEAD_SHADE;
  ctx.beginPath();
  ctx.ellipse(r * 0.86, r * 0.14, r * 0.45, r * 1.1, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(r * 0.15, r * 0.98, r * 0.95, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bottom-heavy head outline: thin pass + shifted bottom pass
  buildHeadPath();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 15;
  ctx.stroke();

  ctx.save();
  ctx.translate(0, 3);
  buildHeadPath();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 15;
  ctx.stroke();
  ctx.restore();

  // --- FACE KIT ---
  const eyeY = -r * 0.22;
  const eyeX = r * 0.31;

  const drawEye = (side: -1 | 1) => {
    const ex = side * eyeX;
    ctx.save();
    ctx.translate(ex, eyeY);

    // Tapered brow stroke
    const browTilt = pose.eye === 'shock' ? -0.18 * side : pose.eye === 'squint' ? 0.22 * side : 0.05 * side;
    ctx.save();
    ctx.translate(0, pose.eye === 'shock' ? -22 : -14);
    ctx.rotate(browTilt);
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.quadraticCurveTo(0, -11, 22, 0);
    ctx.quadraticCurveTo(0, -3, -22, 0);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = OUTLINE;
    ctx.strokeStyle = OUTLINE;
    ctx.lineCap = 'round';
    if (pose.eye === 'default') {
      // Flat-topped half-oval hanging under brow
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(14, -6);
      ctx.ellipse(0, -6, 13, 14, 0, 0, Math.PI);
      ctx.fill();
    } else if (pose.eye === 'happy') {
      ctx.beginPath();
      ctx.ellipse(0, 2, 12, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = HEAD_FILL;
      ctx.beginPath();
      ctx.arc(-4, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pose.eye === 'shock') {
      ctx.fillStyle = HEAD_FILL;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(0, 2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pose.eye === 'laugh') {
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 8, 14, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      // blink / squint
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawEye(-1);
  drawEye(1);

  // Mouth (~0.25r below center)
  const my = r * 0.28;
  ctx.save();
  ctx.translate(0, my);
  ctx.fillStyle = OUTLINE;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  if (pose.mouth === 'neutral') {
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.quadraticCurveTo(0, -3, 16, 0);
    ctx.quadraticCurveTo(0, 12, -16, 0);
    ctx.fill();
  } else if (pose.mouth === 'smirk') {
    ctx.translate(10, -2);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(0, -2, 14, 0);
    ctx.quadraticCurveTo(0, 10, -14, 0);
    ctx.fill();
  } else if (pose.mouth === 'o') {
    ctx.beginPath();
    ctx.ellipse(0, 4, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose.mouth === 'grin') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-24, -2);
    ctx.quadraticCurveTo(0, 2, 24, -2);
    ctx.quadraticCurveTo(0, 26, -24, -2);
    ctx.fill();
    ctx.stroke();
  } else {
    // worry squiggle
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.quadraticCurveTo(-8, -4, 0, 4);
    ctx.quadraticCurveTo(8, 12, 16, 4);
    ctx.stroke();
  }
  ctx.restore();

  // Mustache accent
  if (card.mustache) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.14);
    ctx.quadraticCurveTo(-22, r * 0.08, -32, r * 0.24);
    ctx.quadraticCurveTo(-14, r * 0.28, 0, r * 0.2);
    ctx.quadraticCurveTo(14, r * 0.28, 32, r * 0.24);
    ctx.quadraticCurveTo(22, r * 0.08, 0, r * 0.14);
    ctx.fill();
  }

  // Hat / Hero marker
  if (card.hat === 'pith') {
    ctx.fillStyle = '#e5d4a6';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.85, r * 1.05, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -r * 0.88, r * 0.62, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  } else if (card.hat === 'turban') {
    ctx.fillStyle = card.accentColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.82, r * 0.85, r * 0.34, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (card.hat === 'cap') {
    ctx.fillStyle = '#2d3b45';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, -r * 0.78, r * 0.68, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r * 0.35, -r * 0.76, r * 0.55, r * 0.12, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Comic sweat drop
  if (pose.sweat) {
    ctx.fillStyle = '#7ad4ff';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(r * 0.88, -r * 0.55);
    ctx.quadraticCurveTo(r * 1.05, -r * 0.25, r * 0.88, -r * 0.18);
    ctx.quadraticCurveTo(r * 0.71, -r * 0.25, r * 0.88, -r * 0.55);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore(); // head
  ctx.restore(); // body
  ctx.restore(); // root
}
