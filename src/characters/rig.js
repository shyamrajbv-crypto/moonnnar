// Semi-Realistic Articulated 3D Period Human Engine (built on Mixamo Xbot.glb ~1.72m skeleton)
// Replaces pill/stick-figure shapes with anatomically proportioned heads, necks, tailored jackets,
// mundu wraps, clothed sleeves/trousers, sculpted hands, and leather boots with PBR fabric/skin.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createFaceBank } from './faces.js';
import { attachHistoricalHeadwear, attachHistoricalProp } from './costumes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function createHumanRigEngine(scene, textures, glbUrl = './assets/rigs/Xbot.glb') {
  const gltf = await new GLTFLoader().loadAsync(glbUrl);
  const CLIPS = Object.fromEntries(gltf.animations.map((a) => [a.name, a]));
  const faceBank = createFaceBank();
  const weaveNormal = textures.pbr.wood.normalMap;

  function fabricMat(color, roughness = 0.85, o = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness: o.metalness ?? 0.02,
      normalMap: o.noNormal ? null : weaveNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      side: o.side || THREE.FrontSide,
    });
  }

  function skinMat(baseCol = '#754F37') {
    return new THREE.MeshStandardMaterial({
      color: baseCol,
      roughness: 0.62,
      metalness: 0.02,
    });
  }

  // Sculpt realistic human oval cranium + tapered jaw
  function shapeHead(geo, r) {
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const ny = v.y / r;
      const x = v.x * (ny < -0.1 ? 0.78 : 0.86);
      const y = v.y * 1.12;
      let z = v.z * 0.98;
      if (ny < -0.25 && v.z > 0) z *= 0.88; // subtle chin taper
      p.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  const bone = (root, n) => root.getObjectByName('mixamorig' + n) || root.getObjectByName('mixamorig:' + n);
  const wp = (o) => o.getWorldPosition(new THREE.Vector3());

  function build(preset, pos = new THREE.Vector3(), ry = 0) {
    const root = SkeletonUtils.clone(gltf.scene);
    root.position.copy(pos);
    root.rotation.y = ry;
    scene.add(root);
    root.traverse((c) => {
      if (c.isMesh || c.isSkinnedMesh) c.visible = false;
    });
    root.updateMatrixWorld(true);

    const B = (n) => bone(root, n);
    const P = (n) => wp(B(n));
    const BWK = preset.bodyW ?? 0.92;
    const LK = preset.limbK ?? 0.96;

    const jm = fabricMat(preset.jacket, 0.84);
    const jd = fabricMat(preset.jacket2 || preset.jacket, 0.86);
    const armM = fabricMat(preset.armCol || preset.jacket, 0.84);
    const legM = fabricMat(preset.legCol || '#2E343B', 0.86);
    const shoeM = fabricMat(preset.shoeCol || '#261C15', 0.52, { noNormal: true });
    const handM = skinMat(preset.skinCol || '#754F37');

    const dyn = [];
    for (const sd of ['Left', 'Right']) {
      // Realistic clothed upper & lower arm proportions
      dyn.push({ side: sd, kind: 'arm', r: 0.044 * LK, to: B(sd + 'ForeArm') });
      const hand = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.026), handM);
      palm.castShadow = true;
      const th = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.036, 0.02), handM);
      th.position.set(sd === 'Left' ? -0.025 : 0.025, 0.01, 0.015);
      hand.add(palm, th);
      hand.position.copy(P(sd + 'Hand').lerp(P(sd + 'HandMiddle1'), 0.6));
      B(sd + 'Hand').attach(hand);

      dyn.push({ side: sd, kind: 'fore', r: 0.036 * LK, from: B(sd + 'ForeArm'), to: hand });
      // Realistic thigh/trouser proportion
      dyn.push({ side: sd, kind: 'leg', r: 0.068 * LK, to: B(sd + 'Leg') });

      const f0 = P(sd + 'Foot');
      const f1 = P(sd + 'ToeBase');
      const dir = f1.clone().sub(f0);
      dir.y = 0;
      const len = dir.length() + 0.1;
      const shoe = new THREE.Group();
      const bootBody = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.068, len), shoeM);
      bootBody.position.set(0, 0.034, 0.028);
      bootBody.castShadow = true;
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), shoeM);
      toeCap.scale.set(0.95, 0.65, 1.25);
      toeCap.position.set(0, 0.026, len * 0.45);
      shoe.add(bootBody, toeCap);
      shoe.position.set(f0.x + dir.x * 0.35, 0, f0.z + dir.z * 0.35);
      shoe.rotation.y = Math.atan2(dir.x, dir.z);
      B(sd + 'Foot').attach(shoe);

      const ank = new THREE.Object3D();
      ank.position.set(0, 0.05, -0.01);
      shoe.add(ank);
      dyn.push({ side: sd, kind: 'shin', r: 0.050 * LK, from: B(sd + 'Leg'), to: ank });
    }

    // Anatomical torso silhouette (broad shoulders, tapered waist, structured hips)
    const hy = P('Hips').y;
    const ny = P('Neck').y;
    const hx = P('Hips').x;
    const hz = P('Hips').z;
    const h = ny - hy + 0.05;
    const sc = h / 0.5;

    const prof = [
      [0, -0.08],
      [0.14, -0.06],
      [0.185, 0.02],
      [0.165, 0.14], // natural waist
      [0.188, 0.28], // ribcage
      [0.212, 0.41], // shoulders
      [0.165, 0.47],
      [0.085, 0.50],
      [0, 0.52],
    ].map(([r, y]) => [r * BWK, y]);

    const torso = new THREE.Group();
    torso.position.set(hx, hy - 0.02, hz);
    const lg = new THREE.LatheGeometry(
      prof.map(([r, y]) => new THREE.Vector2(r, y * sc)),
      24
    );
    const body = new THREE.Mesh(lg, jm);
    body.castShadow = true;
    body.receiveShadow = true;
    body.scale.z = 0.64;
    torso.add(body);

    // Sculpted neck cylinder bridging torso to realistic head
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.12, 12), handM);
    neckMesh.position.set(0, 0.52 * sc, 0.005);
    neckMesh.castShadow = true;
    torso.add(neckMesh);

    const FZ = 0.195 * BWK * 0.64;
    const det = preset.details || [];
    for (const d of det) {
      if (d === 'buttons') {
        for (let k = 0; k < 4; k++) {
          const bt = new THREE.Mesh(
            new THREE.SphereGeometry(0.009, 8, 6),
            fabricMat('#9A844B', 0.4, { metalness: 0.6, noNormal: true })
          );
          bt.position.set(0, (0.12 + k * 0.09) * sc, FZ + 0.005);
          torso.add(bt);
        }
      } else if (d === 'belt') {
        const bl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.175 * BWK, 0.175 * BWK, 0.044, 24, 1, true),
          fabricMat(preset.beltCol || '#3A2618', 0.55, { side: THREE.DoubleSide })
        );
        bl.scale.z = 0.66;
        bl.position.y = 0.09 * sc;
        const buckle = new THREE.Mesh(
          new THREE.BoxGeometry(0.044, 0.042, 0.016),
          new THREE.MeshStandardMaterial({ color: '#A68840', metalness: 0.85, roughness: 0.3 })
        );
        buckle.position.set(0, 0.09 * sc, FZ * 0.94 + 0.008);
        torso.add(bl, buckle);
      } else if (d === 'coatSkirt') {
        const sk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18 * BWK, 0.215 * BWK, 0.22 * sc, 24),
          jm
        );
        sk.scale.z = 0.68;
        sk.position.y = -0.02 * sc;
        sk.castShadow = true;
        torso.add(sk);
      } else if (d === 'mundu') {
        const mMat = fabricMat(preset.munduCol || '#B8AD98', 0.88, { side: THREE.DoubleSide });
        const mundu = new THREE.Mesh(
          new THREE.CylinderGeometry(0.185 * BWK, 0.21 * BWK, 0.42 * sc, 24),
          mMat
        );
        mundu.scale.z = 0.72;
        mundu.position.y = -0.14 * sc;
        mundu.castShadow = true;
        mundu.receiveShadow = true;
        const border = new THREE.Mesh(
          new THREE.CylinderGeometry(0.211 * BWK, 0.213 * BWK, 0.03 * sc, 24, 1, true),
          fabricMat('#383129', 0.88, { side: THREE.DoubleSide })
        );
        border.scale.z = 0.72;
        border.position.y = -0.33 * sc;
        torso.add(mundu, border);
      } else if (d === 'pockets') {
        for (const s2 of [-1, 1]) {
          const pk = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, 0.014), jd);
          pk.position.set(s2 * 0.08 * BWK, 0.29 * sc, FZ + 0.005);
          torso.add(pk);
        }
      } else if (d === 'sash') {
        const sa = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.46 * sc, 0.014), fabricMat(preset.sashCol || '#703428'));
        sa.position.set(0, 0.25 * sc, FZ + 0.006);
        sa.rotation.z = 0.56;
        torso.add(sa);
      } else if (d === 'collar') {
        for (const s2 of [-1, 1]) {
          const cl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.012), jd);
          cl.position.set(s2 * 0.038, 0.48 * sc, FZ * 0.72);
          cl.rotation.set(-0.5, s2 * 0.5, s2 * 0.5);
          torso.add(cl);
        }
      }
    }
    B('Spine1').attach(torso);

    const limbGroup = new THREE.Group();
    scene.add(limbGroup);
    for (const d of dyn) {
      if (!d.from) {
        const s2 = d.side === 'Left' ? 1 : -1;
        const a = new THREE.Object3D();
        if (d.kind === 'arm') a.position.set(s2 * 0.195 * BWK, 0.42 * sc, -0.01);
        else a.position.set(s2 * 0.092, -0.05 * sc, 0);
        torso.add(a);
        d.from = a;
      }
      const lm = d.kind === 'leg' || d.kind === 'shin' ? legM : armM;
      const g = new THREE.CylinderGeometry(d.r, d.r * 0.85, 1, 10);
      g.translate(0, 0.5, 0);
      d.mesh = new THREE.Mesh(g, lm);
      d.mesh.castShadow = true;
      limbGroup.add(d.mesh);
    }

    // Properly proportioned human head (~0.112m radius = realistic 1/7.5 body height ratio)
    const r = 0.112;
    const head = new THREE.Group();
    head.position.copy(P('Head')).add(V(0, r * 0.85, 0));
    const hGeo = shapeHead(new THREE.SphereGeometry(r, 32, 24), r);
    const hm = new THREE.Mesh(hGeo, handM);
    hm.castShadow = true;
    hm.receiveShadow = true;
    head.add(hm);

    // Subtle nose bridge & ears
    const nose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.16, r * 0.34, 6), handM);
    nose.rotation.x = Math.PI * 0.35;
    nose.position.set(0, -r * 0.04, r * 0.96);
    head.add(nose);
    for (const sd of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(r * 0.18, 8, 6), handM);
      ear.scale.set(0.42, 1.15, 0.65);
      ear.position.set(sd * r * 0.86, -r * 0.02, 0);
      head.add(ear);
    }

    const faceGeo = shapeHead(
      new THREE.SphereGeometry(r * 1.01, 28, 20, Math.PI / 2 - 0.85, 1.7, Math.PI / 2 - 0.85, 1.7),
      r * 1.01
    );
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceBank.get(preset.mood || 'neutral'),
      transparent: true,
      depthWrite: false,
      roughness: 0.65,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    head.add(faceMesh);

    attachHistoricalHeadwear(head, r, preset, fabricMat);
    B('Head').attach(head);

    const charObj = {
      root,
      head,
      hm,
      faceMesh,
      faceMat,
      limbGroup,
      dyn,
      opts: preset,
      bone: B,
      _tr: {},
      _nd: null,
      setVisible(v) {
        root.visible = v;
        limbGroup.visible = v;
        if (this._nd) {
          for (const k in this._nd) this._nd[k].m.visible = v;
        }
      },
      setMood(moodName, tBlink = -1, blinkSeed = 0) {
        let mName = moodName || preset.mood || 'neutral';
        if (tBlink >= 0) {
          const cycle = (tBlink + blinkSeed * 1.37) % 2.4;
          if (cycle < 0.08) mName = 'blink';
        }
        const tex = faceBank.get(mName);
        if (faceMat.map !== tex) {
          faceMat.map = tex;
          faceMat.needsUpdate = true;
        }
      },
    };

    attachHistoricalProp(charObj, preset, textures);
    return charObj;
  }

  function clipAt(c, clipName, t) {
    const name = CLIPS[clipName] ? clipName : 'idle';
    if (!c._tr[name]) {
      const cl = CLIPS[name];
      c._tr[name] = {
        dur: cl.duration,
        tr: cl.tracks
          .map((tk) => {
            const pn = THREE.PropertyBinding.parseTrackName(tk.name);
            const b = c.root.getObjectByName(pn.nodeName);
            return b ? [b, pn.propertyName, tk.createInterpolant()] : null;
          })
          .filter(Boolean),
      };
    }
    const T = c._tr[name];
    const tt = ((t % T.dur) + T.dur) % T.dur;
    for (const [b, prop, ip] of T.tr) {
      const v = ip.evaluate(tt);
      if (prop === 'quaternion') b.quaternion.set(v[0], v[1], v[2], v[3]);
      else if (prop === 'position') b.position.set(v[0], v[1], v[2]);
      else if (prop === 'scale') b.scale.set(v[0], v[1], v[2]);
    }
    c.root.updateMatrixWorld(true);
  }

  const _q = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();
  function setWorldQ(b, wq) {
    b.parent.getWorldQuaternion(_q2);
    b.quaternion.copy(_q2.invert().multiply(wq));
    b.updateMatrixWorld(true);
  }
  function aim(b, child, target) {
    b.updateMatrixWorld(true);
    const bp = wp(b);
    const cp = wp(child);
    const d0 = cp.sub(bp).normalize();
    const d1 = target.clone().sub(bp).normalize();
    b.getWorldQuaternion(_q);
    setWorldQ(b, new THREE.Quaternion().setFromUnitVectors(d0, d1).multiply(_q));
  }
  function ik2(a, c2, l1, l2, hint) {
    const d = c2.clone().sub(a);
    const L = Math.min(Math.max(d.length(), 0.01), l1 + l2 - 0.002);
    const dn = d.clone().normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
    const y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const side = hint.clone().sub(dn.clone().multiplyScalar(hint.dot(dn))).normalize();
    return a.clone().add(dn.clone().multiplyScalar(x)).add(side.multiplyScalar(y));
  }
  function limb(c, up, mid, end, target, hint) {
    const u = c.bone(up);
    const m = c.bone(mid);
    const e = c.bone(end);
    c.root.updateMatrixWorld(true);
    const a = wp(u);
    const l1 = a.distanceTo(wp(m));
    const l2 = wp(m).distanceTo(wp(e));
    const el = ik2(a, target, l1, l2, hint);
    aim(u, m, el);
    aim(m, e, target);
  }

  function pose(c, poseName, t, opts = {}) {
    if (poseName === 'walk' || poseName === 'run' || poseName === 'idle' || poseName === 'agree' || poseName === 'headShake') {
      clipAt(c, poseName, t);
      return;
    }
    clipAt(c, 'idle', 0.4);
    const ry = c.root.rotation.y;
    const F = V(Math.sin(ry), 0, Math.cos(ry));
    const R = V(Math.cos(ry), 0, -Math.sin(ry));
    const O = c.root.position.clone();
    const L = (x, y, z) => O.clone().addScaledVector(R, x).addScaledVector(F, z).add(V(0, y, 0));

    if (poseName === 'point_laugh') {
      const bob = Math.sin(t * 12) * 0.03;
      const spine = c.bone('Spine1');
      if (spine) spine.rotation.x = -0.14 + bob;
      const hd = c.bone('Head');
      if (hd) hd.rotation.x = -0.16 + bob * 1.2;
      const targetPt = opts.target || L(-0.15, 1.32, 0.72);
      limb(c, 'RightArm', 'RightForeArm', 'RightHand', targetPt, R.clone().negate().add(V(0, -0.5, 0)));
      limb(c, 'LeftArm', 'LeftForeArm', 'LeftHand', L(0.16, 0.96 + bob, 0.28), R.clone().add(V(0, -0.5, 0)));
    } else if (poseName === 'survey_theodolite') {
      const targetPt = opts.target || L(0.0, 1.35, 0.55);
      limb(c, 'RightArm', 'RightForeArm', 'RightHand', targetPt.clone().addScaledVector(R, -0.12), R.clone().negate().add(V(0, -0.6, 0)));
      limb(c, 'LeftArm', 'LeftForeArm', 'LeftHand', targetPt.clone().addScaledVector(R, 0.14), R.clone().add(V(0, -0.6, 0)));
    } else if (poseName === 'bullock_lead') {
      clipAt(c, 'walk', t * (opts.speed ?? 0.95));
      const ropePt = opts.target || L(-0.2, 1.08, 0.42);
      limb(c, 'RightArm', 'RightForeArm', 'RightHand', ropePt, R.clone().negate().add(V(0, -0.5, 0)));
    } else if (poseName === 'panic_brace') {
      const sp = c.bone('Spine1');
      if (sp) sp.rotation.x = -0.12;
      limb(c, 'LeftArm', 'LeftForeArm', 'LeftHand', L(0.28, 1.52, 0.25), R.clone().add(V(0, 0.4, 0)));
      limb(c, 'RightArm', 'RightForeArm', 'RightHand', L(-0.28, 1.52, 0.25), R.clone().negate().add(V(0, 0.4, 0)));
    }
    c.root.updateMatrixWorld(true);
  }

  const _n0 = new THREE.Vector3();
  const _n1 = new THREE.Vector3();
  const _n2 = new THREE.Vector3();
  const _nc = new THREE.Vector3();

  function updateLimbs(c) {
    if (!c.dyn) return;
    c.root.updateMatrixWorld(true);
    const sc = c.root.scale.x;
    if (!c._nd) {
      c._nd = {};
      for (const sd of ['Left', 'Right']) {
        for (const k of ['arm', 'leg']) {
          const a = c.dyn.find((d) => d.side === sd && d.kind === k);
          const b = c.dyn.find((d) => d.side === sd && d.kind === (k === 'arm' ? 'fore' : 'shin'));
          if (!a || !b) continue;
          const m = new THREE.Mesh(new THREE.BufferGeometry(), a.mesh.material);
          m.castShadow = true;
          m.receiveShadow = true;
          m.visible = c.root.visible;
          scene.add(m);
          c._nd[sd + k] = { a, b, m, r: a.r };
        }
      }
    }
    for (const key in c._nd) {
      const N = c._nd[key];
      N.a.mesh.visible = N.b.mesh.visible = false;
      N.m.visible = c.root.visible;
      if (!c.root.visible) continue;
      N.a.from.getWorldPosition(_n0);
      N.a.to.getWorldPosition(_n1);
      N.b.to.getWorldPosition(_n2);
      _nc.copy(_n0).add(_n2).multiplyScalar(0.5);
      const ctrl = _n1.clone().add(_n1.clone().sub(_nc).multiplyScalar(0.55));
      const curve = new THREE.QuadraticBezierCurve3(_n0.clone(), ctrl, _n2.clone());
      const g = new THREE.TubeGeometry(curve, 14, N.r * sc, 10, false);
      N.m.geometry.dispose();
      N.m.geometry = g;
    }
  }

  return {
    build,
    pose,
    clipAt,
    updateLimbs,
  };
}
