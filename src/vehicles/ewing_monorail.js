// 1902 Kundala Valley Ewing Monorail Carriage (historically accurate asymmetric balance wheel):
// - Small double-flanged steel guide wheels (r = 0.24m) riding on the single iron rail (x = 0)
// - Huge spoked balance wheel (r = 0.78m) running on the parallel laterite mud track (x = +1.38m)
// - Timber flatbed carrying stenciled K.D.H.P. CO. tea chests + swinging brass kerosene lamp + bullock drawbar.

import * as THREE from 'three';
import { createScreenInkMaterial } from '../core/shaders.js';

export const SMALL_RAIL_WHEEL_R = 0.24;
export const BIG_BALANCE_WHEEL_R = 0.78;
// Negative local X maps to world +X (the open valley dirt track) when travelling north (-Z, yaw ~ PI)
export const OUTRIGGER_OFFSET_X = -1.38;

export function createEwingMonorail(scene, textures, inkRes = new THREE.Vector2(1080, 1920)) {
  const root = new THREE.Group();
  scene.add(root);

  const inkMat = createScreenInkMaterial(1.6, '#231614', inkRes);
  const addInk = (mesh) => {
    mesh.add(new THREE.Mesh(mesh.geometry, inkMat));
    return mesh;
  };

  const timberMat = new THREE.MeshStandardMaterial({
    color: '#885835',
    map: textures.teakWood,
    bumpMap: textures.woodBump,
    bumpScale: 0.14,
    roughness: 0.84,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: '#5A3822',
    map: textures.teakWood,
    bumpMap: textures.woodBump,
    bumpScale: 0.14,
    roughness: 0.86,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#464E56',
    map: textures.rivetedSteel,
    bumpMap: textures.metalBump,
    bumpScale: 0.08,
    metalness: 0.72,
    roughness: 0.36,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#E6BA45',
    metalness: 0.88,
    roughness: 0.22,
  });
  const chestMat = new THREE.MeshStandardMaterial({
    color: '#D9B57A',
    map: textures.teaChest,
    bumpMap: textures.woodBump,
    bumpScale: 0.1,
    roughness: 0.82,
  });

  // 1. Main longitudinal timber chassis beam above the single central rail
  const spineBeam = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 3.7), darkWoodMat));
  spineBeam.position.set(0, 0.62, 0);
  spineBeam.castShadow = true;
  root.add(spineBeam);

  // Timber cargo platform deck shifted slightly toward outrigger side
  const deck = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 3.3), timberMat));
  deck.position.set(-0.26, 0.78, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  root.add(deck);

  // Slatted wooden side rails around the tea cargo bed
  for (const sx of [-0.98, 0.46]) {
    for (const pz of [-1.45, -0.5, 0.5, 1.45]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), darkWoodMat);
      post.position.set(sx, 1.12, pz);
      root.add(post);
    }
    for (const py of [1.05, 1.35]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 3.1), timberMat);
      slat.position.set(sx, py, 0);
      root.add(slat);
    }
  }

  // 2. Two Small Double-Flanged Cast-Iron Wheels on the single rail (x = 0, r = 0.24m)
  const smallWheels = [];
  for (const wz of [-1.25, 1.25]) {
    const wGroup = new THREE.Group();
    wGroup.position.set(0, 0.264 + SMALL_RAIL_WHEEL_R, wz);

    // Central tread + inner & outer guide flanges
    const tread = addInk(new THREE.Mesh(new THREE.CylinderGeometry(SMALL_RAIL_WHEEL_R, SMALL_RAIL_WHEEL_R, 0.11, 20), ironMat));
    tread.rotation.z = Math.PI / 2;
    wGroup.add(tread);

    for (const fx of [-0.065, 0.065]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(SMALL_RAIL_WHEEL_R + 0.045, SMALL_RAIL_WHEEL_R + 0.045, 0.02, 20), ironMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.x = fx;
      wGroup.add(flange);
    }
    // Visible spokes/bolts so rotation is crisp in ECU shot S06
    for (let k = 0; k < 6; k++) {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.035), brassMat);
      const a = (k / 6) * Math.PI * 2;
      bolt.position.set(0, Math.sin(a) * 0.13, Math.cos(a) * 0.13);
      wGroup.add(bolt);
    }

    // Iron axle box bracket dropping down from spineBeam
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.18), ironMat);
    bracket.position.set(0, 0.62 - (0.264 + SMALL_RAIL_WHEEL_R), wz);
    root.add(bracket, wGroup);
    smallWheels.push(wGroup);
  }

  // 3. Heavy Steel Outrigger Axle & Diagonal Struts to the HUGE Balance Wheel (x = +1.38m)
  const axleY = BIG_BALANCE_WHEEL_R; // sits directly on the parallel dirt path (y=0.06 + r)
  const outriggerAxle = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, Math.abs(OUTRIGGER_OFFSET_X) + 0.35, 10), ironMat));
  outriggerAxle.rotation.z = Math.PI / 2;
  outriggerAxle.position.set(OUTRIGGER_OFFSET_X * 0.5, axleY, 0);
  root.add(outriggerAxle);

  for (const sz of [-0.75, 0.75]) {
    const strutLen = Math.hypot(OUTRIGGER_OFFSET_X, sz);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, strutLen), ironMat);
    strut.position.set(OUTRIGGER_OFFSET_X * 0.48, axleY + 0.04, sz * 0.5);
    strut.rotation.y = Math.atan2(OUTRIGGER_OFFSET_X, -sz);
    root.add(strut);
  }

  // Huge 12-spoked Iron-Rimmed Balance Wheel (r = 0.78m)
  const bigWheel = new THREE.Group();
  bigWheel.position.set(OUTRIGGER_OFFSET_X, axleY, 0);
  const rimIron = addInk(new THREE.Mesh(new THREE.TorusGeometry(BIG_BALANCE_WHEEL_R - 0.04, 0.055, 10, 32), ironMat));
  rimIron.rotation.y = Math.PI / 2;
  rimIron.castShadow = true;
  const felloeWood = new THREE.Mesh(new THREE.TorusGeometry(BIG_BALANCE_WHEEL_R - 0.09, 0.045, 8, 32), timberMat);
  felloeWood.rotation.y = Math.PI / 2;
  const hub = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 14), ironMat));
  hub.rotation.z = Math.PI / 2;
  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), brassMat);
  hubCap.position.x = -0.12;
  bigWheel.add(rimIron, felloeWood, hub, hubCap);

  for (let k = 0; k < 12; k++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, (BIG_BALANCE_WHEEL_R - 0.12) * 2, 7), timberMat);
    spoke.rotation.x = (k / 12) * Math.PI;
    spoke.castShadow = true;
    bigWheel.add(spoke);
  }
  root.add(bigWheel);

  // 4. Stacked Kannan Devan Tea Chests & Rope Lashings on the Deck
  const chestLayouts = [
    [-0.55, 1.12, -0.82, 0.62, 0.56, 0.62],
    [0.10, 1.12, -0.80, 0.60, 0.56, 0.60],
    [-0.55, 1.12, 0.0, 0.62, 0.58, 0.62],
    [0.08, 1.12, 0.02, 0.60, 0.56, 0.60],
    [-0.56, 1.12, 0.82, 0.62, 0.56, 0.62],
    [0.06, 1.12, 0.84, 0.58, 0.54, 0.58],
    [-0.26, 1.68, -0.35, 0.60, 0.52, 0.58],
    [-0.24, 1.68, 0.38, 0.58, 0.52, 0.58],
  ];
  for (const [cx, cy, cz, w, h, d] of chestLayouts) {
    const chest = addInk(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), chestMat));
    chest.position.set(cx, cy, cz);
    chest.castShadow = true;
    chest.receiveShadow = true;
    root.add(chest);
  }

  // 5. Swinging Brass Kerosene Headlamp on Front Post
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), ironMat);
  lampPost.position.set(0, 1.25, 1.68);
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 10), brassMat);
  lampBody.position.set(0, 1.72, 1.72);
  const lampGlass = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: '#FFE588' }));
  lampGlass.position.set(0, 1.72, 1.80);
  root.add(lampPost, lampBody, lampGlass);

  // 6. Curved Timber Drawbar Pole connecting forward to the Bullocks' neck yoke
  const drawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.25, 0.72, 1.75),
    new THREE.Vector3(-0.85, 0.88, 2.35),
    new THREE.Vector3(OUTRIGGER_OFFSET_X, 1.16, 3.05),
  ]);
  const drawbar = addInk(new THREE.Mesh(new THREE.TubeGeometry(drawCurve, 14, 0.045, 7, false), darkWoodMat));
  root.add(drawbar);

  return {
    root,
    smallWheels,
    bigWheel,
    updateMotion(distanceMeters, timeSec) {
      // Exact angular roll = distance / radius (small wheels spin 3.25x faster than big wheel!)
      const smallTheta = distanceMeters / SMALL_RAIL_WHEEL_R;
      const bigTheta = distanceMeters / BIG_BALANCE_WHEEL_R;
      for (const sw of smallWheels) {
        sw.rotation.x = smallTheta;
      }
      bigWheel.rotation.x = bigTheta;
      // Gentle suspension rock along rough mountain rail
      root.rotation.z = Math.sin(timeSec * 3.8) * 0.014;
    },
  };
}
