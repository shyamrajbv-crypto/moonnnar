// Historical Kerala & Colonial British Munnar character presets (1902–Present)
// and bespoke 3D wardrobe/prop attachments (pith helmets, woven bamboo tea baskets,
// brass surveyor theodolite, railway lanterns, mundu wraps, and reaction bubbles).

import * as THREE from 'three';

export const CAST_PRESETS = {
  ENG_COLONIAL: {
    id: 'ENG_COLONIAL',
    label: 'British Railway Surveyor (1902)',
    headCol: '#F8F5EE',
    jacket: '#C8B084',
    jacket2: '#9E8558',
    armCol: '#C8B084',
    legCol: '#4B3E2E',
    shoeCol: '#2B1F17',
    bodyW: 0.86,
    limbK: 0.62,
    inkPx: 4.2,
    hat: 'pith',
    hatCol: '#EDE6D4',
    details: ['collar', 'buttons', 'belt'],
    beltCol: '#4B3220',
    mustache: true,
    prop: 'blueprint',
    mood: 'focused',
  },

  BULLOCK_DRIVER: {
    id: 'BULLOCK_DRIVER',
    label: 'Kundala Bullock Handler (1902)',
    headCol: '#F8F5EE',
    jacket: '#7A5438',
    jacket2: '#5D3D26',
    armCol: '#4A3122',
    legCol: '#EBE5D8', // white cotton mundu
    shoeCol: '#2A1D16',
    bodyW: 0.84,
    limbK: 0.6,
    inkPx: 4.2,
    hat: 'turban',
    hatCol: '#F2EDE0',
    details: ['sash'],
    sashCol: '#B8442E',
    prop: 'goad',
    mood: 'focused',
  },

  TEA_PLUCKER: {
    id: 'TEA_PLUCKER',
    label: 'Munnar Tea Estate Plucker',
    headCol: '#F8F5EE',
    jacket: '#B84A39',
    jacket2: '#8C3326',
    armCol: '#4A3122',
    legCol: '#38586E',
    shoeCol: '#2A1D16',
    bodyW: 0.82,
    limbK: 0.58,
    inkPx: 4.2,
    hat: 'headscarf',
    hatCol: '#E6D6B8',
    details: ['sash'],
    sashCol: '#E3B94B',
    prop: 'koodai_basket',
    mood: 'curious',
  },

  VILLAGER_LAUGH_A: {
    id: 'VILLAGER_LAUGH_A',
    label: 'Skeptical Bystander A (1902)',
    headCol: '#F8F5EE',
    jacket: '#E8DFC8',
    jacket2: '#C7BC9F',
    armCol: '#4A3122',
    legCol: '#2E4F5E',
    shoeCol: '#2A1D16',
    bodyW: 0.88,
    limbK: 0.62,
    inkPx: 4.4,
    hat: 'turban',
    hatCol: '#D48D3B',
    details: ['buttons'],
    mood: 'laugh_open',
  },

  VILLAGER_LAUGH_B: {
    id: 'VILLAGER_LAUGH_B',
    label: 'Skeptical Bystander B (1902)',
    headCol: '#F8F5EE',
    jacket: '#5D7A52',
    jacket2: '#435C3A',
    armCol: '#4A3122',
    legCol: '#EFE8D6',
    shoeCol: '#2A1D16',
    bodyW: 0.84,
    limbK: 0.6,
    inkPx: 4.4,
    hat: null,
    details: ['sash'],
    sashCol: '#C94A38',
    mood: 'smirk',
  },

  LOCO_ENGINEER: {
    id: 'LOCO_ENGINEER',
    label: '1908 Steam Locomotive Driver',
    headCol: '#F8F5EE',
    jacket: '#2B3A4E',
    jacket2: '#1E2836',
    armCol: '#2B3A4E',
    legCol: '#202630',
    shoeCol: '#1A1818',
    bodyW: 0.88,
    limbK: 0.62,
    inkPx: 4.2,
    hat: 'railcap',
    hatCol: '#242D3B',
    details: ['collar', 'buttons', 'belt'],
    beltCol: '#2B2118',
    mustache: true,
    mood: 'proud',
  },

  MODERN_VISITOR: {
    id: 'MODERN_VISITOR',
    label: 'Present-Day Explorer',
    headCol: '#F8F5EE',
    jacket: '#D97B29',
    jacket2: '#AE5D18',
    armCol: '#D97B29',
    legCol: '#2C3B4D',
    shoeCol: '#222428',
    bodyW: 0.82,
    limbK: 0.6,
    inkPx: 4.2,
    hat: 'cap',
    hatCol: '#244A38',
    details: ['hoodie'],
    mood: 'curious',
  },
};

export function attachHistoricalHeadwear(headGroup, r, preset, toonMat) {
  if (preset.mustache) {
    const musMat = toonMat('#36241B');
    for (const sd of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 10, 8), musMat);
      m.scale.set(1.8, 0.55, 0.6);
      m.position.set(sd * r * 0.22, -r * 0.22, r * 0.94);
      m.rotation.z = -sd * 0.24;
      headGroup.add(m);
    }
  }

  if (preset.hat === 'pith') {
    const hm = toonMat(preset.hatCol || '#EDE6D4');
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hm);
    dome.scale.y = 0.88;
    dome.position.y = r * 0.22;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.48, r * 1.56, 0.018, 28), hm);
    brim.scale.z = 1.18;
    brim.position.set(0, r * 0.22, 0.02);
    brim.rotation.x = 0.06;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.14, r * 0.12, 24, 1, true), toonMat('#7A5C38'));
    band.position.y = r * 0.32;
    headGroup.add(dome, brim, band);
  } else if (preset.hat === 'turban') {
    const tm = toonMat(preset.hatCol || '#F2EDE0');
    const wrap1 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, r * 0.24, 10, 24), tm);
    wrap1.rotation.x = Math.PI / 2 - 0.14;
    wrap1.position.y = r * 0.55;
    const wrap2 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.84, r * 0.22, 10, 22), tm);
    wrap2.rotation.x = Math.PI / 2 + 0.18;
    wrap2.position.y = r * 0.72;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), tm);
    crown.position.y = r * 0.42;
    headGroup.add(wrap1, wrap2, crown);
  } else if (preset.hat === 'headscarf') {
    const sm = toonMat(preset.hatCol || '#E6D6B8');
    const hood = new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), sm);
    hood.rotation.x = -0.25;
    hood.position.set(0, r * 0.14, -r * 0.08);
    headGroup.add(hood);
  } else if (preset.hat === 'railcap') {
    const cm = toonMat(preset.hatCol || '#242D3B');
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.04, r * 0.44, 22), cm);
    crown.position.y = r * 0.62;
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), toonMat('#16181D'));
    vis.position.set(0, r * 0.42, r * 0.58);
    vis.rotation.x = 0.15;
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.14, r * 0.14, 0.02, 12), toonMat('#FFD60A'));
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, r * 0.68, r * 1.03);
    headGroup.add(crown, vis, badge);
  } else if (preset.hat === 'cap') {
    const cm = toonMat(preset.hatCol || '#244A38');
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), cm);
    dome.position.y = r * 0.12;
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.018, 20, 1, false, -Math.PI / 2, Math.PI), cm);
    vis.position.set(0, r * 0.24, r * 0.64);
    vis.rotation.x = 0.1;
    headGroup.add(dome, vis);
  }
}

export function attachHistoricalProp(rig, preset, textures) {
  const spine = rig.bone('Spine1');
  const rightHand = rig.bone('RightHand');
  if (preset.prop === 'koodai_basket' && spine) {
    const basket = new THREE.Group();
    const wovenMat = new THREE.MeshToonMaterial({ color: '#B38C52', map: textures.teakWood });
    const leafMat = new THREE.MeshToonMaterial({ color: '#4DA838', map: textures.teaFoliage });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.48, 14), wovenMat);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), leafMat);
    leaves.scale.set(1.0, 0.55, 1.0);
    leaves.position.y = 0.26;
    basket.add(cone, leaves);
    basket.position.set(0, 0.22, -0.34);
    basket.rotation.x = 0.15;
    spine.add(basket);
    return basket;
  }
  if (preset.prop === 'goad' && rightHand) {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 1.45, 7),
      new THREE.MeshToonMaterial({ color: '#8A623B', map: textures.teakWood })
    );
    stick.position.set(0, 0.42, 0.05);
    stick.rotation.x = 0.22;
    rightHand.add(stick);
    return stick;
  }
  if (preset.prop === 'blueprint' && rightHand) {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.54, 12),
      new THREE.MeshToonMaterial({ color: '#DCE8F5', map: textures.surveyMap })
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0.05, 0.02, 0.05);
    rightHand.add(tube);
    return tube;
  }
  return null;
}

// Exclamation / Laugh comic bubble prop floating cleanly beside reacting characters
export function createReactionBubble(text = '!') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#FFFFFF';
  g.strokeStyle = '#2A1612';
  g.lineWidth = 14;
  g.beginPath();
  g.ellipse(128, 112, 92, 74, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(104, 178);
  g.lineTo(84, 232);
  g.lineTo(142, 182);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = text === '!' ? '#D63229' : '#2A1612';
  g.font = 'bold 96px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 114);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.62, 0.62, 1);
  return sp;
}
