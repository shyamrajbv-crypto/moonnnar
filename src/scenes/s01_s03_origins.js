// Scenes S01–S03:
// S01 (0.00–5.42s): Hook — Aerial crane swoop over misty Munnar tea slopes revealing a rail cutting through bushes
// S02 (5.42–10.32s): Buried Rails — Low macro glide over soil-covered, mossy forgotten track
// S03 (10.32–20.45s): 1902 Construction — British surveyor + blueprint map (35 km Kundala Valley) + Munnar station & tea chests

import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { LIGHT_PRESETS, lerpLightPreset } from '../core/palette.js';

export function createOriginsScenes(ctx) {
  const { spline, world, cast, props } = ctx;

  // Dedicated 1902 survey easel + theodolite placed cleanly on right dirt shoulder near Munnar station (s ~ 62)
  const fSurvey = spline.atDistance(62);
  const theodolite = props.createSurveyorTheodolite();
  theodolite.position.set(fSurvey.pos.x + fSurvey.right.x * 1.9, fSurvey.pos.y, fSurvey.pos.z + fSurvey.right.z * 1.9);
  theodolite.rotation.y = 0.3;
  ctx.scene.add(theodolite);

  const easel = props.createBlueprintEasel();
  easel.position.set(fSurvey.pos.x + fSurvey.right.x * 1.15, fSurvey.pos.y, fSurvey.pos.z - 2.6);
  // Face +Z toward camera on the flat railway corridor
  easel.rotation.y = 0.22;
  ctx.scene.add(easel);

  const chestStackS03 = props.createTeaChestStack(5);
  const fPlat = spline.atDistance(56);
  chestStackS03.position.set(fPlat.pos.x - fPlat.right.x * 3.1, fPlat.pos.y + 0.72, fPlat.pos.z - fPlat.right.z * 3.1);
  ctx.scene.add(chestStackS03);

  const lanternS01 = props.createRailwayLantern();
  const fHook = spline.atDistance(128);
  lanternS01.position.set(fHook.pos.x + fHook.right.x * 0.9, fHook.pos.y + 0.25, fHook.pos.z + fHook.right.z * 0.9);
  ctx.scene.add(lanternS01);

  function evaluate(sceneId, t, localT, u) {
    // Hide scene-specific props when outside S01–S03
    theodolite.visible = sceneId === 'construction_1902';
    easel.visible = sceneId === 'construction_1902';
    chestStackS03.visible = sceneId === 'construction_1902';
    lanternS01.visible = sceneId === 'hook_tea_valley' || sceneId === 'buried_rails';

    if (sceneId === 'hook_tea_valley') {
      // S01: Misty Munnar morning, Ewing rail glimpsed through tea bushes, ghostly distant lantern
      world.ewingTrack.setMode({ visible: true, buried: false, broken: false });
      world.narrowTrack.setVisible(false);
      world.bridges.setModernMode(false);
      world.stations.setEra('1902');
      world.ropeway.update(t, false);
      ctx.ewingCar.root.visible = false;
      ctx.bullocks.root.visible = false;
      ctx.steamTrain.setVisible(false);

      // Tea plucker tending bushes on the slope
      const fPluck = spline.atDistance(118);
      cast.plucker.setVisible(true);
      cast.plucker.root.position.set(fPluck.pos.x + fPluck.right.x * 5.4, fPluck.pos.y + 0.45, fPluck.pos.z + fPluck.right.z * 5.4);
      cast.plucker.root.rotation.y = fPluck.yaw - 1.2;
      ctx.SR.clipAt(cast.plucker, 'idle', t);
      cast.plucker.setMood('curious', t, 0.2);

      // Ghostly brass lantern pulse at dusk/mist
      lanternS01.rotation.z = Math.sin(t * 2.4) * 0.05;

      // High crane swoop down toward the rail valley (framing sky, mountains, tea hills & rail)
      const fA = spline.atDistance(146);
      const fB = spline.atDistance(118);
      const cam = ctx.tlCtrl.evalCameraKeys(
        [
          { t: 0.0, pos: [fA.pos.x + 11.0, fA.pos.y + 8.5, fA.pos.z + 18], look: [fB.pos.x - 1.0, fB.pos.y + 3.4, fB.pos.z - 36], fov: 46, roll: 0.025 },
          { t: 5.4, pos: [fB.pos.x + 3.2, fB.pos.y + 2.4, fB.pos.z + 12], look: [fB.pos.x, fB.pos.y + 1.2, fB.pos.z - 20], fov: 38, roll: -0.015 },
        ],
        localT
      );
      return {
        cam,
        preset: LIGHT_PRESETS.mistyMorning,
        dof: { enabled: false },
        weather: { flood: 0, rain: 0, mistOpacity: 0.44 },
        floodDeform: 0,
        collapse: 0,
      };
    }

    if (sceneId === 'buried_rails') {
      // S02: Low macro tracking along the mossy dirt-buried track
      world.ewingTrack.setMode({ visible: true, buried: true, broken: false });
      world.narrowTrack.setVisible(false);
      world.bridges.setModernMode(false);
      world.stations.setEra('1902');
      world.ropeway.update(t, false);
      ctx.ewingCar.root.visible = false;
      ctx.bullocks.root.visible = false;
      ctx.steamTrain.setVisible(false);

      const sWalk = lerp(112, 86, smoothstep(0, 1, u));
      const fCam = spline.atDistance(sWalk);
      const fLook = spline.atDistance(sWalk - 10);
      const cam = {
        pos: [fCam.pos.x - fCam.right.x * 1.4, fCam.pos.y + 1.05, fCam.pos.z - fCam.right.z * 1.4],
        look: [fLook.pos.x, fLook.pos.y + 0.28, fLook.pos.z],
        fov: lerp(38, 32, u),
        roll: 0.04,
      };
      return {
        cam,
        preset: lerpLightPreset(LIGHT_PRESETS.mistyMorning, LIGHT_PRESETS.highlandDay1902, u * 0.4),
        dof: { enabled: true, focus: 6.5, bokeh: 3.4 },
        weather: { flood: 0, rain: 0, mistOpacity: 0.36 },
        floodDeform: 0,
        collapse: 0,
      };
    }

    // S03: 1902 Construction, Kannan Devan Hills, British Engineer, Tea Chests & Blueprint Map
    world.ewingTrack.setMode({ visible: true, buried: false, broken: false });
    world.narrowTrack.setVisible(false);
    world.bridges.setModernMode(false);
    world.stations.setEra('1902');
    world.ropeway.update(t, false);
    ctx.ewingCar.root.visible = false;
    ctx.bullocks.root.visible = false;
    ctx.steamTrain.setVisible(false);

    // Colonial engineer standing beside theodolite & blueprint easel (unobstructed 3/4 view)
    cast.engineer.setVisible(true);
    cast.engineer.root.position.set(fSurvey.pos.x - 0.5, fSurvey.pos.y, fSurvey.pos.z - 2.3);
    cast.engineer.root.rotation.y = 0.55;
    ctx.SR.pose(cast.engineer, 'survey_theodolite', t, {
      target: easel.position.clone().add(new THREE.Vector3(0, 1.32, 0)),
    });
    cast.engineer.setMood('focused', t, 0.8);

    // Estate workers beside Munnar station platform
    const fW1 = spline.atDistance(54);
    cast.plucker.setVisible(true);
    cast.plucker.root.position.set(fW1.pos.x - fW1.right.x * 2.4, fW1.pos.y + 0.72, fW1.pos.z - fW1.right.z * 2.4);
    cast.plucker.root.rotation.y = fW1.yaw + 1.1;
    ctx.SR.clipAt(cast.plucker, 'walk', t * 0.85);
    cast.plucker.setMood('neutral', t, 1.4);

    // Camera stays strictly on the open flat rail/shoulder corridor (no bush collision!)
    const cam = ctx.tlCtrl.evalCameraKeys(
      [
        {
          t: 0.0,
          pos: [fSurvey.pos.x + 2.9, fSurvey.pos.y + 2.1, fSurvey.pos.z + 5.8],
          look: [fSurvey.pos.x + 1.0, fSurvey.pos.y + 1.35, fSurvey.pos.z - 1.5],
          fov: 44,
          roll: -0.015,
        },
        {
          t: 5.2,
          pos: [easel.position.x + 2.1, easel.position.y + 1.78, easel.position.z + 4.3],
          look: [easel.position.x - 0.35, easel.position.y + 1.28, easel.position.z - 0.2],
          fov: 40,
          roll: 0.01,
        },
        {
          t: 10.1,
          pos: [fPlat.pos.x + 3.4, fPlat.pos.y + 2.8, fPlat.pos.z + 11.5],
          look: [fPlat.pos.x - 3.6, fPlat.pos.y + 2.1, fPlat.pos.z],
          fov: 44,
          roll: 0.0,
        },
      ],
      localT
    );

    return {
      cam,
      preset: LIGHT_PRESETS.highlandDay1902,
      dof: { enabled: false },
      weather: { flood: 0, rain: 0, mistOpacity: 0.25 },
      floodDeform: 0,
      collapse: 0,
      flash: localT < 0.16 ? (1 - localT / 0.16) * 0.65 : 0,
    };
  }

  return { evaluate };
}
