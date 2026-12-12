// Atmospheric weather, drifting volumetric-style valley mist layers, Mudirapuzha river &
// dark churning 1924 floodwaters (#3b2e22), fine diagonal monsoon rain streaks, and flood debris.

import * as THREE from 'three';
import { mulberry32, lerp } from '../core/math.js';
import { createRiverMaterial } from '../core/shaders.js';
import { H, railCenterX, RIVER_Z_ALUM, CHASM_Z_1924 } from './terrain.js';

export function buildWeatherAndWater(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);
  const rnd = mulberry32(192407);

  // 1. Mudirapuzha River & 1924 Flood Gorge Water Surface
  const riverMat = createRiverMaterial();
  const riverGeo = new THREE.PlaneGeometry(180, 34, 40, 24);
  riverGeo.rotateX(-Math.PI / 2);

  const riverAlum = new THREE.Mesh(riverGeo, riverMat);
  riverAlum.position.set(railCenterX(RIVER_Z_ALUM), -1.8, RIVER_Z_ALUM);
  group.add(riverAlum);

  const riverChasm = new THREE.Mesh(riverGeo, riverMat);
  riverChasm.position.set(railCenterX(CHASM_Z_1924), 2.5, CHASM_Z_1924);
  group.add(riverChasm);

  // 2. Drifting volumetric-style valley mist planes hovering through slopes & gorges
  const mistMat = new THREE.MeshBasicMaterial({
    map: textures.steamPuff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    color: '#9aa8ad',
  });
  const mistRibbons = [];
  for (let i = 0; i < 64; i++) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(28 + rnd() * 34, 10 + rnd() * 10), mistMat);
    const z = 135 - rnd() * 610;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const x = cx + side * (12 + rnd() * 88);
    const y = H(x, z) + 2.5 + rnd() * 11;
    sp.position.set(x, y, z);
    group.add(sp);
    mistRibbons.push({
      mesh: sp,
      baseX: x,
      speed: (rnd() > 0.5 ? 1 : -1) * (0.4 + rnd() * 0.9),
      phase: rnd() * 6.28,
    });
  }

  // 3. Fine Diagonal Monsoon Rain Streaks (subtle cinematic rain instead of thick white dashes)
  const RAIN_COUNT = 2400;
  const rainGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 1.65, 3);
  const rainMat = new THREE.MeshBasicMaterial({
    color: '#8fa0aa',
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  const rainSeeds = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainSeeds.push({
      ox: (rnd() - 0.5) * 40,
      oy: rnd() * 28,
      oz: (rnd() - 0.5) * 46,
      speed: 24 + rnd() * 14,
    });
  }
  rainMesh.visible = false;
  group.add(rainMesh);

  // 4. Floating uprooted logs & muddy boulders rushing down the 1924 flood gorge
  const debrisGroup = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({
    color: '#524234',
    map: textures.pbr.bark.map,
    normalMap: textures.pbr.bark.normalMap,
    roughnessMap: textures.pbr.bark.roughnessMap,
    roughness: 0.35, // wet log sheen
  });
  const mudRockMat = new THREE.MeshStandardMaterial({
    color: '#4a4138',
    map: textures.pbr.mossyRock.map,
    normalMap: textures.pbr.mossyRock.normalMap,
    roughnessMap: textures.pbr.mossyRock.roughnessMap,
    roughness: 0.25, // wet soaked boulders
  });
  const floodDebris = [];
  for (let i = 0; i < 20; i++) {
    const isLog = i % 2 === 0;
    const m = isLog
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2 + rnd() * 1.8, 7), logMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + rnd() * 0.5, 1), mudRockMat);
    m.castShadow = true;
    debrisGroup.add(m);
    floodDebris.push({
      mesh: m,
      phase: rnd(),
      speed: 0.16 + rnd() * 0.14,
      zOff: (rnd() - 0.5) * 14,
      spin: new THREE.Vector3(rnd() * 3, rnd() * 3, rnd() * 3),
    });
  }
  debrisGroup.visible = false;
  group.add(debrisGroup);

  const dummy = new THREE.Object3D();

  return {
    group,
    riverMat,
    update(t, cameraPos, { flood = 0, rain = 0, mistOpacity = 0.34, fogColor = '#9aa8ad', fogDensity = 0.014, sunDir, sunColor } = {}) {
      riverMat.uniforms.uTime.value = t;
      riverMat.uniforms.uFlood.value = flood;
      riverMat.uniforms.uFogColor.value.set(fogColor);
      riverMat.uniforms.uFogDensity.value = fogDensity;
      if (sunDir) riverMat.uniforms.uSunDir.value.copy(sunDir);
      if (sunColor) riverMat.uniforms.uSunCol.value.set(sunColor);

      riverAlum.position.y = lerp(-1.8, 2.2, flood);
      riverChasm.position.y = lerp(2.5, 8.8, flood);

      mistMat.color.set(fogColor);
      mistMat.opacity = mistOpacity;
      for (const m of mistRibbons) {
        m.mesh.position.x = m.baseX + Math.sin(t * 0.16 + m.phase) * 7.5;
        m.mesh.lookAt(cameraPos.x, m.mesh.position.y, cameraPos.z);
      }

      rainMesh.visible = rain > 0.02;
      if (rainMesh.visible) {
        rainMat.opacity = 0.28 * rain;
        for (let i = 0; i < RAIN_COUNT; i++) {
          const rs = rainSeeds[i];
          const yFall = ((rs.oy - t * rs.speed) % 28 + 28) % 28;
          dummy.position.set(
            cameraPos.x + rs.ox + (28 - yFall) * 0.18,
            cameraPos.y - 8 + yFall,
            cameraPos.z + rs.oz - 12
          );
          dummy.rotation.set(0, 0, -0.24);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          rainMesh.setMatrixAt(i, dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      debrisGroup.visible = flood > 0.15;
      if (debrisGroup.visible) {
        const cx = railCenterX(CHASM_Z_1924);
        for (const d of floodDebris) {
          const u = ((d.phase + t * d.speed) % 1 + 1) % 1;
          const xPos = lerp(cx - 45, cx + 48, u);
          d.mesh.position.set(xPos, riverChasm.position.y + 0.15 + Math.sin(t * 7 + d.phase * 10) * 0.35, CHASM_Z_1924 + d.zOff);
          d.mesh.rotation.set(d.spin.x * t, d.spin.y * t, d.spin.z * t);
        }
      }
    },
  };
}
