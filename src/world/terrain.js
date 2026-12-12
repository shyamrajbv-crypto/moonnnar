// Munnar-to-Top Station 3D terrain heightfield, river channel, Kottakudi cliff escarpment,
// distant Western Ghats mountain silhouettes, and 1924 landslide displacement system.

import * as THREE from 'three';
import { fbm2D, ridged2D, smoothstep, lerp, clamp } from '../core/math.js';

export const TRACK_Z_START = 140;
export const TRACK_Z_END = -420; // Top Station cliff edge
export const RIVER_Z_ALUM = -165; // Aluminium Bridge river crossing
export const CHASM_Z_1924 = -295; // 1924 landslide & trestle bridge gorge
export const CLIFF_Z = -420; // Top Station -> Kottakudi drop-off

// Smoothly curving valley rail centerline X(z)
export function railCenterX(z) {
  if (z < CLIFF_Z) return railCenterX(CLIFF_Z);
  return (
    Math.sin(z * 0.011) * 14.0 +
    Math.sin(z * 0.023 + 0.8) * 5.2
  );
}

// Gentle climb from Munnar (y=0) toward Mattupetty and Top Station (y ~ 16m)
export function railBedY(z) {
  const progress = clamp((TRACK_Z_START - z) / (TRACK_Z_START - CLIFF_Z), 0, 1);
  return progress * 15.5;
}

// Terrain height H(x, z) calibrated so the railway sits on a carved shelf along Munnar slopes
export function H(x, z) {
  const cx = railCenterX(z);
  const dx = x - cx;
  const ax = Math.abs(dx);
  const baseRailY = railBedY(z);

  // Corridor flattening along the railway bed (wider on right side for 1902 Ewing dirt track)
  const rightBias = dx > 0 ? 3.8 : 2.6;
  const flatCorridor = smoothstep(rightBias, rightBias + 9.5, ax);

  // Rolling terraced Munnar tea hills rising away from the rail shelf
  const hillRise = Math.pow(Math.max(0, ax - 3.2), 1.24) * 0.34;
  const ridgeWave =
    fbm2D(x * 0.014, z * 0.014, 4, 2.05, 0.5, 1902) * 18.0 +
    ridged2D(x * 0.008, z * 0.008, 3, 2.1, 0.5, 707) * 24.0;

  // Asymmetric valley slope: steeper mountain wall on left (-x), open tea valley on right (+x)
  const valleySlope = dx < 0 ? Math.max(0, -dx - 4.0) * 0.28 : Math.max(0, dx - 6.0) * 0.08;

  let y = baseRailY + flatCorridor * (hillRise + valleySlope + ridgeWave * 0.42);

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

// Returns terrain height WITH 1924 landslide gouge & mudslide mound when floodLevel in [0,1]
export function H_flooded(x, z, floodLevel = 0) {
  let y = H(x, z);
  if (floodLevel <= 0.001) return y;
  const cx = railCenterX(z);
  const dx = x - cx;
  const dz = z - CHASM_Z_1924;
  // Upper mountain collapse scar on left (-x)
  const scar = Math.exp(-((dx + 22) * (dx + 22)) / 360 - (dz * dz) / 480);
  // Slumped debris pile choking the gorge near the broken rail
  const slump = Math.exp(-((dx - 2) * (dx - 2)) / 240 - ((dz + 5) * (dz + 5)) / 300);
  y -= scar * 9.5 * floodLevel;
  y += slump * 3.8 * floodLevel;
  return y;
}

export function buildTerrain(scene, textures, rimUniforms) {
  const group = new THREE.Group();
  scene.add(group);

  // Main high-resolution valley terrain grid focused densely around the railway corridor
  const NX = 190;
  const NZ = 320;
  const geo = new THREE.PlaneGeometry(1, 1, NX, NZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const basePositions = new Float32Array(pos.count * 3);

  const cGrassA = new THREE.Color('#74C34C');
  const cGrassB = new THREE.Color('#4C9934');
  const cLaterite = new THREE.Color('#BA6E4A');
  const cGranite = new THREE.Color('#958F86');
  const cMud = new THREE.Color('#8A5A3E');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2; // [-1, 1]
    const v = pos.getZ(i) + 0.5; // [0, 1] -> front (+z) to back (-z)
    // Non-linear X distribution: fine resolution near track, broad out to ±340m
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
      tmp.lerp(cLaterite, 0.85);
    } else if (isSteepCliff) {
      tmp.lerp(cGranite, 0.75);
    } else if (distFromRail < 6.5 && z >= CLIFF_Z) {
      tmp.lerp(cMud, 0.35);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  // Flip triangle winding if needed after Z-inversion
  const idx = geo.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const t = idx[i + 1];
    idx[i + 1] = idx[i + 2];
    idx[i + 2] = t;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.hillGrass,
    bumpMap: textures.soilBump,
    bumpScale: 0.55,
    roughness: 0.9,
    metalness: 0.02,
    vertexColors: true,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // Distant Western Ghats mountain rings (Anamudi & Kannan Devan peaks in layered atmospheric blue)
  const mountainRing = new THREE.Group();
  const ridgeCols = ['#5D7F6B', '#547B8C', '#6A8EB0', '#84A8CA'];
  for (let layer = 0; layer < 4; layer++) {
    const radius = 560 + layer * 240;
    const segs = 96;
    const rGeo = new THREE.CylinderGeometry(radius, radius + 55, 220 + layer * 60, segs, 6, true);
    const rp = rGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const vx = rp.getX(i);
      const vy = rp.getY(i);
      const vz = rp.getZ(i);
      const normY = clamp((vy + 110 + layer * 30) / (220 + layer * 60), 0, 1);
      if (normY > 0.25) {
        const ang = Math.atan2(vz, vx);
        const ridge =
          ridged2D(Math.cos(ang) * (2.5 + layer), Math.sin(ang) * (2.5 + layer), 4, 2.1, 0.5, 900 + layer * 17) *
          (140 + layer * 45);
        rp.setY(i, vy + ridge * normY - 40 - layer * 10);
      } else {
        rp.setY(i, -140);
      }
    }
    rGeo.computeVertexNormals();
    const rMat = new THREE.MeshBasicMaterial({
      color: ridgeCols[layer],
      side: THREE.BackSide,
      fog: true,
    });
    const ringMesh = new THREE.Mesh(rGeo, rMat);
    ringMesh.position.set(0, -15, -140);
    mountainRing.add(ringMesh);
  }
  group.add(mountainRing);

  // Landslide deformation updater (for 1924 flood collapse)
  let lastFlood = -1;
  function updateFloodDeform(floodLevel) {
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
          colAttr.setXYZ(i, 0.36, 0.22, 0.14); // freshly torn wet red mud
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
