// 1902 Kundala Valley Ewing Monorail track system:
// Single central iron Vignoles rail on timber blocks + parallel compacted laterite mud track
// for the large outrigger balance wheel and bullock team, plus buried/mossy variants (S02 & S11).

import * as THREE from 'three';
import { RailSpline, mulberry32, clamp } from '../core/math.js';
import { railCenterX, railBedY, TRACK_Z_START, CLIFF_Z, RIVER_Z_ALUM, CHASM_Z_1924 } from './terrain.js';

export function buildRailwaySpline() {
  const pts = [];
  for (let z = TRACK_Z_START; z >= CLIFF_Z; z -= 8) {
    pts.push([railCenterX(z), railBedY(z), z]);
  }
  return new RailSpline(pts, false);
}

export function buildEwingTrack(scene, spline, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const pbrMetal = textures.pbr.rustyMetal;
  const pbrWood = textures.pbr.wood;
  const pbrDirt = textures.pbr.dirt;
  const pbrStone = textures.pbr.stoneWall;

  const railSteelMat = new THREE.MeshStandardMaterial({
    color: '#2b221e', // rusted dark iron rails
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalnessMap: pbrMetal.metalnessMap,
    metalness: 0.72,
    roughness: 0.65,
  });
  const railCrownMat = new THREE.MeshStandardMaterial({
    color: '#767c82',
    normalMap: pbrMetal.normalMap,
    metalness: 0.88,
    roughness: 0.30,
  });
  const rustedRailMat = new THREE.MeshStandardMaterial({
    color: '#3b261c',
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalness: 0.38,
    roughness: 0.82,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: '#543d2b',
    map: pbrWood.map,
    normalMap: pbrWood.normalMap,
    roughnessMap: pbrWood.roughnessMap,
    roughness: 0.88,
  });
  const dirtPadMat = new THREE.MeshStandardMaterial({
    color: '#543c2c',
    map: pbrDirt.map,
    normalMap: pbrDirt.normalMap,
    roughnessMap: pbrDirt.roughnessMap,
    roughness: 0.92,
  });
  const milestoneMat = new THREE.MeshStandardMaterial({
    color: '#6e6d66',
    map: pbrStone.map,
    normalMap: pbrStone.normalMap,
    roughnessMap: pbrStone.roughnessMap,
    roughness: 0.88,
  });

  // Build segmented I-rail following the spline (skipping chasm when broken)
  const segLen = 2.5;
  const totalSegs = Math.floor(spline.totalLength / segLen);
  const footGeo = new THREE.BoxGeometry(0.14, 0.025, segLen + 0.02);
  const webGeo = new THREE.BoxGeometry(0.036, 0.11, segLen + 0.02);
  const headGeo = new THREE.BoxGeometry(0.08, 0.042, segLen + 0.02);
  const crownGeo = new THREE.BoxGeometry(0.055, 0.008, segLen + 0.02);
  const sleeperGeo = new THREE.BoxGeometry(0.76, 0.11, 0.22);
  const dirtPadGeo = new THREE.BoxGeometry(1.45, 0.06, segLen + 0.04);

  const feet = new THREE.InstancedMesh(footGeo, railSteelMat, totalSegs);
  const webs = new THREE.InstancedMesh(webGeo, railSteelMat, totalSegs);
  const heads = new THREE.InstancedMesh(headGeo, railSteelMat, totalSegs);
  const crowns = new THREE.InstancedMesh(crownGeo, railCrownMat, totalSegs);
  const dirtPads = new THREE.InstancedMesh(dirtPadGeo, dirtPadMat, totalSegs);

  const sleeperStep = 0.72;
  const numSleepers = Math.floor(spline.totalLength / sleeperStep);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, numSleepers);

  const dummy = new THREE.Object3D();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();

  let segCount = 0;
  let chasmGapStart = -1;
  const chasmCenterZ = CHASM_Z_1924;

  for (let i = 0; i < totalSegs; i++) {
    const s = (i + 0.5) * segLen;
    const f = spline.atDistance(s);
    // Skip central gorge span if needed dynamically? Wait: Ewing track is pre-1924 intact,
    // while S11 uses a separate broken-chasm overlay group.
    euler.set(f.pitch, f.yaw, 0, 'YXZ');
    q.setFromEuler(euler);

    dummy.quaternion.copy(q);
    dummy.scale.set(1, 1, 1);

    dummy.position.set(f.pos.x, f.pos.y + 0.11, f.pos.z);
    dummy.updateMatrix();
    feet.setMatrixAt(segCount, dummy.matrix);

    dummy.position.set(f.pos.x, f.pos.y + 0.17, f.pos.z);
    dummy.updateMatrix();
    webs.setMatrixAt(segCount, dummy.matrix);

    dummy.position.set(f.pos.x, f.pos.y + 0.24, f.pos.z);
    dummy.updateMatrix();
    heads.setMatrixAt(segCount, dummy.matrix);

    dummy.position.set(f.pos.x, f.pos.y + 0.264, f.pos.z);
    dummy.updateMatrix();
    crowns.setMatrixAt(segCount, dummy.matrix);

    // Offset compacted dirt track on right (+1.38m along local right vector)
    dummy.position.set(
      f.pos.x + f.right.x * 1.38,
      f.pos.y + 0.03,
      f.pos.z + f.right.z * 1.38
    );
    dummy.updateMatrix();
    dirtPads.setMatrixAt(segCount, dummy.matrix);

    if (Math.abs(f.pos.z - chasmCenterZ) < 12 && chasmGapStart < 0) chasmGapStart = segCount;
    segCount++;
  }

  let slpCount = 0;
  for (let i = 0; i < numSleepers; i++) {
    const s = (i + 0.5) * sleeperStep;
    const f = spline.atDistance(s);
    euler.set(f.pitch, f.yaw, 0, 'YXZ');
    dummy.quaternion.setFromEuler(euler);
    dummy.position.set(f.pos.x, f.pos.y + 0.055, f.pos.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(slpCount++, dummy.matrix);
  }

  for (const m of [feet, webs, heads, crowns, dirtPads, sleepers]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.needsUpdate = true;
    group.add(m);
  }
  feet.count = webs.count = heads.count = crowns.count = dirtPads.count = segCount;
  sleepers.count = slpCount;

  // Milepost stone markers every 45m along the track
  for (let s = 30; s < spline.totalLength - 20; s += 45) {
    const f = spline.atDistance(s);
    const post = new THREE.Group();
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.16), milestoneMat);
    stone.position.y = 0.36;
    stone.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 12), milestoneMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.y = 0.72;
    post.add(stone, cap);
    post.position.set(f.pos.x - f.right.x * 1.65, f.pos.y, f.pos.z - f.right.z * 1.65);
    post.rotation.y = f.yaw;
    group.add(post);
  }

  // Overgrown / buried dirt & moss mounds for S02 ("മണ്ണടിഞ്ഞുപോയ റെയിൽപ്പാത")
  const buriedGroup = new THREE.Group();
  const rnd = mulberry32(9902);
  const moundMat = new THREE.MeshStandardMaterial({
    color: '#3d2b1f',
    map: pbrDirt.map,
    normalMap: pbrDirt.normalMap,
    roughnessMap: pbrDirt.roughnessMap,
    roughness: 0.90,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: '#1e3318',
    map: textures.pbr.leafyGrass.map,
    normalMap: textures.pbr.leafyGrass.normalMap,
    roughnessMap: textures.pbr.leafyGrass.roughnessMap,
    roughness: 0.82,
  });
  for (let s = 35; s < 160; s += 1.4) {
    const f = spline.atDistance(s);
    const mound = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + rnd() * 0.25, 1), moundMat);
    mound.scale.set(1.5, 0.38, 1.3);
    mound.position.set(f.pos.x + (rnd() - 0.5) * 0.45, f.pos.y + 0.08, f.pos.z);
    mound.receiveShadow = true;
    buriedGroup.add(mound);
    if (rnd() > 0.35) {
      const tuft = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22 + rnd() * 0.18, 1), mossMat);
      tuft.scale.set(1.2, 0.65, 1.2);
      tuft.position.set(f.pos.x + (rnd() - 0.5) * 0.65, f.pos.y + 0.18, f.pos.z);
      buriedGroup.add(tuft);
    }
  }
  buriedGroup.visible = false;
  scene.add(buriedGroup);

  // Twisted, snapped iron rail ends jutting over the 1924 washed-out gorge (S11)
  const brokenRailGroup = new THREE.Group();
  const chasmS = spline.totalLength * clamp((TRACK_Z_START - CHASM_Z_1924) / (TRACK_Z_START - CLIFF_Z), 0, 1);
  for (const dir of [-1, 1]) {
    const fEdge = spline.atDistance(chasmS + dir * 13.5);
    for (const offX of [-0.305, 0.305]) {
      const bent = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 4.2), rustedRailMat);
      bent.position.set(
        fEdge.pos.x + fEdge.right.x * offX,
        fEdge.pos.y + 0.15,
        fEdge.pos.z + fEdge.right.z * offX
      );
      bent.rotation.set(dir * 0.38, fEdge.yaw + dir * 0.14, dir * 0.12);
      bent.castShadow = true;
      brokenRailGroup.add(bent);
    }
  }
  brokenRailGroup.visible = false;
  scene.add(brokenRailGroup);

  return {
    group,
    buriedGroup,
    brokenRailGroup,
    setMode({ visible = true, buried = false, broken = false }) {
      group.visible = visible;
      buriedGroup.visible = buried;
      brokenRailGroup.visible = broken;
    },
  };
}
