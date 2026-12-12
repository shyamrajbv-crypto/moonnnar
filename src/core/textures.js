// Async CC0 Poly Haven PBR Texture Bank + Historical Munnar Signage & Leaf-Sprig Alpha Cards.
// All assets are bundled locally under ./assets/pbr/ so Colab GPU rendering runs 100% offline.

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

export async function createTextureBank() {
  const loader = new THREE.TextureLoader();

  async function loadTex(url, repX = 1, repY = 1, srgb = false) {
    const tex = await loader.loadAsync(url);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 16;
    tex.needsUpdate = true;
    return tex;
  }

  async function loadPBR(name, repX = 1, repY = 1, hasMetal = false) {
    const base = `./assets/pbr/${name}`;
    const [map, normalMap, roughnessMap, metalnessMap] = await Promise.all([
      loadTex(`${base}/diff.jpg`, repX, repY, true),
      loadTex(`${base}/nor.jpg`, repX, repY, false),
      loadTex(`${base}/rough.jpg`, repX, repY, false),
      hasMetal ? loadTex(`${base}/metal.jpg`, repX, repY, false) : Promise.resolve(null),
    ]);
    return { map, normalMap, roughnessMap, metalnessMap };
  }

  const [
    dirt,
    stoneWall,
    mossyRock,
    wood,
    bark,
    rustyMetal,
    corrugatedIron,
    gravel,
    leafyGrass,
  ] = await Promise.all([
    loadPBR('red_dirt_mud_01', 24, 84),
    loadPBR('mossy_stone_wall', 3, 2),
    loadPBR('mossy_rock', 2, 2),
    loadPBR('weathered_brown_planks', 1, 1),
    loadPBR('bark_brown_02', 1, 3),
    loadPBR('rusty_metal_04', 2, 2, true),
    loadPBR('rusty_corrugated_iron', 4, 2),
    loadPBR('rocky_gravel', 3, 56),
    loadPBR('leafy_grass', 2, 2),
  ]);

  const bank = {
    pbr: {
      dirt,
      stoneWall,
      mossyRock,
      wood,
      bark,
      rustyMetal,
      corrugatedIron,
      gravel,
      leafyGrass,
    },
  };

  // Alpha-tested dark olive tea-leaf sprig texture built from Poly Haven leafy_grass diff + mask
  bank.teaLeafCard = await (async () => {
    const loadImg = (src) =>
      new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = src;
      });
    const [diffImg, maskImg] = await Promise.all([
      loadImg('./assets/pbr/leafy_grass/diff.jpg'),
      loadImg('./assets/pbr/leafy_grass/mask.jpg'),
    ]);
    const [c, g] = makeCanvas(512, 512);
    g.drawImage(diffImg, 0, 0, 512, 512);
    const id = g.getImageData(0, 0, 512, 512);
    const [mc, mg] = makeCanvas(512, 512);
    mg.drawImage(maskImg, 0, 0, 512, 512);
    const md = mg.getImageData(0, 0, 512, 512);
    for (let i = 0; i < id.data.length; i += 4) {
      // Desaturate and deepen toward realistic Munnar forest-olive tea leaves (#1e3318)
      id.data[i] = Math.round(id.data[i] * 0.42);
      id.data[i + 1] = Math.round(id.data[i + 1] * 0.56);
      id.data[i + 2] = Math.round(id.data[i + 2] * 0.36);
      id.data[i + 3] = md.data[i]; // luminance mask -> alpha
    }
    g.putImageData(id, 0, 0);
    return toTex(c, 1, 1, true);
  })();

  // Dark weathered aliases (backward compatibility with existing scene keys)
  bank.teaFoliage = leafyGrass.map;
  bank.hillGrass = dirt.map;
  bank.lateriteSoil = dirt.map;
  bank.ballast = gravel.map;
  bank.teakWood = wood.map;
  bank.graniteMasonry = stoneWall.map;
  bank.rivetedSteel = rustyMetal.map;
  bank.corrugatedRoof = corrugatedIron.map;

  // Weathered stencil K.D.H.P. CO. tea chest texture (dark aged plywood + faded black stencil)
  bank.teaChest = (() => {
    const [c, g] = makeCanvas(512, 512);
    const rnd = mulberry32(7731);
    g.fillStyle = '#7A6244';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 5) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(40,26,14,0.18)' : 'rgba(165,135,95,0.10)';
      g.fillRect(0, y, 512, 3);
    }
    for (let i = 0; i < 160; i++) {
      g.fillStyle = 'rgba(30,22,15,0.12)';
      g.fillRect(rnd() * 512, rnd() * 512, 12 + rnd() * 60, 4 + rnd() * 14);
    }
    // rusted iron edge battens
    g.strokeStyle = '#2B221E';
    g.lineWidth = 24;
    g.strokeRect(12, 12, 488, 488);
    g.fillStyle = '#5C544B';
    for (const [rx, ry] of [
      [18, 18], [494, 18], [18, 494], [494, 494],
      [256, 14], [256, 498], [14, 256], [498, 256],
    ]) {
      g.beginPath();
      g.arc(rx, ry, 5, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(24, 19, 15, 0.84)';
    g.textAlign = 'center';
    g.font = 'bold 52px monospace';
    g.fillText('K.D.H.P. CO.', 256, 175);
    g.font = 'bold 40px monospace';
    g.fillText('MUNNAR TEA', 256, 250);
    g.font = 'bold 32px monospace';
    g.fillText('TOP STATION', 256, 325);
    g.font = 'bold 26px monospace';
    g.fillText('EST. 1902', 256, 390);
    return toTex(c, 1, 1);
  })();

  // Weathered colonial enamel station signboards
  bank.signMunnar1902 = makeStationSign('MUNNAR STATION', 'ELEV. 1,524 M • K.V.R. 1902', '#1C2229', '#CFC6B2', '#A88C4A');
  bank.signTataTea = makeStationSign('TATA TEA OFFICE', 'KANNAN DEVAN HILLS • MUNNAR', '#1D3327', '#CFCBC0', '#96A69A');
  bank.signMattupetty = makeStationSign('MATTUPETTY', 'KUNDALA VALLEY RAILWAY', '#22211E', '#CFC6B2', '#9C834B');
  bank.signTopStation = makeStationSign('TOP STATION', '1,880 M • ROPEWAY TERMINUS', '#241E1B', '#CFC6B2', '#A88C4A');
  bank.signAluminium = makeStationSign('ALUMINIUM BRIDGE', 'MUNNAR • EST. EARLY 1900s', '#20282E', '#C8CDD0', '#A88C4A');

  // Aged 1902 Surveyor Parchment/Blueprint Map
  bank.surveyMap = (() => {
    const [c, g] = makeCanvas(1024, 1024);
    const rnd = mulberry32(1902);
    g.fillStyle = '#25384B';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = 'rgba(15, 22, 30, 0.08)';
      g.fillRect(rnd() * 1024, rnd() * 1024, 24 + rnd() * 80, 18 + rnd() * 60);
    }
    g.strokeStyle = 'rgba(185, 208, 228, 0.14)';
    g.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke();
    }
    g.strokeStyle = '#9EB4C8';
    g.lineWidth = 6;
    g.strokeRect(28, 28, 968, 968);
    g.strokeStyle = 'rgba(185, 208, 228, 0.22)';
    g.lineWidth = 3;
    for (let r = 80; r <= 440; r += 60) {
      g.beginPath();
      g.ellipse(512, 512, r * 1.1, r * 0.72, 0.35, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = '#C8A44E';
    g.lineWidth = 9;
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
      g.fillStyle = '#C8A44E';
      g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#D8E0E8';
      g.font = 'bold 34px monospace';
      g.fillText(lbl, x - 35, y - 28);
    }
    g.fillStyle = '#D2DCE4';
    g.font = 'bold 46px serif';
    g.fillText('KUNDALA VALLEY RAILWAY — 1902', 90, 108);
    return toTex(c, 1, 1);
  })();

  // Soft misty steam/fog puff sprite
  bank.steamPuff = (() => {
    const [c, g] = makeCanvas(256, 256);
    const rnd = mulberry32(440);
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 18; i++) {
      const ox = 128 + (rnd() - 0.5) * 64;
      const oy = 128 + (rnd() - 0.5) * 64;
      const rad = 42 + rnd() * 62;
      const grad = g.createRadialGradient(ox, oy, 4, ox, oy, rad);
      grad.addColorStop(0.0, 'rgba(218, 224, 228, 0.34)');
      grad.addColorStop(0.55, 'rgba(182, 192, 198, 0.16)');
      grad.addColorStop(1.0, 'rgba(160, 170, 176, 0.0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
    }
    return toTex(c, 1, 1);
  })();

  // Dark coal smoke puff sprite for 1908 steam locomotive
  bank.coalSmoke = (() => {
    const [c, g] = makeCanvas(256, 256);
    const rnd = mulberry32(552);
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 18; i++) {
      const ox = 128 + (rnd() - 0.5) * 68;
      const oy = 128 + (rnd() - 0.5) * 68;
      const rad = 44 + rnd() * 66;
      const grad = g.createRadialGradient(ox, oy, 6, ox, oy, rad);
      grad.addColorStop(0.0, 'rgba(42, 44, 48, 0.55)');
      grad.addColorStop(0.55, 'rgba(60, 64, 68, 0.25)');
      grad.addColorStop(1.0, 'rgba(72, 76, 80, 0.0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
    }
    return toTex(c, 1, 1);
  })();

  // Coal bunker texture
  bank.coal = (() => {
    const [c, g] = makeCanvas(256, 256);
    const rnd = mulberry32(9911);
    g.fillStyle = '#141619';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 360; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const v = 18 + Math.floor(rnd() * 38);
      g.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 6 + rnd() * 14, y + (rnd() - 0.5) * 12);
      g.lineTo(x + (rnd() - 0.3) * 14, y + 6 + rnd() * 14);
      g.closePath();
      g.fill();
    }
    return toTex(c, 2, 2);
  })();

  return bank;
}

function makeStationSign(title, subtitle, bg, fg, accent) {
  const [c, g] = makeCanvas(1024, 320);
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 320);
  g.strokeStyle = accent;
  g.lineWidth = 10;
  g.strokeRect(18, 18, 988, 284);
  g.strokeStyle = fg;
  g.lineWidth = 3;
  g.strokeRect(32, 32, 960, 256);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.font = 'bold 78px serif';
  g.fillText(title, 512, 152);
  g.fillStyle = accent;
  g.font = 'bold 36px monospace';
  g.fillText(subtitle, 512, 228);
  return toTex(c, 1, 1);
}
