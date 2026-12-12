// Atmospheric weather, drifting Munnar valley mist, Mudirapuzha river & 1924 floodwaters,
// deterministic 3D monsoon rain streaks, floating flood debris, and storm lightning rig.

import * as THREE from 'three';
import { mulberry32, clamp, lerp } from '../core/math.js';
import { createRiverMaterial } from '../core/shaders.js';
import { H, railCenterX, RIVER_Z_ALUM, CHASM_Z_1924 } from './terrain.js';

export function buildWeatherAndWater(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);
  const rnd = mulberry32(192407);

  // 1. Mudirapuzha River & 1924 Flood Gorge Water Surface
  const riverMat = createRiverMaterial();
  const riverGeo = new THREE.PlaneGeometry(180, 32, 32, 18);
  riverGeo.rotateX(-Math.PI / 2);

  const riverAlum = new THREE.Mesh(riverGeo, riverMat);
  riverAlum.position.set(railCenterX(RIVER_Z_ALUM), -1.8, RIVER_Z_ALUM);
  group.add(riverAlum);

  const riverChasm = new THREE.Mesh(riverGeo, riverMat);
  riverChasm.position.set(railCenterX(CHASM_Z_1924), 2.5, CHASM_Z_1924);
  group.add(riverChasm);

  // 2. Drifting valley mist clouds hovering low between tea hills
  const mistMat = new THREE.MeshBasicMaterial({
    map: textures.steamPuff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    color: '#F2F7FC',
  });
  const mistRibbons = [];
  for (let i = 0; i < 42; i++) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(24 + rnd() * 28, 9 + rnd() * 8), mistMat);
    const z = 120 - rnd() * 580;
    const cx = railCenterX(z);
    const side = rnd() < 0.5 ? -1 : 1;
    const x = cx + side * (16 + rnd() * 75);
    const y = H(x, z) + 3.5 + rnd() * 9;
    sp.position.set(x, y, z);
    group.add(sp);
    mistRibbons.push({
      mesh: sp,
      baseX: x,
      speed: (rnd() > 0.5 ? 1 : -1) * (0.6 + rnd() * 1.1),
      phase: rnd() * 6.28,
    });
  }

  // 3. Deterministic 3D Monsoon Rain Streaks (active in S10–S11)
  const RAIN_COUNT = 1600;
  const rainGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.35, 4);
  const rainMat = new THREE.MeshBasicMaterial({
    color: '#C8DCF0',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  const rainSeeds = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainSeeds.push({
      ox: (rnd() - 0.5) * 42,
      oy: rnd() * 28,
      oz: (rnd() - 0.5) * 48,
      speed: 22 + rnd() * 12,
    });
  }
  rainMesh.visible = false;
  group.add(rainMesh);

  // 4. Floating uprooted logs & muddy boulders rushing down the 1924 flood gorge
  const debrisGroup = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({
    color: '#5B3922',
    map: textures.teakWood,
    bumpMap: textures.woodBump,
    bumpScale: 0.15,
    roughness: 0.86,
  });
  const mudRockMat = new THREE.MeshStandardMaterial({
    color: '#6A4E3C',
    map: textures.graniteMasonry,
    bumpMap: textures.stoneBump,
    bumpScale: 0.2,
    roughness: 0.88,
  });
  const floodDebris = [];
  for (let i = 0; i < 18; i++) {
    const isLog = i % 2 === 0;
    const m = isLog
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.2 + rnd() * 1.8, 7), logMat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + rnd() * 0.55, 0), mudRockMat);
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
    update(t, cameraPos, { flood = 0, rain = 0, mistOpacity = 0.34, fogColor = '#C9E1EE', fogNear = 28, fogFar = 420 } = {}) {
      riverMat.uniforms.uTime.value = t;
      riverMat.uniforms.uFlood.value = flood;
      riverMat.uniforms.uFogColor.value.set(fogColor);
      riverMat.uniforms.uFogNear.value = fogNear;
      riverMat.uniforms.uFogFar.value = fogFar;

      // Raise floodwater level dramatically in 1924 chasm
      riverAlum.position.y = lerp(-1.8, 2.2, flood);
      riverChasm.position.y = lerp(2.5, 8.8, flood);

      mistMat.opacity = mistOpacity;
      for (const m of mistRibbons) {
        m.mesh.position.x = m.baseX + Math.sin(t * 0.18 + m.phase) * 7.5;
        m.mesh.lookAt(cameraPos.x, m.mesh.position.y, cameraPos.z);
      }

      rainMesh.visible = rain > 0.02;
      if (rainMesh.visible) {
        rainMat.opacity = 0.45 * rain;
        for (let i = 0; i < RAIN_COUNT; i++) {
          const rs = rainSeeds[i];
          const yFall = ((rs.oy - t * rs.speed) % 28 + 28) % 28;
          dummy.position.set(
            cameraPos.x + rs.ox + (28 - yFall) * 0.16,
            cameraPos.y - 8 + yFall,
            cameraPos.z + rs.oz - 12
          );
          dummy.rotation.set(0, 0, -0.22);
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
