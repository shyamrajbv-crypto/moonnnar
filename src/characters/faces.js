// 1024x1024 Semi-Realistic Canvas2D Facial Feature Decal Bank for Articulated 3D Humans.
// Transparent alpha overlay composited cleanly over natural skin-toned heads.

import * as THREE from 'three';

const DARK_HAIR = '#1E1714';
const EYE_WHITE = '#EDE8E0';
const IRIS_DARK = '#2B1F19';
const LIP_DARK = 'rgba(72, 38, 30, 0.72)';

function makeFaceCanvas(drawFn) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 1024);
  g.save();
  g.translate(512, 520);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  drawFn(g);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function drawEyes(g, { px = 0, py = 0, lid = 0.15, squint = false, wide = false, browAngle = 0 } = {}) {
  const ex = 112;
  for (const sd of [-1, 1]) {
    const x = sd * ex;
    if (squint) {
      g.strokeStyle = DARK_HAIR;
      g.lineWidth = 14;
      g.beginPath();
      g.arc(x, 12, 34, Math.PI + 0.35, -0.35);
      g.stroke();
    } else {
      const rx = wide ? 36 : 32;
      const ry = wide ? 26 : 21;
      // Subtle almond eye sclera + iris + pupil (semi-realistic proportions)
      g.fillStyle = EYE_WHITE;
      g.beginPath();
      g.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();

      const pupX = x + px * 11;
      const pupY = py * 8;
      g.fillStyle = IRIS_DARK;
      g.beginPath();
      g.arc(pupX, pupY, 15, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#120E0C';
      g.beginPath();
      g.arc(pupX, pupY, 8, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = 'rgba(255,255,255,0.65)';
      g.beginPath();
      g.arc(pupX - 4, pupY - 5, 3, 0, Math.PI * 2);
      g.fill();

      // Upper lash line / eyelid crease
      g.strokeStyle = DARK_HAIR;
      g.lineWidth = 10;
      g.beginPath();
      g.ellipse(x, -2 + lid * 10, rx + 3, ry * 0.9, 0, Math.PI + 0.15, -0.15);
      g.stroke();
    }

    // Natural eyebrows
    g.strokeStyle = DARK_HAIR;
    g.lineWidth = 14;
    g.beginPath();
    const by = -48;
    g.moveTo(x - 36, by - sd * browAngle * 16);
    g.quadraticCurveTo(x, by - 8, x + 36, by + sd * browAngle * 16);
    g.stroke();
  }
}

export function createFaceBank() {
  const moods = {
    neutral: makeFaceCanvas((g) => {
      drawEyes(g, { lid: 0.15 });
      g.strokeStyle = LIP_DARK;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(-30, 155);
      g.quadraticCurveTo(0, 162, 30, 155);
      g.stroke();
    }),

    focused: makeFaceCanvas((g) => {
      drawEyes(g, { px: 0.25, py: 0.08, lid: 0.22, browAngle: 0.35 });
      g.strokeStyle = LIP_DARK;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(-28, 160);
      g.lineTo(30, 156);
      g.stroke();
    }),

    proud: makeFaceCanvas((g) => {
      drawEyes(g, { px: 0.1, lid: 0.18, browAngle: -0.15 });
      g.strokeStyle = LIP_DARK;
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(-36, 152);
      g.quadraticCurveTo(0, 178, 38, 150);
      g.stroke();
    }),

    curious: makeFaceCanvas((g) => {
      drawEyes(g, { px: 0.35, py: -0.15, wide: true, browAngle: -0.3 });
      g.strokeStyle = LIP_DARK;
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(-24, 160);
      g.quadraticCurveTo(0, 165, 24, 158);
      g.stroke();
    }),

    laugh_open: makeFaceCanvas((g) => {
      drawEyes(g, { squint: true, browAngle: -0.2 });
      g.fillStyle = '#361B16';
      g.beginPath();
      g.moveTo(-48, 138);
      g.lineTo(48, 138);
      g.quadraticCurveTo(44, 196, 0, 196);
      g.quadraticCurveTo(-44, 196, -48, 138);
      g.fill();
      g.fillStyle = '#DDD6CA';
      g.fillRect(-38, 140, 76, 16);
    }),

    smirk: makeFaceCanvas((g) => {
      drawEyes(g, { px: -0.3, lid: 0.28 });
      g.strokeStyle = LIP_DARK;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(-34, 158);
      g.quadraticCurveTo(10, 174, 42, 146);
      g.stroke();
    }),

    shocked: makeFaceCanvas((g) => {
      drawEyes(g, { wide: true, browAngle: -0.45 });
      g.fillStyle = '#2B1612';
      g.beginPath();
      g.ellipse(0, 166, 26, 36, 0, 0, Math.PI * 2);
      g.fill();
    }),

    panic: makeFaceCanvas((g) => {
      drawEyes(g, { wide: true, py: -0.15, browAngle: -0.55 });
      g.fillStyle = '#2B1612';
      g.beginPath();
      g.ellipse(0, 168, 34, 44, 0, 0, Math.PI * 2);
      g.fill();
    }),

    somber: makeFaceCanvas((g) => {
      drawEyes(g, { py: 0.25, lid: 0.4, browAngle: -0.3 });
      g.strokeStyle = LIP_DARK;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(-30, 168);
      g.quadraticCurveTo(0, 152, 30, 168);
      g.stroke();
    }),

    blink: makeFaceCanvas((g) => {
      for (const sd of [-1, 1]) {
        g.strokeStyle = DARK_HAIR;
        g.lineWidth = 11;
        g.beginPath();
        g.moveTo(sd * 112 - 30, 4);
        g.lineTo(sd * 112 + 30, 4);
        g.stroke();
      }
      g.strokeStyle = LIP_DARK;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(-28, 158);
      g.quadraticCurveTo(0, 164, 28, 158);
      g.stroke();
    }),
  };

  return {
    moods,
    get(name) {
      return moods[name] || moods.neutral;
    },
  };
}
