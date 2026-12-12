import * as THREE from "three";
import { Actor, Fx, Pool, drawContactBlob, drawSunShadowTail } from "../engine/billboard";
import { LIGHTS } from "../engine/lights";
import {
  Expr,
  Outfit,
  SKIN,
  bodyFront,
  fxBurst,
  fxIdeaBulb,
  fxPhoneRing,
  fxSparkles,
  poseSnap,
} from "../engine/toon";
import { lightAt } from "./story";

export const HERO_OUTFIT: Outfit = {
  jacket: "#3a69a8",
  pants: "#2b3240",
  boots: "#1f1526",
  hat: "hair_part",
  hair: "#5a3520",
  tie: "#e04838",
  skin: SKIN,
};

const OFFICER_OUTFIT: Outfit = {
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

const WORKER_OUTFIT: Outfit = {
  jacket: "#8c5a38",
  pants: "#2c3442",
  boots: "#1f1526",
  hat: "cap",
  cap: "#4a5568",
  overalls: "#3b5278",
  skin: SKIN,
};

const SILENT_BLINK_CENTERS = [
  92, 163, 231, 309, 367, 479, 558, 615, 693, 858, 957, 1089, 1153,
  1214, 1306, 1425, 1612, 1631, 1761, 1886, 1977, 2082, 2143, 2196, 2264,
];

function silentBlinkAt(f: number): number {
  const env = [0.55, 1.0, 1.0, 0.55];
  for (const c of SILENT_BLINK_CENTERS) {
    const k = f - c + 1;
    if (k >= 0 && k < 4) return env[k];
  }
  return 0;
}

export function stageMunnarCast(
  _shotId: number,
  frame: number,
  cam: THREE.PerspectiveCamera,
  pool: Pool,
  actors: Actor[],
  fxs: Fx[]
) {
  actors.forEach((a) => {
    a.mesh.visible = false;
    a.r = null;
  });
  fxs.forEach((x) => {
    x.mesh.visible = false;
    x.r = null;
  });

  const lightMode = lightAt(frame);
  const L = LIGHTS[lightMode];
  const blobHex = `#${L.blob.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
  const camPos = cam.position;
  const blink = silentBlinkAt(frame);

  let aIdx = 0;
  let fIdx = 0;

  const drawActor = (
    x: number,
    y: number,
    z: number,
    outfit: Outfit,
    expr: Expr,
    facing: -1 | 0 | 1,
    tag: string,
    opts?: { armR?: "point" | "raise" | "wave" | "hip" | "shrug" | "think"; prop?: "clipboard" | ["stamp", number] | ["hammer", number]; mode?: "stand" | "lean" | "crouch" | "stroll"; wave?: number }
  ) => {
    const actor = actors[aIdx++];
    if (!actor) return;
    actor.r = pool.req(`${tag}_b${blink.toFixed(2)}`, 512, 920, 512 / 600, (p) =>
      bodyFront(p, outfit, {
        mode: opts?.mode ?? "stand",
        expr,
        armR: opts?.armR,
        prop: opts?.prop,
        wave: opts?.wave,
        facing,
        blink,
        mouthOpen: "auto",
        soleY: 1080,
        seed: 3,
      })
    );
    actor.mesh.position.set(x, y, z);
    actor.mesh.scale.setScalar(1.0);
    actor.mesh.lookAt(camPos.x, y, camPos.z);
    actor.mesh.visible = true;

    const blob = fxs[fIdx++];
    if (blob) {
      blob.r = drawContactBlob(pool, blobHex);
      blob.mesh.position.set(x, y + 0.015, z);
      blob.mesh.rotation.set(-Math.PI / 2, 0, 0);
      blob.mesh.scale.set(0.95, 0.58, 1);
      blob.mesh.visible = true;
    }
    if (lightMode === "day") {
      const tail = fxs[fIdx++];
      if (tail) {
        tail.r = drawSunShadowTail(pool, blobHex);
        tail.mesh.position.set(x - 0.5, y + 0.012, z - 0.42);
        tail.mesh.rotation.set(-Math.PI / 2, 0, -0.78);
        tail.mesh.scale.set(1.05, 2.15, 1);
        tail.mesh.visible = true;
      }
    }
  };

  if (frame < 165) {
    const wv = frame < 40 ? poseSnap(frame / 18, 0.5) : undefined;
    drawActor(0, 0, 0, HERO_OUTFIT, frame < 95 ? "grin" : "nervous", frame < 40 ? 0 : 1, `z0_${frame < 95 ? "a" : "b"}`, {
      wave: wv,
      armR: frame >= 95 ? "point" : undefined,
      mode: frame >= 95 ? "lean" : "stand",
    });
  } else if (frame < 310) {
    drawActor(-0.75, 0, -150, HERO_OUTFIT, frame < 230 ? "meme_shock" : "grin", 1, `z1_${frame < 230 ? "s" : "g"}`, {
      mode: frame < 230 ? "lean" : "stand",
      armR: frame >= 230 ? "point" : "shrug",
    });
    const fx = fxs[fIdx++];
    if (fx && frame < 185) {
      fx.use(false);
      fx.r = pool.req("burst_z1", 384, 384, 384 / 500, (p) => fxBurst(p, 0.45, "#fff3b0", 10, 40, 220));
      fx.mesh.position.set(-0.75, 1.5, -149.8);
      fx.mesh.lookAt(camPos);
      fx.mesh.visible = true;
    }
  } else if (frame < 482) {
    drawActor(-1.05, 0, -299.25, HERO_OUTFIT, frame < 444 ? "smile" : "grin", 1, "z2_hero");
    drawActor(-1.25, 0, -299.95, { ...HERO_OUTFIT, jacket: "#4f6248", hat: "tophat" }, "stern", 1, "z2_s1", { armR: "point" });
    drawActor(-0.55, 0, -300.85, { ...HERO_OUTFIT, jacket: "#5e4c6e", glasses: "round" }, "smile", 1, "z2_s2", { prop: "clipboard" });
    drawActor(0.45, 0, -300.85, { ...HERO_OUTFIT, jacket: "#3d5646", hat: "tophat", build: "stout" }, "smug", -1, "z2_mgr");
    const stampK = frame >= 438 ? Math.min(1, (frame - 438) / 14) : 0;
    drawActor(1.15, 0, -299.95, OFFICER_OUTFIT, frame >= 438 ? "smug" : "stern", -1, `z2_off_${Math.round(stampK * 6)}`, {
      prop: frame >= 438 ? ["stamp", stampK] : undefined,
      mode: frame >= 438 ? "lean" : "stand",
    });
    if (frame >= 325 && frame < 365) {
      const rf = fxs[fIdx++];
      if (rf) {
        rf.use(false);
        rf.r = pool.req(`ring_${(frame >> 1) % 6}`, 400, 320, 0.8, (p) => fxPhoneRing(p, ((frame - 325) % 12) / 12));
        rf.mesh.position.set(-0.36, 1.1, -299.9);
        rf.mesh.lookAt(camPos);
        rf.mesh.visible = true;
      }
    }
  } else if (frame < 615) {
    drawActor(-0.95, 0, -450.2, HERO_OUTFIT, "grin", 1, "z3_hero", { armR: "point" });
    drawActor(1.25, 0, -450.4, WORKER_OUTFIT, "stern", -1, "z3_wrk", { prop: ["hammer", 0.7] });
  } else if (frame < 858) {
    drawActor(-1.6, 0, -600, HERO_OUTFIT, frame < 693 ? "stern" : "grin", frame < 693 ? 0 : 1, `z4_h_${frame < 693 ? "a" : "b"}`, {
      armR: frame < 693 ? "shrug" : "point",
    });
    if (frame >= 693) {
      drawActor(2.0, 0, -600.7, WORKER_OUTFIT, "smile", -1, "z4_drv", { mode: "stroll" });
      if (frame < 745) {
        const ib = fxs[fIdx++];
        if (ib) {
          ib.use(false);
          ib.r = pool.req(`bulb_${(frame >> 1) % 6}`, 380, 380, 380 / 420, (p) => fxIdeaBulb(p, ((frame - 693) % 12) / 12));
          ib.mesh.position.set(-1.6, 2.35, -599.9);
          ib.mesh.lookAt(camPos);
          ib.mesh.visible = true;
        }
      }
    }
  } else if (frame < 1088) {
    drawActor(-1.85, 0, -750.7, HERO_OUTFIT, frame < 960 ? "shock" : "grin", 1, `z5_h_${frame < 960 ? "c" : "s"}`, {
      mode: frame < 960 ? "crouch" : "stand",
      armR: "point",
    });
  } else if (frame < 1153) {
    for (const [idx, tx] of [-1.2, -0.4, 0.4, 1.2].entries()) {
      drawActor(tx, 0, -900.0, { ...HERO_OUTFIT, jacket: ["#45749c", "#9c4a58", "#5a7c48", "#b56840"][idx] }, idx % 2 === 0 ? "laugh_tears" : "laugh", tx < 0 ? 1 : -1, `z6_t${idx}`, { armR: "point" });
    }
    const sp = fxs[fIdx++];
    if (sp) {
      sp.use(false);
      sp.r = pool.req(`sp_z6_${(frame >> 1) % 6}`, 500, 360, 1.0, (p) => fxSparkles(p, ((frame - 1088) % 12) / 12));
      sp.mesh.position.set(0, 1.9, -899.8);
      sp.mesh.lookAt(camPos);
      sp.mesh.visible = true;
    }
  } else if (frame < 1425) {
    const jU = frame >= 1336 && frame < 1356 ? Math.sin(((frame - 1336) / 20) * Math.PI) * 0.38 : 0;
    drawActor(2.05, jU, -1048.8, HERO_OUTFIT, frame >= 1336 ? "meme_grin" : "grin", -1, `z7_h_${frame >= 1336 ? "j" : "s"}`, {
      armR: frame >= 1330 ? "raise" : "wave",
      wave: 0.65,
    });
    drawActor(-2.35, 0, -1050.8, { ...WORKER_OUTFIT, hat: "conductor" }, "grin", 1, "z7_drv", { armR: "raise" });
  } else if (frame < 1612) {
    drawActor(-1.35, 0, -1199.4, HERO_OUTFIT, "grin", 1, "z8_h", { armR: "point" });
    drawActor(1.35, 0, -1199.4, WORKER_OUTFIT, "smile", -1, "z8_w", { prop: "clipboard" });
  } else if (frame < 1761) {
    drawActor(-1.25, 0, -1349.2, HERO_OUTFIT, "meme_shock", 1, "z9_h", { mode: "lean", armR: "shrug" });
  } else if (frame < 1885) {
    drawActor(-0.95, 0, -1500.2, HERO_OUTFIT, "tired", 1, "z10_h", { armR: "think" });
  } else if (frame < 1977) {
    drawActor(-1.15, 0, -1649.3, HERO_OUTFIT, "smile", 1, "z11_h", { armR: "point" });
  } else if (frame < 2082) {
    drawActor(-1.55, 0, -1799.2, HERO_OUTFIT, "smile", 1, "z12_h", { armR: "point" });
  } else {
    drawActor(-0.75, 0, -1949.6, HERO_OUTFIT, frame < 2195 ? "relief" : "grin", frame < 2195 ? 1 : 0, `z13_h_${frame < 2195 ? "a" : "b"}`, {
      armR: frame < 2195 ? "point" : "wave",
      wave: 0.65,
    });
  }

  pool.flush();
  actors.forEach((a) => {
    if (a.mesh.visible) a.bind();
  });
  fxs.forEach((x) => {
    if (x.mesh.visible) x.bind();
  });
}
