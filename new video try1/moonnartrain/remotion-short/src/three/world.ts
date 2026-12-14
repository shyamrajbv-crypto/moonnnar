import * as THREE from 'three';
import {
  createAoStripTexture,
  createCorrugatedTinTextures,
  createGlowSpriteTexture,
  createMudTrackTextures,
  createRustIronTextures,
  createStoneTextures,
  createTeaTextures,
  createWoodTextures,
} from './textures';
import { createSignTexture } from './signs';
import { CharacterCard, CharacterPose, drawCharacterToCanvas, secondOrderStep } from './character';

interface ActorInstance {
  card: CharacterCard;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  sprite: THREE.Sprite;
  basePos: [number, number, number];
  scale: [number, number];
}

export interface WorldController {
  root: THREE.Group;
  update: (frame: number, scene: THREE.Scene) => void;
  dispose: () => void;
}

function makeCharacterActor(
  card: CharacterCard,
  pos: [number, number, number],
  heightMeters = 1.65
): ActorInstance {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const w = heightMeters * 0.5;
  sprite.scale.set(w, heightMeters, 1);
  sprite.position.set(pos[0], pos[1] + heightMeters * 0.46, pos[2]);

  return { card, canvas, ctx, tex, sprite, basePos: pos, scale: [w, heightMeters] };
}

function addSign(
  parent: THREE.Object3D,
  title: string,
  subtitle: string,
  pos: [number, number, number],
  rotY = 0,
  size: [number, number] = [2.4, 1.05],
  postHeight = 1.5,
  style?: { bg?: string; border?: string; fg?: string; sub?: string }
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.y = rotY;

  const tex = createSignTexture(title, subtitle, style);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], 0.08),
    [
      new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.85 }),
    ]
  );
  board.position.y = postHeight;
  board.castShadow = true;
  g.add(board);

  if (postHeight > 0.2) {
    const postMat = new THREE.MeshStandardMaterial({ color: '#3a271b', roughness: 0.9 });
    for (const sx of [-size[0] * 0.36, size[0] * 0.36]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, postHeight, 8), postMat);
      post.position.set(sx, postHeight * 0.5, -0.04);
      g.add(post);
    }
  }

  parent.add(g);
  return g;
}

function addPracticalLantern(
  parent: THREE.Object3D,
  pos: [number, number, number],
  glowTex: THREE.CanvasTexture,
  color = '#ffbe63',
  intensity = 3.5,
  distance = 9
): THREE.PointLight {
  const lampGroup = new THREE.Group();
  lampGroup.position.set(pos[0], pos[1], pos[2]);

  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.26, 8),
    new THREE.MeshStandardMaterial({ color: '#221b18', metalness: 0.6, roughness: 0.4 })
  );
  lampGroup.add(housing);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 10),
    new THREE.MeshBasicMaterial({ color })
  );
  bulb.position.y = -0.06;
  lampGroup.add(bulb);

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sprite.scale.set(1.6, 1.6, 1);
  sprite.position.y = -0.06;
  lampGroup.add(sprite);

  const light = new THREE.PointLight(color, intensity, distance, 1.6);
  light.position.set(0, -0.1, 0.2);
  lampGroup.add(light);

  parent.add(lampGroup);
  return light;
}

export function buildMunnarWorld(): WorldController {
  const root = new THREE.Group();

  // Shared procedural PBR textures
  const wood = createWoodTextures('#7c502e', '#492a14', 2, 2);
  const darkWood = createWoodTextures('#4f3320', '#2b180c', 2, 2);
  const rust = createRustIronTextures(2, 2);
  const stone = createStoneTextures('#6c706a', 3, 2);
  const tea = createTeaTextures(18, 8);
  const mud = createMudTrackTextures(36, 2);
  const tin = createCorrugatedTinTextures('#66747d', 4, 2);
  const glowTex = createGlowSpriteTexture('#ffca74');
  const aoTex = createAoStripTexture();

  const woodMat = new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bumpMap, bumpScale: 0.04, roughness: 0.82 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkWood.map, bumpMap: darkWood.bumpMap, bumpScale: 0.05, roughness: 0.88 });
  const rustMat = new THREE.MeshStandardMaterial({ map: rust.map, bumpMap: rust.bumpMap, bumpScale: 0.04, metalness: 0.55, roughness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#454a4f', metalness: 0.72, roughness: 0.42 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#c89b3c', metalness: 0.85, roughness: 0.28 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stone.map, bumpMap: stone.bumpMap, bumpScale: 0.06, roughness: 0.9 });
  const teaMat = new THREE.MeshStandardMaterial({ map: tea.map, bumpMap: tea.bumpMap, bumpScale: 0.06, roughness: 0.85 });
  const mudMat = new THREE.MeshStandardMaterial({ map: mud.map, bumpMap: mud.bumpMap, bumpScale: 0.05, roughness: 0.94 });
  const tinMat = new THREE.MeshStandardMaterial({ map: tin.map, bumpMap: tin.bumpMap, bumpScale: 0.04, metalness: 0.35, roughness: 0.55 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: '#e8dec8', roughness: 0.85 });
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });

  // Global sun + hemi light
  const hemi = new THREE.HemisphereLight('#b5dcff', '#2a4228', 0.85);
  root.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2d6', 2.0);
  sun.position.set(20, 35, 18);
  sun.castShadow = true;
  root.add(sun);

  // Continuous valley floor & rolling Munnar tea hills
  const valleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(520, 90), mudMat);
  valleyFloor.rotation.x = -Math.PI / 2;
  valleyFloor.position.set(220, -0.02, 0);
  valleyFloor.receiveShadow = true;
  root.add(valleyFloor);

  // Layered tea hills in background (-Z)
  for (let i = 0; i < 16; i++) {
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(28 + (i % 3) * 10, 18 + (i % 4) * 5, 12),
      teaMat
    );
    hill.scale.set(1.6, 1, 0.85);
    hill.position.set(i * 32 - 15, 6, -24 - (i % 2) * 14);
    root.add(hill);
  }

  // Tea bushes lining both sides of the corridor (kept clear of camera lanes)
  for (let x = -5; x < 430; x += 4.2) {
    if ((x > 78 && x < 105) || (x > 296 && x < 318) || (x > 368 && x < 396)) continue;
    for (const z of [-3.2 - (x % 3) * 0.6, -5.8]) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 + ((x * 7) % 5) * 0.15, 1), teaMat);
      bush.scale.set(1.3, 0.72, 1.1);
      bush.position.set(x, 0.55, z);
      root.add(bush);
    }
  }

  // ==========================================================
  // ZONE A (0..50): HOOK & BURIED LINE
  // ==========================================================
  const zoneA = new THREE.Group();
  root.add(zoneA);
  // Single rusted rail + half-buried sleepers
  const buriedRail = new THREE.Mesh(new THREE.BoxGeometry(44, 0.1, 0.11), rustMat);
  buriedRail.position.set(22, 0.05, 0);
  zoneA.add(buriedRail);
  for (let x = 2; x < 42; x += 1.1) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.9), darkWoodMat);
    sl.position.set(x, 0.015, 0);
    sl.rotation.y = Math.sin(x) * 0.06;
    zoneA.add(sl);
    if (x % 3 < 1.5) {
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), teaMat);
      moss.scale.set(1.4, 0.45, 1.2);
      moss.position.set(x + 0.2, 0.06, (x % 2 === 0 ? 0.12 : -0.14));
      zoneA.add(moss);
    }
  }

  // ==========================================================
  // ZONE B (75..145): 1902 MUNNAR STATION & EWING MONORAIL
  // ==========================================================
  const zoneB = new THREE.Group();
  root.add(zoneB);

  // Station building at x=88..96, z=-3.2
  const st1902 = new THREE.Group();
  st1902.position.set(91, 0, -3.2);
  const platform = new THREE.Mesh(new THREE.BoxGeometry(14, 0.45, 3.2), stoneMat);
  platform.position.set(0, 0.22, 1.1);
  st1902.add(platform);
  const aoPlat = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.5), aoMat);
  aoPlat.rotation.x = -Math.PI / 2;
  aoPlat.position.set(0, 0.01, 2.85);
  st1902.add(aoPlat);

  const stBody = new THREE.Mesh(new THREE.BoxGeometry(10, 3.2, 3.2), creamWallMat);
  stBody.position.set(0, 2.0, -0.4);
  st1902.add(stBody);
  const stRoof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 1.4, 4), tinMat);
  stRoof.rotation.y = Math.PI / 4;
  stRoof.scale.set(1.25, 1, 0.65);
  stRoof.position.set(0, 4.2, -0.4);
  st1902.add(stRoof);
  zoneB.add(st1902);

  addSign(zoneB, 'MUNNAR', 'EST. 1902 · KUNDALA VALLEY', [91, 0, -1.6], 0, [3.0, 1.1], 3.3);
  addPracticalLantern(zoneB, [87.2, 2.6, -1.4], glowTex);
  addPracticalLantern(zoneB, [94.8, 2.6, -1.4], glowTex);

  // Tea chests stacked on platform
  for (let i = 0; i < 6; i++) {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.55), woodMat);
    chest.position.set(88.5 + (i % 3) * 0.72, 0.72 + Math.floor(i / 3) * 0.56, -1.7);
    chest.rotation.y = (i % 2) * 0.12;
    zoneB.add(chest);
  }

  // Survey stake planted at x=87.2
  const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.85, 8), woodMat);
  stake.position.set(87.2, 0.4, 0.15);
  zoneB.add(stake);

  // Single Ewing Monorail iron rail (z = -0.35) + parallel dirt track (z = +0.45)
  const ewingRail = new THREE.Mesh(new THREE.BoxGeometry(62, 0.12, 0.1), steelMat);
  ewingRail.position.set(112, 0.06, -0.35);
  zoneB.add(ewingRail);

  // Ewing Monorail Trolley + Bullocks group (moves along +X)
  const ewingGroup = new THREE.Group();
  ewingGroup.position.set(112, 0, 0);
  zoneB.add(ewingGroup);

  // Trolley flatbed frame
  const trolleyBed = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 1.1), woodMat);
  trolleyBed.position.set(0, 0.52, -0.05);
  ewingGroup.add(trolleyBed);
  // Tea chests on trolley
  for (let i = 0; i < 3; i++) {
    const tc = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.52), woodMat);
    tc.position.set(-0.9 + i * 0.88, 0.88, -0.12);
    ewingGroup.add(tc);
  }

  // Small flanged wheel on the iron rail (z = -0.35)
  const smallWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16), steelMat);
  smallWheel.rotation.x = Math.PI / 2;
  smallWheel.position.set(-0.85, 0.24, -0.35);
  ewingGroup.add(smallWheel);
  const smallWheel2 = smallWheel.clone();
  smallWheel2.position.set(0.85, 0.24, -0.35);
  ewingGroup.add(smallWheel2);

  // GIANT 5-foot spoked balance wheel on the dirt track (z = +0.48)
  const bigWheel = new THREE.Group();
  bigWheel.position.set(0, 0.78, 0.48);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 10, 28), steelMat);
  bigWheel.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 12), brassMat);
  hub.rotation.x = Math.PI / 2;
  bigWheel.add(hub);
  for (let s = 0; s < 8; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.48, 6), woodMat);
    spoke.rotation.z = (s * Math.PI) / 4;
    bigWheel.add(spoke);
  }
  ewingGroup.add(bigWheel);

  // Bullocks pulling the trolley
  const bullockMat = new THREE.MeshStandardMaterial({ color: '#8f5a38', roughness: 0.88 });
  const hornMat = new THREE.MeshStandardMaterial({ color: '#e8dec6', roughness: 0.5 });
  const bullockLegs: THREE.Mesh[] = [];
  for (const bz of [-0.36, 0.36]) {
    const bull = new THREE.Group();
    bull.position.set(3.2, 0, bz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.75, 0.52), bullockMat);
    body.position.y = 0.85;
    bull.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.4), bullockMat);
    head.position.set(0.82, 1.02, 0);
    bull.add(head);
    for (const hz of [-0.16, 0.16]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34, 6), hornMat);
      horn.position.set(0.9, 1.32, hz);
      horn.rotation.z = -0.35;
      bull.add(horn);
    }
    for (const lx of [-0.48, 0.48]) {
      for (const lz of [-0.16, 0.16]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 6), bullockMat);
        leg.position.set(lx, 0.28, lz);
        bull.add(leg);
        bullockLegs.push(leg);
      }
    }
    ewingGroup.add(bull);
  }
  // Wooden yoke + tow bar
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 1.15), darkWoodMat);
  yoke.position.set(3.6, 1.18, 0);
  ewingGroup.add(yoke);
  const towBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), darkWoodMat);
  towBar.rotation.z = Math.PI / 2;
  towBar.position.set(2.3, 0.75, 0);
  ewingGroup.add(towBar);

  addSign(zoneB, 'EWING MONORAIL', '1 RAIL + 1 BALANCE WHEEL', [127.4, 0, -0.9], -0.15, [2.7, 1.1], 1.75);

  // Nilgiri Tahr on rock ledge near villagers (x=134, z=-1.3)
  const rockLedge = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), stoneMat);
  rockLedge.scale.set(1.5, 0.8, 1.1);
  rockLedge.position.set(134.2, 0.35, -1.5);
  zoneB.add(rockLedge);
  const tahrGroup = new THREE.Group();
  tahrGroup.position.set(134.1, 0.85, -1.5);
  const tahrMat = new THREE.MeshStandardMaterial({ color: '#4d4642', roughness: 0.9 });
  const tahrBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.36), tahrMat);
  tahrBody.position.y = 0.48;
  tahrGroup.add(tahrBody);
  const tahrHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.24), tahrMat);
  tahrHead.position.set(-0.48, 0.72, 0.05);
  tahrGroup.add(tahrHead);
  for (const hz of [-0.08, 0.08]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.26, 6), hornMat);
    h.position.set(-0.42, 0.96, hz);
    h.rotation.z = 0.45;
    tahrGroup.add(h);
  }
  zoneB.add(tahrGroup);

  // ==========================================================
  // ZONE C (160..220): 1908 STEAM LOCO & MATTUPETTY LAKE
  // ==========================================================
  const zoneC = new THREE.Group();
  root.add(zoneC);

  addSign(zoneC, '1908', '2-FT NARROW GAUGE STEAM', [167, 0, -1.6], 0, [2.6, 1.05], 1.85);
  addSign(zoneC, 'MATTUPETTY', 'LAKE & DAM VALLEY', [190, 0, -2.1], 0.1, [2.5, 1.0], 1.8);

  // Narrow gauge twin rails
  for (const rz of [-0.32, 0.32]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(58, 0.1, 0.08), steelMat);
    r.position.set(188, 0.05, rz);
    zoneC.add(r);
  }
  for (let x = 160; x < 216; x += 0.9) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 1.0), darkWoodMat);
    sl.position.set(x, 0.02, 0);
    zoneC.add(sl);
  }

  // Mattupetty Lake water plane
  const lakeMat = new THREE.MeshStandardMaterial({
    color: '#1b5f73',
    metalness: 0.45,
    roughness: 0.18,
  });
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(191, 0.02, -10.5);
  zoneC.add(lake);

  // Steam Locomotive + Carriage
  const locoGroup = new THREE.Group();
  locoGroup.position.set(168, 0.08, 0);
  zoneC.add(locoGroup);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 1.1), steelMat);
  chassis.position.set(0, 0.45, 0);
  locoGroup.add(chassis);
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 2.3, 16), steelMat);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0.45, 1.12, 0);
  locoGroup.add(boiler);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 1.18), new THREE.MeshStandardMaterial({ color: '#7a251d', roughness: 0.6 }));
  cab.position.set(-1.15, 1.32, 0);
  locoGroup.add(cab);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.72, 12), steelMat);
  stack.position.set(1.2, 1.82, 0);
  locoGroup.add(stack);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), brassMat);
  dome.position.set(0.35, 1.66, 0);
  locoGroup.add(dome);
  addPracticalLantern(locoGroup, [1.65, 1.25, 0], glowTex, '#ffe299', 4.5, 10);

  // Loco wheels
  const locoWheels: THREE.Mesh[] = [];
  for (const wx of [-1.2, 0, 1.1]) {
    for (const wz of [-0.42, 0.42]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 14), steelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.28, wz);
      locoGroup.add(w);
      locoWheels.push(w);
    }
  }
  // Steam puffs
  const steamMat = new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.95 });
  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + i * 0.06, 1), steamMat);
    puff.position.set(1.2 - i * 0.45, 2.25 + i * 0.28, 0);
    locoGroup.add(puff);
    steamPuffs.push(puff);
  }

  // ==========================================================
  // ZONE D (230..280): TOP STATION & KOTTAGUDI ROPEWAY
  // ==========================================================
  const zoneD = new THREE.Group();
  root.add(zoneD);

  addSign(zoneD, 'TOP STATION', 'ELEVATION 1,880 M', [236, 0, -1.6], 0, [2.6, 1.05], 1.85);
  addSign(zoneD, 'KOTTAGUDI ROPEWAY', '5 KM DOWN TO TAMIL NADU', [248, 0, -1.9], -0.15, [2.9, 1.1], 1.9);

  // Ropeway pylons & descending steel cable
  for (const [px, py] of [
    [241, 0],
    [253, -1.8],
  ]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 0.35), steelMat);
    pylon.position.set(px, py + 2.3, -0.4);
    zoneD.add(pylon);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 1.6), steelMat);
    arm.position.set(px, py + 4.5, -0.4);
    zoneD.add(arm);
  }
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 22, 6), steelMat);
  cable.rotation.z = Math.PI / 2 - 0.16;
  cable.position.set(249, 3.3, -0.4);
  zoneD.add(cable);

  // Moving aerial ropeway buckets
  const buckets: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), steelMat);
    hanger.position.y = -0.55;
    b.add(hanger);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 0.75), woodMat);
    crate.position.y = -1.2;
    b.add(crate);
    zoneD.add(b);
    buckets.push(b);
  }

  // ==========================================================
  // ZONE E (290..350): 1924 GREAT FLOOD & COLLAPSED BRIDGE
  // ==========================================================
  const zoneE = new THREE.Group();
  root.add(zoneE);

  addSign(zoneE, '1924', '99-LE VELLAPPOKKAM · FLOOD', [298.5, 0, -1.4], 0, [2.5, 1.05], 1.7, {
    bg: '#d9d3c7',
    fg: '#1a1a1a',
    sub: '#7b1e1e',
  });

  // Stone bridge piers
  for (const px of [307, 315]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 1.8), stoneMat);
    pier.position.set(px, 0.2, 0);
    zoneE.add(pier);
  }
  // Truss bridge span (breaks and tilts at f1810!)
  const bridgeSpan = new THREE.Group();
  bridgeSpan.position.set(311, 1.25, 0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.25, 1.6), rustMat);
  bridgeSpan.add(deck);
  for (const gz of [-0.72, 0.72]) {
    const topChord = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 0.14), rustMat);
    topChord.position.set(0, 1.35, gz);
    bridgeSpan.add(topChord);
    for (let x = -3.8; x <= 3.8; x += 1.5) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), rustMat);
      strut.position.set(x, 0.68, gz);
      bridgeSpan.add(strut);
    }
  }
  zoneE.add(bridgeSpan);

  // Rising floodwater plane
  const floodMat = new THREE.MeshStandardMaterial({
    color: '#4f4335',
    roughness: 0.25,
    metalness: 0.25,
  });
  const floodWater = new THREE.Mesh(new THREE.PlaneGeometry(42, 24), floodMat);
  floodWater.rotation.x = -Math.PI / 2;
  floodWater.position.set(311, 0.15, 0);
  zoneE.add(floodWater);

  // Landslide boulders
  const boulders: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + (i % 3) * 0.22, 0), stoneMat);
    b.position.set(308 + i * 1.1, 3.5, -2.5);
    zoneE.add(b);
    boulders.push(b);
  }

  // Rain streaks
  const rainMat = new THREE.MeshBasicMaterial({ color: '#c4d8eb', transparent: true, opacity: 0.55 });
  const rainDrops: THREE.Mesh[] = [];
  for (let i = 0; i < 48; i++) {
    const drop = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.75, 0.025), rainMat);
    drop.rotation.z = 0.22;
    drop.position.set(295 + (i % 12) * 2.2, (i * 0.6) % 6, -2 + (i % 5) * 1.2);
    zoneE.add(drop);
    rainDrops.push(drop);
  }

  // ==========================================================
  // ZONE F (365..425): TODAY'S HERITAGE AT DUSK
  // ==========================================================
  const zoneF = new THREE.Group();
  root.add(zoneF);

  // Tata Tea Office (old Munnar station) with warm glowing dusk windows
  const tataOffice = new THREE.Group();
  tataOffice.position.set(375, 0, -2.8);
  const offBody = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.2, 3.0), creamWallMat);
  offBody.position.y = 1.6;
  tataOffice.add(offBody);
  const offRoof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 1.3, 4), tinMat);
  offRoof.rotation.y = Math.PI / 4;
  offRoof.scale.set(1.2, 1, 0.65);
  offRoof.position.y = 3.8;
  tataOffice.add(offRoof);
  const winGlowMat = new THREE.MeshBasicMaterial({ color: '#ffca6b' });
  for (const wx of [-2.4, 0, 2.4]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), winGlowMat);
    win.position.set(wx, 1.7, 1.52);
    tataOffice.add(win);
  }
  addPracticalLantern(tataOffice, [0, 2.6, 1.7], glowTex, '#ffbe63', 4.0, 10);
  zoneF.add(tataOffice);
  addSign(zoneF, 'TATA TEA OFFICE', 'FORMER MUNNAR STATION', [375, 0, -0.9], 0, [2.9, 1.1], 1.75);

  // Aluminium Bridge
  const aluBridge = new THREE.Group();
  aluBridge.position.set(391, 0, 0);
  const aluMat = new THREE.MeshStandardMaterial({ color: '#aeb8bf', metalness: 0.7, roughness: 0.35 });
  const aluDeck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.3, 2.2), aluMat);
  aluDeck.position.y = 0.85;
  aluBridge.add(aluDeck);
  for (const az of [-1.0, 1.0]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.14, 8, 24, Math.PI), aluMat);
    arch.position.set(0, 0.85, az);
    aluBridge.add(arch);
  }
  zoneF.add(aluBridge);
  addSign(zoneF, 'ALUMINIUM BRIDGE', 'MUNNAR HERITAGE ROAD', [391, 0, -1.6], 0, [2.7, 1.05], 2.1);

  // Top Station mossy ruins + final rusted rail
  const ruinWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.5), stoneMat);
  ruinWall.position.set(406.5, 0.9, -1.4);
  zoneF.add(ruinWall);
  const leaningSign = addSign(zoneF, 'TOP STATION', 'RUINS · 1902–1924', [406.5, 0, -0.5], 0.12, [2.4, 1.0], 1.35);
  leaningSign.rotation.z = -0.14;

  const finalRail = new THREE.Mesh(new THREE.BoxGeometry(14, 0.1, 0.11), rustMat);
  finalRail.position.set(416, 0.05, 0);
  zoneF.add(finalRail);
  for (let x = 411; x < 422; x += 1.0) {
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 6), teaMat);
    moss.scale.set(1.5, 0.48, 1.2);
    moss.position.set(x, 0.06, (x % 2 === 0 ? 0.1 : -0.1));
    zoneF.add(moss);
  }

  // ==========================================================
  // CHARACTER CAST (Locked 2D-in-3D Bean/Square/Egg Sprites)
  // ==========================================================
  const engineer = makeCharacterActor(
    {
      id: 'engineer',
      headShape: 'bean',
      bodyShape: 'bell',
      headTiltDeg: 3,
      coatColor: '#c9a66b',
      coatDark: '#876d42',
      accentColor: '#6b2f1c',
      hat: 'pith',
      mustache: true,
      facing: 1,
    },
    [87.6, 0, 0.2],
    1.72
  );
  zoneB.add(engineer.sprite);

  const worker1 = makeCharacterActor(
    {
      id: 'worker1',
      headShape: 'square',
      bodyShape: 'barrel',
      headTiltDeg: -4,
      coatColor: '#b34c34',
      coatDark: '#752f1f',
      accentColor: '#e8c468',
      hat: 'turban',
      facing: -1,
    },
    [92.5, 0.45, -1.2],
    1.62
  );
  zoneB.add(worker1.sprite);

  const villager1 = makeCharacterActor(
    {
      id: 'villager1',
      headShape: 'egg',
      bodyShape: 'barrel',
      headTiltDeg: 5,
      coatColor: '#3a6b7c',
      coatDark: '#23444f',
      accentColor: '#f2d06b',
      hat: 'none',
      facing: -1,
    },
    [132.2, 0, -0.2],
    1.64
  );
  zoneB.add(villager1.sprite);

  const villager2 = makeCharacterActor(
    {
      id: 'villager2',
      headShape: 'bean',
      bodyShape: 'bell',
      headTiltDeg: -3,
      coatColor: '#6e8c4a',
      coatDark: '#475c2e',
      accentColor: '#d97a38',
      hat: 'cap',
      facing: -1,
    },
    [133.2, 0, -0.5],
    1.58
  );
  zoneB.add(villager2.sprite);

  // Pre-allocated colors for fast hue-shift interpolation
  const skyColor = new THREE.Color();
  const fogColor = new THREE.Color();

  const update = (frame: number, scene: THREE.Scene) => {
    // 1. Hue & Atmosphere Shift across the 6 Acts
    if (frame < 321) {
      // Cool misty Munnar morning
      skyColor.set('#7fa9b5');
      fogColor.set('#9dc0c7');
      sun.color.set('#e8f4f8');
      sun.intensity = 1.45;
      hemi.intensity = 0.9;
    } else if (frame < 1161) {
      // 1902 Crisp Colonial Daylight
      skyColor.set('#6cb6eb');
      fogColor.set('#b7ddf5');
      sun.color.set('#fff3d6');
      sun.intensity = 2.15;
      hemi.intensity = 0.95;
    } else if (frame < 1432) {
      // 1908 Warm Afternoon
      skyColor.set('#7ec4e8');
      fogColor.set('#d9e3c8');
      sun.color.set('#ffe2a8');
      sun.intensity = 2.1;
      hemi.intensity = 0.85;
    } else if (frame < 1619) {
      // Kottagudi Golden Hour Sunset
      skyColor.set('#e8945a');
      fogColor.set('#f2b97e');
      sun.color.set('#ffb45c');
      sun.intensity = 2.3;
      hemi.intensity = 0.75;
    } else if (frame < 1984) {
      // 1924 Stormy Slate-Indigo + Lightning
      const lightning = frame === 1668 || frame === 1742 || frame === 1808;
      skyColor.set(lightning ? '#c4d8f2' : '#263445');
      fogColor.set(lightning ? '#9cb3cf' : '#2e3e52');
      sun.color.set(lightning ? '#ffffff' : '#7b94b5');
      sun.intensity = lightning ? 3.8 : 0.85;
      hemi.intensity = lightning ? 1.5 : 0.55;
    } else {
      // Today's Warm Dusk Twilight
      skyColor.set('#2c3559');
      fogColor.set('#4c496e');
      sun.color.set('#ff9e6b');
      sun.intensity = 0.95;
      hemi.intensity = 0.55;
    }

    scene.background = skyColor;
    if (!scene.fog || !(scene.fog instanceof THREE.FogExp2)) {
      scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.014);
    } else {
      scene.fog.color.copy(fogColor);
      scene.fog.density = frame < 321 ? 0.022 : frame >= 1619 && frame < 1984 ? 0.02 : 0.011;
    }

    // 2. Animate Ewing Monorail & Bullocks (frames 650..1040)
    const ewingT = Math.max(0, Math.min(1, (frame - 650) / 380));
    ewingGroup.position.x = 109 + ewingT * 14;
    const wheelAngle = -ewingT * 14 * 1.3;
    bigWheel.rotation.z = wheelAngle;
    smallWheel.rotation.z = wheelAngle * 4;
    smallWheel2.rotation.z = wheelAngle * 4;
    bullockLegs.forEach((leg, idx) => {
      leg.rotation.z = Math.sin(frame * 0.22 + idx * 1.5) * 0.25;
    });

    // 3. Animate 1908 Steam Loco (frames 1161..1432)
    const locoT = Math.max(0, Math.min(1, (frame - 1161) / 270));
    locoGroup.position.x = 165 + locoT * 38;
    locoGroup.position.y = 0.08 + Math.abs(Math.sin(frame * 0.45)) * 0.02;
    locoWheels.forEach((w) => {
      w.rotation.z = -locoT * 38 * 3.5;
    });
    steamPuffs.forEach((p, idx) => {
      const phase = ((frame * 0.08 + idx * 0.2) % 1);
      p.position.y = 2.2 + phase * 1.8;
      p.position.x = 1.2 - phase * 2.2;
      p.scale.setScalar(0.6 + phase * 1.4);
    });

    // 4. Animate Kottagudi Ropeway Buckets (frames 1432..1619)
    buckets.forEach((b, idx) => {
      const u = ((frame - 1432) * 0.004 + idx * 0.33) % 1;
      b.position.x = 240 + u * 21;
      b.position.y = 4.5 - u * 3.4;
      b.position.z = -0.4;
      b.rotation.z = Math.sin(frame * 0.09 + idx) * 0.06;
    });

    // 5. Animate 1924 Flood, Rain, Landslide & Bridge Collapse (frames 1619..1984)
    const floodRise = Math.max(0, Math.min(1, (frame - 1650) / 140));
    floodWater.position.y = 0.1 + floodRise * 0.85 + Math.sin(frame * 0.25) * 0.03;

    rainDrops.forEach((d, idx) => {
      d.position.y = 6 - (((frame * 0.45 + idx * 0.7) % 6.2));
    });

    const slideT = Math.max(0, Math.min(1, (frame - 1766) / 38));
    boulders.forEach((b, idx) => {
      b.position.y = 3.6 - slideT * 3.1 + (idx % 2) * 0.2;
      b.position.z = -2.6 + slideT * 2.5;
      b.rotation.x = slideT * 4;
    });

    // Bridge collapse at f1809
    const colT = Math.max(0, Math.min(1, (frame - 1809) / 30));
    const colEase = colT * colT;
    bridgeSpan.position.y = 1.25 - colEase * 1.15;
    bridgeSpan.rotation.z = -colEase * 0.42;
    bridgeSpan.rotation.x = colEase * 0.18;

    // 6. Animate Characters (whole-body acting on 1s + periodic blinks)
    const isBlink = (offset: number) => (frame + offset) % 105 < 3;

    // Engineer: plants stake at f326 (lunge!), later points proudly at EWING MONORAIL board (f1020..1096)
    const isPointingBoard = frame >= 1020 && frame < 1100;
    engineer.sprite.position.x = isPointingBoard ? 126.1 : 87.6;
    engineer.sprite.position.z = isPointingBoard ? -0.55 : 0.2;
    const stakeStep = secondOrderStep(frame - 323);
    const engPose: CharacterPose = {
      lean: frame < 340 ? 0.22 * stakeStep : isPointingBoard ? -0.08 : Math.sin(frame * 0.05) * 0.04,
      bodyX: Math.sin(frame * 0.04) * 3,
      bodyY: frame < 340 ? 18 * stakeStep : Math.abs(Math.sin(frame * 0.07)) * 4,
      sq: frame < 340 ? 1 - 0.12 * stakeStep : 1 + Math.sin(frame * 0.07) * 0.02,
      headRot: Math.sin(frame * 0.055) * 0.05,
      headDX: 0,
      headDY: Math.cos(frame * 0.08) * 2,
      armL: -0.2,
      armR: isPointingBoard ? -1.1 : frame < 340 ? 0.9 * stakeStep : 0.25,
      step: 0.2,
      eye: isBlink(0) ? 'blink' : isPointingBoard ? 'happy' : 'default',
      mouth: isPointingBoard ? 'smirk' : 'neutral',
    };
    drawCharacterToCanvas(engineer.ctx, 512, 1024, engineer.card, engPose);
    engineer.tex.needsUpdate = true;

    // Worker 1 carrying tea chest
    const wPose: CharacterPose = {
      lean: 0.08 + Math.sin(frame * 0.11) * 0.03,
      bodyX: Math.sin(frame * 0.11) * 4,
      bodyY: Math.abs(Math.sin(frame * 0.22)) * 8,
      sq: 1,
      headRot: Math.cos(frame * 0.11) * 0.04,
      headDX: 0,
      headDY: 0,
      armL: 0.6,
      armR: 0.6,
      step: Math.sin(frame * 0.22) * 0.6,
      eye: isBlink(35) ? 'blink' : 'default',
      mouth: 'neutral',
    };
    drawCharacterToCanvas(worker1.ctx, 512, 1024, worker1.card, wPose);
    worker1.tex.needsUpdate = true;

    // Laughing Villagers (f1096..1161)
    const laughing = frame >= 1096 && frame < 1161;
    const v1Pose: CharacterPose = {
      lean: laughing ? -0.14 + Math.sin(frame * 0.6) * 0.08 : 0,
      bodyX: 0,
      bodyY: laughing ? Math.abs(Math.sin(frame * 0.6)) * 12 : 0,
      sq: laughing ? 0.94 + Math.sin(frame * 0.6) * 0.06 : 1,
      headRot: laughing ? -0.18 + Math.sin(frame * 0.6) * 0.1 : 0,
      headDX: 0,
      headDY: 0,
      armL: -0.2,
      armR: laughing ? -1.15 : 0.1,
      step: 0,
      eye: isBlink(17) ? 'blink' : laughing ? 'laugh' : 'default',
      mouth: laughing ? 'grin' : 'neutral',
    };
    drawCharacterToCanvas(villager1.ctx, 512, 1024, villager1.card, v1Pose);
    villager1.tex.needsUpdate = true;

    const v2Pose: CharacterPose = {
      ...v1Pose,
      lean: laughing ? 0.12 - Math.sin(frame * 0.55) * 0.07 : 0,
      armR: laughing ? -0.9 : 0.15,
      eye: isBlink(62) ? 'blink' : laughing ? 'laugh' : 'default',
    };
    drawCharacterToCanvas(villager2.ctx, 512, 1024, villager2.card, v2Pose);
    villager2.tex.needsUpdate = true;
  };

  const dispose = () => {
    // Clean up if unmounted
  };

  return { root, update, dispose };
}
