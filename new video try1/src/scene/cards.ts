import {
  FrontOpts,
  INK,
  Outfit,
  Pen,
  SKIN,
  bodyFront,
  fxBurst,
  fxIdeaBulb,
  fxPhoneRing,
  fxSparkles,
  springBounce,
} from "../engine/toon";

export const createPen = (g: CanvasRenderingContext2D) => new Pen(g);

export type ExportCardSpec =
  | {
      id: string;
      kind?: "toon";
      width?: number;
      height?: number;
      designW?: number;
      designH?: number;
      draw: (p: Pen) => void;
    }
  | {
      id: string;
      kind: "canvas";
      width: number;
      height: number;
      draw2d: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
    };

export type CardPlacement = {
  id: string;
  card: string;
  pos: [number, number, number];
  heightM: number;
  a: number;
  b: number;
  emit?: number;
  shadow?: boolean;
  rotDeg?: number;
  pitchDeg?: number;
  yawDeg?: number;
  scaleX?: number;
  scaleY?: number;
  jitter?: number;
};

// ================= CAST OUTFITS =================
const HERO: Outfit = {
  jacket: "#3a69a8",
  pants: "#2b3240",
  boots: "#1f1526",
  hat: "hair_part",
  hair: "#5a3520",
  tie: "#e04838",
  skin: SKIN,
};

const OFFICER_CHIEF: Outfit = {
  jacket: "#7c5838",
  pants: "#3a3228",
  boots: "#1f1526",
  hat: "shako_tall",
  sash: "#c0353a",
  buttons: "#e8c45a",
  moustache: "#4a3020",
  build: "stout",
  skin: SKIN,
};

const SURVEYOR_1: Outfit = {
  jacket: "#4f6248",
  pants: "#2e352c",
  boots: "#221814",
  hat: "tophat",
  tie: "#2d4c7a",
  moustache: "#3a2618",
  skin: SKIN,
};

const SURVEYOR_2: Outfit = {
  jacket: "#5e4c6e",
  pants: "#2a2d3a",
  boots: "#1f1526",
  hat: "hair_part",
  hair: "#3c281c",
  glasses: "round",
  vest: "#d9c298",
  skin: SKIN,
};

const TEA_MANAGER: Outfit = {
  jacket: "#3d5646",
  pants: "#282e38",
  boots: "#1f1526",
  hat: "tophat",
  vest: "#c8a45e",
  pocketWatch: true,
  moustache: "#5c422c",
  build: "stout",
  skin: SKIN,
};

const RAIL_WORKER: Outfit = {
  jacket: "#8c5a38",
  pants: "#2c3442",
  boots: "#1f1526",
  hat: "cap",
  cap: "#4a5568",
  overalls: "#3b5278",
  skin: SKIN,
};

const DRIVER_LOCO: Outfit = {
  jacket: "#2d4368",
  pants: "#252b38",
  boots: "#1f1526",
  hat: "conductor",
  vest: "#8c4a32",
  moustache: "#2e2018",
  skin: SKIN,
};

const TOWN_A: Outfit = {
  jacket: "#45749c",
  pants: "#2c323e",
  boots: "#221814",
  hat: "hair",
  hair: "#2a1e18",
  collar: true,
  skin: SKIN,
};

const TOWN_B: Outfit = {
  jacket: "#9c4a58",
  pants: "#3a3240",
  boots: "#221814",
  hat: "bonnet",
  dress: "#d9a441",
  skin: SKIN,
};

const TOWN_C: Outfit = {
  jacket: "#5a7c48",
  pants: "#2f362e",
  boots: "#221814",
  hat: "tophat",
  moustache: "#3a281c",
  skin: SKIN,
};

const TOWN_D: Outfit = {
  jacket: "#b56840",
  pants: "#32303c",
  boots: "#221814",
  hat: "hair_part",
  hair: "#382418",
  vest: "#e0c890",
  skin: SKIN,
};

export const EXPORT_CARDS: ExportCardSpec[] = [];
export const CARD_PLACEMENTS: CardPlacement[] = [];

const seenCards = new Set<string>();
const BLINK_ENV = [0.55, 1.0, 1.0, 0.55];

/** Exact silent pauses from public/audio/words.json so zero mid-speech blinks occur. */
const SILENT_BLINK_CENTERS = [
  92, 163, 231, 309, 367, 479, 558, 615, 693, 858, 957, 1089, 1153,
  1214, 1306, 1425, 1612, 1631, 1761, 1886, 1977, 2082, 2143, 2196, 2264,
];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const qInt = (v: number, steps = 16) => Math.round(v * steps);

function blinkValueAt(f: number, allowedCenters: number[]): number {
  for (const c of allowedCenters) {
    const k = f - c + 1;
    if (k >= 0 && k < 4) return BLINK_ENV[k];
  }
  return 0;
}

/** 3-phase grounded comic jump: 6f knee-bend anticipation -> 3D pos[1] arc -> 7f landing catch. */
function jumpState(f: number, tTakeoff: number, tLand: number, peakM = 0.36) {
  const antStart = tTakeoff - 6;
  const catchEnd = tLand + 7;
  if (f >= antStart && f < tTakeoff) {
    const u = Math.sin(clamp01((f - antStart) / 6) * Math.PI * 0.5);
    return { yLift: 0, hop: 0, knees: 0.95 * u, squash: 1 - 0.1 * u, bend: 8 * u };
  }
  if (f >= tTakeoff && f < tLand) {
    const u = (f - tTakeoff) / Math.max(1, tLand - tTakeoff);
    const arc = Math.sin(u * Math.PI);
    const takeStretch = u < 0.25 ? (1 - u / 0.25) * 0.07 : u > 0.78 ? ((u - 0.78) / 0.22) * 0.06 : 0;
    return { yLift: arc * peakM, hop: arc, knees: 0, squash: 1 + takeStretch, bend: 2 };
  }
  if (f >= tLand && f < catchEnd) {
    const u = smooth((f - tLand) / 7);
    const c = 1 - u;
    return { yLift: 0, hop: 0, knees: 0.75 * c, squash: 1 - 0.1 * c, bend: 6 * c };
  }
  return { yLift: 0, hop: 0, knees: 0, squash: 1, bend: 0 };
}

function actorCardKey(prefix: string, o: FrontOpts): string {
  const blinkQ = o.blink === true ? 4 : qInt(Number(o.blink) || 0, 4);
  const propK = Array.isArray(o.prop) ? `${o.prop[0]}_${qInt(o.prop[1], 12)}` : String(o.prop ?? "none");
  const hOff = o.headOff ? `${qInt(o.headOff[0], 6)}_${qInt(o.headOff[1], 6)}` : "0";
  const eLook = o.eyeLook ? `${qInt(o.eyeLook[0], 6)}_${qInt(o.eyeLook[1], 6)}` : qInt(o.look ?? 0, 6);
  return [
    prefix,
    o.mode ?? "stand",
    o.expr ?? "neutral",
    o.armL ?? "d",
    o.armR ?? "d",
    qInt(o.armK ?? 1, 12),
    qInt(o.phase ?? 0, 14),
    eLook,
    blinkQ,
    qInt(o.bend ?? 0, 2),
    qInt(o.tilt ?? 0, 2),
    qInt(o.headTilt ?? 0, 2),
    hOff,
    qInt(o.headSquash ?? 1, 10),
    qInt(o.squash ?? 1, 10),
    qInt(o.inflate ?? 1, 10),
    qInt(o.spineCurve ?? 0, 8),
    qInt(o.hop ?? 0, 10),
    qInt(o.knees ?? 0, 8),
    o.soleY ?? 1080,
    qInt(o.browLift ?? 0, 4),
    o.faceTint ? o.faceTint.replace("#", "") : "s",
    o.facing ?? 0,
    propK,
  ].join("_");
}

function ensureActorCard(keyPrefix: string, outfit: Outfit, opts: FrontOpts): string {
  const cleanOpts: FrontOpts = { mouthOpen: "auto", soleY: 1080, ...opts };
  const id = actorCardKey(keyPrefix, cleanOpts).replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!seenCards.has(id)) {
    seenCards.add(id);
    EXPORT_CARDS.push({
      id,
      width: 900,
      height: 1680,
      designW: 600,
      designH: 1120,
      draw: (p) => bodyFront(p, outfit, cleanOpts),
    });
  }
  return id;
}

type ExtraTrans = Partial<Pick<CardPlacement, "rotDeg" | "pitchDeg" | "yawDeg" | "scaleX" | "scaleY" | "jitter">>;

/** 30fps on-ones elastic actor generator with automatic deduplication for consecutive identical frames. */
function addLivingSeq(
  id: string,
  keyPrefix: string,
  outfit: Outfit,
  a: number,
  b: number,
  posAt: (u: number, f: number) => [number, number, number],
  optsAt: (u: number, f: number) => FrontOpts,
  cfg?: {
    blinks?: number[];
    heightAt?: (u: number, f: number) => number;
    emit?: number;
    extraAt?: (u: number, f: number) => ExtraTrans;
  }
) {
  const blinks = cfg?.blinks ?? SILENT_BLINK_CENTERS;
  const span = Math.max(1, b - a - 1);
  let lastKey = "";

  for (let f = a; f < b; f++) {
    const u = (f - a) / span;
    const baseOpts = optsAt(u, f);
    const bl = baseOpts.blink ?? blinkValueAt(f, blinks);
    const card = ensureActorCard(keyPrefix, outfit, { ...baseOpts, blink: bl });
    const pos = posAt(u, f);
    const heightM = cfg?.heightAt ? cfg.heightAt(u, f) : 2.15;
    const extra = cfg?.extraAt ? cfg.extraAt(u, f) : {};
    const placementKey = JSON.stringify([card, pos.map((v) => Math.round(v * 1000)), Math.round(heightM * 100), extra]);
    const prev = CARD_PLACEMENTS[CARD_PLACEMENTS.length - 1];
    if (prev && prev.id === id && prev.b === f && placementKey === lastKey) {
      prev.b = f + 1;
    } else {
      CARD_PLACEMENTS.push({ id, card, pos, heightM, a: f, b: f + 1, emit: cfg?.emit ?? 0.5, ...extra });
      lastKey = placementKey;
    }
  }
}

/** Crisp Canvas2D signage helper (Windows-safe IDs, bold ink border, clean typography). */
function addSignCard(
  id: string,
  w: number,
  h: number,
  pos: [number, number, number],
  heightM: number,
  a: number,
  b: number,
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  extra?: Partial<CardPlacement>
) {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!seenCards.has(safeId)) {
    seenCards.add(safeId);
    EXPORT_CARDS.push({ id: safeId, kind: "canvas", width: w, height: h, draw2d: drawFn });
  }
  CARD_PLACEMENTS.push({
    id: safeId,
    card: safeId,
    pos,
    heightM,
    a,
    b,
    emit: 0.85,
    shadow: false,
    ...extra,
  });
}

function drawWoodenSign(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: string,
  border: string,
  title: string,
  sub: string,
  titleColor = "#1f1526",
  subColor = "#5a3420",
  withPost = true
) {
  ctx.clearRect(0, 0, w, h);
  if (withPost) {
    ctx.fillStyle = "#5a3a24";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.fillRect(w * 0.45, h * 0.46, w * 0.1, h * 0.52);
    ctx.strokeRect(w * 0.45, h * 0.46, w * 0.1, h * 0.52);
  }
  const pad = 26;
  const bh = withPost ? h * 0.52 : h - pad * 2;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, bh, 26);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = titleColor;
  ctx.font = `900 ${sub ? Math.round(bh * 0.34) : Math.round(bh * 0.46)}px "Arial Black", Impact, sans-serif`;
  ctx.fillText(title, w / 2, pad + (sub ? bh * 0.38 : bh * 0.5), w - pad * 3);

  if (sub) {
    ctx.fillStyle = subColor;
    ctx.font = `800 ${Math.round(bh * 0.18)}px Arial, sans-serif`;
    ctx.fillText(sub, w / 2, pad + bh * 0.74, w - pad * 3);
  }
}

// =========================================================================
// SHOT 1 (f=0..165, Zone 0 z=0): Hero in Munnar Tea Hills -> Buried 1902? Rail
// =========================================================================
addLivingSeq(
  "hero_z0",
  "hero_z0",
  HERO,
  0,
  165,
  (_u, f) => [lerp(0.0, -0.35, smooth((f - 90) / 16)), 0, 0],
  (_u, f) => {
    if (f < 40) {
      const sp = springBounce(f, 0.35, 0.2, 0.16);
      const wv = f < 28 ? 0.5 + 0.35 * Math.sin(f * 0.45) : 0.5;
      return {
        mode: "stand",
        expr: "grin",
        armL: "hip",
        armR: "wave",
        wave: wv,
        armK: smooth(f / 8),
        squash: 1 - sp * 0.35,
        headSquash: 1 + sp * 0.15,
        eyeLook: [0.0, 0.0],
        facing: 0,
        seed: 3,
      };
    }
    if (f < 95) {
      const k = smooth((f - 40) / 8);
      return {
        mode: "stand",
        expr: "smile",
        armL: "think",
        armR: "hip",
        armK: k,
        eyeLook: [0.35, -0.05],
        facing: 1,
        seed: 3,
      };
    }
    const sp = springBounce(f - 95, 0.42, 0.22, 0.18);
    return {
      mode: "lean",
      expr: "nervous",
      armL: "hip",
      armR: "point",
      armK: smooth((f - 95) / 8),
      squash: 1 - sp * 0.4,
      spineCurve: 0.16 * (1 - clamp01((f - 95) / 10)),
      bend: 7,
      eyeLook: [0.6, 0.3],
      facing: 1,
      seed: 3,
    };
  }
);

addSignCard("sign_1902_q", 560, 560, [1.75, 0.0, -1.85], 1.42, 0, 165, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#f6e7c4", INK, "1902?", "MUNNAR RAIL?", "#b82d2d", "#3a2818");
});

// =========================================================================
// SHOT 2 (f=165..310, Zone 1 z=-150): Buried Kerala Railway Cutaway
// =========================================================================
addLivingSeq(
  "hero_z1",
  "hero_z1",
  HERO,
  165,
  310,
  () => [-0.75, 0, -150.0],
  (_u, f) => {
    if (f < 230) {
      const sp = springBounce(f - 165, 0.55, 0.18, 0.15);
      return {
        mode: "lean",
        expr: "meme_shock",
        armL: "raise",
        armR: "shrug",
        armK: smooth((f - 165) / 8),
        browLift: 0.75,
        squash: 1 - sp,
        inflate: 1 + sp * 0.3,
        spineCurve: 0.2 * (1 - clamp01((f - 165) / 12)),
        headOff: [0, sp * 10],
        headSquash: 1 + sp * 0.18,
        bend: 6,
        facing: 1,
        seed: 3,
      };
    }
    const sp = springBounce(f - 230, 0.4, 0.22, 0.18);
    return {
      mode: "stand",
      expr: "grin",
      armL: "hip",
      armR: "point",
      armK: smooth((f - 230) / 8),
      squash: 1 - sp * 0.35,
      facing: 1,
      seed: 3,
    };
  }
);

addSignCard("sign_kvr_relic", 760, 620, [0.95, 0.0, -150.45], 1.55, 165, 310, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#e8d2a2", INK, "KUNDALA VALLEY", "RAILWAY • EST. 1902", "#241928", "#7a3022");
});

// =========================================================================
// SHOT 3A (f=310..482, Zone 2 z=-300): 1902 British Survey Office (5-Cast Ensemble)
// =========================================================================
addLivingSeq(
  "hero_z2",
  "hero_z2",
  HERO,
  310,
  482,
  () => [-1.05, 0, -299.25],
  (_u, f) => ({
    mode: "stand",
    expr: f < 444 ? "smile" : "grin",
    armL: "think",
    armR: f < 444 ? "hip" : "raise",
    armK: f < 444 ? smooth((f - 310) / 8) : smooth((f - 444) / 8),
    facing: 1,
    seed: 3,
  })
);

addLivingSeq(
  "surv_1",
  "surv_1",
  SURVEYOR_1,
  310,
  482,
  () => [-1.25, 0, -299.95],
  (_u, f) => ({
    mode: "stand",
    expr: "stern",
    armL: "hip",
    armR: "point",
    armK: smooth((f - 310) / 8),
    facing: 1,
    seed: 11,
  })
);

addLivingSeq(
  "surv_2",
  "surv_2",
  SURVEYOR_2,
  310,
  482,
  () => [-0.55, 0, -300.85],
  () => ({
    mode: "stand",
    expr: "smile",
    prop: "clipboard",
    facing: 1,
    seed: 12,
  })
);

addLivingSeq(
  "tea_mgr",
  "tea_mgr",
  TEA_MANAGER,
  310,
  482,
  () => [0.45, 0, -300.85],
  (_u, f) => ({
    mode: "stand",
    expr: "smug",
    armL: "think",
    armR: "hip",
    armK: smooth((f - 310) / 8),
    facing: -1,
    seed: 13,
  })
);

addLivingSeq(
  "off_chief",
  "off_chief",
  OFFICER_CHIEF,
  310,
  482,
  () => [1.15, 0, -299.95],
  (_u, f) => {
    if (f < 438) {
      return {
        mode: "stand",
        expr: "stern",
        armL: "hip",
        armR: "think",
        armK: smooth((f - 310) / 8),
        facing: -1,
        seed: 14,
      };
    }
    const stampK = clamp01((f - 438) / 14);
    const sp = springBounce(f - 452, 0.45, 0.2, 0.16);
    return {
      mode: "lean",
      expr: "smug",
      armR: "hip",
      prop: ["stamp", stampK],
      squash: 1 - sp * 0.4,
      bend: 6 * stampK,
      facing: -1,
      seed: 14,
    };
  }
);

addSignCard("sign_blueprint_1902", 640, 340, [0.0, 0.88, -299.92], 0.56, 310, 482, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#214b7a", "#f4f7fb", "1902 PLAN", "KDH TEA -> TOP STN", "#ffffff", "#cde5ff", false);
});

addSignCard("sign_approved_seal", 520, 220, [0.18, 0.88, -299.84], 0.34, 452, 482, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.14);
  ctx.strokeStyle = "#d42b2b";
  ctx.lineWidth = 14;
  ctx.fillStyle = "rgba(255,245,245,0.92)";
  ctx.fillRect(-210, -72, 420, 144);
  ctx.strokeRect(-210, -72, 420, 144);
  ctx.fillStyle = "#d42b2b";
  ctx.font = '900 62px "Arial Black", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("APPROVED", 0, 2);
  ctx.restore();
});

// =========================================================================
// SHOT 3B (f=482..615, Zone 3 z=-450): 35 KM Mountain Survey Ridge
// =========================================================================
addLivingSeq(
  "hero_z3",
  "hero_z3",
  HERO,
  482,
  615,
  (_u, f) => [lerp(-1.15, -0.75, smooth((f - 482) / 65)), 0, -450.2],
  (_u, f) => ({
    mode: f < 548 ? "stroll" : "stand",
    phase: (f * 0.045) % 1,
    expr: "grin",
    armL: "hip",
    armR: "point",
    armK: smooth((f - 482) / 8),
    facing: 1,
    seed: 3,
  })
);

addLivingSeq(
  "worker_z3",
  "worker_z3",
  RAIL_WORKER,
  482,
  615,
  () => [1.25, 0, -450.4],
  (_u, f) => {
    const cyc = ((f - 482) % 24) / 24;
    const hit = cyc < 0.5 ? cyc * 2 : (1 - cyc) * 2;
    return {
      mode: "stand",
      expr: "stern",
      prop: ["hammer", hit],
      facing: -1,
      seed: 15,
    };
  }
);

addSignCard("sign_35km", 640, 560, [0.1, 0.0, -450.3], 1.55, 482, 615, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#f4e6c0", INK, "35 KM", "KUNDALA VALLEY", "#1f1526", "#7a3022");
});

// =========================================================================
// SHOT 4 (f=615..858, Zone 4 z=-600): Reject 2-Rail -> 1902 Bullock Ewing Monorail
// =========================================================================
addLivingSeq(
  "hero_z4",
  "hero_z4",
  HERO,
  615,
  858,
  () => [-1.6, 0, -600.0],
  (_u, f) => {
    if (f < 693) {
      return {
        mode: "stand",
        expr: "stern",
        armL: "shrug",
        armR: "shrug",
        armK: smooth((f - 615) / 8),
        headTilt: f < 660 ? Math.round(Math.sin((f - 615) * 0.35) * 8) : 0,
        facing: 0,
        seed: 3,
      };
    }
    const sp = springBounce(f - 693, 0.42, 0.2, 0.16);
    return {
      mode: "stand",
      expr: "grin",
      armL: "hip",
      armR: "point",
      armK: smooth((f - 693) / 8),
      squash: 1 - sp * 0.35,
      facing: 1,
      seed: 3,
    };
  }
);

addLivingSeq(
  "driver_z4",
  "driver_z4",
  RAIL_WORKER,
  693,
  858,
  (_u, f) => [lerp(1.4, 3.1, smooth((f - 693) / 165)), 0, -600.7],
  (_u, f) => ({
    mode: "stroll",
    phase: (f * 0.04) % 1,
    expr: "smile",
    armL: "raise",
    armR: "hip",
    facing: -1,
    seed: 16,
  })
);

addSignCard("sign_monorail_z4", 780, 560, [0.05, 0.0, -601.5], 1.72, 693, 858, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#f8edd0", INK, "INDIA'S 1st MONORAIL", "1902 • OX-DRAWN", "#b82d2d", "#241928");
});

// =========================================================================
// SHOT 5A (f=858..1088, Zone 5 z=-750): Ewing System Balance Physics
// =========================================================================
addLivingSeq(
  "hero_z5",
  "hero_z5",
  HERO,
  858,
  1088,
  () => [-1.85, 0, -750.7],
  (_u, f) => {
    if (f < 960) {
      return {
        mode: "crouch",
        expr: "shock",
        armL: "hip",
        armR: "point",
        armK: smooth((f - 858) / 8),
        facing: 1,
        seed: 3,
      };
    }
    const sp = springBounce(f - 960, 0.42, 0.2, 0.16);
    return {
      mode: "stand",
      expr: "grin",
      armL: "think",
      armR: "point",
      armK: smooth((f - 960) / 8),
      squash: 1 - sp * 0.35,
      facing: 1,
      seed: 3,
    };
  }
);

addSignCard("sign_ewing_z5", 720, 540, [2.25, 0.0, -750.65], 1.62, 858, 1088, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#eef4fa", INK, "EWING SYSTEM", "RAIL + ROAD WHEEL", "#1f3a60", "#3a2818");
});

// =========================================================================
// SHOT 5B (f=1088..1153, Zone 6 z=-900): Townsfolk Pointing & Laughing
// =========================================================================
const LAUGH_CAST: [string, Outfit, number, number][] = [
  ["town_1", TOWN_A, -1.2, 21],
  ["town_2", TOWN_B, -0.4, 22],
  ["town_3", TOWN_C, 0.4, 23],
  ["town_4", TOWN_D, 1.2, 24],
];

for (const [tid, toutfit, tx, tseed] of LAUGH_CAST) {
  addLivingSeq(
    tid,
    tid,
    toutfit,
    1088,
    1153,
    () => [tx, 0, -900.0],
    (_u, f) => {
      const sp = springBounce(f - 1088, 0.45, 0.2, 0.15);
      return {
        mode: tx < 0 ? "lean" : "stand",
        expr: tseed % 2 === 1 ? "laugh_tears" : "laugh",
        armL: "hip",
        armR: "point",
        armK: smooth((f - 1088) / 8),
        squash: 1 - sp * 0.35,
        facing: tx < 0 ? 1 : -1,
        seed: tseed,
      };
    }
  );
}

// =========================================================================
// SHOT 6 (f=1153..1425, Zone 7 z=-1050): 1908 Steam Narrow-Gauge + 3-Phase Jump
// =========================================================================
addLivingSeq(
  "hero_z7",
  "hero_z7",
  HERO,
  1153,
  1425,
  (_u, f) => {
    const j = jumpState(f, 1336, 1356, 0.38);
    return [2.05, j.yLift, -1048.8];
  },
  (_u, f) => {
    const j = jumpState(f, 1336, 1356, 0.38);
    const landSq = springBounce(f - 1356, 0.45, 0.18, 0.16);
    const isJump = f >= 1330 && f < 1368;
    return {
      mode: "stand",
      expr: f >= 1336 ? "meme_grin" : "grin",
      armL: isJump ? "raise" : "hip",
      armR: isJump ? "raise" : "wave",
      wave: isJump ? undefined : 0.65,
      armK: smooth((f - 1153) / 8),
      hop: j.hop,
      knees: j.knees,
      bend: j.bend,
      squash: j.squash - landSq * 0.45,
      headOff: [0, landSq * 10],
      headSquash: 1 + landSq * 0.22,
      facing: -1,
      seed: 3,
    };
  }
);

addLivingSeq(
  "driver_z7",
  "driver_z7",
  DRIVER_LOCO,
  1153,
  1425,
  () => [-2.35, 0, -1050.8],
  (_u, f) => ({
    mode: "stand",
    expr: "grin",
    armL: "hip",
    armR: "raise",
    armK: smooth((f - 1153) / 8),
    facing: 1,
    seed: 25,
  })
);

addSignCard("sign_1908_plate", 500, 320, [-0.55, 0.0, -1049.55], 1.15, 1153, 1425, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#2d2428", "#e8c45a", "1908", "STEAM ENGINE", "#ffe46b", "#ffffff");
});

addSignCard("sign_route_1908", 880, 480, [2.42, 0.0, -1050.55], 2.05, 1153, 1425, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#1f3e2d", "#f4e6c0", "MUNNAR - MATTUPETTY", "TOP STATION • NARROW GAUGE", "#ffffff", "#ffe46b");
});

// =========================================================================
// SHOT 7 (f=1425..1612, Zone 8 z=-1200): Top Station -> Kottagudi Aerial Ropeway
// =========================================================================
addLivingSeq(
  "hero_z8",
  "hero_z8",
  HERO,
  1425,
  1612,
  () => [-1.35, 0, -1199.4],
  (_u, f) => ({
    mode: "stand",
    expr: "grin",
    armL: "hip",
    armR: "point",
    armK: smooth((f - 1425) / 8),
    facing: 1,
    seed: 3,
  })
);

addLivingSeq(
  "worker_z8",
  "worker_z8",
  RAIL_WORKER,
  1425,
  1612,
  () => [1.35, 0, -1199.4],
  () => ({
    mode: "stand",
    expr: "smile",
    prop: "clipboard",
    facing: -1,
    seed: 26,
  })
);

addSignCard("sign_ropeway_z8", 840, 480, [2.3, 0.0, -1200.65], 1.85, 1425, 1612, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#f6ebd0", INK, "TOP STN -> KOTTAGUDI", "5 KM AERIAL ROPEWAY", "#1f3a60", "#b82d2d");
});

// =========================================================================
// SHOT 8 (f=1612..1761, Zone 9 z=-1350): 1924 Great Flood & Landslide
// =========================================================================
addLivingSeq(
  "hero_z9",
  "hero_z9",
  HERO,
  1612,
  1761,
  () => [-1.25, 0, -1349.2],
  (_u, f) => {
    const sp = springBounce(f - 1612, 0.55, 0.18, 0.15);
    return {
      mode: "lean",
      expr: "meme_shock",
      armL: "raise",
      armR: "shrug",
      armK: smooth((f - 1612) / 7),
      browLift: 0.8,
      squash: 1 - sp,
      inflate: 1 + sp * 0.3,
      spineCurve: 0.2 * (1 - clamp01((f - 1612) / 12)),
      headOff: [0, sp * 10],
      headSquash: 1 + sp * 0.2,
      bend: 7,
      facing: 1,
      seed: 3,
    };
  },
  {
    extraAt: (_u, f) => (f >= 1634 && f < 1720 ? { jitter: 0.008 } : {}),
  }
);

addSignCard("sign_1924_z9", 540, 460, [0.0, 0.0, -1349.25], 1.48, 1612, 1761, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#ffe44d", INK, "1924", "GREAT FLOOD (99)", "#b82020", "#1f1526");
});

// =========================================================================
// SHOT 9A (f=1761..1885, Zone 10 z=-1500): Abandoned Overgrown Track
// =========================================================================
addLivingSeq(
  "hero_z10",
  "hero_z10",
  HERO,
  1761,
  1885,
  () => [-0.95, 0, -1500.2],
  (_u, f) => ({
    mode: "stand",
    expr: "tired",
    armL: "hip",
    armR: "think",
    armK: smooth((f - 1761) / 8),
    facing: 1,
    seed: 3,
  })
);

// =========================================================================
// SHOT 9B (f=1885..1977, Zone 11 z=-1650): Tata Tea Office (Old Munnar Station)
// =========================================================================
addLivingSeq(
  "hero_z11",
  "hero_z11",
  HERO,
  1885,
  1977,
  () => [-1.15, 0, -1649.3],
  (_u, f) => ({
    mode: "stand",
    expr: "smile",
    armL: "hip",
    armR: "point",
    armK: smooth((f - 1885) / 8),
    facing: 1,
    seed: 3,
  })
);

addSignCard("sign_tata_z11", 760, 460, [0.1, 0.0, -1649.55], 1.55, 1885, 1977, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#1e4b3a", "#e8c45a", "TATA TEA OFFICE", "OLD MUNNAR STATION", "#ffffff", "#ffe46b");
});

// =========================================================================
// SHOT 10A (f=1977..2082, Zone 12 z=-1800): Aluminium Bridge
// =========================================================================
addLivingSeq(
  "hero_z12",
  "hero_z12",
  HERO,
  1977,
  2082,
  () => [-1.55, 0, -1799.2],
  (_u, f) => ({
    mode: "stand",
    expr: "smile",
    armL: "hip",
    armR: "point",
    armK: smooth((f - 1977) / 8),
    facing: 1,
    seed: 3,
  })
);

addSignCard("sign_aluminium_z12", 740, 460, [-0.1, 0.0, -1799.35], 1.52, 1977, 2082, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#dce4ee", INK, "ALUMINIUM BRIDGE", "ROAD CONVERSION", "#1f2b3c", "#5a3420");
});

// =========================================================================
// SHOT 10B (f=2082..2270, Zone 13 z=-1950): Top Station Ruins & Sunset Finale
// =========================================================================
addLivingSeq(
  "hero_z13",
  "hero_z13",
  HERO,
  2082,
  2270,
  () => [-0.75, 0, -1949.6],
  (_u, f) => {
    if (f < 2195) {
      return {
        mode: "stand",
        expr: "relief",
        armL: "hip",
        armR: "point",
        armK: smooth((f - 2082) / 8),
        facing: 1,
        seed: 3,
      };
    }
    const sp = springBounce(f - 2195, 0.35, 0.2, 0.16);
    const wv = 0.55 + 0.3 * Math.sin((f - 2195) * 0.35);
    return {
      mode: "stand",
      expr: "grin",
      armL: "hip",
      armR: "wave",
      wave: wv,
      armK: smooth((f - 2195) / 8),
      squash: 1 - sp * 0.3,
      facing: 0,
      seed: 3,
    };
  }
);

addSignCard("sign_ruins_z13", 740, 460, [0.15, 0.0, -1949.7], 1.48, 2082, 2270, (ctx, w, h) => {
  drawWoodenSign(ctx, w, h, "#f2e2be", INK, "TOP STATION RUINS", "KUNDALA VALLEY • 1902-1924", "#241928", "#8c3526");
});

// =========================================================================
// COMIC FX SPRITES (Sparkles, Burst, Phone Ring, Idea Bulb)
// =========================================================================
for (let k = 0; k < 6; k++) {
  EXPORT_CARDS.push({ id: `fx_sp_${k}`, width: 600, height: 432, designW: 500, designH: 360, draw: (p) => fxSparkles(p, k / 6) });
  EXPORT_CARDS.push({ id: `fx_bulb_${k}`, width: 500, height: 500, designW: 420, designH: 420, draw: (p) => fxIdeaBulb(p, k / 6) });
  EXPORT_CARDS.push({ id: `fx_ring_${k}`, width: 500, height: 400, designW: 500, designH: 400, draw: (p) => fxPhoneRing(p, k / 6) });
}
EXPORT_CARDS.push({ id: "fx_burst_peak", width: 600, height: 600, designW: 500, designH: 500, draw: (p) => fxBurst(p, 0.45, "#fff3b0", 10, 40, 220) });

// Burst on Shot 2 flash reveal & Zone 2 stamp slam
CARD_PLACEMENTS.push({ id: "fx_burst_z1", card: "fx_burst_peak", pos: [-0.75, 1.45, -149.75], heightM: 1.4, a: 165, b: 180, emit: 0.95, shadow: false });
CARD_PLACEMENTS.push({ id: "fx_burst_z2", card: "fx_burst_peak", pos: [0.35, 0.92, -299.78], heightM: 1.0, a: 452, b: 468, emit: 0.95, shadow: false });

// Phone ring over rotary phone in Zone 2 (f=325..365)
for (let f = 325; f < 365; f++) {
  const idx = ((f - 325) >> 1) % 6;
  CARD_PLACEMENTS.push({ id: "fx_phone_z2", card: `fx_ring_${idx}`, pos: [-0.36, 1.05, -299.9], heightM: 0.55, a: f, b: f + 1, emit: 0.9, shadow: false });
}

// Idea bulb above hero when unveiling the Ewing Monorail (f=693..745)
for (let f = 693; f < 745; f++) {
  const idx = ((f - 693) >> 1) % 6;
  CARD_PLACEMENTS.push({ id: "fx_idea_z4", card: `fx_bulb_${idx}`, pos: [-1.6, 2.22, -599.9], heightM: 0.72, a: f, b: f + 1, emit: 0.95, shadow: false });
}

// Sparkles on key celebratory beats
const SPARKLE_BEATS: [string, number, number, [number, number, number], number][] = [
  ["fx_sp_z1", 165, 235, [-0.75, 1.55, -149.8], 1.0],
  ["fx_sp_z6", 1088, 1153, [0.0, 1.75, -899.8], 1.4],
  ["fx_sp_z7", 1336, 1405, [2.05, 1.85, -1048.6], 1.1],
  ["fx_sp_z13", 2195, 2270, [-0.75, 1.7, -1949.4], 1.1],
];

for (const [sid, sa, sb, spos, sh] of SPARKLE_BEATS) {
  for (let f = sa; f < sb; f++) {
    const idx = ((f - sa) >> 1) % 6;
    CARD_PLACEMENTS.push({ id: sid, card: `fx_sp_${idx}`, pos: spos, heightM: sh, a: f, b: f + 1, emit: 0.9, shadow: false });
  }
}
