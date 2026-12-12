// Munnar-to-Top Station 3D terrain heightfield, river channel, Kottakudi cliff escarpment,
// layered Western Ghats mountain ridge silhouettes, and 1924 landslide wet-mud deformation.

import * as THREE from 'three';
import { fbm2D, ridged2D, smoothstep, lerp, clamp } from '../core/math.js';

export const TRACK_Z_START = 140;
export const TRACK_Z_END = -420;
export const RIVER_Z_ALUM = -165;
export const CHASM_Z_1924 = -295;
export const CLIFF_Z = -420;

export function railCenterX(z) {
  if (z < CLIFF_Z) return railCenterX(CLIFF_Z);
  return Math.sin(z * 0.011) * 14.0 + Math.sin(z * 0.023 + 0.8) * 5.2;
}

export function railBedY(z) {
  const progress = clamp((TRACK_Z_START - z) / (TRACK_Z_START - CLIFF_Z), 0, 1);
  return progress * 15.5;
}

export function H(x, z) {
  const cx = railCenterX(z);
  const dx = x - cx;
  const ax = Math.abs(dx);
  const baseRailY = railBedY(z);

  const rightBias = dx > 0 ? 3.8 : 2.6;
  const flatCorridor = smoothstep(rightBias, rightBias + 9.5, ax);

  const hillRise = Math.pow(Math.max(0, ax - 3.2), 1.24) * 0.34;
  const ridgeWave =
    fbm2D(x * 0.014, z * 0.014, 4, 2.05, 0.5, 1902) * 18.0 +
    ridged2D(x * 0.008, z * 0.008, 3, 2.1, 0.5, 707) * 24.0;

  const valleySlope = dx < 0 ? Math.max(0, -dx - 4.0) * 0.28 : Math.max(0, dx - 6.0) * 0.08;
  // Subtle micro-undulation away from flat railway shelf
  const microBump = fbm2D(x * 0.14, z * 0.14, 2, 2.0, 0.5, 311) * 0.38 * flatCorridor;

  let y = baseRailY + flatCorridor * (hillRise + valleySlope + ridgeWave * 0.42) + microBump;

  // 1. Mudirapuzha River gorge at Aluminium Bridge (z ~ -165)
  const riverDist = Math.abs(z - (RIVER_Z_ALUM + Math.sin(x * 0.03) * 7.0));
  const riverCut = 1.0 - smoothstep(4.5, 18.0, riverDist);
  y -= riverCut * 8.2;

  // 2. 1924 Trestle Bridge mountain gorge (z ~ -295)
  const chasmDist = Math.abs(z - (CHASM_Z_1924 + Math.cos(x * 0.025) * 6.0));
  const chasmCut = 1.0 - smoothstep(5.5, 21.0, chasmDist);
  y -= chasmCut * 11.5;

  // 3. Top Station sheer cliff escarpment dropping toward Kottakudi, Tamil Nadu (z < -420)
  if (z < CLIFF_Z) {
    const dropU = smoothstep(CLIFF_Z, CLIFF_Z - 95, z);
    const cliffNoise = fbm2D(x * 0.025, z * 0.025, 3, 2.0, 0.5, 515) * 14.0;
    y -= dropU * 98.0 + dropU * cliffNoise;
  }

  return y;
}

export function H_flooded(x, z, floodLevel = 0) {
  let y = H(x, z);
  if (floodLevel <= 0.001) return y;
  const cx = railCenterX(z);
  const dx = x - cx;
  const dz = z - CHASM_Z_1924;
  const scar = Math.exp(-((dx + 22) * (dx + 22)) / 360 - (dz * dz) / 480);
  const slump = Math.exp(-((dx - 2) * (dx - 2)) / 240 - ((dz + 5) * (dz + 5)) / 300);
  y -= scar * 9.5 * floodLevel;
  y += slump * 3.8 * floodLevel;
  return y;
}

export function buildTerrain(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const NX = 190;
  const NZ = 320;
  const geo = new THREE.PlaneGeometry(1, 1, NX, NZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const basePositions = new Float32Array(pos.count * 3);

  // Dark, desaturated documentary Munnar palette (tinted on top of red_dirt_mud_01 albedo)
  const cGrassA = new THREE.Color('#344e2a');
  const cGrassB = new THREE.Color('#22351b');
  const cLaterite = new THREE.Color('#6b4834');
  const cGranite = new THREE.Color('#5a5d58');
  const cMud = new THREE.Color('#4d392b');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2;
    const v = pos.getZ(i) + 0.5;
    const xOffset = Math.sign(u) * (Math.abs(u) * 28.0 + Math.pow(Math.abs(u), 2.3) * 320.0);
    const z = lerp(195, -620, v);
    const cx = railCenterX(z);
    const x = cx + xOffset;
    const y = H(x, z);

    pos.setXYZ(i, x, y, z);
    basePositions[i * 3] = x;
    basePositions[i * 3 + 1] = y;
    basePositions[i * 3 + 2] = z;

    const n = fbm2D(x * 0.08, z * 0.08, 3, 2.0, 0.5, 42);
    const distFromRail = Math.abs(x - cx);
    const onLateritePath = distFromRail < 3.6 && z <= TRACK_Z_START && z >= CLIFF_Z;
    const isSteepCliff = z < CLIFF_Z - 6 || Math.abs(z - RIVER_Z_ALUM) < 10 || Math.abs(z - CHASM_Z_1924) < 12;

    tmp.copy(cGrassB).lerp(cGrassA, clamp(0.5 + n * 0.7, 0, 1));
    if (onLateritePath) {
      tmp.lerp(cLaterite, 0.88);
    } else if (isSteepCliff) {
      tmp.lerp(cGranite, 0.82);
    } else if (distFromRail < 6.5 && z >= CLIFF_Z) {
      tmp.lerp(cMud, 0.55);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  const idx = geo.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const t = idx[i + 1];
    idx[i + 1] = idx[i + 2];
    idx[i + 2] = t;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const pbrDirt = textures.pbr.dirt;
  const terrainMat = new THREE.MeshStandardMaterial({
    color: '#d4ccc4',
    map: pbrDirt.map,
    normalMap: pbrDirt.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: pbrDirt.roughnessMap,
    roughness: 0.86,
    metalness: 0.02,
    vertexColors: true,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // Layered dark Western Ghats mountain ridge silhouettes fading into FogExp2 mist
  const mountainRing = new THREE.Group();
  const ridgeCols = ['#2a3538', '#39464b', '#4b5a60', '#5e6d73'];
  for (let layer = 0; layer < 4; layer++) {
    const radius = 540 + layer * 230;
    const segs = 112;
    const rGeo = new THREE.CylinderGeometry(radius, radius + 60, 230 + layer * 65, segs, 6, true);
    const rp = rGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const vx = rp.getX(i);
      const vy = rp.getY(i);
      const vz = rp.getZ(i);
      const normY = clamp((vy + 115 + layer * 32) / (230 + layer * 65), 0, 1);
      if (normY > 0.22) {
        const ang = Math.atan2(vz, vx);
        const ridge =
          ridged2D(Math.cos(ang) * (2.6 + layer), Math.sin(ang) * (2.6 + layer), 4, 2.1, 0.5, 900 + layer * 17) *
          (145 + layer * 45);
        rp.setY(i, vy + ridge * normY - 40 - layer * 10);
      } else {
        rp.setY(i, -145);
      }
    }
    rGeo.computeVertexNormals();
    const rMat = new THREE.MeshStandardMaterial({
      color: ridgeCols[layer],
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.BackSide,
      fog: true,
    });
    const ringMesh = new THREE.Mesh(rGeo, rMat);
    ringMesh.position.set(0, -18, -140);
    mountainRing.add(ringMesh);
  }
  group.add(mountainRing);

  let lastFlood = -1;
  function updateFloodDeform(floodLevel) {
    // Make mud banks visibly wet & reflective during the 1924 flood
    terrainMat.roughness = lerp(0.86, 0.22, clamp(floodLevel * 1.15, 0, 1));
    const q = Math.round(floodLevel * 200) / 200;
    if (q === lastFlood) return;
    lastFlood = q;
    const attr = geo.attributes.position;
    const colAttr = geo.attributes.color;
    for (let i = 0; i < attr.count; i++) {
      const bx = basePositions[i * 3];
      const by = basePositions[i * 3 + 1];
      const bz = basePositions[i * 3 + 2];
      if (q > 0 && Math.abs(bz - CHASM_Z_1924) < 65 && Math.abs(bx - railCenterX(bz)) < 65) {
        const ny = H_flooded(bx, bz, q);
        attr.setY(i, ny);
        const dy = Math.abs(ny - by);
        if (dy > 0.25) {
          colAttr.setXYZ(i, 0.22, 0.14, 0.09); // dark torn wet mud
        }
      } else {
        attr.setY(i, by);
      }
    }
    attr.needsUpdate = true;
    colAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return {
    group,
    terrainMesh,
    mountainRing,
    updateFloodDeform,
  };
}
