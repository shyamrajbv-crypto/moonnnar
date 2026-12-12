// Historical Kundala Valley Railway stations & present-day landmarks:
// 1. Old Munnar Station (1902–1924) -> Tata Tea Regional Office (S12)
// 2. Mattupetty Halt (mid-valley mist stop)
// 3. Top Station Terminus (1908 Active -> S12 Overgrown Stone Ruins)

import * as THREE from 'three';
import { railCenterX, railBedY, CLIFF_Z } from './terrain.js';

export function buildStations(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const pbrStone = textures.pbr.stoneWall;
  const pbrWood = textures.pbr.wood;
  const pbrRoof = textures.pbr.corrugatedIron;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#5e6059',
    map: pbrStone.map,
    normalMap: pbrStone.normalMap,
    roughnessMap: pbrStone.roughnessMap,
    roughness: 0.88,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    color: '#a89f8d',
    normalMap: textures.pbr.dirt.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.86,
  });
  const teakMat = new THREE.MeshStandardMaterial({
    color: '#463020',
    map: pbrWood.map,
    normalMap: pbrWood.normalMap,
    roughnessMap: pbrWood.roughnessMap,
    roughness: 0.85,
  });
  const colonialRoofMat = new THREE.MeshStandardMaterial({
    color: '#6e2e24',
    map: pbrRoof.map,
    normalMap: pbrRoof.normalMap,
    roughnessMap: pbrRoof.roughnessMap,
    metalness: 0.35,
    roughness: 0.62,
  });
  const tataRoofMat = new THREE.MeshStandardMaterial({
    color: '#214733',
    map: pbrRoof.map,
    normalMap: pbrRoof.normalMap,
    roughnessMap: pbrRoof.roughnessMap,
    metalness: 0.35,
    roughness: 0.62,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#283d4d',
    metalness: 0.55,
    roughness: 0.16,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: '#1e3318',
    map: textures.pbr.leafyGrass.map,
    normalMap: textures.pbr.leafyGrass.normalMap,
    roughness: 0.82,
  });

  // =========================================================================
  // 1. MUNNAR STATION (z = 82) -> TATA TEA OFFICE (S12)
  // =========================================================================
  const munnarZ = 82;
  const munnarGroup = new THREE.Group();
  const mx = railCenterX(munnarZ);
  const my = railBedY(munnarZ);
  const myaw = Math.atan2(railCenterX(munnarZ - 2) - railCenterX(munnarZ + 2), -4);
  munnarGroup.position.set(mx - 6.2, my, munnarZ);
  munnarGroup.rotation.y = myaw + Math.PI;
  group.add(munnarGroup);

  // Raised granite platform & plinth
  const plat = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 20), stoneMat);
  plat.position.set(2.4, 0.36, 0);
  plat.receiveShadow = true;
  plat.castShadow = true;
  munnarGroup.add(plat);

  // Main colonial building body
  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.1, 14.5), plasterMat);
  mainHall.position.set(-1.1, 2.5, 0);
  mainHall.castShadow = true;
  mainHall.receiveShadow = true;
  munnarGroup.add(mainHall);

  // Dark teak Tudor-style timber framing strips
  for (const vz of [-6.8, -3.4, 0, 3.4, 6.8]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(6.3, 4.1, 0.18), teakMat);
    beam.position.set(-1.1, 2.5, vz);
    munnarGroup.add(beam);
  }
  const beltBeam = new THREE.Mesh(new THREE.BoxGeometry(6.35, 0.22, 14.7), teakMat);
  beltBeam.position.set(-1.1, 2.9, 0);
  munnarGroup.add(beltBeam);

  // Arched colonial windows on platform side
  for (const wz of [-4.8, -1.6, 1.6, 4.8]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.85, 1.15), teakMat);
    frame.position.set(2.02, 2.25, wz);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, 0.88), glassMat);
    pane.position.set(2.04, 2.25, wz);
    munnarGroup.add(frame, pane);
  }

  // Veranda pillars & canopy overhang
  for (const pz of [-6.4, -3.2, 0, 3.2, 6.4]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), teakMat);
    col.position.set(3.9, 2.3, pz);
    col.castShadow = true;
    munnarGroup.add(col);
  }

  // Pitched corrugated gable roof (swaps material between colonial red & Tata Tea green)
  const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 15.6), colonialRoofMat);
  roofLeft.position.set(-2.4, 5.55, 0);
  roofLeft.rotation.z = 0.44;
  roofLeft.castShadow = true;
  const roofRight = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 15.6), colonialRoofMat);
  roofRight.position.set(1.65, 5.05, 0);
  roofRight.rotation.z = -0.44;
  roofRight.castShadow = true;
  munnarGroup.add(roofLeft, roofRight);

  // Gables
  const gableGeo = new THREE.ConeGeometry(3.4, 1.65, 4);
  gableGeo.rotateY(Math.PI / 4);
  const gable = new THREE.Mesh(gableGeo, plasterMat);
  gable.scale.set(1.0, 1.0, 3.9);
  gable.position.set(-0.9, 5.3, 0);
  munnarGroup.add(gable);

  // Station clock dial
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 20), teakMat);
  clockRim.rotation.z = Math.PI / 2;
  clockRim.position.set(2.12, 4.15, 0);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), new THREE.MeshBasicMaterial({ color: '#FAF4E4' }));
  clockFace.rotation.y = Math.PI / 2;
  clockFace.position.set(2.2, 4.15, 0);
  munnarGroup.add(clockRim, clockFace);

  // Station Signboard (swaps MUNNAR STATION <-> TATA TEA OFFICE) placed prominently below veranda eaves
  const munnarSignMat = new THREE.MeshBasicMaterial({ map: textures.signMunnar1902 });
  const munnarSign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 4.6), munnarSignMat);
  munnarSign.position.set(4.12, 3.15, 0);
  munnarGroup.add(munnarSign);

  // =========================================================================
  // 2. MATTUPETTY HALT (z = -230)
  // =========================================================================
  const mattuZ = -230;
  const mattuGroup = new THREE.Group();
  mattuGroup.position.set(railCenterX(mattuZ) - 4.4, railBedY(mattuZ), mattuZ);
  mattuGroup.rotation.y = Math.atan2(railCenterX(mattuZ - 2) - railCenterX(mattuZ + 2), -4) + Math.PI;
  group.add(mattuGroup);

  const mattuPlat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 10), stoneMat);
  mattuPlat.position.set(1.5, 0.27, 0);
  mattuPlat.receiveShadow = true;
  const mattuShelter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 6.4), teakMat);
  mattuShelter.position.set(-0.4, 1.85, 0);
  mattuShelter.castShadow = true;
  const mattuRoof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.14, 7.2), colonialRoofMat);
  mattuRoof.position.set(0.3, 3.35, 0);
  mattuRoof.rotation.z = -0.24;
  const mattuSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.85, 3.2),
    new THREE.MeshBasicMaterial({ map: textures.signMattupetty })
  );
  mattuSign.position.set(2.1, 2.75, 0);
  mattuGroup.add(mattuPlat, mattuShelter, mattuRoof, mattuSign);

  // =========================================================================
  // 3. TOP STATION TERMINUS (z = -408): Active 1908 vs Overgrown Ruins (S12)
  // =========================================================================
  const topZ = CLIFF_Z + 14;
  const topActive = new THREE.Group();
  const topRuins = new THREE.Group();
  const tx = railCenterX(topZ);
  const ty = railBedY(topZ);
  const tyaw = Math.atan2(railCenterX(topZ - 2) - railCenterX(topZ + 2), -4);
  topActive.position.set(tx - 5.2, ty, topZ);
  topActive.rotation.y = tyaw + Math.PI;
  topRuins.position.copy(topActive.position);
  topRuins.rotation.copy(topActive.rotation);
  group.add(topActive, topRuins);

  // Active 1908 Top Station warehouse + sign
  const tsPlat = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.8, 13.0), stoneMat);
  tsPlat.position.set(2.0, 0.4, 0);
  const tsHall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 10.5), stoneMat);
  tsHall.position.set(-0.6, 2.6, 0);
  tsHall.castShadow = true;
  const tsRoof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 11.4), colonialRoofMat);
  tsRoof.position.set(-0.3, 4.75, 0);
  tsRoof.rotation.z = -0.28;
  const tsSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.0, 4.0),
    new THREE.MeshBasicMaterial({ map: textures.signTopStation })
  );
  tsSign.position.set(2.5, 3.3, 0);
  topActive.add(tsPlat, tsHall, tsRoof, tsSign);

  // Modern Ruins of Top Station (crumbled stone arches, moss-covered pillars, rusted anchor bolts)
  const rPlat = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.72, 13.0), stoneMat);
  rPlat.position.set(2.0, 0.36, 0);
  topRuins.add(rPlat);
  for (const [px, pz, h] of [
    [-1.6, -4.2, 3.1],
    [-1.6, 0.0, 2.3],
    [-1.6, 4.2, 3.4],
    [1.8, -3.5, 1.8],
    [1.8, 3.6, 2.5],
  ]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, h, 0.75), stoneMat);
    pil.position.set(px, 0.65 + h * 0.5, pz);
    pil.castShadow = true;
    topRuins.add(pil);
    const mossCap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), mossMat);
    mossCap.scale.set(1.1, 0.55, 1.1);
    mossCap.position.set(px, 0.65 + h, pz);
    topRuins.add(mossCap);
  }
  const brokenLintel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 4.6), stoneMat);
  brokenLintel.position.set(-1.6, 3.35, -2.1);
  brokenLintel.rotation.x = 0.08;
  topRuins.add(brokenLintel);
  topRuins.visible = false;

  return {
    group,
    munnarGroup,
    mattuGroup,
    topActive,
    topRuins,
    setEra(mode) {
      if (mode === 'modern') {
        roofLeft.material = tataRoofMat;
        roofRight.material = tataRoofMat;
        munnarSignMat.map = textures.signTataTea;
        munnarSignMat.needsUpdate = true;
        topActive.visible = false;
        topRuins.visible = true;
      } else {
        roofLeft.material = colonialRoofMat;
        roofRight.material = colonialRoofMat;
        munnarSignMat.map = textures.signMunnar1902;
        munnarSignMat.needsUpdate = true;
        topActive.visible = true;
        topRuins.visible = false;
      }
    },
  };
}
