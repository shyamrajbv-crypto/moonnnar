// 1908 2-foot Narrow-Gauge Railway conversion:
// Crushed granite ballast berm, full-width teak sleepers, twin steel rails (0.61m gauge),
// articulated mechanical semaphore signal, telegraph poles & sagging wires, and steam water tower.

import * as THREE from 'three';
import { catenaryPoint, clamp } from '../core/math.js';
import { H, CHASM_Z_1924 } from './terrain.js';

export const NARROW_GAUGE = 0.68; // 2ft visual narrow-gauge spacing

export function buildNarrowGaugeTrack(scene, spline, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const pbrGravel = textures.pbr.gravel;
  const pbrWood = textures.pbr.wood;
  const pbrMetal = textures.pbr.rustyMetal;

  const ballastMat = new THREE.MeshStandardMaterial({
    color: '#6e6a63',
    map: pbrGravel.map,
    normalMap: pbrGravel.normalMap,
    roughnessMap: pbrGravel.roughnessMap,
    roughness: 0.92,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: '#423022',
    map: pbrWood.map,
    normalMap: pbrWood.normalMap,
    roughnessMap: pbrWood.roughnessMap,
    roughness: 0.88,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: '#2b221e',
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalnessMap: pbrMetal.metalnessMap,
    metalness: 0.72,
    roughness: 0.62,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: '#7a8086',
    metalness: 0.88,
    roughness: 0.28,
  });

  const segLen = 2.5;
  const totalSegs = Math.floor(spline.totalLength / segLen);
  const ballastGeo = new THREE.BoxGeometry(1.75, 0.13, segLen + 0.04);
  const railGeo = new THREE.BoxGeometry(0.065, 0.12, segLen + 0.03);
  const crownGeo = new THREE.BoxGeometry(0.045, 0.008, segLen + 0.03);

  const ballastMesh = new THREE.InstancedMesh(ballastGeo, ballastMat, totalSegs);
  const leftRail = new THREE.InstancedMesh(railGeo, railMat, totalSegs);
  const rightRail = new THREE.InstancedMesh(railGeo, railMat, totalSegs);
  const leftCrown = new THREE.InstancedMesh(crownGeo, crownMat, totalSegs);
  const rightCrown = new THREE.InstancedMesh(crownGeo, crownMat, totalSegs);

  const slpStep = 0.62;
  const totalSlp = Math.floor(spline.totalLength / slpStep);
  const sleeperMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.32, 0.095, 0.18), sleeperMat, totalSlp);

  const dummy = new THREE.Object3D();
  const euler = new THREE.Euler();
  const q = new THREE.Quaternion();

  // Keep track intact before collapse, and hide central chasm segments if collapsed
  const chasmIndices = [];
  for (let i = 0; i < totalSegs; i++) {
    const s = (i + 0.5) * segLen;
    const f = spline.atDistance(s);
    euler.set(f.pitch, f.yaw, 0, 'YXZ');
    q.setFromEuler(euler);
    dummy.quaternion.copy(q);
    dummy.scale.set(1, 1, 1);

    dummy.position.set(f.pos.x, f.pos.y + 0.065, f.pos.z);
    dummy.updateMatrix();
    ballastMesh.setMatrixAt(i, dummy.matrix);

    const half = NARROW_GAUGE * 0.5;
    for (const [rm, cm, sx] of [
      [leftRail, leftCrown, -half],
      [rightRail, rightCrown, half],
    ]) {
      dummy.position.set(f.pos.x + f.right.x * sx, f.pos.y + 0.21, f.pos.z + f.right.z * sx);
      dummy.updateMatrix();
      rm.setMatrixAt(i, dummy.matrix);

      dummy.position.set(f.pos.x + f.right.x * sx, f.pos.y + 0.274, f.pos.z + f.right.z * sx);
      dummy.updateMatrix();
      cm.setMatrixAt(i, dummy.matrix);
    }
    if (Math.abs(f.pos.z - CHASM_Z_1924) < 13.5) {
      chasmIndices.push({ i, f, mat: dummy.matrix.clone() });
    }
  }

  for (let i = 0; i < totalSlp; i++) {
    const s = (i + 0.5) * slpStep;
    const f = spline.atDistance(s);
    euler.set(f.pitch, f.yaw, 0, 'YXZ');
    dummy.quaternion.setFromEuler(euler);
    dummy.position.set(f.pos.x, f.pos.y + 0.13, f.pos.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleeperMesh.setMatrixAt(i, dummy.matrix);
  }

  for (const m of [ballastMesh, sleeperMesh, leftRail, rightRail, leftCrown, rightCrown]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.needsUpdate = true;
    group.add(m);
  }

  // Telegraph poles & sagging dual wires running beside the valley track
  const poleMat = new THREE.MeshToonMaterial({ color: '#513726', map: textures.teakWood });
  const insMat = new THREE.MeshToonMaterial({ color: '#EAEFF2' });
  const wireMat = new THREE.LineBasicMaterial({ color: '#1F1B1D' });
  const wireAnchors = [];

  for (let s = 18; s < spline.totalLength - 18; s += 36) {
    const f = spline.atDistance(s);
    const px = f.pos.x - f.right.x * 3.4;
    const pz = f.pos.z - f.right.z * 3.4;
    const py = H(px, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8), poleMat);
    pole.position.set(px, py + 3.1, pz);
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.1), poleMat);
    arm.position.set(px, py + 5.75, pz);
    arm.rotation.y = f.yaw;
    group.add(arm);

    for (const ax of [-0.45, 0.45]) {
      const ix = px + f.right.x * ax;
      const iz = pz + f.right.z * ax;
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.13, 6), insMat);
      ins.position.set(ix, py + 5.88, iz);
      group.add(ins);
    }
    wireAnchors.push({ px, py: py + 5.92, pz, right: f.right });
  }

  for (const ax of [-0.45, 0.45]) {
    const pts = [];
    for (let i = 0; i + 1 < wireAnchors.length; i++) {
      const a = wireAnchors[i];
      const b = wireAnchors[i + 1];
      const p0 = { x: a.px + a.right.x * ax, y: a.py, z: a.pz + a.right.z * ax };
      const p1 = { x: b.px + b.right.x * ax, y: b.py, z: b.pz + b.right.z * ax };
      for (let k = 0; k <= 10; k++) {
        const pt = catenaryPoint(p0, p1, 0.48, k / 10);
        pts.push(new THREE.Vector3(pt.x, pt.y, pt.z));
      }
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  }

  // Mechanical Semaphore Signals (at Munnar exit & Mattupetty approach)
  const semaphores = [];
  for (const sDist of [95, 290, 460]) {
    const f = spline.atDistance(sDist);
    const sem = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.4, 8), new THREE.MeshToonMaterial({ color: '#EAE6DC' }));
    mast.position.y = 2.7;
    mast.castShadow = true;
    sem.add(mast);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshToonMaterial({ color: '#2E2B2A' }));
    finial.position.y = 5.45;
    sem.add(finial);

    const bladePivot = new THREE.Group();
    bladePivot.position.set(0, 4.9, 0.08);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.04), new THREE.MeshToonMaterial({ color: '#C63128' }));
    blade.position.x = 0.52;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.23, 0.046), new THREE.MeshToonMaterial({ color: '#F5F2EA' }));
    stripe.position.x = 0.85;
    bladePivot.add(blade, stripe);
    sem.add(bladePivot);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10), new THREE.MeshToonMaterial({ color: '#262426' }));
    lamp.position.set(-0.14, 4.88, 0);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: '#5AE85E' }));
    lens.position.set(-0.14, 4.88, 0.09);
    sem.add(lamp, lens);

    sem.position.set(f.pos.x + f.right.x * 1.4, f.pos.y, f.pos.z + f.right.z * 1.4);
    sem.rotation.y = f.yaw;
    group.add(sem);
    semaphores.push({ sem, bladePivot, lens });
  }

  // Riveted cast-iron Steam Locomotive Water Tower near Mattupetty (s ~ 260)
  {
    const f = spline.atDistance(260);
    const tower = new THREE.Group();
    const legMat = new THREE.MeshToonMaterial({ color: '#6E6962', map: textures.graniteMasonry });
    const tankMat = new THREE.MeshToonMaterial({ color: '#2D343C', map: textures.rivetedSteel });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 2.6), legMat);
    plinth.position.y = 1.7;
    plinth.castShadow = true;
    tower.add(plinth);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 2.1, 18), tankMat);
    tank.position.y = 4.45;
    tank.castShadow = true;
    tower.add(tank);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.52, 0.75, 18), new THREE.MeshToonMaterial({ color: '#9D3B2C', map: textures.corrugatedRoof }));
    roof.position.y = 5.85;
    tower.add(roof);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 1.65, 8), tankMat);
    spout.position.set(1.5, 3.6, 0);
    spout.rotation.z = -1.05;
    tower.add(spout);

    tower.position.set(f.pos.x - f.right.x * 2.5, f.pos.y, f.pos.z - f.right.z * 2.5);
    tower.rotation.y = f.yaw;
    group.add(tower);
  }

  return {
    group,
    setVisible(v) {
      group.visible = v;
    },
    setSemaphoreClear(clearRatio) {
      const ang = -0.78 * clamp(clearRatio, 0, 1);
      for (const s of semaphores) {
        s.bladePivot.rotation.z = ang;
        s.lens.material.color.set(clearRatio > 0.5 ? '#5AE85E' : '#F24838');
      }
    },
  };
}
