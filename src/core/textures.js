// Procedural HD Canvas2D PBR & painted textures for Munnar 1902–Present.
// Every texture is generated deterministically from seeded PRNG at startup and cached.

import * as THREE from 'three';
import { mulberry32 } from './math.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(c, repX = 1, repY = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  t.needsUpdate = true;
  return t;
}

export function createTextureBank() {
  const bank = {};

  // 1. Lush painted Munnar tea-leaf canopy texture (bright value so vertexColors tint cleanly)
  bank.teaFoliage = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(1902);
    g.fillStyle = '#B8DE9E';
    g.fillRect(0, 0, 512, 512);
    const cols = ['#A8D48E', '#C4E8A6', '#D5F2B8', '#99C77E', '#E3F7C8', '#B4DE98'];
    for (let i = 0; i < 950; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const rx = 10 + rnd() * 20;
      const ry = 5 + rnd() * 9;
      const ang = rnd() * Math.PI * 2;
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(40, 75, 28, 0.35)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-rx * 0.75, 0);
      g.lineTo(rx * 0.75, 0);
      g.stroke();
      g.restore();
    }
    return toTex(c, 3, 3);
  })();

  // 1b. Bright neutral painted terrain grain (1024x1024 HD)
  bank.hillGrass = (() => {
    const [c, g] = makeCanvas(1024, 1024);
    const rnd = mulberry32(1903);
    g.fillStyle = '#ECE8DF';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 9000; i++) {
      const v = 182 + Math.floor(rnd() * 72);
      const warm = rnd() > 0.5 ? 7 : -5;
      g.fillStyle = `rgb(${Math.min(255, v + warm)},${v},${Math.max(0, v - 12)})`;
      g.beginPath();
      g.ellipse(rnd() * 1024, rnd() * 1024, 3 + rnd() * 11, 2 + rnd() * 6.5, rnd() * 3.14, 0, Math.PI * 2);
      g.fill();
    }
    return toTex(c, 28, 96);
  })();

  // 1c. Procedural 1024x1024 PBR bump map for terrain soil, pebbles & grass tufts (linear, non-sRGB)
  bank.soilBump = (() => {
    const [c, g] = makeCanvas(1024, 1024);
    const rnd = mulberry32(1904);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 11000; i++) {
      const v = 55 + Math.floor(rnd() * 175);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.ellipse(rnd() * 1024, rnd() * 1024, 2 + rnd() * 9, 1.5 + rnd() * 7, rnd() * 3.14, 0, Math.PI * 2);
      g.fill();
    }
    return toTex(c, 28, 96, false);
  })();

  // 1d. Wood grain 1024x1024 bump map (linear)
  bank.woodBump = (() => {
    const [c, g] = makeCanvas(1024, 1024);
    const rnd = mulberry32(3142);
    g.fillStyle = '#888888';
    g.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 3) {
      const v = 100 + Math.floor(rnd() * 68);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, y, 1024, 3);
    }
    g.strokeStyle = '#343434';
    g.lineWidth = 6;
    for (let y = 256; y < 1024; y += 256) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(1024, y);
      g.stroke();
    }
    return toTex(c, 1, 1, false);
  })();

  // 1e. Granite ashlar stone 1024x1024 bump map (linear)
  bank.stoneBump = (() => {
    const [c, g] = makeCanvas(1024, 1024);
    const rnd = mulberry32(8802);
    g.fillStyle = '#323232';
    g.fillRect(0, 0, 1024, 1024);
    const rows = 8;
    const rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -((r % 2) * 128);
      while (x < 1024) {
        const bw = 192 + Math.floor(rnd() * 128);
        const shade = 142 + Math.floor(rnd() * 72);
        g.fillStyle = `rgb(${shade},${shade},${shade})`;
        g.fillRect(x + 8, r * rh + 8, bw - 16, rh - 16);
        for (let k = 0; k < 40; k++) {
          const pv = 110 + Math.floor(rnd() * 96);
          g.fillStyle = `rgb(${pv},${pv},${pv})`;
          g.fillRect(x + 16 + rnd() * (bw - 32), r * rh + 16 + rnd() * (rh - 32), 6 + rnd() * 18, 4 + rnd() * 12);
        }
        x += bw;
      }
    }
    return toTex(c, 3, 2, false);
  })();

  // 1f. Riveted metal 1024x1024 bump map (linear)
  bank.metalBump = (() => {
    const [c, g] = makeCanvas(1024, 1024);
    const rnd = mulberry32(1925);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 750; i++) {
      const v = 114 + Math.floor(rnd() * 32);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rnd() * 1024, rnd() * 1024, 18 + rnd() * 54, 3);
    }
    for (const p of [0, 512]) {
      g.strokeStyle = '#343434';
      g.lineWidth = 8;
      g.strokeRect(p + 4, 4, 504, 1016);
      for (let y = 32; y < 1024; y += 56) {
        for (const rx of [p + 28, p + 484]) {
          g.fillStyle = '#ebebeb';
          g.beginPath();
          g.arc(rx, y, 10, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    return toTex(c, 2, 2, false);
  })();

  // 1g. Faceted coal chunks texture for steam locomotive bunker
  bank.coal = (() => {
    const [c, g] = makeCanvas(256, 256);
    const rnd = mulberry32(9911);
    g.fillStyle = '#1E2024';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const v = 24 + Math.floor(rnd() * 52);
      g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 6 + rnd() * 14, y + (rnd() - 0.5) * 12);
      g.lineTo(x + (rnd() - 0.3) * 14, y + 6 + rnd() * 14);
      g.closePath();
      g.fill();
    }
    return toTex(c, 2, 2);
  })();

  // 2. Laterite soil & mud cart track with gravel pebbles & wheel ruts
  bank.lateriteSoil = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(2044);
    g.fillStyle = '#8b462d';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3200; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const r = 1.2 + rnd() * 5.2;
      const tones = ['#733621', '#9c5236', '#a85f40', '#632c19', '#b5714e', '#4d281c'];
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.beginPath();
      g.ellipse(x, y, r, r * (0.6 + rnd() * 0.5), rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // subtle rut streaks along Z (V axis)
    for (let x = 32; x < 512; x += 48) {
      g.strokeStyle = 'rgba(55, 22, 12, 0.25)';
      g.lineWidth = 5 + rnd() * 6;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= 512; y += 32) {
        g.lineTo(x + Math.sin(y * 0.04 + x) * 4, y);
      }
      g.stroke();
    }
    return toTex(c, 12, 64);
  })();

  // 3. Railway granite ballast stone bed
  bank.ballast = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(1908);
    g.fillStyle = '#6f6b66';
    g.fillRect(0, 0, 512, 512);
    const stones = ['#8c8781', '#5a5652', '#a19c94', '#7b7670', '#484440', '#b5b0a6'];
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const r = 3 + rnd() * 8;
      g.fillStyle = stones[Math.floor(rnd() * stones.length)];
      g.beginPath();
      g.ellipse(x, y, r, r * 0.72, rnd() * 3.14, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(20, 18, 16, 0.35)';
      g.lineWidth = 1.2;
      g.stroke();
    }
    return toTex(c, 3, 60);
  })();

  // 4. Creosoted teak sleeper wood texture with dark painted grain & bolt plates
  bank.teakWood = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(3141);
    g.fillStyle = '#5e3d26';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 4) {
      const v = 0.78 + rnd() * 0.35;
      g.fillStyle = `rgb(${Math.round(92 * v)}, ${Math.round(60 * v)}, ${Math.round(38 * v)})`;
      g.fillRect(0, y, 512, 4);
    }
    g.strokeStyle = 'rgba(24, 14, 10, 0.45)';
    g.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const y = rnd() * 512;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) {
        g.lineTo(x, y + Math.sin(x * 0.03 + i) * 5);
      }
      g.stroke();
    }
    // plank joint seams
    g.strokeStyle = '#1f130d';
    g.lineWidth = 4;
    for (let y = 128; y < 512; y += 128) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    return toTex(c, 1, 1);
  })();

  // 5. Dressed Western Ghats granite ashlar masonry (stations, piers, Top Station ruins)
  bank.graniteMasonry = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(8801);
    g.fillStyle = '#59534b';
    g.fillRect(0, 0, 512, 512);
    const rows = 8;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 64;
      let x = -offset;
      while (x < 512) {
        const bw = 96 + Math.floor(rnd() * 64);
        const shade = 112 + Math.floor(rnd() * 44);
        g.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade - 5})`;
        g.fillRect(x + 3, r * rh + 3, bw - 6, rh - 6);
        // subtle moss flecks on stone
        for (let m = 0; m < 10; m++) {
          g.fillStyle = rnd() > 0.35 ? 'rgba(65, 88, 48, 0.25)' : 'rgba(40, 35, 30, 0.2)';
          g.beginPath();
          g.arc(x + 8 + rnd() * (bw - 16), r * rh + 6 + rnd() * (rh - 12), 2 + rnd() * 5, 0, Math.PI * 2);
          g.fill();
        }
        // deep mortar seam
        g.strokeStyle = '#241e1a';
        g.lineWidth = 4;
        g.strokeRect(x + 2, r * rh + 2, bw - 4, rh - 4);
        x += bw;
      }
    }
    return toTex(c, 3, 2);
  })();

  // 6. Riveted wrought iron / locomotive boiler steel (bright neutral base so tinted PBR colors stay rich)
  bank.rivetedSteel = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(1924);
    g.fillStyle = '#B8C0C8';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 650; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(30,36,42,0.10)';
      g.fillRect(x, y, 8 + rnd() * 26, 2);
    }
    // plate seams & rivets
    for (const p of [0, 256]) {
      g.strokeStyle = 'rgba(26, 30, 36, 0.55)';
      g.lineWidth = 4;
      g.strokeRect(p + 2, 2, 252, 508);
      for (let y = 16; y < 512; y += 28) {
        for (const rx of [p + 14, p + 242]) {
          g.fillStyle = '#DCE2E8';
          g.beginPath();
          g.arc(rx, y, 4.5, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = 'rgba(26, 30, 36, 0.65)';
          g.lineWidth = 1.5;
          g.stroke();
        }
      }
    }
    return toTex(c, 2, 2);
  })();

  // 7. Corrugated colonial tin roof (supports red colonial or green Tata Tea tint)
  bank.corrugatedRoof = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(4411);
    for (let x = 0; x < 512; x += 16) {
      g.fillStyle = '#b9b4ab';
      g.fillRect(x, 0, 8, 512);
      g.fillStyle = '#8b867e';
      g.fillRect(x + 8, 0, 8, 512);
      g.strokeStyle = 'rgba(25, 20, 18, 0.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + 8, 0);
      g.lineTo(x + 8, 512);
      g.stroke();
    }
    // weathering streaks
    for (let i = 0; i < 80; i++) {
      g.fillStyle = 'rgba(70, 42, 24, 0.14)';
      g.fillRect(rnd() * 512, rnd() * 512, 4 + rnd() * 10, 20 + rnd() * 90);
    }
    return toTex(c, 4, 2);
  })();

  // 8. K.D.H.P. CO. Munnar stenciled tea chest texture
  bank.teaChest = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(7731);
    g.fillStyle = '#cca772';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(130,85,40,0.12)' : 'rgba(245,220,175,0.12)';
      g.fillRect(0, y, 512, 3);
    }
    // metal edge battens
    g.strokeStyle = '#332820';
    g.lineWidth = 22;
    g.strokeRect(11, 11, 490, 490);
    // corner rivets
    g.fillStyle = '#8f887d';
    for (const [rx, ry] of [
      [18, 18], [494, 18], [18, 494], [494, 494],
      [256, 14], [256, 498], [14, 256], [498, 256],
    ]) {
      g.beginPath();
      g.arc(rx, ry, 5, 0, Math.PI * 2);
      g.fill();
    }
    // stenciled lettering
    g.fillStyle = '#1f1814';
    g.textAlign = 'center';
    g.font = 'bold 54px monospace';
    g.fillText('K.D.H.P. CO.', 256, 175);
    g.font = 'bold 42px monospace';
    g.fillText('MUNNAR TEA', 256, 250);
    g.font = 'bold 34px monospace';
    g.fillText('TOP STATION', 256, 325);
    g.font = 'bold 28px monospace';
    g.fillText('EST. 1902', 256, 390);
    return toTex(c, 1, 1);
  })();

  // 9. Colonial railway station signboards & blueprint texture
  bank.signMunnar1902 = makeStationSign('MUNNAR STATION', 'ELEV. 1,524 M • K.V.R. 1902', '#1a2736', '#f4ebd0', '#ffd60a');
  bank.signTataTea = makeStationSign('TATA TEA OFFICE', 'KANNAN DEVAN HILLS • MUNNAR', '#1c4d35', '#f5f2e8', '#d9e8dc');
  bank.signMattupetty = makeStationSign('MATTUPETTY', 'KUNDALA VALLEY RAILWAY', '#262422', '#f4ebd0', '#d6b468');
  bank.signTopStation = makeStationSign('TOP STATION', '1,880 M • ROPEWAY TERMINUS', '#2b211c', '#f4ebd0', '#ffd60a');
  bank.signAluminium = makeStationSign('ALUMINIUM BRIDGE', 'MUNNAR • EST. EARLY 1900s', '#25313a', '#eef2f5', '#ffd60a');

  // 10. 1902 Surveyor Blueprint Map (35 km Kundala Valley Railway route)
  bank.surveyMap = (() => {
    const [c, g] = makeCanvas(1024, 1024);
    g.fillStyle = '#183c63';
    g.fillRect(0, 0, 1024, 1024);
    // blueprint grid
    g.strokeStyle = 'rgba(175, 215, 255, 0.16)';
    g.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke();
    }
    g.strokeStyle = '#cfe7ff';
    g.lineWidth = 6;
    g.strokeRect(28, 28, 968, 968);
    // contour elevation rings
    g.strokeStyle = 'rgba(195, 230, 255, 0.25)';
    g.lineWidth = 3;
    for (let r = 80; r <= 440; r += 60) {
      g.beginPath();
      g.ellipse(512, 512, r * 1.1, r * 0.72, 0.35, 0, Math.PI * 2);
      g.stroke();
    }
    // 35 km Kundala Valley rail route line in Highland Gold
    g.strokeStyle = '#ffd60a';
    g.lineWidth = 10;
    g.setLineDash([22, 12]);
    g.beginPath();
    g.moveTo(140, 820);
    g.bezierCurveTo(320, 740, 420, 560, 530, 480);
    g.bezierCurveTo(660, 390, 720, 290, 870, 200);
    g.stroke();
    g.setLineDash([]);
    for (const [x, y, lbl] of [
      [140, 820, 'MUNNAR (0 KM)'],
      [530, 480, 'MATTUPETTY'],
      [870, 200, 'TOP STATION (35 KM)'],
    ]) {
      g.fillStyle = '#ffd60a';
      g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.font = 'bold 34px monospace';
      g.fillText(lbl, x - 35, y - 28);
    }
    g.fillStyle = '#e8f4ff';
    g.font = 'bold 48px serif';
    g.fillText('KUNDALA VALLEY RAILWAY — 1902', 90, 108);
    return toTex(c, 1, 1);
  })();

  // 11. Soft misty steam/cloud puff sprite
  bank.steamPuff = (() => {
    const [c, g] = makeCanvas(256, 256);
    const grad = g.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0.0, 'rgba(255, 252, 246, 0.92)');
    grad.addColorStop(0.45, 'rgba(236, 240, 246, 0.65)');
    grad.addColorStop(0.78, 'rgba(210, 220, 232, 0.22)');
    grad.addColorStop(1.0, 'rgba(210, 220, 232, 0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    return toTex(c, 1, 1);
  })();

  return bank;
}

function makeStationSign(title, subtitle, bg, fg, accent) {
  const [c, g] = makeCanvas(1024, 320);
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 320);
  g.strokeStyle = accent;
  g.lineWidth = 14;
  g.strokeRect(18, 18, 988, 284);
  g.strokeStyle = fg;
  g.lineWidth = 4;
  g.strokeRect(32, 32, 960, 256);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.font = 'bold 82px serif';
  g.fillText(title, 512, 152);
  g.fillStyle = accent;
  g.font = 'bold 38px monospace';
  g.fillText(subtitle, 512, 228);
  return toTex(c, 1, 1);
}
