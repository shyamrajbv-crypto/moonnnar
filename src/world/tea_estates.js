// Munnar tea plantations: thousands of contour-terraced pruned tea bushes,
// Silver Oak (Grevillea robusta) shade trees, shola forest clumps, granite terrace walls,
// mossy valley boulders, and wild hillside ferns.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, clamp, fbm2D } from '../core/math.js';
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

export function buildTeaEstates(scene, textures, rimUniforms) {
  const group = new THREE.Group();
  scene.add(group);
  const rnd = mulberry32(190208);

  // 1. Pruned Munnar tea-bush cluster geometry (flattened rounded top + woody stem base)
  const bushGeo = (() => {
    const parts = [];
    const dome = new THREE.IcosahedronGeometry(0.68, 2);
    dome.scale(1.25, 0.72, 1.15);
    dome.translate(0, 0.62, 0);
    parts.push(dome);
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.4;
      const sub = new THREE.IcosahedronGeometry(0.42, 1);
      sub.scale(1.15, 0.78, 1.1);
      sub.translate(Math.cos(ang) * 0.42, 0.56, Math.sin(ang) * 0.42);
      parts.push(sub);
    }
    const stem = new THREE.CylinderGeometry(0.11, 0.16, 0.36, 6);
    stem.translate(0, 0.18, 0);
    parts.push(stem);
    return mergeParts(parts);
  })();

  const bushMat = createTeaBushMaterial(textures.teaFoliage, rimUniforms);

  // Place 4,200 tea bushes along contour bands on both valley flanks (full GPU density + shadows)
  const MAX_BUSHES = 4200;
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, MAX_BUSHES);
  bushes.castShadow = true;
  bushes.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cShade = new THREE.Color();
  const leafCols = ['#62BA44', '#4DA034', '#76CC50', '#448C2C', '#8AD85E'];

  let bCount = 0;
  for (let z = 145; z > CLIFF_Z + 6 && bCount < MAX_BUSHES; z -= 2.0) {
    if (Math.abs(z - RIVER_Z_ALUM) < 14 || Math.abs(z - CHASM_Z_1924) < 16) continue;
    const cx = railCenterX(z);
    for (const side of [-1, 1]) {
      const minOff = side > 0 ? 5.0 : 4.2;
      const maxOff = side > 0 ? 78 : 66;
      for (let off = minOff; off < maxOff && bCount < MAX_BUSHES; off += 1.65 + rnd() * 0.55) {
        const x = cx + side * off + (rnd() - 0.5) * 0.5;
        const zj = z + Math.sin(off * 0.22) * 1.4 + (rnd() - 0.5) * 0.4;
        // Occasional estate footpath gap
        const pathNoise = fbm2D(x * 0.06, zj * 0.06, 2, 2.0, 0.5, 31);
        if (Math.abs(pathNoise) < 0.045) continue;

        const y = H(x, zj);
        const s = 1.15 + rnd() * 0.65;
        dummy.position.set(x, y + 0.08, zj);
        dummy.rotation.set((rnd() - 0.5) * 0.14, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.14);
        dummy.scale.set(s * (1.05 + rnd() * 0.25), s * (0.9 + rnd() * 0.3), s * (1.05 + rnd() * 0.25));
        dummy.updateMatrix();
        bushes.setMatrixAt(bCount, dummy.matrix);

        cShade.set(leafCols[Math.floor(rnd() * leafCols.length)]);
        cShade.offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.08);
        bushes.setColorAt(bCount, cShade);
        bCount++;
      }
    }
  }
  bushes.count = bCount;
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  group.add(bushes);

  // 2. Silver Oak Shade Trees (Grevillea robusta) — signature tall feathered canopy over Munnar tea
  const trunkGeo = (() => {
    const g = new THREE.CylinderGeometry(0.14, 0.28, 8.2, 8);
    g.translate(0, 4.1, 0);
    return g;
  })();
  const crownGeo = (() => {
    const parts = [];
    for (const [ox, oy, oz, rx, ry, rz] of [
      [0, 8.6, 0, 2.3, 1.35, 2.2],
      [-1.3, 7.6, 0.7, 1.65, 1.0, 1.55],
      [1.4, 7.8, -0.6, 1.55, 0.95, 1.5],
      [0.2, 9.7, 0.2, 1.45, 0.9, 1.4],
    ]) {
      const s = new THREE.IcosahedronGeometry(1, 1);
      s.scale(rx, ry, rz);
      s.translate(ox, oy, oz);
      parts.push(s);
    }
    return mergeGeometries(parts);
  })();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#8C7058',
    map: textures.teakWood,
    bumpMap: textures.woodBump,
    bumpScale: 0.14,
    roughness: 0.88,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: '#58A448',
    map: textures.teaFoliage,
    roughness: 0.76,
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
    const s = 0.8 + rnd() * 0.65;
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

  // 3. Mossy granite boulders & rock outcrops along river gorge & slopes
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#9D978E',
    map: textures.graniteMasonry,
    bumpMap: textures.stoneBump,
    bumpScale: 0.24,
    roughness: 0.86,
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

  // 4. Granite terrace retaining walls beside railway cuts (authentic Munnar estate engineering)
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#8E877B',
    map: textures.graniteMasonry,
    bumpMap: textures.stoneBump,
    bumpScale: 0.28,
    roughness: 0.88,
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

  // 5. Lush 3D Grass Tufts along rail shoulders & slopes (full GPU miniature-diorama density)
  const grassGeo = (() => {
    const parts = [];
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const blade = new THREE.ConeGeometry(0.055, 0.42, 4);
      blade.translate(0, 0.21, 0);
      blade.rotateZ(0.28);
      blade.rotateY(ang);
      parts.push(blade);
    }
    return mergeParts(parts);
  })();
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.76,
    metalness: 0.02,
  });
  const MAX_GRASS = 4200;
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, MAX_GRASS);
  grassMesh.castShadow = true;
  grassMesh.receiveShadow = true;
  const grassCols = ['#5DB842', '#7AD154', '#4B9934', '#8DDE5E', '#67BF48'];
  let gCount = 0;
  for (let i = 0; i < MAX_GRASS * 2 && gCount < MAX_GRASS; i++) {
    const z = 148 - rnd() * 575;
    if (Math.abs(z - RIVER_Z_ALUM) < 11 || Math.abs(z - CHASM_Z_1924) < 12) continue;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = (side > 0 ? 2.2 : 1.7) + Math.pow(rnd(), 1.8) * 18.0;
    const x = cx + side * off;
    const y = H(x, z);
    const s = 0.7 + rnd() * 0.95;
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

  // 6. Colorful Hillside Wildflowers (scarlet poppies, marigolds, highland daisies)
  const flowerGeo = new THREE.DodecahedronGeometry(0.088, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
  const MAX_FLOWERS = 1200;
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, MAX_FLOWERS);
  flowers.castShadow = true;
  flowers.receiveShadow = true;
  const flCols = ['#E8382E', '#F25238', '#F5B82E', '#FAF6EE', '#FF784F'];
  let fCount = 0;
  for (let i = 0; i < MAX_FLOWERS * 2 && fCount < MAX_FLOWERS; i++) {
    const z = 148 - rnd() * 570;
    if (Math.abs(z - RIVER_Z_ALUM) < 12 || Math.abs(z - CHASM_Z_1924) < 13) continue;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = (side > 0 ? 2.3 : 1.8) + Math.pow(rnd(), 1.6) * 16.0;
    const x = cx + side * off;
    const y = H(x, z);
    const s = 0.75 + rnd() * 0.9;
    dummy.position.set(x, y + 0.16 + rnd() * 0.14, z);
    dummy.rotation.set(rnd() * 2, rnd() * 2, rnd() * 2);
    dummy.scale.set(s, s * 0.65, s);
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

  // 7. Scattered 3D Pebbles & Crushed Gravel Chunks along rail bed & laterite shoulder
  const pebbleGeo = new THREE.DodecahedronGeometry(0.09, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
  const MAX_PEBBLES = 1800;
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, MAX_PEBBLES);
  pebbles.castShadow = true;
  pebbles.receiveShadow = true;
  const pebCols = ['#9C8A78', '#73685E', '#B89B7A', '#615B54', '#C9B398', '#87573C'];
  let pCount = 0;
  for (let i = 0; i < MAX_PEBBLES * 2 && pCount < MAX_PEBBLES; i++) {
    const z = 148 - rnd() * 568;
    if (Math.abs(z - RIVER_Z_ALUM) < 13 || Math.abs(z - CHASM_Z_1924) < 14) continue;
    const cx = railCenterX(z);
    const x = cx + (rnd() - 0.38) * 6.8;
    const y = H(x, z);
    const s = 0.45 + Math.pow(rnd(), 2.0) * 1.45;
    dummy.position.set(x, y + 0.03, z);
    dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    dummy.scale.set(s * 1.3, s * 0.58, s * 1.1);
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
