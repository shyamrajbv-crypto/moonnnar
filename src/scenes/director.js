// Master Scene Director: orchestrates all 12 historical scenes (S01–S12) with
// overcast misty HDRI PMREM lighting, FogExp2 depth, articulated period human figures,
// weathered PBR terrain/plantations/railways, flood deformation, and bridge collapse.

import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { TimelineController } from '../core/timeline.js';
import { createTextureBank } from '../core/textures.js';
import { createSkyMaterial } from '../core/shaders.js';
import { buildTerrain } from '../world/terrain.js';
import { buildTeaEstates } from '../world/tea_estates.js';
import { buildRailwaySpline, buildEwingTrack } from '../world/ewing_track.js';
import { buildNarrowGaugeTrack } from '../world/narrow_gauge.js';
import { buildBridges } from '../world/bridges.js';
import { buildStations } from '../world/stations.js';
import { buildRopeway } from '../world/ropeway.js';
import { buildWeatherAndWater } from '../world/weather.js';
import { createHumanRigEngine } from '../characters/rig.js';
import { CAST_PRESETS } from '../characters/costumes.js';
import { createBullockPair } from '../characters/bullocks.js';
import { createEwingMonorail } from '../vehicles/ewing_monorail.js';
import { createSteamTrain } from '../vehicles/steam_locomotive.js';
import { buildHistoricalProps } from '../vehicles/tea_chests.js';
import { createOriginsScenes } from './s01_s03_origins.js';
import { createEwingScenes } from './s04_s07_ewing.js';
import { createSteamAndRopewayScenes } from './s08_s09_steam_ropeway.js';
import { createFloodAndRemnantsScenes } from './s10_s12_flood_remnants.js';

export async function createFilmDirector({ scene, camera, renderer, post, width, height, timelineData, timingData }) {
  const tlCtrl = new TimelineController(timelineData, timingData);
  const textures = await createTextureBank();
  const inkRes = new THREE.Vector2(width, height);

  // Load overcast misty Munnar mountain HDRI & bake PMREM environment map
  const rgbeLoader = new RGBELoader();
  const hdrTex = await rgbeLoader.loadAsync('./assets/hdri/kloofendal_misty_morning_1k.hdr');
  hdrTex.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  scene.environment = pmrem.fromEquirectangular(hdrTex).texture;
  scene.environmentIntensity = 0.72;
  hdrTex.dispose();
  pmrem.dispose();

  // Overcast diffused sun & cool misty hemisphere fill
  const sunLight = new THREE.DirectionalLight('#ffd9a8', 2.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.camera.left = -48;
  sunLight.shadow.camera.right = 48;
  sunLight.shadow.camera.top = 48;
  sunLight.shadow.camera.bottom = -48;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight('#8fa8b8', '#2b241d', 0.65);
  scene.add(hemiLight);

  // Overcast misty sky dome
  const skyMat = createSkyMaterial();
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2200, 32, 16), skyMat);
  skyMesh.renderOrder = -1;
  scene.add(skyMesh);

  // Articulated semi-realistic human rig engine (Mixamo Xbot.glb skeleton)
  const SR = await createHumanRigEngine(scene, textures, './assets/rigs/Xbot.glb');

  // Build World
  const spline = buildRailwaySpline();
  const terrain = buildTerrain(scene, textures);
  const teaEstates = buildTeaEstates(scene, textures);
  const ewingTrack = buildEwingTrack(scene, spline, textures);
  const narrowTrack = buildNarrowGaugeTrack(scene, spline, textures);
  const bridges = buildBridges(scene, textures);
  const stations = buildStations(scene, textures);
  const ropeway = buildRopeway(scene, textures);
  const weather = buildWeatherAndWater(scene, textures);

  const world = {
    terrain,
    teaEstates,
    ewingTrack,
    narrowTrack,
    bridges,
    stations,
    ropeway,
    weather,
  };

  // Build Period Cast
  const cast = {
    engineer: SR.build(CAST_PRESETS.ENG_COLONIAL),
    driver: SR.build(CAST_PRESETS.BULLOCK_DRIVER),
    plucker: SR.build(CAST_PRESETS.TEA_PLUCKER),
    villagerA: SR.build(CAST_PRESETS.VILLAGER_LAUGH_A),
    villagerB: SR.build(CAST_PRESETS.VILLAGER_LAUGH_B),
    locoDriver: SR.build(CAST_PRESETS.LOCO_ENGINEER),
    visitor: SR.build(CAST_PRESETS.MODERN_VISITOR),
  };

  // Build Vehicles & Hero Props
  const bullocks = createBullockPair(scene, textures, inkRes);
  const ewingCar = createEwingMonorail(scene, textures, inkRes);
  const steamTrain = createSteamTrain(scene, textures, inkRes);
  const props = buildHistoricalProps(scene, textures, inkRes);

  const ctx = {
    scene,
    camera,
    tlCtrl,
    spline,
    textures,
    SR,
    world,
    cast,
    bullocks,
    ewingCar,
    steamTrain,
    props,
  };

  const originsMod = createOriginsScenes(ctx);
  const ewingMod = createEwingScenes(ctx);
  const steamMod = createSteamAndRopewayScenes(ctx);
  const floodMod = createFloodAndRemnantsScenes(ctx);

  const allCastList = Object.values(cast);
  const activeFog = new THREE.FogExp2('#9aa8ad', 0.014);
  scene.fog = activeFog;

  function seek(t) {
    const tc = Math.max(0, Math.min(tlCtrl.dur, t));
    const active = tlCtrl.sceneAt(tc);
    const sid = active.scene.id;

    for (const c of allCastList) c.setVisible(false);

    let res;
    if (sid === 'hook_tea_valley' || sid === 'buried_rails' || sid === 'construction_1902') {
      res = originsMod.evaluate(sid, tc, active.localT, active.u);
    } else if (
      sid === 'monorail_reveal' ||
      sid === 'bullock_monorail' ||
      sid === 'ewing_wheel_closeup' ||
      sid === 'bystanders_laugh'
    ) {
      res = ewingMod.evaluate(sid, tc, active.localT, active.u);
    } else if (sid === 'steam_1908' || sid === 'ropeway_kottakudi') {
      res = steamMod.evaluate(sid, tc, active.localT, active.u, camera.position);
    } else {
      res = floodMod.evaluate(sid, tc, active.localT, active.u, camera.position);
    }

    // Update camera + impact kick shake
    const shake = tlCtrl.totalShake(tc);
    camera.fov = res.cam.fov;
    camera.updateProjectionMatrix();
    camera.position.set(res.cam.pos[0], res.cam.pos[1], res.cam.pos[2]);
    camera.lookAt(res.cam.look[0], res.cam.look[1], res.cam.look[2]);
    camera.rotateZ((res.cam.roll || 0) + shake.roll);
    camera.position.x += shake.x * 0.006;
    camera.position.y += shake.y * 0.006;

    // Update sky dome centered on camera
    const P = res.preset;
    skyMesh.position.copy(camera.position);
    const az = (P.sunAzDeg * Math.PI) / 180;
    const el = (P.sunElDeg * Math.PI) / 180;
    const sunDir = new THREE.Vector3(
      Math.cos(el) * Math.sin(az),
      Math.sin(el),
      Math.cos(el) * Math.cos(az)
    ).normalize();

    skyMat.uniforms.uTop.value.set(P.skyTop);
    skyMat.uniforms.uMid.value.set(P.skyMid);
    skyMat.uniforms.uHorizon.value.set(P.skyHorizon);
    skyMat.uniforms.uSunDir.value.copy(sunDir);
    skyMat.uniforms.uSunCol.value.set(P.sunColor);
    skyMat.uniforms.uStorm.value = P.id === 'monsoon1924' ? 1.0 : res.weather.rain * 0.85;
    skyMat.uniforms.uTime.value = tc;

    // Exponential atmospheric mist fog (FogExp2)
    activeFog.color.set(P.fogColor);
    activeFog.density = P.fogDensity;
    scene.environmentIntensity = P.id === 'monsoon1924' ? 0.35 : 0.72;

    sunLight.color.set(P.sunColor);
    sunLight.intensity = P.sunIntensity;
    const targetPt = new THREE.Vector3(res.cam.look[0], res.cam.look[1], res.cam.look[2]);
    sunLight.target.position.copy(targetPt);
    sunLight.position.copy(targetPt).addScaledVector(sunDir, 75);
    sunLight.target.updateMatrixWorld();

    hemiLight.color.set(P.hemiSky);
    hemiLight.groundColor.set(P.hemiGround);
    hemiLight.intensity = P.hemiIntensity;

    for (const c of allCastList) {
      SR.updateLimbs(c);
    }

    terrain.updateFloodDeform(res.floodDeform || 0);
    bridges.setBridgeCollapse(res.collapse || 0);
    teaEstates.update(tc, res.weather.rain > 0.3 ? 2.4 : 1.0);
    weather.update(tc, camera.position, {
      flood: res.weather.flood || 0,
      rain: res.weather.rain || 0,
      mistOpacity: res.weather.mistOpacity ?? 0.34,
      fogColor: P.fogColor,
      fogDensity: P.fogDensity,
      sunDir,
      sunColor: P.sunColor,
    });

    const sunWorld = camera.position.clone().addScaledVector(sunDir, 500);
    const sunNdc = sunWorld.project(camera);
    post.uniforms.get('uSun').value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
    post.applyPreset(P, res.flash || 0, 0);
    post.setDof(!!res.dof?.enabled, res.dof?.focus ?? 12, res.dof?.bokeh ?? 2.2);

    post.render();
  }

  return {
    dur: tlCtrl.dur,
    fps: tlCtrl.fps,
    seek,
  };
}
