// 1908 Kundala Valley Narrow-Gauge 0-4-2T Steam Locomotive + Coupled Tea Wagons & Coach
// Features riveted boiler, brass bands, flared smokestack, side water tanks, glowing firebox,
// animated coupling rods driven by exact wheel rotation (s / R), and volumetric steam plumes.

import * as THREE from 'three';

export const LOCO_WHEEL_R = 0.36;

export function createSteamTrain(scene, textures) {
  const addInk = (mesh) => mesh;
  const pbrMetal = textures.pbr.rustyMetal;
  const pbrWood = textures.pbr.wood;

  const boilerMat = new THREE.MeshStandardMaterial({
    color: '#34393f',
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalnessMap: pbrMetal.metalnessMap,
    metalness: 0.72,
    roughness: 0.45,
  });
  const tankGreenMat = new THREE.MeshStandardMaterial({
    color: '#224532',
    map: pbrMetal.map,
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalness: 0.32,
    roughness: 0.48,
  });
  const redFrameMat = new THREE.MeshStandardMaterial({
    color: '#72261e',
    normalMap: pbrMetal.normalMap,
    roughnessMap: pbrMetal.roughnessMap,
    metalness: 0.24,
    roughness: 0.52,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#a8873a',
    metalness: 0.88,
    roughness: 0.28,
  });
  const steelTireMat = new THREE.MeshStandardMaterial({
    color: '#889098',
    metalness: 0.88,
    roughness: 0.26,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#523825',
    map: pbrWood.map,
    normalMap: pbrWood.normalMap,
    roughnessMap: pbrWood.roughnessMap,
    roughness: 0.85,
  });
  const coachMat = new THREE.MeshStandardMaterial({
    color: '#6e3424',
    map: pbrWood.map,
    normalMap: pbrWood.normalMap,
    roughnessMap: pbrWood.roughnessMap,
    roughness: 0.72,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#9c9689',
    normalMap: textures.pbr.corrugatedIron.normalMap,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const coalMat = new THREE.MeshStandardMaterial({
    color: '#1b1e22',
    map: textures.coal,
    normalMap: textures.pbr.mossyRock.normalMap,
    roughness: 0.88,
  });

  // =========================================================================
  // 1. 0-4-2T NARROW-GAUGE STEAM LOCOMOTIVE
  // =========================================================================
  const loco = new THREE.Group();
  scene.add(loco);

  // Chassis & buffer beams (y = 0.274 is rail top)
  const frame = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, 4.4), redFrameMat));
  frame.position.set(0, 0.72, 0);
  frame.castShadow = true;
  loco.add(frame);

  // Front cowcatcher wedge
  const cow = addInk(new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.75, 4), redFrameMat));
  cow.rotation.y = Math.PI / 4;
  cow.rotation.x = Math.PI / 2;
  cow.scale.set(1.1, 1.0, 0.55);
  cow.position.set(0, 0.52, 2.38);
  loco.add(cow);

  // Cylindrical boiler & riveted smokebox
  const boiler = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 2.15, 22), boilerMat));
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 1.34, 0.45);
  boiler.castShadow = true;
  loco.add(boiler);

  const smokebox = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.72, 22), boilerMat));
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 1.34, 1.75);
  loco.add(smokebox);

  // Polished brass boiler bands
  for (const bz of [-0.35, 0.25, 0.85, 1.38]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.468, 0.022, 8, 24), brassMat);
    band.position.set(0, 1.34, bz);
    loco.add(band);
  }

  // Tall flared copper-capped smokestack
  const stack = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.82, 16), boilerMat));
  stack.position.set(0, 2.08, 1.75);
  const stackLip = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16), brassMat);
  stackLip.rotation.x = Math.PI / 2;
  stackLip.position.set(0, 2.48, 1.75);
  loco.add(stack, stackLip);

  // Brass steam dome & whistle
  const dome = addInk(new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), brassMat));
  dome.scale.set(1, 1.25, 1);
  dome.position.set(0, 1.82, 0.55);
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8), brassMat);
  whistle.position.set(0.18, 1.92, -0.35);
  loco.add(dome, whistle);

  // Side saddle water tanks (K.V.R. colonial green)
  for (const sx of [-0.52, 0.52]) {
    const tank = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 1.85), tankGreenMat));
    tank.position.set(sx, 1.24, 0.4);
    tank.castShadow = true;
    loco.add(tank);
  }

  // Open Cab + curved roof + glowing firebox
  const cabBack = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.25, 0.14), tankGreenMat));
  cabBack.position.set(0, 1.48, -1.75);
  const cabFront = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.25, 0.12), tankGreenMat));
  cabFront.position.set(0, 1.48, -0.62);
  for (const sx of [-0.63, 0.63]) {
    const wall = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 1.2), tankGreenMat));
    wall.position.set(sx, 1.2, -1.18);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.65, 6), boilerMat);
    post.position.set(sx, 1.82, -1.18);
    loco.add(wall, post);
  }
  const cabRoof = addInk(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.45, 16, 1, true, -0.75, 1.5), roofMat));
  cabRoof.rotation.z = Math.PI / 2;
  cabRoof.rotation.y = Math.PI / 2;
  cabRoof.position.set(0, 1.25, -1.18);
  const fireboxGlow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: '#FF7B1C' }));
  fireboxGlow.position.set(0, 1.1, -0.78);
  // Coal bunker pile behind cab
  const coalPile = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), coalMat);
  coalPile.scale.set(1.25, 0.52, 0.65);
  coalPile.position.set(0, 1.56, -1.55);
  // Gold number plate on cab side (like Segment Zero top6.webp!)
  for (const sx of [-0.695, 0.695]) {
    const numPlate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.34), brassMat);
    numPlate.position.set(sx, 1.15, -1.18);
    loco.add(numPlate);
  }
  loco.add(cabBack, cabFront, cabRoof, fireboxGlow, coalPile);

  // Bright brass headlamp with warm HDR glow
  const headLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.24, 12), brassMat);
  headLamp.rotation.x = Math.PI / 2;
  headLamp.position.set(0, 1.88, 2.08);
  const headLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.0) })
  );
  headLens.position.set(0, 1.88, 2.2);
  loco.add(headLamp, headLens);

  // 4 Driving Wheels (r = 0.36m) + 2 Trailing Pony Wheels + Reciprocating Connecting Rods
  const driveWheels = [];
  const rods = [];
  for (const wz of [0.9, -0.1]) {
    for (const sx of [-0.42, 0.42]) {
      const wg = new THREE.Group();
      wg.position.set(sx, 0.274 + LOCO_WHEEL_R, wz);
      const rim = addInk(new THREE.Mesh(new THREE.CylinderGeometry(LOCO_WHEEL_R, LOCO_WHEEL_R, 0.1, 20), redFrameMat));
      rim.rotation.z = Math.PI / 2;
      const tire = new THREE.Mesh(new THREE.TorusGeometry(LOCO_WHEEL_R - 0.015, 0.028, 8, 24), steelTireMat);
      tire.rotation.y = Math.PI / 2;
      wg.add(rim, tire);
      for (let k = 0; k < 8; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, LOCO_WHEEL_R * 1.8, 0.03), redFrameMat);
        sp.rotation.x = (k / 8) * Math.PI;
        wg.add(sp);
      }
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 8), brassMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(sx > 0 ? 0.06 : -0.06, -0.16, 0);
      wg.add(pin);
      loco.add(wg);
      driveWheels.push(wg);
    }
  }
  for (const sx of [-0.49, 0.49]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 1.18), boilerMat);
    rod.position.set(sx, 0.274 + LOCO_WHEEL_R - 0.16, 0.4);
    loco.add(rod);
    rods.push({ rod, baseX: sx, baseY: 0.274 + LOCO_WHEEL_R - 0.16, baseZ: 0.4 });
  }
  for (const sx of [-0.4, 0.4]) {
    const pony = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 16), redFrameMat));
    pony.rotation.z = Math.PI / 2;
    pony.position.set(sx, 0.274 + 0.24, -1.4);
    loco.add(pony);
    driveWheels.push(pony);
  }

  // Multi-layered Dark Coal Smoke + White Steam Puff Emitters attached in world space
  const steamMat = new THREE.MeshBasicMaterial({
    map: textures.steamPuff,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const smokeMat = new THREE.MeshBasicMaterial({
    map: textures.coalSmoke,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const steamPuffs = [];
  for (let i = 0; i < 32; i++) {
    const isDarkSmoke = i % 2 === 0;
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 1.2),
      (isDarkSmoke ? smokeMat : steamMat).clone()
    );
    p.visible = false;
    scene.add(p);
    steamPuffs.push({ mesh: p, isDark: isDarkSmoke });
  }

  // =========================================================================
  // 2. COUPLED WOODEN TEA WAGON & PASSENGER COACH
  // =========================================================================
  function makeCarriage(isCoach = false) {
    const car = new THREE.Group();
    const body = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.15, 3.6), isCoach ? coachMat : woodMat));
    body.position.set(0, 1.18, 0);
    body.castShadow = true;
    car.add(body);

    const roof = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.8, 16, 1, true, -0.75, 1.5), roofMat));
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.set(0, 1.04, 0);
    car.add(roof);

    if (isCoach) {
      for (const wz of [-1.1, -0.35, 0.35, 1.1]) {
        for (const sx of [-0.63, 0.63]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.48, 0.42), new THREE.MeshBasicMaterial({ color: '#FFD97D' }));
          win.position.set(sx, 1.28, wz);
          car.add(win);
        }
      }
    }
    const carWheels = [];
    for (const wz of [-1.15, 1.15]) {
      for (const sx of [-0.4, 0.4]) {
        const w = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 14), boilerMat));
        w.rotation.z = Math.PI / 2;
        w.position.set(sx, 0.274 + 0.24, wz);
        car.add(w);
        carWheels.push(w);
      }
    }
    scene.add(car);
    return { car, carWheels };
  }

  const wagon = makeCarriage(false);
  const coach = makeCarriage(true);

  function placeOnSpline(spline, sDist, timeSec, cameraPos, whistleStrength = 0) {
    const setTransform = (obj, sPos) => {
      const f = spline.atDistance(sPos);
      obj.position.set(f.pos.x, f.pos.y, f.pos.z);
      obj.rotation.set(f.pitch, f.yaw, 0, 'YXZ');
      return f;
    };

    const fLoco = setTransform(loco, sDist);
    setTransform(wagon.car, Math.max(2, sDist - 4.5));
    setTransform(coach.car, Math.max(2, sDist - 8.7));

    // Wheel rotation & connecting rod orbit strictly from track distance
    const theta = sDist / LOCO_WHEEL_R;
    for (const w of driveWheels) w.rotation.x = theta;
    for (const w of [...wagon.carWheels, ...coach.carWheels]) w.rotation.x = sDist / 0.24;

    const crankY = -Math.cos(theta) * 0.16;
    const crankZ = Math.sin(theta) * 0.16;
    for (const r of rods) {
      r.rod.position.set(r.baseX, 0.274 + LOCO_WHEEL_R + crankY, r.baseZ + crankZ);
    }

    // Multi-layered dark coal smoke + white steam puffs trailing backward from chimney top
    const stackWorld = new THREE.Vector3(0, 2.58, 1.75).applyMatrix4(loco.matrixWorld);
    for (let i = 0; i < steamPuffs.length; i++) {
      const { mesh: p, isDark } = steamPuffs[i];
      const age = ((timeSec * 1.35 + i / steamPuffs.length) % 1 + 1) % 1;
      p.visible = loco.visible;
      if (!p.visible) continue;
      const driftBack = age * (isDark ? 9.5 : 6.8);
      p.position.set(
        stackWorld.x - fLoco.tan.x * driftBack + Math.sin(timeSec * 2.6 + i) * (0.28 + age * 0.45),
        stackWorld.y + age * (isDark ? 4.8 : 3.6) + whistleStrength * age * 1.5,
        stackWorld.z - fLoco.tan.z * driftBack + (isDark ? 0.12 : -0.08)
      );
      const sc = (isDark ? 0.72 : 0.52) + age * (isDark ? 3.2 : 2.3 + whistleStrength * 1.3);
      p.scale.set(sc, sc, 1);
      p.material.opacity = (1 - age) * (isDark ? 0.66 : 0.54 + whistleStrength * 0.25);
      p.lookAt(cameraPos);
    }
  }

  return {
    loco,
    wagon: wagon.car,
    coach: coach.car,
    placeOnSpline,
    setVisible(v) {
      loco.visible = v;
      wagon.car.visible = v;
      coach.car.visible = v;
      for (const p of steamPuffs) if (!v) p.mesh.visible = false;
    },
  };
}
