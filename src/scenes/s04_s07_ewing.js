// Scenes S04–S07 (The Ewing Monorail Era, 1902):
// S04 (20.45–23.09s): Single-rail reveal ("Not an ordinary train")
// S05 (23.09–28.58s): Bullock-pulled Indian Monorail rolling up the Kundala Valley
// S06 (28.58–36.30s): Asymmetric Ewing System ECU (small wheel on iron rail + giant spoked wheel on dirt path)
// S07 (36.30–38.45s): Skeptical villagers pointing & laughing at the strange invention

import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { LIGHT_PRESETS } from '../core/palette.js';
import { createReactionBubble } from '../characters/costumes.js';

export function createEwingScenes(ctx) {
  const { spline, world, cast } = ctx;

  // Comic "!" and "HA!" reaction bubbles for S07 bystanders
  const laughBubbleA = createReactionBubble('HA!');
  const laughBubbleB = createReactionBubble('!');
  ctx.scene.add(laughBubbleA, laughBubbleB);
  laughBubbleA.visible = laughBubbleB.visible = false;

  function placeEwingConsist(sDist, t) {
    // 1. Place Ewing Monorail carriage on the central single rail
    const fCar = spline.atDistance(sDist);
    ctx.ewingCar.root.visible = true;
    ctx.ewingCar.root.position.set(fCar.pos.x, fCar.pos.y, fCar.pos.z);
    ctx.ewingCar.root.rotation.set(fCar.pitch, fCar.yaw, 0, 'YXZ');
    ctx.ewingCar.updateMotion(sDist, t);

    // 2. Place Bullocks directly ahead on the compacted laterite dirt track (+1.38m right)
    const fOx = spline.atDistance(sDist + 3.7);
    ctx.bullocks.root.visible = true;
    ctx.bullocks.root.position.set(
      fOx.pos.x + fOx.right.x * 1.38,
      fOx.pos.y + 0.04,
      fOx.pos.z + fOx.right.z * 1.38
    );
    ctx.bullocks.root.rotation.set(fOx.pitch, fOx.yaw, 0, 'YXZ');
    ctx.bullocks.updateGait(sDist, t);

    // 3. Bullock handler walking cleanly beside the team
    const fDrv = spline.atDistance(sDist + 3.2);
    cast.driver.setVisible(true);
    cast.driver.root.position.set(
      fDrv.pos.x + fDrv.right.x * 2.55,
      fDrv.pos.y + 0.04,
      fDrv.pos.z + fDrv.right.z * 2.55
    );
    cast.driver.root.rotation.y = fDrv.yaw;
    ctx.SR.pose(cast.driver, 'bullock_lead', t, { speed: 1.05 });
    cast.driver.setMood('focused', t, 0.4);
    return { fCar, fOx };
  }

  function evaluate(sceneId, t, localT, u) {
    laughBubbleA.visible = laughBubbleB.visible = false;
    world.ewingTrack.setMode({ visible: true, buried: false, broken: false });
    world.narrowTrack.setVisible(false);
    world.bridges.setModernMode(false);
    world.stations.setEra('1902');
    world.ropeway.update(t, false);
    ctx.steamTrain.setVisible(false);

    if (sceneId === 'monorail_reveal') {
      // S04: Low dramatic angle tilting down to reveal ONLY a single iron rail!
      ctx.ewingCar.root.visible = false;
      ctx.bullocks.root.visible = false;
      const fRail = spline.atDistance(148);
      const cam = ctx.tlCtrl.evalCameraKeys(
        [
          {
            t: 0.0,
            pos: [fRail.pos.x - 1.6, fRail.pos.y + 2.2, fRail.pos.z - 7.5],
            look: [fRail.pos.x, fRail.pos.y + 0.8, fRail.pos.z + 2.0],
            fov: 38,
            roll: -0.04,
          },
          {
            t: 2.6,
            pos: [fRail.pos.x - 0.55, fRail.pos.y + 0.72, fRail.pos.z - 4.2],
            look: [fRail.pos.x, fRail.pos.y + 0.25, fRail.pos.z + 1.5],
            fov: 30,
            roll: 0.02,
          },
        ],
        localT
      );
      return {
        cam,
        preset: LIGHT_PRESETS.highlandDay1902,
        dof: { enabled: true, focus: 5.0, bokeh: 3.0 },
        weather: { flood: 0, rain: 0, mistOpacity: 0.22 },
        floodDeform: 0,
        collapse: 0,
      };
    }

    if (sceneId === 'bullock_monorail') {
      // S05: Wide parallel tracking shot clearly framing BOTH bullocks, handler & loaded Ewing Monorail
      const sTravel = lerp(136, 152, u);
      const { fCar, fOx } = placeEwingConsist(sTravel, t);
      const midX = lerp(fOx.pos.x, fCar.pos.x, 0.45);
      const midZ = lerp(fOx.pos.z, fCar.pos.z, 0.45);
      const cam = {
        pos: [
          midX + fOx.right.x * 7.8 + 2.2,
          fOx.pos.y + 2.65,
          midZ + fOx.right.z * 7.8 + 3.6,
        ],
        look: [
          midX + fOx.right.x * 0.4,
          fCar.pos.y + 1.2,
          midZ,
        ],
        fov: 48,
        roll: 0.015,
      };
      return {
        cam,
        preset: LIGHT_PRESETS.highlandDay1902,
        dof: { enabled: false },
        weather: { flood: 0, rain: 0, mistOpacity: 0.2 },
        floodDeform: 0,
        collapse: 0,
      };
    }

    if (sceneId === 'ewing_wheel_closeup') {
      // S06: Clear mechanical tracking showing BOTH giant spoked balance wheel (foreground) & small rail wheel (behind)
      const sTravel = lerp(152, 174, u);
      const { fCar } = placeEwingConsist(sTravel, t);

      const cam = ctx.tlCtrl.evalCameraKeys(
        [
          {
            t: 0.0,
            pos: [fCar.pos.x + fCar.right.x * 4.4, fCar.pos.y + 1.05, fCar.pos.z - 4.6],
            look: [fCar.pos.x + fCar.right.x * 0.68, fCar.pos.y + 0.72, fCar.pos.z],
            fov: 42,
            roll: -0.02,
          },
          {
            t: 3.8,
            pos: [fCar.pos.x + fCar.right.x * 4.6, fCar.pos.y + 0.95, fCar.pos.z - 2.6],
            look: [fCar.pos.x + fCar.right.x * 0.75, fCar.pos.y + 0.72, fCar.pos.z],
            fov: 44,
            roll: 0.015,
          },
          {
            t: 7.7,
            pos: [fCar.pos.x + fCar.right.x * 4.8, fCar.pos.y + 1.35, fCar.pos.z + 3.8],
            look: [fCar.pos.x + fCar.right.x * 0.65, fCar.pos.y + 0.85, fCar.pos.z],
            fov: 46,
            roll: 0.03,
          },
        ],
        localT
      );
      return {
        cam,
        preset: LIGHT_PRESETS.highlandDay1902,
        dof: { enabled: true, focus: 5.2, bokeh: 2.2 },
        weather: { flood: 0, rain: 0, mistOpacity: 0.18 },
        floodDeform: 0,
        collapse: 0,
      };
    }

    // S07: Laughing bystanders seen from front-3/4 angle pointing toward the passing Ewing Monorail
    const sTravel = lerp(174, 180, u);
    const { fCar } = placeEwingConsist(sTravel, t);
    const fStand = spline.atDistance(177);

    cast.villagerA.setVisible(true);
    cast.villagerA.root.position.set(
      fStand.pos.x + fStand.right.x * 3.1,
      fStand.pos.y + 0.06,
      fStand.pos.z + fStand.right.z * 3.1
    );
    // Face toward the cart on the left AND angled slightly toward camera in front
    cast.villagerA.root.rotation.y = fStand.yaw - 1.05;
    ctx.SR.pose(cast.villagerA, 'point_laugh', t, {
      target: new THREE.Vector3(fCar.pos.x, fCar.pos.y + 1.1, fCar.pos.z),
    });
    cast.villagerA.setMood('laugh_open', t, 0.1);

    cast.villagerB.setVisible(true);
    cast.villagerB.root.position.set(
      fStand.pos.x + fStand.right.x * 3.6 + 0.75,
      fStand.pos.y + 0.10,
      fStand.pos.z + fStand.right.z * 3.6 - 0.85
    );
    cast.villagerB.root.rotation.y = fStand.yaw - 0.75;
    ctx.SR.pose(cast.villagerB, 'point_laugh', t + 0.4, {
      target: new THREE.Vector3(fCar.pos.x, fCar.pos.y + 1.1, fCar.pos.z),
    });
    cast.villagerB.setMood('laugh_open', t, 0.7);

    laughBubbleA.visible = true;
    laughBubbleA.position.set(
      cast.villagerA.root.position.x + fStand.right.x * 0.45,
      cast.villagerA.root.position.y + 2.48 + Math.sin(t * 9) * 0.04,
      cast.villagerA.root.position.z + fStand.right.z * 0.45
    );
    laughBubbleB.visible = true;
    laughBubbleB.position.set(
      cast.villagerB.root.position.x + fStand.right.x * 0.52,
      cast.villagerB.root.position.y + 2.54 + Math.cos(t * 9) * 0.04,
      cast.villagerB.root.position.z + fStand.right.z * 0.52
    );

    // Quick whip pan from cart onto the front-3/4 faces of the laughing duo (framed below top badge)
    const whip = clamp(localT / 0.28, 0, 1);
    const camPos = [
      cast.villagerA.root.position.x + 2.4 + u * 0.3,
      cast.villagerA.root.position.y + 1.85,
      cast.villagerA.root.position.z - 4.8 - u * 0.4,
    ];
    const lookTarget = [
      lerp(fCar.pos.x, (cast.villagerA.root.position.x + cast.villagerB.root.position.x) * 0.5, whip),
      cast.villagerA.root.position.y + 1.55,
      lerp(fCar.pos.z, (cast.villagerA.root.position.z + cast.villagerB.root.position.z) * 0.5, whip),
    ];
    return {
      cam: {
        pos: camPos,
        look: lookTarget,
        fov: 42,
        roll: (1 - whip) * 0.075,
      },
      preset: LIGHT_PRESETS.highlandDay1902,
      dof: { enabled: true, focus: 4.2, bokeh: 2.6 },
      weather: { flood: 0, rain: 0, mistOpacity: 0.2 },
      floodDeform: 0,
      collapse: 0,
    };
  }

  return { evaluate };
}
