// Master Scene Director: orchestrates all 12 historical scenes (S01–S12),
// manages character visibility/limbing, sun & hemisphere lights, sky dome,
// flood deformation, bridge collapse, camera kicks, and post-processing grade.

import * as THREE from 'three';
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
import { createStickRigEngine } from '../characters/rig.js';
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
  const textures = createTextureBank();
  const inkRes = new THREE.Vector2(width, height);

  // Procedural Studio/Highland Environment Map for realistic PBR metal & wood reflections (GPU)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        varying vec3 vD;
        void main() {
          float h = vD.y;
          vec3 ground = vec3(0.26, 0.34, 0.20);
          vec3 horiz = vec3(0.84, 0.90, 0.96);
          vec3 zenith = vec3(0.22, 0.48, 0.85);
          vec3 col = h < 0.0 ? mix(horiz, ground, clamp(-h * 2.2, 0.0, 1.0)) : mix(horiz, zenith, pow(h, 0.65));
          float sun = pow(max(0.0, dot(normalize(vD), normalize(vec3(0.45, 0.55, 0.65)))), 28.0);
          col += vec3(1.0, 0.92, 0.75) * sun * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  envScene.add(envSky);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.78;
  pmrem.dispose();

  // Lights
  const sunLight = new THREE.DirectionalLight('#FFF1D4', 2.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.camera.left = -48;
  sunLight.shadow.camera.right = 48;
  sunLight.shadow.camera.top = 48;
  sunLight.shadow.camera.bottom = -48;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight('#A8D4FF', '#3E5A2E', 1.05);
  scene.add(hemiLight);

  // Sky dome
  const skyMat = createSkyMaterial();
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2200, 32, 16), skyMat);
  skyMesh.renderOrder = -1;
  scene.add(skyMesh);

  // Character Rig Engine (loads Xbot.glb)
  const SR = await createStickRigEngine(scene, textures, './assets/rigs/Xbot.glb');
  SR.setInkRes(width, height);

  // Build World
  const spline = buildRailwaySpline();
  const terrain = buildTerrain(scene, textures, SR.RIM);
  const teaEstates = buildTeaEstates(scene, textures, SR.RIM);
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

  // Build Cast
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

  function seek(t) {
    const tc = Math.max(0, Math.min(tlCtrl.dur, t));
    const active = tlCtrl.sceneAt(tc);
    const sid = active.scene.id;

    // Reset cast visibility before scene module places relevant characters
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

    // Update fog & lights relative to camera target
    scene.fog = new THREE.Fog(P.fogColor, P.fogNear, P.fogFar);
    sunLight.color.set(P.sunColor);
    sunLight.intensity = P.sunIntensity;
    const targetPt = new THREE.Vector3(res.cam.look[0], res.cam.look[1], res.cam.look[2]);
    sunLight.target.position.copy(targetPt);
    sunLight.position.copy(targetPt).addScaledVector(sunDir, 75);
    sunLight.target.updateMatrixWorld();

    hemiLight.color.set(P.hemiSky);
    hemiLight.groundColor.set(P.hemiGround);
    hemiLight.intensity = P.hemiIntensity;

    SR.RIM.col.value.set(P.rimColor);
    SR.RIM.kcol.value.set(P.kickerColor);

    // Update noodle limbs for every visible character
    for (const c of allCastList) {
      SR.updateLimbs(c);
    }

    // Update terrain landslide deformation, bridge collapse, tea foliage wind, and water/rain
    terrain.updateFloodDeform(res.floodDeform || 0);
    bridges.setBridgeCollapse(res.collapse || 0);
    teaEstates.update(tc, res.weather.rain > 0.3 ? 2.4 : 1.0);
    weather.update(tc, camera.position, {
      flood: res.weather.flood || 0,
      rain: res.weather.rain || 0,
      mistOpacity: res.weather.mistOpacity ?? 0.3,
      fogColor: P.fogColor,
      fogNear: P.fogNear,
      fogFar: P.fogFar,
    });

    // Update post-processing grade, sun screen coords, and DOF
    const sunWorld = camera.position.clone().addScaledVector(sunDir, 500);
    const sunNdc = sunWorld.project(camera);
    post.uniforms.get('uSun').value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
    post.applyPreset(P, res.flash || 0, 0);
    post.setDof(!!res.dof?.enabled, res.dof?.focus ?? 12, res.dof?.bokeh ?? 2.8);

    post.render();
  }

  return {
    dur: tlCtrl.dur,
    fps: tlCtrl.fps,
    seek,
  };
}
