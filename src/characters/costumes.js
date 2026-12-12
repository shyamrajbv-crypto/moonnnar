// Period-Accurate 1902–1924 Munnar Historical Attire & Props
// British engineers in khaki drill + pith helmets; Malayali estate workers/handlers in mundu & thorthu.

import * as THREE from 'three';

export const CAST_PRESETS = {
  ENG_COLONIAL: {
    id: 'ENG_COLONIAL',
    label: 'British Railway Surveyor (1902)',
    skinCol: '#CFA07E',
    hairCol: '#423124',
    jacket: '#877554',     // weathered khaki drill jacket
    jacket2: '#6B5B3F',
    armCol: '#877554',
    legCol: '#5E513A',     // khaki trousers
    shoeCol: '#2E2016',    // dark brown leather boots
    bodyW: 0.94,
    limbK: 1.0,
    hat: 'pith',
    hatCol: '#9C8D6F',
    details: ['collar', 'buttons', 'belt', 'coatSkirt', 'pockets'],
    beltCol: '#3A2618',
    mustache: true,
    prop: 'blueprint',
    mood: 'focused',
  },

  BULLOCK_DRIVER: {
    id: 'BULLOCK_DRIVER',
    label: 'Kundala Bullock Handler (1902)',
    skinCol: '#6B4731',
    hairCol: '#1C1613',
    jacket: '#6B5844',     // earth-toned cotton shirt
    jacket2: '#524232',
    armCol: '#6B5844',
    legCol: '#B8AD98',     // natural unbleached cotton mundu
    shoeCol: '#4A3425',
    bodyW: 0.90,
    limbK: 0.96,
    hat: 'turban',         // wrapped thorthu cloth
    hatCol: '#A89D89',
    details: ['mundu', 'sash'],
    munduCol: '#B8AD98',
    sashCol: '#703428',
    mustache: true,
    prop: 'goad',
    mood: 'focused',
  },

  TEA_PLUCKER: {
    id: 'TEA_PLUCKER',
    label: 'Munnar Tea Estate Plucker',
    skinCol: '#66432D',
    hairCol: '#1A1411',
    jacket: '#6B332B',     // muted deep maroon cotton blouse
    jacket2: '#4F241E',
    armCol: '#6B332B',
    legCol: '#384744',     // dark muted woven drape
    shoeCol: '#4A3425',
    bodyW: 0.86,
    limbK: 0.90,
    hat: 'headscarf',
    hatCol: '#8E826E',
    details: ['mundu', 'sash'],
    munduCol: '#384744',
    sashCol: '#8B7042',
    prop: 'koodai_basket',
    mood: 'curious',
  },

  VILLAGER_LAUGH_A: {
    id: 'VILLAGER_LAUGH_A',
    label: 'Onlooker A (1902)',
    skinCol: '#6F4A33',
    hairCol: '#1B1512',
    jacket: '#8C816D',     // weathered off-white cotton shirt
    jacket2: '#6E6454',
    armCol: '#8C816D',
    legCol: '#36454B',
    shoeCol: '#4A3425',
    bodyW: 0.94,
    limbK: 0.98,
    hat: 'turban',
    hatCol: '#997A50',
    details: ['mundu', 'buttons'],
    munduCol: '#B3A892',
    mustache: true,
    mood: 'laugh_open',
  },

  VILLAGER_LAUGH_B: {
    id: 'VILLAGER_LAUGH_B',
    label: 'Onlooker B (1902)',
    skinCol: '#68442E',
    hairCol: '#1B1512',
    jacket: '#4B5742',     // muted olive cotton shirt
    jacket2: '#394232',
    armCol: '#4B5742',
    legCol: '#AEA38E',
    shoeCol: '#4A3425',
    bodyW: 0.90,
    limbK: 0.95,
    hat: null,
    details: ['mundu', 'sash'],
    munduCol: '#AEA38E',
    sashCol: '#6D3529',
    mood: 'smirk',
  },

  LOCO_ENGINEER: {
    id: 'LOCO_ENGINEER',
    label: '1908 Steam Locomotive Driver',
    skinCol: '#6E4932',
    hairCol: '#1C1613',
    jacket: '#2A3138',     // dark charcoal-navy railway serge tunic
    jacket2: '#1D2227',
    armCol: '#2A3138',
    legCol: '#202429',
    shoeCol: '#1B1715',
    bodyW: 0.94,
    limbK: 1.0,
    hat: 'railcap',
    hatCol: '#22272E',
    details: ['collar', 'buttons', 'belt', 'coatSkirt'],
    beltCol: '#261C15',
    mustache: true,
    mood: 'proud',
  },

  MODERN_VISITOR: {
    id: 'MODERN_VISITOR',
    label: 'Present-Day Explorer',
    skinCol: '#754F37',
    hairCol: '#1A1411',
    jacket: '#7E502D',     // muted earth field jacket
    jacket2: '#5E3B20',
    armCol: '#7E502D',
    legCol: '#2D343B',
    shoeCol: '#22201E',
    bodyW: 0.90,
    limbK: 0.96,
    hat: 'cap',
    hatCol: '#2B3B31',
    details: ['collar', 'pockets'],
    mood: 'curious',
  },
};

export function attachHistoricalHeadwear(headGroup, r, preset, fabricMat) {
  // Subtle sculpted hair cap at back/top of skull
  const hairMat = fabricMat(preset.hairCol || '#1D1714', 0.85);
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.03, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.rotation.x = -0.38;
  hairCap.position.set(0, r * 0.08, -r * 0.08);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  if (preset.mustache) {
    const musMat = fabricMat(preset.hairCol || '#291E18', 0.82);
    for (const sd of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r * 0.14, 10, 8), musMat);
      m.scale.set(1.9, 0.52, 0.55);
      m.position.set(sd * r * 0.22, -r * 0.24, r * 0.96);
      m.rotation.z = -sd * 0.22;
      headGroup.add(m);
    }
  }

  if (preset.hat === 'pith') {
    const hm = fabricMat(preset.hatCol || '#9C8D6F', 0.86);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.24, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), hm);
    dome.scale.set(1.02, 0.92, 1.14);
    dome.position.y = r * 0.34;
    dome.castShadow = true;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.62, r * 1.72, 0.016, 28), hm);
    brim.scale.z = 1.26;
    brim.position.set(0, r * 0.34, 0.02);
    brim.rotation.x = 0.05;
    brim.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.26, r * 1.26, r * 0.16, 24, 1, true),
      fabricMat('#4A3624', 0.72)
    );
    band.scale.z = 1.14;
    band.position.y = r * 0.44;
    headGroup.add(dome, brim, band);
  } else if (preset.hat === 'turban') {
    const tm = fabricMat(preset.hatCol || '#A89D89', 0.88);
    const wrap1 = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, r * 0.24, 10, 24), tm);
    wrap1.rotation.x = Math.PI / 2 - 0.14;
    wrap1.position.y = r * 0.55;
    wrap1.castShadow = true;
    const wrap2 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, r * 0.22, 10, 22), tm);
    wrap2.rotation.x = Math.PI / 2 + 0.18;
    wrap2.position.y = r * 0.72;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(r * 1.0, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), tm);
    crown.position.y = r * 0.44;
    headGroup.add(wrap1, wrap2, crown);
  } else if (preset.hat === 'headscarf') {
    const sm = fabricMat(preset.hatCol || '#8E826E', 0.88);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(r * 1.14, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), sm);
    hood.rotation.x = -0.25;
    hood.position.set(0, r * 0.14, -r * 0.08);
    hood.castShadow = true;
    headGroup.add(hood);
  } else if (preset.hat === 'railcap') {
    const cm = fabricMat(preset.hatCol || '#22272E', 0.82);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.14, r * 0.48, 22), cm);
    crown.position.y = r * 0.62;
    crown.castShadow = true;
    const vis = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.018, 20, 1, false, -Math.PI / 2, Math.PI),
      fabricMat('#18191C', 0.5)
    );
    vis.position.set(0, r * 0.42, r * 0.62);
    vis.rotation.x = 0.15;
    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.14, r * 0.14, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: '#9E823C', metalness: 0.82, roughness: 0.34 })
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, r * 0.68, r * 1.14);
    headGroup.add(crown, vis, badge);
  } else if (preset.hat === 'cap') {
    const cm = fabricMat(preset.hatCol || '#2B3B31', 0.85);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), cm);
    dome.position.y = r * 0.16;
    const vis = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.018, 20, 1, false, -Math.PI / 2, Math.PI),
      cm
    );
    vis.position.set(0, r * 0.24, r * 0.66);
    vis.rotation.x = 0.1;
    headGroup.add(dome, vis);
  }
}

export function attachHistoricalProp(rig, preset, textures) {
  const spine = rig.bone('Spine1');
  const rightHand = rig.bone('RightHand');
  const pbrWood = textures.pbr.wood;
  if (preset.prop === 'koodai_basket' && spine) {
    const basket = new THREE.Group();
    const wovenMat = new THREE.MeshStandardMaterial({
      color: '#6b5336',
      map: pbrWood.map,
      normalMap: pbrWood.normalMap,
      roughnessMap: pbrWood.roughnessMap,
      roughness: 0.88,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#1e3318',
      map: textures.pbr.leafyGrass.map,
      normalMap: textures.pbr.leafyGrass.normalMap,
      roughness: 0.8,
    });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.13, 0.44, 14), wovenMat);
    cone.castShadow = true;
    const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), leafMat);
    leaves.scale.set(1.0, 0.52, 1.0);
    leaves.position.y = 0.24;
    basket.add(cone, leaves);
    basket.position.set(0, 0.18, -0.24);
    basket.rotation.x = 0.12;
    spine.add(basket);
    return basket;
  }
  if (preset.prop === 'goad' && rightHand) {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.02, 1.45, 7),
      new THREE.MeshStandardMaterial({
        color: '#5c422c',
        map: pbrWood.map,
        normalMap: pbrWood.normalMap,
        roughness: 0.86,
      })
    );
    stick.castShadow = true;
    stick.position.set(0, 0.42, 0.05);
    stick.rotation.x = 0.22;
    rightHand.add(stick);
    return stick;
  }
  if (preset.prop === 'blueprint' && rightHand) {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.5, 12),
      new THREE.MeshStandardMaterial({ color: '#A8B6C4', map: textures.surveyMap, roughness: 0.78 })
    );
    tube.castShadow = true;
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0.05, 0.02, 0.05);
    rightHand.add(tube);
    return tube;
  }
  return null;
}
