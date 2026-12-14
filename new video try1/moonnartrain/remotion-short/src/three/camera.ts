export interface CamState {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
  roll: number;
  flash: number; // 0..1 white flash on era transitions
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** 4-frame damped impact jolt */
function jolt(frame: number, hitFrame: number, amp = 0.12): [number, number] {
  const d = frame - hitFrame;
  if (d < 0 || d > 8) return [0, 0];
  const decay = Math.exp(-d * 0.45);
  return [Math.sin(d * 2.9) * amp * decay, Math.cos(d * 3.7) * amp * 0.8 * decay];
}

interface Shot {
  f0: number;
  f1: number;
  p0: [number, number, number];
  p1: [number, number, number];
  l0: [number, number, number];
  l1: [number, number, number];
  fov0?: number;
  fov1?: number;
  roll0?: number;
  roll1?: number;
}

const SHOTS: Shot[] = [
  // ACT 1: HOOK & BURIED LINE (Zone A: x ~ 10..35)
  { f0: 0, f1: 90, p0: [6.2, 0.42, 1.3], p1: [11.5, 2.6, 5.2], l0: [12.0, 0.12, 0.0], l1: [18.0, 1.0, -2.0], fov0: 72, fov1: 68 },
  { f0: 90, f1: 155, p0: [12.0, 1.2, 2.8], p1: [16.5, 0.55, 1.4], l0: [18.0, 0.2, 0.0], l1: [20.5, 0.12, 0.0], fov0: 68, fov1: 62 },
  { f0: 155, f1: 230, p0: [17.0, 0.48, 1.6], p1: [21.0, 0.38, 0.85], l0: [22.0, 0.12, 0.0], l1: [24.0, 0.1, 0.0], fov0: 68, fov1: 64 },
  { f0: 230, f1: 321, p0: [22.0, 2.2, 6.2], p1: [28.0, 4.2, 8.5], l0: [25.0, 0.4, -1.0], l1: [30.0, 0.6, -3.0], fov0: 70, fov1: 72 },

  // ACT 2: 1902 EWING MONORAIL (Zone B: x ~ 80..135)
  { f0: 321, f1: 380, p0: [83.5, 1.35, 3.6], p1: [85.2, 1.15, 2.4], l0: [87.0, 1.0, 0.2], l1: [87.6, 0.85, 0.1], fov0: 70, fov1: 66 },
  { f0: 380, f1: 485, p0: [88.0, 1.4, 4.2], p1: [94.0, 1.7, 3.8], l0: [91.5, 1.1, 0.0], l1: [95.0, 1.2, -0.5], fov0: 70, fov1: 68 },
  { f0: 485, f1: 606, p0: [95.0, 4.5, 9.5], p1: [104.0, 2.6, 5.5], l0: [105.0, 0.8, 0.0], l1: [108.0, 1.2, -0.8], fov0: 72, fov1: 68 },
  // Bullocks & single rail
  { f0: 606, f1: 700, p0: [106.0, 0.55, 2.6], p1: [109.5, 0.72, 2.2], l0: [110.5, 0.45, 0.0], l1: [112.5, 0.65, 0.0], fov0: 72, fov1: 68, roll0: -0.04, roll1: 0.03 },
  { f0: 700, f1: 788, p0: [107.0, 1.1, 4.0], p1: [115.0, 1.15, 3.6], l0: [111.5, 0.85, 0.0], l1: [118.5, 0.9, 0.0], fov0: 70, fov1: 68 },
  { f0: 788, f1: 865, p0: [115.5, 1.25, 4.4], p1: [120.5, 1.05, 3.8], l0: [117.5, 0.8, 0.0], l1: [120.5, 0.8, 0.0], fov0: 68, fov1: 64 },
  // Close on small wheel on iron rail -> whip to giant balance wheel on mud
  { f0: 865, f1: 912, p0: [118.6, 0.36, 1.35], p1: [119.3, 0.38, 1.15], l0: [119.4, 0.22, -0.35], l1: [119.7, 0.22, -0.35], fov0: 62, fov1: 58 },
  { f0: 912, f1: 965, p0: [119.8, 0.72, 2.1], p1: [120.8, 0.82, 1.85], l0: [120.0, 0.75, 0.45], l1: [120.8, 0.78, 0.45], fov0: 66, fov1: 64 },
  { f0: 965, f1: 1020, p0: [119.0, 1.05, 4.1], p1: [123.5, 1.15, 3.7], l0: [121.0, 0.65, 0.0], l1: [124.0, 0.7, 0.0], fov0: 70, fov1: 68 },
  { f0: 1020, f1: 1096, p0: [124.5, 1.45, 3.4], p1: [126.2, 1.35, 2.45], l0: [127.0, 1.35, -0.6], l1: [127.4, 1.45, -0.6], fov0: 66, fov1: 60 },
  // Villagers laugh + Tahr side-eye
  { f0: 1096, f1: 1161, p0: [130.0, 1.3, 3.3], p1: [131.6, 1.4, 2.6], l0: [132.5, 1.25, -0.4], l1: [133.2, 1.35, -0.4], fov0: 66, fov1: 60, roll0: 0.03, roll1: -0.02 },

  // ACT 3: 1908 STEAM LOCO & MATTUPETTY (Zone C: x ~ 160..215)
  { f0: 1161, f1: 1235, p0: [163.0, 1.1, 3.8], p1: [168.0, 1.25, 3.2], l0: [167.5, 1.1, 0.0], l1: [171.5, 1.2, 0.0], fov0: 72, fov1: 66 },
  { f0: 1235, f1: 1320, p0: [170.0, 1.35, 4.6], p1: [182.0, 1.5, 4.4], l0: [174.0, 1.1, 0.0], l1: [185.0, 1.2, -0.5], fov0: 70, fov1: 68 },
  { f0: 1320, f1: 1432, p0: [184.0, 2.1, 6.2], p1: [198.0, 1.3, 3.6], l0: [189.0, 1.0, -1.5], l1: [201.0, 1.4, 0.0], fov0: 72, fov1: 66 },

  // ACT 4: TOP STATION & KOTTAGUDI ROPEWAY (Zone D: x ~ 230..275)
  { f0: 1432, f1: 1505, p0: [232.0, 1.8, 4.5], p1: [238.0, 2.2, 3.8], l0: [237.0, 1.2, 0.0], l1: [242.0, 0.6, -1.5], fov0: 70, fov1: 72 },
  { f0: 1505, f1: 1619, p0: [240.0, 2.4, 5.2], p1: [252.0, 0.6, 4.8], l0: [245.0, 0.2, -1.0], l1: [256.0, -1.4, -2.0], fov0: 72, fov1: 68 },

  // ACT 5: 1924 GREAT FLOOD (Zone E: x ~ 290..345)
  { f0: 1619, f1: 1700, p0: [293.0, 1.2, 3.4], p1: [296.5, 1.4, 2.8], l0: [297.5, 1.1, -0.4], l1: [299.0, 1.0, 0.0], fov0: 70, fov1: 66, roll0: -0.04, roll1: 0.04 },
  { f0: 1700, f1: 1780, p0: [299.0, 1.5, 5.4], p1: [305.0, 1.7, 4.6], l0: [306.0, 0.5, 0.0], l1: [309.0, 0.7, 0.0], fov0: 72, fov1: 68 },
  { f0: 1780, f1: 1894, p0: [304.0, 1.9, 5.8], p1: [311.0, 2.2, 5.2], l0: [310.0, 0.9, 0.0], l1: [312.5, 0.4, 0.0], fov0: 72, fov1: 66, roll0: 0.03, roll1: -0.05 },
  { f0: 1894, f1: 1984, p0: [312.0, 1.8, 4.8], p1: [318.0, 4.4, 8.2], l0: [314.0, 0.5, 0.0], l1: [316.0, 0.4, -1.5], fov0: 70, fov1: 72 },

  // ACT 6: TODAY'S HERITAGE (Zone F: x ~ 365..425)
  { f0: 1984, f1: 2085, p0: [368.0, 1.4, 4.8], p1: [373.5, 1.5, 3.4], l0: [374.5, 1.4, -0.6], l1: [375.5, 1.5, -0.6], fov0: 70, fov1: 64 },
  { f0: 2085, f1: 2149, p0: [384.0, 1.8, 5.2], p1: [390.5, 1.5, 3.8], l0: [390.0, 1.0, 0.0], l1: [392.0, 1.1, 0.0], fov0: 70, fov1: 66 },
  { f0: 2149, f1: 2205, p0: [401.0, 1.3, 4.2], p1: [405.5, 1.1, 3.0], l0: [406.0, 1.0, -0.3], l1: [407.0, 0.9, -0.3], fov0: 68, fov1: 64 },
  { f0: 2205, f1: 2270, p0: [412.0, 0.65, 2.0], p1: [416.5, 0.35, 1.05], l0: [417.0, 0.15, 0.0], l1: [419.5, 0.1, 0.0], fov0: 68, fov1: 60 },
];

export function getCameraState(frame: number): CamState {
  let shot = SHOTS[SHOTS.length - 1];
  for (const s of SHOTS) {
    if (frame >= s.f0 && frame < s.f1) {
      shot = s;
      break;
    }
  }

  const dur = Math.max(1, shot.f1 - shot.f0);
  const u = smooth((frame - shot.f0) / dur);

  const pos = lerp3(shot.p0, shot.p1, u);
  const look = lerp3(shot.l0, shot.l1, u);
  const fov = lerp(shot.fov0 ?? 70, shot.fov1 ?? 70, u);
  const roll = lerp(shot.roll0 ?? 0, shot.roll1 ?? 0, u);

  // Subtle handheld drift so camera never feels dead
  pos[0] += Math.sin(frame * 0.043) * 0.025;
  pos[1] += Math.cos(frame * 0.061) * 0.018;

  // Impact jolts (stake planted f326, steam whistle f1366, bridge collapse f1812)
  const [jx1, jy1] = jolt(frame, 326, 0.11);
  const [jx2, jy2] = jolt(frame, 1366, 0.09);
  const [jx3, jy3] = jolt(frame, 1812, 0.16);
  pos[0] += jx1 + jx2 + jx3;
  pos[1] += jy1 + jy2 + jy3;

  // White flash transitions at era jumps (1902 @ f321, 1908 @ f1161, Dusk @ f1984)
  let flash = 0;
  for (const tf of [321, 1161, 1984]) {
    const d = frame - tf;
    if (d >= -3 && d <= 8) {
      flash = Math.max(flash, 1 - Math.abs(d) / 8);
    }
  }
  // Lightning flashes during 1924 storm
  if (frame >= 1655 && frame <= 1850) {
    for (const lf of [1668, 1742, 1808]) {
      const d = frame - lf;
      if (d >= 0 && d <= 4) {
        flash = Math.max(flash, 0.75 * (1 - d / 4));
      }
    }
  }

  return { pos, look, fov, roll, flash };
}
