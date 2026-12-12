// Reusable historical props: K.D.H.P. CO. tea chest stacks, burlap sacks,
// British surveyor brass theodolite on wooden tripod, railway oil lanterns, and hand tools.

import * as THREE from 'three';
import { createScreenInkMaterial } from '../core/shaders.js';

export function buildHistoricalProps(scene, textures, inkRes = new THREE.Vector2(1080, 1920)) {
  const inkMat = createScreenInkMaterial(1.6, '#231614', inkRes);
  const addInk = (m) => {
    m.add(new THREE.Mesh(m.geometry, inkMat));
    return m;
  };

  const chestMat = new THREE.MeshStandardMaterial({
    color: '#D9B67E',
    map: textures.teaChest,
    bumpMap: textures.woodBump,
    bumpScale: 0.1,
    roughness: 0.82,
  });
  const sackMat = new THREE.MeshStandardMaterial({
    color: '#A88F68',
    map: textures.teakWood,
    bumpMap: textures.soilBump,
    bumpScale: 0.12,
    roughness: 0.92,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#754C2C',
    map: textures.teakWood,
    bumpMap: textures.woodBump,
    bumpScale: 0.14,
    roughness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#E3B946',
    metalness: 0.86,
    roughness: 0.24,
  });

  function createTeaChestStack(count = 5) {
    const g = new THREE.Group();
    const coords = [
      [-0.4, 0.34, 0, 0.1],
      [0.35, 0.34, 0.08, -0.18],
      [-0.05, 0.34, -0.68, 0.05],
      [0.02, 0.98, -0.1, 0.22],
      [-0.38, 0.98, -0.45, -0.12],
    ];
    for (let i = 0; i < Math.min(count, coords.length); i++) {
      const [x, y, z, ry] = coords[i];
      const box = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.68), chestMat));
      box.position.set(x, y, z);
      box.rotation.y = ry;
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);
    }
    return g;
  }

  function createSurveyorTheodolite() {
    const g = new THREE.Group();
    // 3 angled wooden tripod legs
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2;
      const leg = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 1.38, 6), woodMat));
      leg.position.set(Math.cos(ang) * 0.28, 0.65, Math.sin(ang) * 0.28);
      leg.rotation.z = Math.cos(ang) * 0.28;
      leg.rotation.x = -Math.sin(ang) * 0.28;
      leg.castShadow = true;
      g.add(leg);
    }
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.07, 12), brassMat);
    basePlate.position.y = 1.28;
    const scope = addInk(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.42, 12), brassMat));
    scope.rotation.x = Math.PI / 2;
    scope.position.y = 1.44;
    g.add(basePlate, scope);
    return g;
  }

  function createBlueprintEasel() {
    const g = new THREE.Group();
    const board = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.95, 0.06), woodMat));
    board.position.y = 1.35;
    board.rotation.x = -0.18;
    const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.84), new THREE.MeshBasicMaterial({ map: textures.surveyMap }));
    mapPlane.position.set(0, 1.35, 0.036);
    mapPlane.rotation.x = -0.18;
    for (const sx of [-0.48, 0.48]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 1.45, 6), woodMat);
      leg.position.set(sx, 0.72, 0);
      g.add(leg);
    }
    g.add(board, mapPlane);
    return g;
  }

  function createRailwayLantern() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 12), brassMat);
    const globe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.18, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.55, 0.65) })
    );
    globe.position.y = 0.13;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 12), brassMat);
    cap.position.y = 0.27;
    g.add(base, globe, cap);
    return g;
  }

  return {
    createTeaChestStack,
    createSurveyorTheodolite,
    createBlueprintEasel,
    createRailwayLantern,
    sackMat,
  };
}
