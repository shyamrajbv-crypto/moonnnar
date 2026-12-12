export const FPS = 30;
export const TOTAL = 2270;
export const FLASH_AT = 165;

export const ENABLE_AUDIO = true;
export const SHOW_CAPTIONS = true;

export type ShotDef = {
  id: number;
  a: number;
  b: number;
  light: "day" | "golden" | "interior" | "night";
};

export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 165, light: "day" },
  { id: 2, a: 165, b: 310, light: "golden" },
  { id: 3, a: 310, b: 615, light: "interior" },
  { id: 4, a: 615, b: 858, light: "day" },
  { id: 5, a: 858, b: 1153, light: "day" },
  { id: 6, a: 1153, b: 1425, light: "golden" },
  { id: 7, a: 1425, b: 1612, light: "day" },
  { id: 8, a: 1612, b: 1761, light: "night" },
  { id: 9, a: 1761, b: 1977, light: "golden" },
  { id: 10, a: 1977, b: 2270, light: "golden" },
];

export const XFADE: { from: number; to: number; a: number; b: number }[] = [];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
export const smoother = (t: number) => {
  const u = clamp01(t);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3;

export type V3 = [number, number, number];
export type CamSpec = { pos: V3; look: V3; fov: number; roll: number };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixCam = (a: CamSpec, b: CamSpec, t: number): CamSpec => ({
  pos: [mix(a.pos[0], b.pos[0], t), mix(a.pos[1], b.pos[1], t), mix(a.pos[2], b.pos[2], t)],
  look: [mix(a.look[0], b.look[0], t), mix(a.look[1], b.look[1], t), mix(a.look[2], b.look[2], t)],
  fov: mix(a.fov, b.fov, t),
  roll: mix(a.roll, b.roll, t),
});

/** Continuous push-in creep so cameras never freeze dead during dialogue holds. */
const push = (pos: V3, look: V3, f: number, f0: number, rate = 0.0024): V3 => {
  const k = Math.min(0.22, Math.max(0, f - f0) * rate);
  return [
    pos[0] + (look[0] - pos[0]) * k,
    pos[1] + (look[1] - pos[1]) * k,
    pos[2] + (look[2] - pos[2]) * k,
  ];
};

const kickAt = (f: number, f0: number, amp = 1) => {
  const k = f - f0;
  if (k < 0 || k > 8) return 0;
  return Math.cos(k * Math.PI * 0.9) * (1 - k / 8) * amp;
};

type CamKey = { f: number; dur?: number; cut?: boolean; s: (f: number) => CamSpec };

const KEYS: CamKey[] = [
  // ================= SHOT 1: Zone 0 (z = 0) Munnar Tea Hills + Buried Rail =================
  {
    f: 0,
    s: (f) => {
      const look: V3 = [0.0, 1.46, 0.0];
      return { pos: push([0.15, 1.52, 2.45], look, f, 0, 0.0025), look, fov: 38, roll: 0.032 };
    },
  },
  {
    f: 36,
    dur: 20,
    s: (f) => {
      const look: V3 = [0.25, 1.32, -0.35];
      return { pos: push([0.85, 1.68, 4.95], look, f, 36, 0.0022), look, fov: 44, roll: -0.02 };
    },
  },
  {
    f: 95,
    dur: 18,
    s: (f) => {
      const look: V3 = [0.95, 0.72, -1.65];
      return { pos: push([-1.05, 1.15, 3.65], look, f, 95, 0.003), look, fov: 41, roll: 0.028 };
    },
  },

  // ================= SHOT 2: Zone 1 (z = -150) Buried Kerala Railway Cutaway =================
  {
    f: 165,
    cut: true,
    s: (f) => {
      const look: V3 = [-0.05, 1.18, -150.2];
      return { pos: push([-1.35, 1.28, -145.6], look, f, 165, 0.0028), look, fov: 40, roll: 0.042 };
    },
  },
  {
    f: 230,
    dur: 20,
    s: (f) => {
      const look: V3 = [0.25, 1.15, -150.45];
      return { pos: push([1.15, 1.48, -146.5], look, f, 230, 0.0024), look, fov: 42, roll: -0.018 };
    },
  },

  // ================= SHOT 3: Zone 2 (z = -300) Survey Office -> Zone 3 (z = -450) 35 KM Ridge =================
  {
    f: 310,
    cut: true,
    s: (f) => {
      const look: V3 = [0.0, 1.15, -300.0];
      return { pos: push([0.55, 1.55, -296.2], look, f, 310, 0.0025), look, fov: 42, roll: 0.015 };
    },
  },
  {
    f: 368,
    dur: 20,
    s: (f) => {
      const look: V3 = [0.0, 1.32, -300.2];
      return { pos: push([-0.2, 2.05, -292.6], look, f, 368, 0.0018), look, fov: 46, roll: 0.0 };
    },
  },
  {
    f: 434,
    dur: 18,
    s: (f) => {
      const look: V3 = [0.35, 1.12, -300.05];
      return { pos: push([0.85, 1.58, -295.3], look, f, 434, 0.0028), look, fov: 40, roll: -0.022 };
    },
  },
  {
    f: 475,
    dur: 7,
    s: () => ({
      pos: [1.85, 1.58, -295.3],
      look: [3.8, 1.28, -300.05],
      fov: 44,
      roll: -0.085,
    }),
  },
  {
    f: 482,
    cut: true,
    s: () => ({
      pos: [-1.45, 1.55, -444.4],
      look: [-3.1, 1.25, -450.2],
      fov: 44,
      roll: 0.08,
    }),
  },
  {
    f: 483,
    dur: 12,
    s: (f) => {
      const look: V3 = [0.1, 1.22, -450.25];
      return { pos: push([0.85, 1.56, -444.5], look, f, 483, 0.0024), look, fov: 42, roll: 0.0 };
    },
  },
  {
    f: 552,
    dur: 22,
    s: (f) => {
      const look: V3 = [0.3, 1.18, -450.5];
      return { pos: push([-1.65, 1.18, -445.2], look, f, 552, 0.0022), look, fov: 43, roll: -0.015 };
    },
  },

  // ================= SHOT 4: Zone 4 (z = -600) 1902 Bullock Ewing Monorail =================
  {
    f: 615,
    cut: true,
    s: (f) => {
      const look: V3 = [-1.55, 1.38, -600.0];
      return { pos: push([-1.15, 1.55, -596.6], look, f, 615, 0.0026), look, fov: 38, roll: 0.025 };
    },
  },
  {
    f: 693,
    dur: 19,
    s: (f) => {
      const u = smooth((f - 693) / 165);
      const trackX = mix(-0.2, 2.05, u);
      const look: V3 = [trackX, 1.15, -600.4];
      return { pos: [trackX + 0.35, 1.85, -593.6], look, fov: 44, roll: -0.015 };
    },
  },

  // ================= SHOT 5: Zone 5 (z = -750) Ewing Physics -> Zone 6 (z = -900) Laughing Crowd =================
  {
    f: 858,
    cut: true,
    s: (f) => {
      const u = smooth((f - 858) / 100);
      const xShift = mix(-0.4, 0.35, u);
      const look: V3 = [xShift, 0.55, -750.0];
      return { pos: [xShift - 0.55, 0.88, -746.1], look, fov: 40, roll: 0.02 };
    },
  },
  {
    f: 955,
    dur: 20,
    s: (f) => {
      const u = smooth((f - 955) / 130);
      const xShift = mix(0.25, 1.35, u);
      const look: V3 = [xShift, 0.88, -750.2];
      return { pos: [xShift + 0.85, 1.32, -744.8], look, fov: 44, roll: -0.018 };
    },
  },
  {
    f: 1082,
    dur: 6,
    s: () => ({
      pos: [2.3, 1.32, -744.8],
      look: [4.2, 0.95, -750.2],
      fov: 45,
      roll: -0.08,
    }),
  },
  {
    f: 1088,
    cut: true,
    s: () => ({
      pos: [-1.45, 1.55, -894.5],
      look: [-2.8, 1.35, -900.0],
      fov: 45,
      roll: 0.07,
    }),
  },
  {
    f: 1089,
    dur: 11,
    s: (f) => {
      const look: V3 = [0.0, 1.32, -900.0];
      return { pos: push([0.0, 1.58, -893.6], look, f, 1089, 0.0024), look, fov: 45, roll: 0.0 };
    },
  },

  // ================= SHOT 6: Zone 7 (z = -1050) 1908 Steam Narrow-Gauge Locomotive =================
  {
    f: 1153,
    cut: true,
    s: (f) => {
      const look: V3 = [0.1, 1.42, -1050.2];
      return { pos: push([-2.4, 1.38, -1042.5], look, f, 1153, 0.0022), look, fov: 43, roll: 0.022 };
    },
  },
  {
    f: 1220,
    dur: 22,
    s: (f) => {
      const u = smooth((f - 1220) / 95);
      const tx = mix(-0.3, 0.75, u);
      const look: V3 = [tx, 1.45, -1050.35];
      return { pos: [tx + 0.15, 1.95, -1041.4], look, fov: 45, roll: -0.015 };
    },
  },
  {
    f: 1310,
    dur: 20,
    s: (f) => {
      const look: V3 = [0.75, 1.55, -1049.8];
      return { pos: push([1.55, 1.85, -1041.6], look, f, 1310, 0.002), look, fov: 46, roll: 0.015 };
    },
  },

  // ================= SHOT 7: Zone 8 (z = -1200) Top Station -> Kottagudi Aerial Ropeway =================
  {
    f: 1425,
    cut: true,
    s: (f) => {
      const look: V3 = [0.1, 1.85, -1200.4];
      return { pos: push([-2.2, 2.35, -1192.6], look, f, 1425, 0.0022), look, fov: 45, roll: -0.018 };
    },
  },
  {
    f: 1495,
    dur: 25,
    s: (f) => {
      const look: V3 = [0.45, 0.95, -1202.2];
      return { pos: push([1.65, 3.25, -1191.5], look, f, 1495, 0.0022), look, fov: 47, roll: 0.025 };
    },
  },

  // ================= SHOT 8: Zone 9 (z = -1350) 1924 Great Flood & Landslide =================
  {
    f: 1612,
    cut: true,
    s: (f) => {
      const look: V3 = [-1.15, 1.38, -1350.0];
      return { pos: push([-0.9, 1.55, -1346.6], look, f, 1612, 0.0028), look, fov: 39, roll: 0.038 };
    },
  },
  {
    f: 1634,
    dur: 18,
    s: (f) => {
      const look: V3 = [0.15, 1.18, -1350.6];
      return { pos: push([1.35, 2.35, -1341.8], look, f, 1634, 0.0025), look, fov: 46, roll: -0.042 };
    },
  },
  {
    f: 1698,
    dur: 18,
    s: (f) => {
      const look: V3 = [0.45, 1.15, -1350.8];
      return { pos: push([-1.15, 1.75, -1342.4], look, f, 1698, 0.0024), look, fov: 44, roll: 0.032 };
    },
  },

  // ================= SHOT 9: Zone 10 (z = -1500) Abandoned Line -> Zone 11 (z = -1650) Tata Tea Office =================
  {
    f: 1761,
    cut: true,
    s: (f) => {
      const look: V3 = [0.05, 1.05, -1500.4];
      return { pos: push([-0.85, 1.18, -1495.5], look, f, 1761, 0.0022), look, fov: 42, roll: 0.0 };
    },
  },
  {
    f: 1825,
    dur: 22,
    s: (f) => {
      const look: V3 = [-0.1, 1.12, -1500.3];
      return { pos: push([0.65, 1.48, -1494.6], look, f, 1825, 0.002), look, fov: 43, roll: -0.014 };
    },
  },
  {
    f: 1878,
    dur: 7,
    s: () => ({
      pos: [1.5, 1.52, -1494.6],
      look: [3.2, 1.15, -1500.3],
      fov: 44,
      roll: -0.08,
    }),
  },
  {
    f: 1885,
    cut: true,
    s: () => ({
      pos: [-1.8, 1.85, -1642.2],
      look: [-2.8, 1.65, -1650.5],
      fov: 44,
      roll: 0.06,
    }),
  },
  {
    f: 1886,
    dur: 12,
    s: (f) => {
      const look: V3 = [0.3, 1.58, -1650.4];
      return { pos: push([0.9, 1.85, -1642.2], look, f, 1886, 0.0024), look, fov: 43, roll: 0.0 };
    },
  },

  // ================= SHOT 10: Zone 12 (z = -1800) Aluminium Bridge -> Zone 13 (z = -1950) Sunset Finale =================
  {
    f: 1977,
    cut: true,
    s: (f) => {
      const look: V3 = [0.2, 1.35, -1800.4];
      return { pos: push([-2.1, 2.05, -1791.8], look, f, 1977, 0.0022), look, fov: 44, roll: -0.015 };
    },
  },
  {
    f: 2030,
    dur: 22,
    s: (f) => {
      const look: V3 = [0.15, 1.32, -1800.35];
      return { pos: push([0.75, 1.85, -1791.2], look, f, 2030, 0.0022), look, fov: 44, roll: 0.012 };
    },
  },
  {
    f: 2075,
    dur: 7,
    s: () => ({
      pos: [1.7, 1.85, -1791.2],
      look: [3.6, 1.35, -1800.35],
      fov: 45,
      roll: -0.08,
    }),
  },
  {
    f: 2082,
    cut: true,
    s: () => ({
      pos: [-1.5, 1.65, -1944.0],
      look: [-2.8, 1.42, -1950.0],
      fov: 43,
      roll: 0.055,
    }),
  },
  {
    f: 2083,
    dur: 12,
    s: (f) => {
      const look: V3 = [0.1, 1.4, -1950.0];
      return { pos: push([0.65, 1.68, -1944.6], look, f, 2083, 0.0022), look, fov: 42, roll: 0.0 };
    },
  },
  {
    f: 2150,
    dur: 120,
    s: (f) => {
      const u = smooth((f - 2150) / 120);
      return {
        pos: [mix(0.65, 0.2, u), mix(1.68, 4.45, u), mix(-1944.6, -1936.5, u)],
        look: [0.05, mix(1.4, 1.85, u), mix(-1950.0, -1952.5, u)],
        fov: mix(42, 47, u),
        roll: 0.0,
      };
    },
  },
];

export const camAt = (_id: number, f: number): CamSpec => {
  let cur = KEYS[0].s(f);
  for (let i = 1; i < KEYS.length; i++) {
    const k = KEYS[i];
    if (f < k.f) break;
    cur = k.cut ? k.s(f) : mixCam(cur, k.s(f), smoother((f - k.f) / (k.dur ?? 20)));
  }
  const ka =
    kickAt(f, 165, 1.4) +
    kickAt(f, 452, 1.2) +
    kickAt(f, 1356, 0.9) +
    kickAt(f, 1634, 1.6) +
    kickAt(f, 1700, 1.2);
  if (!ka) return cur;
  const dx = cur.look[0] - cur.pos[0];
  const dz = cur.look[2] - cur.pos[2];
  const dist = Math.hypot(dx, cur.look[1] - cur.pos[1], dz) || 1;
  const horiz = Math.hypot(dx, dz) || 1;
  const m = 0.004 * Math.tan((cur.fov * Math.PI) / 360) * dist * ka;
  return {
    ...cur,
    look: [cur.look[0] - (dz / horiz) * m, cur.look[1] + 0.65 * m, cur.look[2] + (dx / horiz) * m],
    roll: cur.roll + ka * 0.007,
  };
};

export const dofAt = (f: number): { cInf: number } => ({
  cInf: f < 36 || (f >= 165 && f < 230) || (f >= 615 && f < 693) || (f >= 1612 && f < 1634) ? 6.5 : 3.8,
});

export const focusAt = (_id: number, f: number): V3 => {
  if (f < 165) return [0.0, 1.25, 0.0];
  if (f < 310) return [0.0, 1.15, -150.2];
  if (f < 482) return [0.0, 1.22, -300.1];
  if (f < 615) return [0.0, 1.2, -450.2];
  if (f < 858) return [0.0, 1.2, -600.2];
  if (f < 1088) return [0.2, 0.85, -750.1];
  if (f < 1153) return [0.0, 1.3, -900.0];
  if (f < 1425) return [0.4, 1.45, -1050.0];
  if (f < 1612) return [0.3, 1.4, -1200.5];
  if (f < 1761) return [-0.3, 1.2, -1350.2];
  if (f < 1885) return [0.0, 1.1, -1500.2];
  if (f < 1977) return [0.2, 1.5, -1650.2];
  if (f < 2082) return [0.2, 1.35, -1800.3];
  return [0.0, 1.4, -1950.0];
};

export const flashLevelAt = (f: number): number => {
  if (f >= FLASH_AT && f < FLASH_AT + 4) {
    return Math.sin(((f - FLASH_AT + 0.5) / 4) * Math.PI);
  }
  if (f >= 1634 && f < 1637) {
    return 0.42 * Math.sin(((f - 1634 + 0.5) / 3) * Math.PI);
  }
  if (f >= 1700 && f < 1703) {
    return 0.36 * Math.sin(((f - 1700 + 0.5) / 3) * Math.PI);
  }
  return 0;
};

export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const xf of XFADE) {
    if (f >= xf.a && f < xf.b) {
      const a = smooth((f - xf.a) / (xf.b - xf.a));
      return [
        { id: xf.from, alpha: 1 - a },
        { id: xf.to, alpha: a },
      ];
    }
  }
  const s = SHOTS.find((x) => f >= x.a && f < x.b) ?? SHOTS[SHOTS.length - 1];
  return [{ id: s.id, alpha: 1 }];
};

/** Continuous per-frame lighting mood lookup (supports mid-shot zone turns seamlessly). */
export const lightAt = (f: number): "day" | "golden" | "interior" | "night" => {
  if (f < 165) return "day";
  if (f < 310) return "golden";
  if (f < 482) return "interior";
  if (f < 1153) return "day";
  if (f < 1425) return "golden";
  if (f < 1612) return "day";
  if (f < 1761) return "night";
  if (f < 1885) return "golden";
  if (f < 1977) return "day";
  return "golden";
};
