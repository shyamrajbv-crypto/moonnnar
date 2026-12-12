// Runtime timeline & camera director: reads timeline.json + timing.json,
// resolves active scene, local normalized progress, camera spline/keys,
// impact kicks, depth-of-field targets, and sight-line culling checks.

import { clamp, lerp, smootherstep, impactShake } from './math.js';

export class TimelineController {
  constructor(timelineData, timingData) {
    this.tl = timelineData;
    this.timing = timingData;
    this.dur = timelineData.meta.dur;
    this.fps = timelineData.meta.fps;
    this.scenes = timelineData.scenes;
    this.linesById = Object.fromEntries(timingData.lines.map((l) => [l.id, l]));
    this.words = timingData.lines.flatMap((l) => l.words);
  }

  sceneAt(t) {
    const tc = clamp(t, 0, this.dur);
    for (let i = 0; i < this.scenes.length; i++) {
      const s = this.scenes[i];
      if (tc >= s.start && (tc < s.end || i === this.scenes.length - 1)) {
        return {
          index: i,
          scene: s,
          localT: tc - s.start,
          dur: s.end - s.start,
          u: clamp((tc - s.start) / Math.max(1e-6, s.end - s.start), 0, 1),
        };
      }
    }
    const last = this.scenes[this.scenes.length - 1];
    return {
      index: this.scenes.length - 1,
      scene: last,
      localT: last.end - last.start,
      dur: last.end - last.start,
      u: 1,
    };
  }

  beatTime(sceneId, beatName, fallback = 0) {
    const s = this.scenes.find((x) => x.id === sceneId || x.lineId === sceneId);
    if (!s || !s.beats) return fallback;
    return s.beats[beatName] ?? fallback;
  }

  activeLine(t) {
    for (const l of this.timing.lines) {
      if (t >= l.start - 0.12 && t <= l.end + 0.25) return l;
    }
    return null;
  }

  activeWordIndex(line, t) {
    if (!line || !line.words.length) return -1;
    for (let i = 0; i < line.words.length; i++) {
      const w = line.words[i];
      if (t >= w.t && t <= w.end + 0.08) return i;
    }
    return -1;
  }

  // Evaluate piecewise camera keyframes: [{t, pos:[x,y,z], look:[x,y,z], fov, roll, ease}]
  evalCameraKeys(keys, localT) {
    if (!keys || !keys.length) {
      return { pos: [0, 3, 12], look: [0, 1, 0], fov: 42, roll: 0 };
    }
    if (localT <= keys[0].t) {
      return {
        pos: [...keys[0].pos],
        look: [...keys[0].look],
        fov: keys[0].fov ?? 42,
        roll: keys[0].roll ?? 0,
      };
    }
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i];
      const b = keys[i + 1];
      if (localT >= a.t && localT <= b.t) {
        if (b.cut) {
          return {
            pos: [...b.pos],
            look: [...b.look],
            fov: b.fov ?? 42,
            roll: b.roll ?? 0,
          };
        }
        const raw = clamp((localT - a.t) / Math.max(1e-6, b.t - a.t), 0, 1);
        const k = b.linear ? raw : smootherstep(0, 1, raw);
        return {
          pos: [lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k)],
          look: [lerp(a.look[0], b.look[0], k), lerp(a.look[1], b.look[1], k), lerp(a.look[2], b.look[2], k)],
          fov: lerp(a.fov ?? 42, b.fov ?? 42, k),
          roll: lerp(a.roll ?? 0, b.roll ?? 0, k),
        };
      }
    }
    const last = keys[keys.length - 1];
    // Continuous subtle creep past last key so no hold is ever dead/frozen
    const over = Math.max(0, localT - last.t);
    const dx = last.look[0] - last.pos[0];
    const dy = last.look[1] - last.pos[1];
    const dz = last.look[2] - last.pos[2];
    const dl = Math.max(1e-5, Math.hypot(dx, dy, dz));
    const creep = Math.min(0.45, over * 0.14);
    return {
      pos: [
        last.pos[0] + (dx / dl) * creep,
        last.pos[1] + (dy / dl) * creep,
        last.pos[2] + (dz / dl) * creep,
      ],
      look: [...last.look],
      fov: last.fov ?? 42,
      roll: last.roll ?? 0,
    };
  }

  // Combined kick shakes from timeline impact beats
  totalShake(t) {
    const kicks = [
      { t: 5.42, amp: 5 },
      { t: 20.81, amp: 4 },
      { t: 38.68, amp: 7 },
      { t: 54.45, amp: 16 },
      { t: 59.46, amp: 14 },
      { t: 61.50, amp: 18 },
    ];
    let sx = 0;
    let sy = 0;
    let sr = 0;
    for (const k of kicks) {
      const sh = impactShake(t, k.t, k.amp, 54, 13.5);
      sx += sh.x;
      sy += sh.y;
      sr += sh.roll;
    }
    return { x: sx, y: sy, roll: sr };
  }
}
