// 3D StickRig Character Engine (built on Mixamo Xbot.glb skeleton)
// Blends claude-3d-animated-shorts true-3D rigs (pear bodies, white heads, noodle limbs,
// screen-space plum ink #2A1612) with bespoke Kerala/Colonial 1902–Present poses and blinks.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createFaceBank } from './faces.js';
import { attachHistoricalHeadwear, attachHistoricalProp } from './costumes.js';
import { createScreenInkMaterial } from '../core/shaders.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function createStickRigEngine(scene, textures, glbUrl = './assets/rigs/Xbot.glb') {
  const gltf = await new GLTFLoader().loadAsync(glbUrl);
  const CLIPS = Object.fromEntries(gltf.animations.map((a) => [a.name, a]));
  const faceBank = createFaceBank();

  const RIM = {
    dir: { value: V(-0.6, 0.65, -0.1).normalize() },
    col: { value: new THREE.Color('#FFC985') },
    kdir: { value: V(0.75, 0.2, -0.1).normalize() },
    kcol: { value: new THREE.Color('#84CEFF') },
  };
  const INK_RES = new THREE.Vector2(1080, 1920);
  const INK_COL = '#2A1612';

  const ramp2 = (() => {
    const d = new Uint8Array([198, 255]);
    const t = new THREE.DataTexture(d, 2, 1, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  })();

  function toon(color, o = {}) {
    const m = new THREE.MeshToonMaterial({
      color,
      gradientMap: ramp2,
      side: o.side || THREE.FrontSide,
      map: o.map || null,
    });
    const r = o.rim ?? 0.45;
    const k = o.kick ?? 0.25;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, {
        rimDir: RIM.dir,
        rimCol: RIM.col,
        kDir: RIM.kdir,
        kCol: RIM.kcol,
      });
      sh.fragmentShader =
        'uniform vec3 rimDir, rimCol, kDir, kCol;\n' +
        sh.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{
            vec3 nn = normalize(normal);
            float fr = 1.0 - max(dot(nn, normalize(vViewPosition)), 0.0);
            outgoingLight += rimCol * smoothstep(0.62, 0.70, fr) * smoothstep(0.1, 0.5, dot(nn, rimDir)) * ${r.toFixed(2)};
            outgoingLight += kCol * smoothstep(0.66, 0.74, fr) * smoothstep(0.1, 0.5, dot(nn, kDir)) * ${k.toFixed(2)};
          }\n#include <opaque_fragment>`
        );
    };
    m.customProgramCacheKey = () => `mtoon_${r}_${k}_${!!o.map}`;
    return m;
  }

  function headMat(baseCol = '#F8F5EE') {
    return new THREE.ShaderMaterial({
      uniforms: {
        rimDir: RIM.dir,
        rimCol: RIM.col,
        kDir: RIM.kdir,
        kCol: RIM.kcol,
        base: { value: new THREE.Color(baseCol) },
      },
      vertexShader: `
        varying vec3 vN, vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 rimDir, rimCol, kDir, kCol, base;
        varying vec3 vN, vV;
        void main() {
          vec3 n = normalize(vN), v = normalize(vV);
          float ld = dot(n, normalize(vec3(-0.45, 0.6, 0.6)));
          float soft = smoothstep(-0.25, 0.75, ld);
          vec3 c = base * mix(vec3(0.75, 0.73, 0.80), vec3(1.0), soft);
          c *= mix(1.0, 0.84, smoothstep(-0.1, -0.75, n.y));
          float fr = 1.0 - max(dot(n, v), 0.0);
          c += rimCol * smoothstep(0.66, 0.72, fr) * smoothstep(0.15, 0.55, dot(n, rimDir)) * 0.45;
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    });
  }

  function shapeHead(geo, r) {
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const nx = v.x / r;
      const ny = v.y / r;
      const sq = 1 + 0.08 * (Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(ny), 4)) * 0.6;
      const x = v.x * 1.02 * sq;
      let y = v.y * 0.96 * (1 + 0.03 * Math.pow(Math.abs(nx), 4));
      const z = v.z * 0.96;
      if (ny < -0.5) y = -0.5 * r * 0.96 + (y + 0.5 * r * 0.96) * 0.9;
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
    const inkPxWidth = (preset.inkPx ?? 4.2) * 0.78;
    const BWK = preset.bodyW ?? 0.84;
    const LK = preset.limbK ?? 0.6;

    const jm = toon(preset.jacket, { rim: 0.28, kick: 0.1 });
    const jd = toon(preset.jacket2 || preset.jacket, { rim: 0.22, kick: 0.05 });
    const armM = toon(preset.armCol || '#3A2418', { rim: 0, kick: 0 });
    const legM = toon(preset.legCol || '#2B2230', { rim: 0, kick: 0 });
    const shoeM = toon(preset.shoeCol || '#241B17', { rim: 0.1, kick: 0 });
    const handM = toon('#FBF8F2', { rim: 0, kick: 0 });

    const dyn = [];
    for (const sd of ['Left', 'Right']) {
      dyn.push({ side: sd, kind: 'arm', r: 0.025 * LK, to: B(sd + 'ForeArm') });
      const hand = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), handM);
      palm.scale.set(1.08, 0.9, 0.85);
      palm.add(new THREE.Mesh(palm.geometry, createScreenInkMaterial(inkPxWidth * 0.78, INK_COL, INK_RES)));
      const th = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), handM);
      th.position.set(0, 0.01, 0.028);
      hand.add(palm, th);
      hand.position.copy(P(sd + 'Hand').lerp(P(sd + 'HandMiddle1'), 0.6));
      B(sd + 'Hand').attach(hand);

      dyn.push({ side: sd, kind: 'fore', r: 0.023 * LK, from: B(sd + 'ForeArm'), to: hand });
      dyn.push({ side: sd, kind: 'leg', r: 0.03 * LK, to: B(sd + 'Leg') });

      const f0 = P(sd + 'Foot');
      const f1 = P(sd + 'ToeBase');
      const dir = f1.clone().sub(f0);
      dir.y = 0;
      const len = dir.length() + 0.09;
      const shoe = new THREE.Group();
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), shoeM);
      sh.add(new THREE.Mesh(sh.geometry, createScreenInkMaterial(inkPxWidth * 0.75, INK_COL, INK_RES)));
      sh.scale.set(0.85, 0.58, len / 0.11);
      sh.position.set(0, 0.028, 0.02);
      shoe.add(sh);
      shoe.position.set(f0.x + dir.x * 0.35, 0, f0.z + dir.z * 0.35);
      shoe.rotation.y = Math.atan2(dir.x, dir.z);
      B(sd + 'Foot').attach(shoe);

      const ank = new THREE.Object3D();
      ank.position.set(0, 0.045, -0.01);
      shoe.add(ank);
      dyn.push({ side: sd, kind: 'shin', r: 0.028 * LK, from: B(sd + 'Leg'), to: ank });
    }

    // Pear-shaped torso with ink outline + details
    const hy = P('Hips').y;
    const ny = P('Neck').y;
    const hx = P('Hips').x;
    const hz = P('Hips').z;
    const h = ny - hy + 0.06;
    const sc = h / 0.5;

    const prof = [
      [0, -0.2],
      [0.12, -0.19],
      [0.22, -0.16],
      [0.29, -0.11],
      [0.33, -0.03],
      [0.335, 0.06],
      [0.32, 0.18],
      [0.285, 0.31],
      [0.23, 0.42],
      [0.14, 0.5],
      [0, 0.522],
    ].map(([r, y]) => [r * BWK, y]);

    const torso = new THREE.Group();
    torso.position.set(hx, hy - 0.02, hz);
    const lg = new THREE.LatheGeometry(
      prof.map(([r, y]) => new THREE.Vector2(r, y * sc)),
      28
    );
    const body = new THREE.Mesh(lg, jm);
    body.castShadow = true;
    body.receiveShadow = true;
    body.add(new THREE.Mesh(lg, createScreenInkMaterial(inkPxWidth, INK_COL, INK_RES)));
    body.scale.z = 0.75;
    torso.add(body);

    const FZ = 0.31 * BWK * 0.75;
    const det = preset.details || [];
    for (const d of det) {
      if (d === 'buttons') {
        for (let k = 0; k < 4; k++) {
          const bt = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), toon('#D9A83A'));
          bt.position.set(0, (0.08 + k * 0.1) * sc, FZ * 0.96 + 0.008);
          torso.add(bt);
        }
      } else if (d === 'belt') {
        const bl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.318 * BWK, 0.318 * BWK, 0.046, 24, 1, true),
          toon(preset.beltCol || '#3B2A1C', { side: THREE.DoubleSide })
        );
        bl.scale.z = 0.75;
        bl.position.y = 0.02 * sc;
        const buckle = new THREE.Mesh(
          new THREE.BoxGeometry(0.068, 0.056, 0.022),
          new THREE.MeshStandardMaterial({ color: '#EBBE46', metalness: 0.88, roughness: 0.22 })
        );
        buckle.position.set(0, 0.02 * sc, FZ * 1.01 + 0.008);
        torso.add(bl, buckle);
      } else if (d === 'sash') {
        const sa = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.58 * sc, 0.014), toon(preset.sashCol || '#B8442E'));
        sa.position.set(0, 0.24 * sc, FZ + 0.008);
        sa.rotation.z = 0.56;
        torso.add(sa);
      } else if (d === 'collar') {
        for (const s2 of [-1, 1]) {
          const cl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.012), jd);
          cl.position.set(s2 * 0.045, 0.47 * sc, FZ * 0.75);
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
        if (d.kind === 'arm') a.position.set(s2 * 0.25 * BWK, 0.37 * sc, -0.01);
        else a.position.set(s2 * 0.1, -0.06 * sc, 0);
        torso.add(a);
        d.from = a;
      }
      const lm = d.kind === 'leg' || d.kind === 'shin' ? legM : armM;
      const g = new THREE.CylinderGeometry(d.r, d.r, 1, 7);
      g.translate(0, 0.5, 0);
      d.mesh = new THREE.Mesh(g, lm);
      d.mesh.castShadow = true;
      limbGroup.add(d.mesh);
    }

    // Bean head + Canvas2D expression decal + headwear
    const r = 0.34;
    const head = new THREE.Group();
    head.position.copy(P('Head')).add(V(0, r * 0.52, 0));
    const hGeo = shapeHead(new THREE.SphereGeometry(r, 40, 28), r);
    const hm = new THREE.Mesh(hGeo, headMat(preset.headCol || '#F8F5EE'));
    hm.castShadow = true;
    hm.add(new THREE.Mesh(hGeo, createScreenInkMaterial(inkPxWidth, INK_COL, INK_RES)));
    head.add(hm);

    const faceGeo = shapeHead(
      new THREE.SphereGeometry(r * 1.006, 36, 24, Math.PI / 2 - 0.9, 1.8, Math.PI / 2 - 0.9, 1.8),
      r * 1.006
    );
    const faceMat = new THREE.MeshBasicMaterial({
      map: faceBank.get(preset.mood || 'neutral'),
      transparent: true,
      depthWrite: false,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    head.add(faceMesh);

    attachHistoricalHeadwear(head, r, preset, toon);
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

  // Procedural pose overlays on top of idle/walk clip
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
      const bob = Math.sin(t * 14) * 0.04;
      const spine = c.bone('Spine1');
      if (spine) spine.rotation.x = -0.18 + bob;
      const hd = c.bone('Head');
      if (hd) hd.rotation.x = -0.22 + bob * 1.5;
      // Right arm pointing forward toward the Ewing Monorail
      const targetPt = opts.target || L(-0.15, 1.32, 0.72);
      limb(c, 'RightArm', 'RightForeArm', 'RightHand', targetPt, R.clone().negate().add(V(0, -0.5, 0)));
      // Left hand clutching belly while laughing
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
      limb(c, 'LeftArm', 'LeftForeArm', 'LeftHand', L(0.28, 1.56, 0.25), R.clone().add(V(0, 0.4, 0)));
      limb(c, 'RightArm', 'RightForeArm', 'RightHand', L(-0.28, 1.56, 0.25), R.clone().negate().add(V(0, 0.4, 0)));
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
          m.visible = c.root.visible;
          scene.add(m);
          const inkMesh = new THREE.Mesh(m.geometry, createScreenInkMaterial((c.opts.inkPx ?? 4.2) * 0.72, INK_COL, INK_RES));
          m.add(inkMesh);
          c._nd[sd + k] = { a, b, m, inkMesh, r: a.r };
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
      const g = new THREE.TubeGeometry(curve, 12, N.r * sc, 7, false);
      N.m.geometry.dispose();
      N.m.geometry = g;
      N.inkMesh.geometry = g;
    }
  }

  return {
    setInkRes(w, h) {
      INK_RES.set(w, h);
    },
    RIM,
    toon,
    build,
    clipAt,
    pose,
    updateLimbs,
  };
}
