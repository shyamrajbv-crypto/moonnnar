import * as THREE from "three";
import { DustField, LightShafts } from "../engine/atmosphere";
import { Batch, V, boxGeo, lam, quad } from "../engine/buildHelper";
import { Actor, Fx, Pool } from "../engine/billboard";
import { NOINK } from "../engine/ink";
import { grassHD, rep } from "../engine/paint";
import { makeSignTex } from "../engine/paintWorld";
import { WorldBase } from "../engine/worldBase";
import { stageMunnarCast } from "./cast";
import { FPS, camAt, lightAt } from "./story";

export class WorldScene extends WorldBase {
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private dust: DustField;
  private shafts: LightShafts;
  private zoneGroups: THREE.Group[] = [];
  private ewingZ4!: THREE.Group;
  private locoZ7!: THREE.Group;
  private bucketsZ8: THREE.Group[] = [];

  constructor() {
    super();
    const R = this.root;
    const grassMat = lam("grass", () => ({ map: rep(grassHD(), 6, 6) }));
    const soilMat = lam("soil", () => ({ color: "#8c5438" }));
    const steelMat = lam("steel", () => ({ color: "#525864" }));
    const rustMat = lam("rust", () => ({ color: "#7c3f28" }));
    const woodMat = lam("wood", () => ({ color: "#6a4228" }));
    const creamMat = lam("cream", () => ({ color: "#e6d8be" }));
    const tileMat = lam("tile", () => ({ color: "#b54832" }));
    const greenMat = lam("tea", () => ({ color: "#2d783b" }));
    const waterMat = lam("water", () => ({ color: "#2e6b78" }));
    const alumMat = lam("alum", () => ({ color: "#b8c2cc" }));

    const addSign = (grp: THREE.Group, top: string, bot: string, x: number, y: number, z: number, h = 1.4) => {
      const sg = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 8).translate(0, h * 0.5, 0), woodMat);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.72, 0.05),
        new THREE.MeshBasicMaterial({ map: makeSignTex(top, bot) })
      );
      board.position.set(0, h, 0.04);
      board.layers.set(NOINK);
      sg.add(pole, board);
      sg.position.set(x, y, z);
      grp.add(sg);
    };

    for (let k = 0; k < 14; k++) {
      const zg = new THREE.Group();
      const z0 = -150 * k;
      const b = new Batch();
      b.add(quad(V(-20, 0, z0 - 20), V(-20, 0, z0 + 20), V(20, 0, z0 + 20), V(20, 0, z0 - 20), 6, 6), k === 2 ? woodMat : grassMat);

      if (k !== 2) {
        b.add(boxGeo(V(-14, 0, z0 - 12), V(14, 2.2, z0 - 4.5), 2), greenMat);
      }
      if (k === 0) {
        b.add(boxGeo(V(0.35, 0.0, z0 - 2.1), V(1.35, 0.14, z0 - 1.1), 1), rustMat);
        addSign(zg, "1902?", "MUNNAR RAIL", 1.75, 0, z0 - 1.85, 1.2);
      } else if (k === 1) {
        b.add(boxGeo(V(-1.6, 0.0, z0 - 1.4), V(1.6, 0.08, z0 + 0.5), 1), soilMat);
        b.add(boxGeo(V(-0.65, 0.08, z0 - 0.5), V(0.75, 0.22, z0 - 0.2), 1), rustMat);
        addSign(zg, "KUNDALA", "1902", 0.95, 0, z0 - 0.45, 1.3);
      } else if (k === 2) {
        b.add(boxGeo(V(-4, 0, z0 - 3), V(4, 3.6, z0 - 2.7), 1), creamMat);
        b.add(boxGeo(V(-0.55, 0, z0 - 0.35), V(0.55, 0.85, z0 + 0.25), 2), woodMat);
        addSign(zg, "1902", "SURVEY", 0.0, 0.85, z0 - 0.05, 0.5);
      } else if (k === 3) {
        b.add(boxGeo(V(-5, 0, z0 - 1.7), V(5, 0.12, z0 - 0.9), 1), steelMat);
        addSign(zg, "35 KM", "VALLEY", 0.1, 0, z0 - 0.3, 1.3);
      } else if (k === 4) {
        b.add(boxGeo(V(-6, 0, z0 - 0.6), V(6, 0.18, z0 - 0.3), 1), steelMat);
        this.ewingZ4 = new THREE.Group();
        const cart = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.9), woodMat);
        cart.position.set(-0.5, 0.65, z0 - 0.2);
        this.ewingZ4.add(cart);
        zg.add(this.ewingZ4);
        addSign(zg, "MONORAIL", "1902", 0.05, 0, z0 - 1.5, 1.4);
      } else if (k === 5) {
        b.add(boxGeo(V(-6, 0, z0 - 0.55), V(6, 0.22, z0 - 0.25), 1), steelMat);
        const bigW = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.06, 8, 20), woodMat);
        bigW.position.set(0.2, 0.7, z0 + 0.55);
        zg.add(bigW);
        addSign(zg, "EWING", "BALANCE", 2.25, 0, z0 - 0.65, 1.3);
      } else if (k === 6) {
        b.add(boxGeo(V(-3, 0, z0 - 1.6), V(3, 0.9, z0 - 1.1), 1), creamMat);
      } else if (k === 7) {
        b.add(boxGeo(V(-8, 0, z0 - 0.8), V(8, 0.14, z0 - 0.1), 1), steelMat);
        this.locoZ7 = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.9), lam("locoG", () => ({ color: "#225238" })));
        body.position.set(0, 1.0, z0 - 0.45);
        this.locoZ7.add(body);
        zg.add(this.locoZ7);
        addSign(zg, "1908", "STEAM", -0.55, 0, z0 + 0.45, 1.0);
        addSign(zg, "MUNNAR", "TOP STN", 2.42, 0, z0 - 0.55, 1.6);
      } else if (k === 8) {
        b.add(boxGeo(V(-0.6, 0, z0 - 1.4), V(0.6, 3.2, z0 - 0.2), 1), woodMat);
        for (let bi = 0; bi < 3; bi++) {
          const bk = new THREE.Group();
          const cr = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.45), woodMat);
          bk.add(cr);
          bk.position.set(0.6 + bi * 1.6, 2.3 - bi * 0.5, z0 - 0.45);
          zg.add(bk);
          this.bucketsZ8.push(bk);
        }
        addSign(zg, "ROPEWAY", "5 KM", 2.3, 0, z0 - 0.65, 1.5);
      } else if (k === 9) {
        b.add(boxGeo(V(-6, 0, z0 - 3), V(6, 0.2, z0 + 2), 1), waterMat);
        b.add(boxGeo(V(-0.4, 0.4, z0 - 1.5), V(2.4, 1.1, z0 - 0.2), 1), rustMat);
        addSign(zg, "1924", "FLOOD", 0.0, 0, z0 + 0.75, 1.2);
      } else if (k === 10) {
        b.add(boxGeo(V(-3, 0, z0 - 1.2), V(3, 0.14, z0 - 0.2), 1), rustMat);
      } else if (k === 11) {
        b.add(boxGeo(V(-0.2, 0, z0 - 3.2), V(2.6, 2.6, z0 - 1.1), 1), creamMat);
        b.add(boxGeo(V(-0.4, 2.6, z0 - 3.4), V(2.8, 3.3, z0 - 0.9), 1), tileMat);
        addSign(zg, "TATA TEA", "OFFICE", 0.1, 0, z0 + 0.45, 1.3);
      } else if (k === 12) {
        b.add(boxGeo(V(-6, 0, z0 - 3), V(6, 0.08, z0 + 1), 1), waterMat);
        b.add(boxGeo(V(-0.6, 0.85, z0 - 1.8), V(2.8, 2.4, z0 - 0.2), 1), alumMat);
        addSign(zg, "ALUMINIUM", "BRIDGE", -0.1, 0, z0 + 0.65, 1.3);
      } else if (k === 13) {
        b.add(boxGeo(V(0.3, 0, z0 - 2.0), V(2.3, 2.2, z0 - 0.4), 1), lam("stone", () => ({ color: "#6b665e" })));
        addSign(zg, "TOP STN", "RUINS", 0.15, 0, z0 + 0.3, 1.3);
      }

      b.build(zg, true);
      R.add(zg);
      this.zoneGroups.push(zg);
    }

    this.dust = new DustField(R, { count: 75, center: [0, 2.1, -1.5], span: [10, 3.8, 12], seed: 11 });
    this.shafts = new LightShafts(R, [
      { pos: [1.6, 5.8, -2.5], rot: [0.18, 0.0, -0.58], length: 8.5, radius: 1.5, opacity: 0.075 },
    ]);

    for (let i = 0; i < 6; i++) this.actors.push(new Actor(R));
    for (let i = 0; i < 14; i++) this.fxs.push(new Fx(R));
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): THREE.Vector3 {
    const mode = lightAt(f);
    const c = camAt(id, f);
    cam.position.set(...c.pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(...c.look);
    cam.rotateZ(c.roll);
    cam.fov = c.fov;
    cam.near = 0.2;
    cam.far = 1400;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    const focus = V(...c.look);
    this.applyLightingAndAtmosphere(id, mode, cam, scene, focus, c.pos, c.look);

    const activeZ =
      f < 165 ? 0 : f < 310 ? 1 : f < 482 ? 2 : f < 615 ? 3 : f < 858 ? 4 :
      f < 1088 ? 5 : f < 1153 ? 6 : f < 1425 ? 7 : f < 1612 ? 8 : f < 1761 ? 9 :
      f < 1885 ? 10 : f < 1977 ? 11 : f < 2082 ? 12 : 13;

    this.zoneGroups.forEach((g, idx) => {
      g.visible = idx === activeZ;
    });

    if (activeZ === 4 && this.ewingZ4) {
      this.ewingZ4.position.x = -0.6 + 2.2 * Math.max(0, Math.min(1, (f - 693) / 165));
    } else if (activeZ === 7 && this.locoZ7) {
      this.locoZ7.position.x = -0.8 + 2.0 * Math.max(0, Math.min(1, (f - 1153) / 270));
    } else if (activeZ === 8) {
      this.bucketsZ8.forEach((bk, bi) => {
        const t = ((f - 1425) * 0.0055 + bi * 0.33) % 1;
        bk.position.set(0.4 + t * 5.6, 2.65 - t * 1.78, -1200.45);
      });
    }

    this.dust.update(f / FPS, true);
    this.shafts.setVisible(mode === "golden", 1.0);
    stageMunnarCast(id, f, cam, this.pool, this.actors, this.fxs);
    return focus;
  }
}
