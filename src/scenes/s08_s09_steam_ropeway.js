// Scenes S08–S09 (The 1908 Steam Era & Top Station–Kottakudi Aerial Ropeway):
// S08 (38.45–47.51s): 1908 Narrow-Gauge Steam Locomotive charging past Aluminium Bridge & Mattupetty toward Top Station
// S09 (47.51–53.70s): Top Station cliff-edge aerial ropeway lowering tea chests 5 km down to Kottakudi, Tamil Nadu

import { clamp, lerp, smoothstep } from '../core/math.js';
import { LIGHT_PRESETS, lerpLightPreset } from '../core/palette.js';
import { CLIFF_Z, railCenterX, railBedY } from '../world/terrain.js';

export function createSteamAndRopewayScenes(ctx) {
  const { spline, world, cast, props } = ctx;

  // Stacked tea chests ready at Top Station ropeway loading dock
  const dockChests = props.createTeaChestStack(5);
  const fTop = spline.atDistance(spline.totalLength - 12);
  dockChests.position.set(fTop.pos.x + fTop.right.x * 2.2, fTop.pos.y + 0.1, fTop.pos.z + fTop.right.z * 2.2);
  ctx.scene.add(dockChests);

  function evaluate(sceneId, t, localT, u, cameraPos) {
    dockChests.visible = sceneId === 'ropeway_kottakudi' || (sceneId === 'steam_1908' && u > 0.65);

    world.ewingTrack.setMode({ visible: false, buried: false, broken: false });
    world.narrowTrack.setVisible(true);
    world.narrowTrack.setSemaphoreClear(1.0);
    world.bridges.setModernMode(false);
    world.stations.setEra('1908');
    ctx.ewingCar.root.visible = false;
    ctx.bullocks.root.visible = false;

    if (sceneId === 'steam_1908') {
      // S08: Train speeds from s=295 (Aluminium Bridge / Mattupetty approach) -> s=535 (Top Station approach)
      const sTrain = lerp(295, 535, smoothstep(0.02, 0.98, u));
      const whistleBoost = u > 0.72 ? Math.sin(clamp((u - 0.72) / 0.24, 0, 1) * Math.PI) * 1.4 : 0;

      ctx.steamTrain.setVisible(true);
      ctx.steamTrain.placeOnSpline(spline, sTrain, t, cameraPos, whistleBoost);

      // Stationmaster/Engineer standing proudly in open locomotive cab
      cast.locoDriver.setVisible(true);
      cast.locoDriver.root.position.set(0, 0.78, -1.15);
      cast.locoDriver.root.rotation.y = 0;
      ctx.SR.clipAt(cast.locoDriver, 'idle', t);
      cast.locoDriver.setMood('proud', t, 0.3);
      // Attach temporarily in world space at loco cab world transform
      const cabWorld = ctx.steamTrain.loco.localToWorld(cast.locoDriver.root.position.clone());
      cast.locoDriver.root.position.copy(cabWorld);
      cast.locoDriver.root.rotation.y = ctx.steamTrain.loco.rotation.y;

      world.ropeway.update(t, true);

      // Dramatic hero low-3/4 tracking shot sweeping ahead of the charging steam locomotive
      const fL = spline.atDistance(sTrain);
      const sideSign = u < 0.52 ? 1 : -1;
      const lateral = lerp(8.5, 7.2, u) * sideSign;
      const camPos = [
        fL.pos.x + fL.right.x * lateral + fL.tan.x * 10.2,
        fL.pos.y + lerp(2.4, 3.6, u),
        fL.pos.z + fL.right.z * lateral + fL.tan.z * 10.2,
      ];
      const camLook = [fL.pos.x, fL.pos.y + 1.55, fL.pos.z - fL.tan.z * 1.4];

      return {
        cam: {
          pos: camPos,
          look: camLook,
          fov: lerp(46, 40, u),
          roll: sideSign * -0.02,
        },
        preset: lerpLightPreset(LIGHT_PRESETS.highlandDay1902, LIGHT_PRESETS.goldenSteam1908, clamp(u * 1.15, 0, 1)),
        dof: { enabled: false },
        weather: { flood: 0, rain: 0, mistOpacity: 0.28 },
        floodDeform: 0,
        collapse: 0,
        flash: localT < 0.14 ? (1 - localT / 0.14) * 0.75 : 0,
      };
    }

    // S09: Top Station Cliff-Edge -> Kottakudi 5 km Aerial Ropeway Plunge
    ctx.steamTrain.setVisible(true);
    ctx.steamTrain.placeOnSpline(spline, spline.totalLength - 18, t, cameraPos, 0);
    world.ropeway.update(t, true);

    const cx = railCenterX(CLIFF_Z);
    const cy = railBedY(CLIFF_Z);

    // Camera starts framing the Top Station bullwheel gantry against sky, then tilts down the 5km Kottakudi escarpment
    const cam = ctx.tlCtrl.evalCameraKeys(
      [
        {
          t: 0.0,
          pos: [cx + 7.2, cy + 5.2, CLIFF_Z + 11.5],
          look: [cx, cy + 3.2, CLIFF_Z - 12.0],
          fov: 48,
          roll: 0.015,
        },
        {
          t: 3.1,
          pos: [cx + 8.4, cy + 4.4, CLIFF_Z - 9.0],
          look: [cx - 0.5, cy - 8.5, CLIFF_Z - 64.0],
          fov: 46,
          roll: -0.02,
        },
        {
          t: 6.1,
          pos: [cx + 9.6, cy + 1.5, CLIFF_Z - 22.0],
          look: [cx, cy - 18.0, CLIFF_Z - 110.0],
          fov: 44,
          roll: -0.015,
        },
      ],
      localT
    );

    return {
      cam,
      preset: LIGHT_PRESETS.goldenSteam1908,
      dof: { enabled: false },
      weather: { flood: 0, rain: 0, mistOpacity: 0.38 },
      floodDeform: 0,
      collapse: 0,
    };
  }

  return { evaluate };
}
