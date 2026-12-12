// Top Station to Kottakudi (5 km Tamil Nadu valley drop) Aerial Ropeway:
// Steel drive gantry, giant spoked bullwheel, 5 downhill lattice pylon towers,
// twin tensioned steel cables, and 16 gliding tea-chest carriers.

import * as THREE from 'three';
import { catenaryPoint, lerp } from '../core/math.js';
import { H, railCenterX, railBedY, CLIFF_Z } from './terrain.js';

export function buildRopeway(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const pbrMetal = textures.pbr.rustyMetal;
  const pbrWood = textures.pbr.wood;

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#3b3735',
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalnessMap: pbrMetal.metalnessMap,
    metalness: 0.68,
    roughness: 0.52,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: '#6e2b20',
    normalMap: pbrMetal.normalMap,
    metalness: 0.42,
    roughness: 0.54,
  });
  const cableMat = new THREE.LineBasicMaterial({ color: '#1A1C20' });
  const chestMat = new THREE.MeshStandardMaterial({
    color: '#8C7456',
    map: textures.teaChest,
    normalMap: pbrWood.normalMap,
    roughnessMap: pbrWood.roughnessMap,
    roughness: 0.86,
  });

  const startX = railCenterX(CLIFF_Z);
  const startY = railBedY(CLIFF_Z);
  const startZ = CLIFF_Z - 2;

  // 1. Cliff-edge upper terminal gantry + spoked bullwheel
  const gantry = new THREE.Group();
  gantry.position.set(startX, startY, startZ);
  group.add(gantry);

  for (const sx of [-2.4, 2.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.4, 0.32), steelMat);
    leg.position.set(sx, 2.7, 0);
    leg.castShadow = true;
    gantry.add(leg);
  }
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 0.44), steelMat);
  crossBeam.position.set(0, 5.2, 0);
  gantry.add(crossBeam);

  // Giant horizontal bullwheel turning the haulage cable
  const bullWheel = new THREE.Group();
  bullWheel.position.set(0, 4.9, 0.3);
  const bwRim = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.11, 8, 28), wheelMat);
  bwRim.rotation.x = Math.PI / 2;
  bullWheel.add(bwRim);
  for (let k = 0; k < 6; k++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.3, 6), steelMat);
    sp.rotation.z = Math.PI / 2;
    sp.rotation.y = (k / 6) * Math.PI;
    bullWheel.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 12), steelMat);
  bullWheel.add(hub);
  gantry.add(bullWheel);

  // 2. Downhill lattice pylon towers descending toward Kottakudi in Tamil Nadu
  const towerPositions = [];
  for (let i = 0; i <= 5; i++) {
    const tz = startZ - i * 32;
    const tx = startX + Math.sin(i * 0.28) * 3.5;
    const ty = i === 0 ? startY : H(tx, tz);
    towerPositions.push({ x: tx, y: ty + 5.0, z: tz });
    if (i > 0) {
      const pylon = new THREE.Group();
      pylon.position.set(tx, ty, tz);
      for (const sx of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 5.4, 6), steelMat);
        leg.position.set(sx, 2.6, 0);
        leg.rotation.z = sx * 0.09;
        leg.castShadow = true;
        pylon.add(leg);
      }
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 0.26), steelMat);
      arm.position.set(0, 5.0, 0);
      pylon.add(arm);
      group.add(pylon);
    }
  }

  // 3. Twin tensioned haulage cables (left outgoing loaded, right returning)
  for (const cxOff of [-1.7, 1.7]) {
    const pts = [];
    for (let i = 0; i + 1 < towerPositions.length; i++) {
      const a = towerPositions[i];
      const b = towerPositions[i + 1];
      const p0 = { x: a.x + cxOff, y: a.y, z: a.z };
      const p1 = { x: b.x + cxOff, y: b.y, z: b.z };
      for (let k = 0; k <= 12; k++) {
        const pt = catenaryPoint(p0, p1, 1.2, k / 12);
        pts.push(new THREE.Vector3(pt.x, pt.y, pt.z));
      }
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
  }

  // Sample continuous cable curve helper
  function sampleCable(u, cxOff) {
    const segs = towerPositions.length - 1;
    const scaled = Math.max(0, Math.min(0.9999, u)) * segs;
    const idx = Math.floor(scaled);
    const localU = scaled - idx;
    const a = towerPositions[idx];
    const b = towerPositions[idx + 1];
    return catenaryPoint(
      { x: a.x + cxOff, y: a.y, z: a.z },
      { x: b.x + cxOff, y: b.y, z: b.z },
      1.2,
      localU
    );
  }

  // 4. 16 Suspended Steel Carrier Hangers carrying stenciled tea chests
  const carriers = [];
  for (let i = 0; i < 16; i++) {
    const cGroup = new THREE.Group();
    const clampGrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), steelMat);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 6), steelMat);
    arm.position.y = -0.68;
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.92), steelMat);
    cradle.position.y = -1.35;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.76), chestMat);
    chest.position.y = -0.98;
    chest.castShadow = true;
    cGroup.add(clampGrip, arm, cradle, chest);
    group.add(cGroup);
    carriers.push({
      mesh: cGroup,
      chest,
      lane: i % 2 === 0 ? -1.7 : 1.7,
      offset: (i / 16),
      loaded: i % 2 === 0,
    });
  }

  return {
    group,
    update(t, active = true) {
      group.visible = active;
      if (!active) return;
      bullWheel.rotation.y = t * 0.9;
      for (const c of carriers) {
        const dir = c.lane < 0 ? 1 : -1;
        const u = (((c.offset + t * 0.045 * dir) % 1) + 1) % 1;
        const pt = sampleCable(u, c.lane);
        c.mesh.position.set(pt.x, pt.y, pt.z);
        c.mesh.rotation.z = Math.sin(t * 2.1 + c.offset * 12) * 0.045;
        c.chest.visible = c.loaded;
      }
    },
  };
}
