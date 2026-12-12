// Articulated 3D Indian Zebu Draught Bullock Team (paired in carved wooden neck yoke)
// Built specifically for the 1902 Kundala Valley Ewing Monorail:
// humped shoulder, curved horns with brass tip caps, swinging dewlap, segmented tail,
// brass neck bell, and 4-leg articulated walk cycle locked to ground distance (zero hoof slip).

import * as THREE from 'three';
import { createScreenInkMaterial } from '../core/shaders.js';

export function createBullockPair(scene, textures, inkRes = new THREE.Vector2(1080, 1920)) {
  const root = new THREE.Group();
  scene.add(root);

  const inkMat = createScreenInkMaterial(1.8, '#2A1612', inkRes);
  const addInk = (mesh) => {
    mesh.add(new THREE.Mesh(mesh.geometry, inkMat));
    return mesh;
  };

  const yokeWoodMat = new THREE.MeshStandardMaterial({
    color: '#754C2C',
    map: textures.teakWood,
    bumpMap: textures.woodBump,
    bumpScale: 0.14,
    roughness: 0.84,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#C8AA76', roughness: 0.92 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#E3B846', metalness: 0.88, roughness: 0.22 });

  function makeSingleBullock(coatHex, hornTilt = 1) {
    const ox = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.76, metalness: 0.02 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: '#332925', roughness: 0.48 });
    const hornMat = new THREE.MeshStandardMaterial({ color: '#EFE5CC', roughness: 0.35 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: '#29221F', roughness: 0.42 });

    // Torso barrel
    const body = addInk(new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), coatMat));
    body.scale.set(0.84, 0.88, 1.65);
    body.position.set(0, 0.96, 0);
    body.castShadow = true;
    ox.add(body);

    // Distinct Indian Zebu shoulder hump
    const hump = addInk(new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), coatMat));
    hump.scale.set(0.75, 1.05, 0.95);
    hump.position.set(0, 1.38, 0.38);
    hump.castShadow = true;
    ox.add(hump);

    // Dewlap fold under chest
    const dewlap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.42), coatMat);
    dewlap.position.set(0, 0.72, 0.56);
    dewlap.rotation.x = 0.25;
    ox.add(dewlap);

    // Head pivot (nods gently with stride)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.08, 0.74);
    ox.add(headGroup);

    const skull = addInk(new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), coatMat));
    skull.scale.set(0.78, 0.84, 1.32);
    skull.position.set(0, 0.0, 0.16);
    skull.rotation.x = 0.38;
    headGroup.add(skull);

    const muz = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), muzzleMat);
    muz.scale.set(0.88, 0.78, 1.05);
    muz.position.set(0, -0.14, 0.38);
    headGroup.add(muz);

    // Expressive eyes
    for (const sd of [-1, 1]) {
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
      eyeW.position.set(sd * 0.14, 0.06, 0.24);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#1A1311' }));
      pupil.position.set(sd * 0.155, 0.06, 0.26);
      headGroup.add(eyeW, pupil);

      // Drooping ear
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), coatMat);
      ear.scale.set(1.5, 0.45, 0.65);
      ear.position.set(sd * 0.24, 0.04, 0.08);
      ear.rotation.z = -sd * 0.35;
      headGroup.add(ear);

      // Sweeping lyre-shaped horns + brass tip caps
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sd * 0.11, 0.16, 0.08),
        new THREE.Vector3(sd * 0.24, 0.34, 0.12),
        new THREE.Vector3(sd * 0.20 * hornTilt, 0.52, 0.22),
      ]);
      const horn = addInk(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 10, 0.032, 7, false), hornMat));
      const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 8), brassMat);
      tipCap.position.set(sd * 0.20 * hornTilt, 0.54, 0.23);
      tipCap.rotation.x = 0.35;
      headGroup.add(horn, tipCap);
    }

    // Neck bell & collar strap
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 6, 18), ropeMat);
    collar.position.set(0, -0.08, -0.02);
    collar.rotation.x = Math.PI / 2 - 0.3;
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, -0.32, 0.08);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 10), brassMat);
    bell.position.y = -0.05;
    bellPivot.add(bell);
    headGroup.add(collar, bellPivot);

    // 4 Articulated Legs (upper + lower + hoof)
    const legs = [];
    const legAnchors = [
      { name: 'FL', x: 0.21, z: 0.48, phase: 0.0 },
      { name: 'FR', x: -0.21, z: 0.48, phase: 0.5 },
      { name: 'BL', x: 0.21, z: -0.46, phase: 0.5 },
      { name: 'BR', x: -0.21, z: -0.46, phase: 0.0 },
    ];
    for (const la of legAnchors) {
      const hip = new THREE.Group();
      hip.position.set(la.x, 0.78, la.z);
      const upper = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.058, 0.42, 8), coatMat));
      upper.position.y = -0.21;
      upper.castShadow = true;
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(0, -0.4, 0);
      const lower = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.38, 8), coatMat));
      lower.position.y = -0.19;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.07, 8), hoofMat);
      hoof.position.y = -0.38;
      knee.add(lower, hoof);
      hip.add(knee);
      ox.add(hip);
      legs.push({ hip, knee, phase: la.phase });
    }

    // Swishing tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 1.05, -0.74);
    const tailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.62, 6), coatMat);
    tailShaft.position.y = -0.31;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 7), muzzleMat);
    tuft.position.y = -0.64;
    tuft.rotation.x = Math.PI;
    tailPivot.add(tailShaft, tuft);
    ox.add(tailPivot);

    return { ox, headGroup, bellPivot, legs, tailPivot };
  }

  // Pair two bullocks side by side (white Kangayam bullock & russet brown bullock)
  const oxLeft = makeSingleBullock('#EAE2D3', 1.0);
  const oxRight = makeSingleBullock('#9A5B36', 0.94);
  oxLeft.ox.position.set(-0.56, 0, 0);
  oxRight.ox.position.set(0.56, 0, 0);
  root.add(oxLeft.ox, oxRight.ox);

  // Carved wooden neck yoke + vertical pegs + central harness ring
  const yoke = new THREE.Group();
  yoke.position.set(0, 1.18, 0.62);
  const beam = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 1.85, 10), yokeWoodMat));
  beam.rotation.z = Math.PI / 2;
  yoke.add(beam);
  for (const px of [-0.74, -0.38, 0.38, 0.74]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.38, 6), yokeWoodMat);
    peg.position.set(px, -0.18, 0);
    yoke.add(peg);
  }
  const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 14), brassMat);
  brassRing.position.set(0, -0.06, -0.04);
  yoke.add(brassRing);
  root.add(yoke);

  function updateGait(distanceMeters, timeSec) {
    // Stride wavelength = 1.35 m per full cycle so hooves match travel speed
    const cycle = distanceMeters / 1.35;
    for (const [idx, b] of [oxLeft, oxRight].entries()) {
      const off = idx * 0.25;
      for (const lg of b.legs) {
        const ph = (cycle + lg.phase + off) * Math.PI * 2;
        const swing = Math.sin(ph);
        lg.hip.rotation.x = swing * 0.42;
        lg.knee.rotation.x = Math.max(0, -Math.cos(ph)) * 0.48;
      }
      const headBob = Math.sin((cycle + off) * Math.PI * 4) * 0.045;
      b.headGroup.rotation.x = headBob;
      b.headGroup.rotation.y = Math.sin(timeSec * 1.4 + idx * 2.1) * 0.06;
      b.bellPivot.rotation.z = Math.sin(timeSec * 7.5 + idx) * 0.22;
      b.tailPivot.rotation.x = 0.22 + Math.sin(timeSec * 4.2 + idx * 1.7) * 0.14;
      b.tailPivot.rotation.z = Math.cos(timeSec * 3.1 + idx) * 0.24;
    }
    yoke.position.y = 1.18 + Math.sin(cycle * Math.PI * 4) * 0.025;
  }

  return {
    root,
    oxLeft,
    oxRight,
    yoke,
    updateGait,
  };
}
