// 1024x1024 Canvas2D facial expression decal bank for 3D StickRig heads.
// Cached once at load; deterministic blink + mood switching inside seek(t).

import * as THREE from 'three';

const INK = '#2A1612';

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

function drawEyes(g, { px = 0, py = 0, rx = 56, ry = 64, lid = 0, squint = false, wide = false, browAngle = 0, blush = true } = {}) {
  const ex = 132;
  if (blush) {
    for (const sd of [-1, 1]) {
      g.fillStyle = 'rgba(232, 118, 96, 0.24)';
      g.beginPath();
      g.ellipse(sd * 195, 118, 42, 24, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (const sd of [-1, 1]) {
    const x = sd * ex;
    if (squint) {
      // Happy / laughing curved crescent eyes
      g.strokeStyle = INK;
      g.lineWidth = 22;
      g.beginPath();
      g.arc(x, 18, 46, Math.PI + 0.3, -0.3);
      g.stroke();
    } else {
      const rxx = wide ? rx * 1.18 : rx;
      const ryy = wide ? ry * 1.18 : ry;
      // White sclera + dark cartoon ink rim (Segment Zero signature look)
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.ellipse(x, 6, rxx, ryy, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 14;
      g.stroke();

      // Expressive dark pupil + crisp specular catchlight
      const pRad = wide ? 22 : 26;
      const pupX = x + px * 22;
      const pupY = 6 + py * 18;
      g.fillStyle = INK;
      g.beginPath();
      g.arc(pupX, pupY, pRad, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.arc(pupX - 7, pupY - 8, 7, 0, Math.PI * 2);
      g.fill();

      if (lid > 0) {
        const lidY = 6 - ryy + ryy * 2 * lid;
        g.save();
        g.beginPath();
        g.ellipse(x, 6, rxx + 2, ryy + 2, 0, 0, Math.PI * 2);
        g.clip();
        g.fillStyle = '#F3EFE6';
        g.fillRect(x - rxx - 10, 6 - ryy - 10, rxx * 2 + 20, ryy * 2 * lid + 10);
        g.strokeStyle = INK;
        g.lineWidth = 14;
        g.beginPath();
        g.moveTo(x - rxx - 4, lidY);
        g.lineTo(x + rxx + 4, lidY);
        g.stroke();
        g.restore();
      }
    }
    if (browAngle !== 0) {
      g.strokeStyle = INK;
      g.lineWidth = 20;
      g.beginPath();
      const by = -94;
      g.moveTo(x - 48, by - sd * browAngle * 28);
      g.lineTo(x + 48, by + sd * browAngle * 28);
      g.stroke();
    }
  }
}

export function createFaceBank() {
  const moods = {
    neutral: makeFaceCanvas((g) => {
      drawEyes(g, { lid: 0.15 });
      g.strokeStyle = INK;
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(-36, 175);
      g.quadraticCurveTo(0, 186, 36, 175);
      g.stroke();
    }),

    focused: makeFaceCanvas((g) => {
      drawEyes(g, { px: 0.3, py: 0.1, lid: 0.25, browAngle: 0.35 });
      g.strokeStyle = INK;
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(-32, 182);
      g.lineTo(36, 176);
      g.stroke();
    }),

    proud: makeFaceCanvas((g) => {
      drawEyes(g, { px: 0.15, lid: 0.2, browAngle: -0.15 });
      g.strokeStyle = INK;
      g.lineWidth = 17;
      g.beginPath();
      g.moveTo(-48, 170);
      g.quadraticCurveTo(0, 214, 52, 165);
      g.stroke();
    }),

    curious: makeFaceCanvas((g) => {
      drawEyes(g, { px: 0.45, py: -0.2, wide: true, browAngle: -0.3 });
      g.strokeStyle = INK;
      g.lineWidth = 15;
      g.beginPath();
      g.arc(10, 182, 22, 0, Math.PI * 2);
      g.stroke();
    }),

    laugh_open: makeFaceCanvas((g) => {
      drawEyes(g, { squint: true, browAngle: -0.25 });
      g.fillStyle = INK;
      g.beginPath();
      g.moveTo(-82, 138);
      g.lineTo(82, 138);
      g.quadraticCurveTo(76, 258, 0, 258);
      g.quadraticCurveTo(-76, 258, -82, 138);
      g.fill();
      // Upper white teeth band
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.rect(-62, 142, 124, 28);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(-82, 138);
      g.lineTo(82, 138);
      g.stroke();
      g.fillStyle = '#D96459';
      g.beginPath();
      g.ellipse(0, 224, 42, 22, 0, 0, Math.PI * 2);
      g.fill();
    }),

    smirk: makeFaceCanvas((g) => {
      drawEyes(g, { px: -0.35, lid: 0.35 });
      g.strokeStyle = INK;
      g.lineWidth = 17;
      g.beginPath();
      g.moveTo(-45, 182);
      g.quadraticCurveTo(18, 208, 65, 158);
      g.stroke();
    }),

    shocked: makeFaceCanvas((g) => {
      drawEyes(g, { wide: true, browAngle: -0.45 });
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(0, 196, 44, 62, 0, 0, Math.PI * 2);
      g.fill();
    }),

    panic: makeFaceCanvas((g) => {
      drawEyes(g, { wide: true, py: -0.2, browAngle: -0.55 });
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(0, 198, 56, 72, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#E67367';
      g.beginPath();
      g.ellipse(0, 240, 32, 18, 0, 0, Math.PI * 2);
      g.fill();
    }),

    somber: makeFaceCanvas((g) => {
      drawEyes(g, { py: 0.35, lid: 0.45, browAngle: -0.35 });
      g.strokeStyle = INK;
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(-42, 195);
      g.quadraticCurveTo(0, 168, 42, 195);
      g.stroke();
    }),

    blink: makeFaceCanvas((g) => {
      for (const sd of [-1, 1]) {
        g.strokeStyle = INK;
        g.lineWidth = 18;
        g.beginPath();
        g.moveTo(sd * 128 - 42, 12);
        g.lineTo(sd * 128 + 42, 12);
        g.stroke();
      }
      g.strokeStyle = INK;
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(-36, 178);
      g.quadraticCurveTo(0, 188, 36, 178);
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
