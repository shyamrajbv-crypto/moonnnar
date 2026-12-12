// Munnar bridges:
// 1. Aluminium Bridge (z = -165): 1908 narrow-gauge steel Pratt truss -> Modern road bridge (S12)
// 2. 1924 Timber & Iron Trestle Bridge (z = -295): articulated breakable span for the 1924 Flood of '99

import * as THREE from 'three';
import { clamp, lerp, mulberry32 } from '../core/math.js';
import { railCenterX, railBedY, RIVER_Z_ALUM, CHASM_Z_1924 } from './terrain.js';

export function buildBridges(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const pbrStone = textures.pbr.stoneWall;
  const pbrMetal = textures.pbr.rustyMetal;
  const pbrWood = textures.pbr.wood;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#5c5e58',
    map: pbrStone.map,
    normalMap: pbrStone.normalMap,
    roughnessMap: pbrStone.roughnessMap,
    roughness: 0.88,
  });
  const alumSteelMat = new THREE.MeshStandardMaterial({
    color: '#767d84',
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalnessMap: pbrMetal.metalnessMap,
    metalness: 0.68,
    roughness: 0.45,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: '#342b26',
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalness: 0.64,
    roughness: 0.56,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#4e3725',
    map: pbrWood.map,
    normalMap: pbrWood.normalMap,
    roughnessMap: pbrWood.roughnessMap,
    roughness: 0.86,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: '#34363b',
    map: textures.pbr.gravel.map,
    normalMap: textures.pbr.gravel.normalMap,
    roughness: 0.86,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#9c863a', roughness: 0.72 });

  // =========================================================================
  // 1. ALUMINIUM BRIDGE (Munnar iconic truss bridge, z = -165)
  // =========================================================================
  const alumGroup = new THREE.Group();
  const alumX = railCenterX(RIVER_Z_ALUM);
  const alumY = railBedY(RIVER_Z_ALUM);
  const alumYaw = Math.atan2(railCenterX(RIVER_Z_ALUM - 2) - railCenterX(RIVER_Z_ALUM + 2), -4);
  alumGroup.position.set(alumX, alumY, RIVER_Z_ALUM);
  alumGroup.rotation.y = alumYaw;
  group.add(alumGroup);

  const spanLen = 28;
  // Granite masonry abutments & central river piers
  for (const pz of [-spanLen * 0.5, spanLen * 0.5]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.2, 10.5, 3.4), stoneMat);
    pier.position.set(0, -5.2, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    alumGroup.add(pier);
  }
  // Pratt truss side girders (left & right)
  const bays = 7;
  const bayLen = spanLen / bays;
  const trussH = 3.6;
  for (const sx of [-2.2, 2.2]) {
    const botChord = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, spanLen + 1.2), alumSteelMat);
    botChord.position.set(sx, 0.05, 0);
    const topChord = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, spanLen - 2.0), alumSteelMat);
    topChord.position.set(sx, trussH, 0);
    alumGroup.add(botChord, topChord);

    for (let b = 0; b <= bays; b++) {
      const bz = -spanLen * 0.5 + b * bayLen;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, trussH, 0.2), alumSteelMat);
      post.position.set(sx, trussH * 0.5, bz);
      post.castShadow = true;
      alumGroup.add(post);

      if (b < bays) {
        const diag = new THREE.Mesh(new THREE.BoxGeometry(0.12, Math.hypot(bayLen, trussH), 0.12), alumSteelMat);
        const dir = b < bays * 0.5 ? 1 : -1;
        diag.position.set(sx, trussH * 0.5, bz + bayLen * 0.5);
        diag.rotation.x = dir * Math.atan2(bayLen, trussH);
        alumGroup.add(diag);
      }
    }
  }
  // Overhead portal cross-bracing
  for (let b = 1; b < bays; b++) {
    const bz = -spanLen * 0.5 + b * bayLen;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 0.18), alumSteelMat);
    beam.position.set(0, trussH, bz);
    alumGroup.add(beam);
  }

  // Modern Road Deck overlay (visible in S12 when Aluminium Bridge is a road bridge!)
  const roadDeckGroup = new THREE.Group();
  const roadDeck = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.22, spanLen + 4), asphaltMat);
  roadDeck.position.set(0, 0.16, 0);
  roadDeck.receiveShadow = true;
  roadDeckGroup.add(roadDeck);
  for (let d = -12; d <= 12; d += 3) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 1.5), stripeMat);
    dash.position.set(0, 0.28, d);
    roadDeckGroup.add(dash);
  }
  // Heritage signboard mounted on the bridge portal
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.9, 0.12),
    new THREE.MeshBasicMaterial({ map: textures.signAluminium })
  );
  signBoard.position.set(0, trussH + 0.65, spanLen * 0.5 - 1.0);
  roadDeckGroup.add(signBoard);

  // Vintage car crossing Aluminium Bridge in S12
  const modernCar = new THREE.Group();
  const carBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.55, 3.1), new THREE.MeshToonMaterial({ color: '#D6453A' }));
  carBody.position.y = 0.45;
  const carCab = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.48, 1.65), new THREE.MeshToonMaterial({ color: '#F0ECE1' }));
  carCab.position.set(0, 0.92, -0.15);
  modernCar.add(carBody, carCab);
  for (const wx of [-0.7, 0.7]) {
    for (const wz of [-0.95, 0.95]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 14), darkIronMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(wx, 0.26, wz);
      modernCar.add(wh);
    }
  }
  modernCar.position.set(0.7, 0.27, 0);
  roadDeckGroup.add(modernCar);
  roadDeckGroup.visible = false;
  alumGroup.add(roadDeckGroup);

  // =========================================================================
  // 2. 1924 TIMBER & IRON TRESTLE BRIDGE (Chasm z = -295, collapses in S10!)
  // =========================================================================
  const trestleGroup = new THREE.Group();
  const trX = railCenterX(CHASM_Z_1924);
  const trY = railBedY(CHASM_Z_1924);
  const trYaw = Math.atan2(railCenterX(CHASM_Z_1924 - 2) - railCenterX(CHASM_Z_1924 + 2), -4);
  trestleGroup.position.set(trX, trY, CHASM_Z_1924);
  trestleGroup.rotation.y = trYaw;
  group.add(trestleGroup);

  // Stone abutments at both ends of gorge (remain standing in S11 & S12)
  for (const pz of [-15.5, 15.5]) {
    const ab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 14, 3.2), stoneMat);
    ab.position.set(0, -6.9, pz);
    ab.castShadow = true;
    ab.receiveShadow = true;
    trestleGroup.add(ab);
  }

  // Breakable central segments (5 trestle bents + 4 deck girder bays)
  const rnd = mulberry32(192499);
  const breakPieces = [];
  const deckSpan = 28;
  const segCount = 6;
  const segZLen = deckSpan / segCount;

  for (let i = 0; i < segCount; i++) {
    const cz = -deckSpan * 0.5 + (i + 0.5) * segZLen;
    const segGroup = new THREE.Group();
    segGroup.position.set(0, 0, cz);

    // Steel I-girders + timber deck + rail segment
    for (const gx of [-0.65, 0.65]) {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, segZLen + 0.08), darkIronMat);
      girder.position.set(gx, -0.3, 0);
      girder.castShadow = true;
      segGroup.add(girder);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, segZLen + 0.04), timberMat);
    deck.position.set(0, 0.05, 0);
    deck.castShadow = true;
    segGroup.add(deck);

    // Guard railings
    for (const rx of [-0.95, 0.95]) {
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, segZLen), timberMat);
      railBar.position.set(rx, 0.85, 0);
      segGroup.add(railBar);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.85, 0.09), timberMat);
      post.position.set(rx, 0.45, 0);
      segGroup.add(post);
    }

    // Timber trestle bent underneath
    const bentH = 10.8 - Math.abs(cz) * 0.25;
    for (const bx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, bentH, 7), timberMat);
      leg.position.set(bx, -bentH * 0.5 - 0.35, 0);
      leg.rotation.z = bx * -0.09;
      leg.castShadow = true;
      segGroup.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.16), timberMat);
    cross.position.set(0, -bentH * 0.45, 0);
    segGroup.add(cross);

    trestleGroup.add(segGroup);
    breakPieces.push({
      mesh: segGroup,
      basePos: segGroup.position.clone(),
      delay: (Math.abs(i - 2.5) / 3) * 0.22 + rnd() * 0.08,
      driftX: 9.5 + rnd() * 14,
      dropY: -9.5 - rnd() * 4.5,
      driftZ: (rnd() - 0.5) * 8,
      rotVel: new THREE.Vector3((rnd() - 0.5) * 2.4, (rnd() - 0.5) * 3.1, -1.2 - rnd() * 1.8),
    });
  }

  return {
    group,
    alumGroup,
    roadDeckGroup,
    modernCar,
    trestleGroup,
    setModernMode(isModern, carU = 0.5) {
      roadDeckGroup.visible = isModern;
      modernCar.position.z = lerp(-12, 12, carU);
    },
    setBridgeCollapse(collapseProgress) {
      const p = clamp(collapseProgress, 0, 1);
      for (const bp of breakPieces) {
        if (p <= 0.001) {
          bp.mesh.visible = true;
          bp.mesh.position.copy(bp.basePos);
          bp.mesh.rotation.set(0, 0, 0);
          continue;
        }
        const local = clamp((p - bp.delay) / (1 - bp.delay), 0, 1);
        const fall = local * local;
        bp.mesh.visible = local < 0.98;
        bp.mesh.position.set(
          bp.basePos.x + bp.driftX * fall,
          bp.basePos.y + bp.dropY * fall - Math.sin(local * Math.PI) * 0.6,
          bp.basePos.z + bp.driftZ * fall
        );
        bp.mesh.rotation.set(
          bp.rotVel.x * local,
          bp.rotVel.y * local,
          bp.rotVel.z * local
        );
      }
    },
  };
}
