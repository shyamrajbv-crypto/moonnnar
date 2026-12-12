// Scenes S10–S12 (The 1924 Great Flood Climax, Never Rebuilt Aftermath & Living Remnants):
// S10 (53.70–62.85s): HERO MOMENT — 1924 Flood of '99 torrential rain, landslide, and trestle bridge collapse
// S11 (62.85–65.84s): Somber silence over the twisted snapped rails & broken gorge ("never rebuilt")
// S12 (65.84–75.65s): Living remnants today — Tata Tea Regional Office, Aluminium Bridge road traffic, Top Station ruins

import { clamp, lerp, smoothstep } from '../core/math.js';
import { LIGHT_PRESETS, lerpLightPreset } from '../core/palette.js';
import { CHASM_Z_1924, RIVER_Z_ALUM, CLIFF_Z, railCenterX, railBedY } from '../world/terrain.js';

export function createFloodAndRemnantsScenes(ctx) {
  const { spline, world, cast } = ctx;

  function evaluate(sceneId, t, localT, u, cameraPos) {
    ctx.ewingCar.root.visible = false;
    ctx.bullocks.root.visible = false;
    ctx.steamTrain.setVisible(false);

    if (sceneId === 'flood_1924') {
      // S10: HERO PAYOFF — 1924 Monsoon Landslide & Trestle Bridge Collapse
      const floodLevel = smoothstep(0.08, 0.85, u);
      const collapseP = clamp((localT - 3.8) / 4.4, 0, 1);
      world.ewingTrack.setMode({ visible: false, buried: false, broken: collapseP > 0.35 });
      world.narrowTrack.setVisible(collapseP <= 0.35);
      world.narrowTrack.setSemaphoreClear(0.0);
      world.bridges.setModernMode(false);
      world.stations.setEra('1908');
      world.ropeway.update(t, false);

      const cx = railCenterX(CHASM_Z_1924);
      const cy = railBedY(CHASM_Z_1924);

      // Terrified railway worker running clear on the far embankment
      const fRun = spline.atDistance(425);
      cast.locoDriver.setVisible(true);
      cast.locoDriver.root.position.set(fRun.pos.x - 1.5, fRun.pos.y + 0.15, fRun.pos.z + 5.0);
      cast.locoDriver.root.rotation.y = Math.PI;
      ctx.SR.pose(cast.locoDriver, 'panic_brace', t);
      cast.locoDriver.setMood('panic', t, 0.2);

      // Lightning flashes synced to thunderclaps at flood onset & collapse
      const flashA = Math.exp(-Math.pow((localT - 0.85) * 8.0, 2)) * 0.7;
      const flashB = Math.exp(-Math.pow((localT - 5.95) * 9.0, 2)) * 0.85;

      // Dolly-zoom vertigo framing the collapsing timber trestle bridge & pouring landslide!
      const cam = ctx.tlCtrl.evalCameraKeys(
        [
          {
            t: 0.0,
            pos: [cx + 9.2, cy + 3.2, CHASM_Z_1924 + 16.5],
            look: [cx, cy - 0.4, CHASM_Z_1924],
            fov: 48,
            roll: -0.035,
          },
          {
            t: 4.8,
            pos: [cx + 11.8, cy + 2.8, CHASM_Z_1924 + 19.5],
            look: [cx - 1.0, cy - 1.2, CHASM_Z_1924],
            fov: 36,
            roll: 0.05,
          },
          {
            t: 9.1,
            pos: [cx + 13.8, cy + 2.4, CHASM_Z_1924 + 22.0],
            look: [cx, cy - 1.8, CHASM_Z_1924],
            fov: 32,
            roll: 0.03,
          },
        ],
        localT
      );

      return {
        cam,
        preset: LIGHT_PRESETS.monsoon1924,
        dof: { enabled: false },
        weather: { flood: floodLevel, rain: 1.0, mistOpacity: 0.55 },
        floodDeform: floodLevel,
        collapse: collapseP,
        flash: Math.max(flashA, flashB),
      };
    }

    if (sceneId === 'never_rebuilt') {
      // S11: Quiet somber stillness over the twisted rails hanging over the empty gorge
      world.ewingTrack.setMode({ visible: false, buried: false, broken: true });
      world.narrowTrack.setVisible(false);
      world.bridges.setModernMode(false);
      world.stations.setEra('1908');
      world.ropeway.update(t, false);

      const cx = railCenterX(CHASM_Z_1924);
      const cy = railBedY(CHASM_Z_1924);
      const cam = {
        pos: [cx + lerp(3.4, 5.6, u), cy + lerp(1.6, 2.8, u), CHASM_Z_1924 + lerp(18.5, 23.0, u)],
        look: [cx, cy + 0.45, CHASM_Z_1924 - 6.0],
        fov: 40,
        roll: 0.0,
      };
      return {
        cam,
        preset: lerpLightPreset(LIGHT_PRESETS.monsoon1924, LIGHT_PRESETS.mistyMorning, u * 0.45),
        dof: { enabled: true, focus: 14.0, bokeh: 2.5 },
        weather: { flood: 0.35 * (1 - u), rain: 0.18 * (1 - u), mistOpacity: 0.48 },
        floodDeform: 1.0,
        collapse: 1.0,
      };
    }

    // S12: Living Remnants Today (65.84–75.65s)
    // Beat 1 (0–3.4s): Old Munnar Station -> Tata Tea Regional Office
    // Beat 2 (3.4–5.8s): Aluminium Bridge carrying modern road traffic
    // Beat 3 (5.8–9.8s): Top Station overgrown stone ruins + sunset bookend echo
    world.ewingTrack.setMode({ visible: false, buried: false, broken: false });
    world.narrowTrack.setVisible(false);
    world.bridges.setModernMode(true, clamp((localT - 3.2) / 2.6, 0.1, 0.9));
    world.stations.setEra('modern');
    world.ropeway.update(t, false);

    // Present-day visitor admiring the Tata Tea Office / old station veranda
    const munnarPos = world.stations.munnarGroup.position;
    cast.visitor.setVisible(localT < 3.5);
    cast.visitor.root.position.set(munnarPos.x + 6.0, munnarPos.y, munnarPos.z + 2.8);
    cast.visitor.root.rotation.y = -0.8;
    ctx.SR.clipAt(cast.visitor, 'idle', t);
    cast.visitor.setMood('curious', t, 0.5);

    const alumX = railCenterX(RIVER_Z_ALUM);
    const alumY = railBedY(RIVER_Z_ALUM);
    const topX = railCenterX(CLIFF_Z + 14);
    const topY = railBedY(CLIFF_Z + 14);

    // Three cleanly cut modern landmark vignettes synced to S12 clauses!
    let cam;
    if (localT < 3.45) {
      // Landmark 1: Tata Tea Regional Office (Old Munnar Station) — wide architectural shot from rail corridor
      const k = clamp(localT / 3.45, 0, 1);
      cam = {
        pos: [munnarPos.x + lerp(11.8, 10.6, k), munnarPos.y + lerp(3.1, 2.8, k), munnarPos.z + lerp(18.5, 14.5, k)],
        look: [munnarPos.x + 1.2, munnarPos.y + 2.8, munnarPos.z - 0.5],
        fov: 46,
        roll: 0.01,
      };
    } else if (localT < 5.75) {
      // Landmark 2: Aluminium Bridge road traffic & signboard over Mudirapuzha river
      const k = clamp((localT - 3.45) / 2.3, 0, 1);
      cam = {
        pos: [alumX + lerp(13.5, 10.5, k), alumY + lerp(4.6, 3.6, k), RIVER_Z_ALUM + lerp(18.5, 14.5, k)],
        look: [alumX, alumY + 2.2, RIVER_Z_ALUM],
        fov: 42,
        roll: -0.015,
      };
    } else {
      // Landmark 3: Top Station moss-covered ruins overlooking misty Kundala Valley -> golden sunset poster hold!
      const k = clamp((localT - 5.75) / 4.05, 0, 1);
      cam = {
        pos: [topX + lerp(7.2, 10.4, smoothstep(0, 1, k)), topY + lerp(2.4, 3.4, smoothstep(0, 1, k)), CLIFF_Z + 14 + lerp(13.5, 18.0, smoothstep(0, 1, k))],
        look: [topX - 4.2, topY + 2.1, CLIFF_Z + 12],
        fov: lerp(42, 46, k),
        roll: 0.0,
      };
    }

    return {
      cam,
      preset: LIGHT_PRESETS.modernRemnants,
      dof: { enabled: false },
      weather: { flood: 0, rain: 0, mistOpacity: 0.34 },
      floodDeform: 1.0,
      collapse: 1.0,
    };
  }

  return { evaluate };
}
