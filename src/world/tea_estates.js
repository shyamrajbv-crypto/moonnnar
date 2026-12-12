// Semi-realistic Munnar Tea Plantations:
// Layered terraced contour rows of jagged displaced tea shrubs + alpha-tested leaf-cluster cards,
// Silver Oak shade trees with bark_brown_02 PBR bark, mossy granite outcrops & terrace walls,
// and muted dark forest ground tufts & wet pebbles.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, fbm2D } from '../core/math.js';
import { H, railCenterX, RIVER_Z_ALUM, CHASM_Z_1924, CLIFF_Z } from './terrain.js';
import { createTeaBushMaterial } from '../core/shaders.js';

function mergeParts(parts) {
  const flat = parts.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.getAttribute('normal')) ng.computeVertexNormals();
    if (!ng.getAttribute('uv')) {
      const count = ng.getAttribute('position').count;
      ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return ng;
  });
  return mergeGeometries(flat, false);
}

function displaceCluster(geo, seed, amp = 0.14, freq = 3.6) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = fbm2D(v.x * freq + seed, v.z * freq - seed * 0.7, 2, 2.1, 0.5, Math.floor(seed * 100));
    const n2 = fbm2D(v.y * freq - seed, v.x * freq + seed, 2, 2.0, 0.5, Math.floor(seed * 137));
    v.x += n * amp;
    v.y += n2 * amp * 0.65;
    v.z += (n - n2) * amp * 0.75;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildTeaEstates(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);
  const rnd = mulberry32(190208);

  // 1. Jagged, multi-clustered terraced tea shrub geometry (no smooth spheres)
  const bushGeo = (() => {
    const parts = [];
    const main = displaceCluster(new THREE.IcosahedronGeometry(0.66, 2), 1.3, 0.16, 3.8);
    main.scale(1.32, 0.62, 1.18);
    main.translate(0, 0.56, 0);
    parts.push(main);

    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + 0.35;
      const sub = displaceCluster(new THREE.DodecahedronGeometry(0.42, 1), 3.1 + k * 2.1, 0.13, 4.4);
      sub.scale(1.18, 0.68, 1.12);
      sub.translate(Math.cos(ang) * 0.44, 0.48 + (k % 2) * 0.08, Math.sin(ang) * 0.44);
      parts.push(sub);
    }
    const stem = new THREE.CylinderGeometry(0.09, 0.15, 0.36, 6);
    stem.translate(0, 0.18, 0);
    parts.push(stem);
    return mergeParts(parts);
  })();

  const bushMat = createTeaBushMaterial(textures.pbr.leafyGrass);

  // Alpha-tested crossed tea-leaf cluster cards sitting atop the terraced tea shrubs
  const cardGeo = (() => {
    const parts = [];
    for (let k = 0; k < 3; k++) {
      const p = new THREE.PlaneGeometry(1.15, 0.78);
      p.translate(0, 0.58, 0);
      p.rotateY((k / 3) * Math.PI);
      p.rotateX((k - 1) * 0.22);
      parts.push(p);
    }
    return mergeParts(parts);
  })();
  const cardMat = new THREE.MeshStandardMaterial({
    map: textures.teaLeafCard,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
  });

  const MAX_BUSHES = 4200;
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, MAX_BUSHES);
  const bushCards = new THREE.InstancedMesh(cardGeo, cardMat, MAX_BUSHES);
  bushes.castShadow = true;
  bushes.receiveShadow = true;
  bushCards.castShadow = true;
  bushCards.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cShade = new THREE.Color();
  // Desaturated deep olive/forest tea greens (documentary palette)
  const leafCols = ['#1e3318', '#284220', '#172913', '#233a1b', '#2c4724'];

  let bCount = 0;
  for (let z = 145; z > CLIFF_Z + 6 && bCount < MAX_BUSHES; z -= 2.0) {
    if (Math.abs(z - RIVER_Z_ALUM) < 14 || Math.abs(z - CHASM_Z_1924) < 16) continue;
    const cx = railCenterX(z);
    for (const side of [-1, 1]) {
      const minOff = side > 0 ? 5.0 : 4.2;
      const maxOff = side > 0 ? 78 : 66;
      for (let off = minOff; off < maxOff && bCount < MAX_BUSHES; off += 1.62 + rnd() * 0.5) {
        const x = cx + side * off + (rnd() - 0.5) * 0.45;
        const zj = z + Math.sin(off * 0.22) * 1.4 + (rnd() - 0.5) * 0.38;
        const pathNoise = fbm2D(x * 0.06, zj * 0.06, 2, 2.0, 0.5, 31);
        if (Math.abs(pathNoise) < 0.045) continue;

        const y = H(x, zj);
        const s = 1.12 + rnd() * 0.62;
        dummy.position.set(x, y + 0.05, zj);
        dummy.rotation.set((rnd() - 0.5) * 0.16, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.16);
        dummy.scale.set(s * (1.08 + rnd() * 0.22), s * (0.82 + rnd() * 0.28), s * (1.08 + rnd() * 0.22));
        dummy.updateMatrix();
        bushes.setMatrixAt(bCount, dummy.matrix);
        bushCards.setMatrixAt(bCount, dummy.matrix);

        cShade.set(leafCols[Math.floor(rnd() * leafCols.length)]);
        cShade.offsetHSL((rnd() - 0.5) * 0.02, -0.05, (rnd() - 0.5) * 0.04);
        bushes.setColorAt(bCount, cShade);
        bushCards.setColorAt(bCount, cShade);
        bCount++;
      }
    }
  }
  bushes.count = bCount;
  bushCards.count = bCount;
  bushes.instanceMatrix.needsUpdate = true;
  bushCards.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  if (bushCards.instanceColor) bushCards.instanceColor.needsUpdate = true;
  group.add(bushes, bushCards);

  // 2. Tall Silver Oak Shade Trees (dark bark_brown_02 + ragged forest canopy clusters)
  const trunkGeo = (() => {
    const parts = [];
    const main = new THREE.CylinderGeometry(0.13, 0.28, 8.6, 8);
    main.translate(0, 4.3, 0);
    parts.push(main);
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.5;
      const br = new THREE.CylinderGeometry(0.05, 0.11, 2.8, 6);
      br.translate(0, 1.4, 0);
      br.rotateZ(0.65);
      br.rotateY(ang);
      br.translate(0, 6.2 + k * 0.35, 0);
      parts.push(br);
    }
    return mergeParts(parts);
  })();

  const crownGeo = (() => {
    const parts = [];
    for (const [ox, oy, oz, rx, ry, rz, sd] of [
      [0, 8.8, 0, 2.35, 1.25, 2.25, 4.2],
      [-1.4, 7.8, 0.8, 1.65, 0.95, 1.55, 7.1],
      [1.45, 8.0, -0.7, 1.55, 0.92, 1.5, 9.4],
      [0.2, 9.9, 0.2, 1.45, 0.85, 1.4, 12.6],
    ]) {
      const s = displaceCluster(new THREE.IcosahedronGeometry(1, 1), sd, 0.24, 2.6);
      s.scale(rx, ry, rz);
      s.translate(ox, oy, oz);
      parts.push(s);
    }
    return mergeParts(parts);
  })();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#6b5c4f',
    map: textures.pbr.bark.map,
    normalMap: textures.pbr.bark.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.pbr.bark.roughnessMap,
    roughness: 0.9,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: '#22381c',
    map: textures.pbr.leafyGrass.map,
    normalMap: textures.pbr.leafyGrass.normalMap,
    roughnessMap: textures.pbr.leafyGrass.roughnessMap,
    roughness: 0.82,
  });

  const MAX_TREES = 220;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_TREES);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, MAX_TREES);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  let tCount = 0;
  for (let i = 0; i < MAX_TREES * 3 && tCount < MAX_TREES; i++) {
    const z = 140 - rnd() * 580;
    if (Math.abs(z - RIVER_Z_ALUM) < 16 || Math.abs(z - CHASM_Z_1924) < 18) continue;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = 8.5 + rnd() * 95;
    const x = cx + side * off;
    const y = H(x, z);
    const s = 0.82 + rnd() * 0.68;
    dummy.position.set(x, y - 0.15, z);
    dummy.rotation.set((rnd() - 0.5) * 0.08, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.08);
    dummy.scale.set(s, s * (0.9 + rnd() * 0.3), s);
    dummy.updateMatrix();
    trunks.setMatrixAt(tCount, dummy.matrix);
    crowns.setMatrixAt(tCount, dummy.matrix);
    tCount++;
  }
  trunks.count = tCount;
  crowns.count = tCount;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);

  // 3. Mossy weathered granite boulders & rock outcrops (mossy_rock PBR)
  const rockGeo = displaceCluster(new THREE.DodecahedronGeometry(1, 1), 5.5, 0.22, 2.8);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#6e706a',
    map: textures.pbr.mossyRock.map,
    normalMap: textures.pbr.mossyRock.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.pbr.mossyRock.roughnessMap,
    roughness: 0.88,
  });
  const MAX_ROCKS = 320;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, MAX_ROCKS);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  let rCount = 0;
  for (let i = 0; i < MAX_ROCKS * 2 && rCount < MAX_ROCKS; i++) {
    const z = 140 - rnd() * 570;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = 5.5 + Math.pow(rnd(), 1.5) * 55;
    const x = cx + side * off;
    const y = H(x, z);
    const rx = 0.35 + Math.pow(rnd(), 2.4) * 1.45;
    dummy.position.set(x, y - rx * 0.18, z);
    dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    dummy.scale.set(rx * 1.35, rx * 0.65, rx * 1.1);
    dummy.updateMatrix();
    rocks.setMatrixAt(rCount++, dummy.matrix);
  }
  rocks.count = rCount;
  rocks.instanceMatrix.needsUpdate = true;
  group.add(rocks);

  // 4. Mossy granite terrace retaining walls beside railway cuts (mossy_stone_wall PBR)
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#6e706a',
    map: textures.pbr.stoneWall.map,
    normalMap: textures.pbr.stoneWall.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.pbr.stoneWall.roughnessMap,
    roughness: 0.9,
  });
  for (let z = 90; z > CLIFF_Z + 25; z -= 26) {
    if (Math.abs(z - RIVER_Z_ALUM) < 18 || Math.abs(z - CHASM_Z_1924) < 20) continue;
    const cx = railCenterX(z);
    const y = H(cx - 3.3, z);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 16), wallMat);
    wall.position.set(cx - 3.6, y + 0.65, z);
    wall.rotation.y = Math.atan2(railCenterX(z - 1) - railCenterX(z + 1), -2);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  }

  // 5. Dense muted olive-forest grass tufts along rail shoulders & slopes
  const grassGeo = (() => {
    const parts = [];
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const blade = new THREE.ConeGeometry(0.045, 0.42, 4);
      blade.translate(0, 0.21, 0);
      blade.rotateZ(0.32);
      blade.rotateY(ang);
      parts.push(blade);
    }
    return mergeParts(parts);
  })();
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.82,
    metalness: 0.01,
  });
  const MAX_GRASS = 4200;
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, MAX_GRASS);
  grassMesh.castShadow = true;
  grassMesh.receiveShadow = true;
  const grassCols = ['#1e3318', '#284220', '#172913', '#2d3b20', '#23361c'];
  let gCount = 0;
  for (let i = 0; i < MAX_GRASS * 2 && gCount < MAX_GRASS; i++) {
    const z = 148 - rnd() * 575;
    if (Math.abs(z - RIVER_Z_ALUM) < 11 || Math.abs(z - CHASM_Z_1924) < 12) continue;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = (side > 0 ? 2.2 : 1.7) + Math.pow(rnd(), 1.8) * 18.0;
    const x = cx + side * off;
    const y = H(x, z);
    const s = 0.65 + rnd() * 0.9;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((rnd() - 0.5) * 0.22, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.22);
    dummy.scale.set(s, s * (0.8 + rnd() * 0.5), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gCount, dummy.matrix);
    cShade.set(grassCols[Math.floor(rnd() * grassCols.length)]);
    grassMesh.setColorAt(gCount, cShade);
    gCount++;
  }
  grassMesh.count = gCount;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  // 6. Subtle muted wild highland ferns & small pale blossoms (no neon cartoon blobs)
  const flowerGeo = new THREE.DodecahedronGeometry(0.055, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });
  const MAX_FLOWERS = 900;
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, MAX_FLOWERS);
  flowers.castShadow = true;
  flowers.receiveShadow = true;
  const flCols = ['#948f82', '#7d7868', '#6b4938', '#8a7a5c'];
  let fCount = 0;
  for (let i = 0; i < MAX_FLOWERS * 2 && fCount < MAX_FLOWERS; i++) {
    const z = 148 - rnd() * 570;
    if (Math.abs(z - RIVER_Z_ALUM) < 12 || Math.abs(z - CHASM_Z_1924) < 13) continue;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = (side > 0 ? 2.3 : 1.8) + Math.pow(rnd(), 1.6) * 16.0;
    const x = cx + side * off;
    const y = H(x, z);
    const s = 0.7 + rnd() * 0.8;
    dummy.position.set(x, y + 0.14 + rnd() * 0.12, z);
    dummy.rotation.set(rnd() * 2, rnd() * 2, rnd() * 2);
    dummy.scale.set(s, s * 0.6, s);
    dummy.updateMatrix();
    flowers.setMatrixAt(fCount, dummy.matrix);
    cShade.set(flCols[Math.floor(rnd() * flCols.length)]);
    flowers.setColorAt(fCount, cShade);
    fCount++;
  }
  flowers.count = fCount;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  group.add(flowers);

  // 7. Scattered wet soil pebbles & crushed granite fragments along rail bed
  const pebbleGeo = new THREE.DodecahedronGeometry(0.08, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.pbr.gravel.map,
    normalMap: textures.pbr.gravel.normalMap,
    roughness: 0.86,
  });
  const MAX_PEBBLES = 1800;
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, MAX_PEBBLES);
  pebbles.castShadow = true;
  pebbles.receiveShadow = true;
  const pebCols = ['#4d4138', '#423f3b', '#5a4638', '#383430', '#635346'];
  let pCount = 0;
  for (let i = 0; i < MAX_PEBBLES * 2 && pCount < MAX_PEBBLES; i++) {
    const z = 148 - rnd() * 568;
    if (Math.abs(z - RIVER_Z_ALUM) < 13 || Math.abs(z - CHASM_Z_1924) < 14) continue;
    const cx = railCenterX(z);
    const x = cx + (rnd() - 0.38) * 6.8;
    const y = H(x, z);
    const s = 0.45 + Math.pow(rnd(), 2.0) * 1.35;
    dummy.position.set(x, y + 0.025, z);
    dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    dummy.scale.set(s * 1.3, s * 0.55, s * 1.1);
    dummy.updateMatrix();
    pebbles.setMatrixAt(pCount, dummy.matrix);
    cShade.set(pebCols[Math.floor(rnd() * pebCols.length)]);
    pebbles.setColorAt(pCount, cShade);
    pCount++;
  }
  pebbles.count = pCount;
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  group.add(pebbles);

  return {
    group,
    update(t, windStrength = 1.0) {
      bushMat.userData.uTime.value = t;
      bushMat.userData.uWind.value = windStrength;
    },
  };
}
