// Deterministic math, PRNG, noise fields, spline tracks, springs, and camera math.
// Every simulation and animation reads strictly from time t and seeded inputs.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(ix, iz, seed = 1337) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function hash3(ix, iy, iz, seed = 4242) {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 668265263) +
    Math.imul(iz, 2147483647) +
    Math.imul(seed, 1597334677);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a), 0, 1));
export const remap = (inA, inB, outA, outB, v) => lerp(outA, outB, invLerp(inA, inB, v));

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-8, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-8, edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// Closed-form cubic-bezier evaluator matching CSS easing specs
export function cubicBezier(x1, y1, x2, y2, u) {
  const t = clamp(u, 0, 1);
  if (t === 0 || t === 1) return t;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (s) => ((ax * s + bx) * s + cx) * s;
  const sampleDX = (s) => (3 * ax * s + 2 * bx) * s + cx;
  const sampleY = (s) => ((ay * s + by) * s + cy) * s;
  let s = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(s) - t;
    if (Math.abs(err) < 1e-6) break;
    const dx = sampleDX(s);
    if (Math.abs(dx) < 1e-6) break;
    s -= err / dx;
  }
  return sampleY(clamp(s, 0, 1));
}

export const EASE = {
  inOut: (t) => cubicBezier(0.65, 0, 0.35, 1, t),
  enter: (t) => cubicBezier(0.16, 1, 0.3, 1, t),
  exit: (t) => cubicBezier(0.6, 0, 0.9, 0.35, t),
  land: (t) => cubicBezier(0.55, 0, 0.2, 1.12, t),
  linear: (t) => clamp(t, 0, 1),
};

// Closed-form spring displacement for a target step from a -> b at t0
export function springStep(t, t0, a, b, freqHz = 2.1, zeta = 0.78) {
  if (t <= t0) return a;
  const tau = t - t0;
  const w = 2 * Math.PI * freqHz;
  const d = b - a;
  if (zeta >= 0.999) {
    return b - d * (1 + w * tau) * Math.exp(-w * tau);
  }
  const wd = w * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
  const env = Math.exp(-zeta * w * tau);
  return b - d * env * (Math.cos(wd * tau) + ((zeta * w) / wd) * Math.sin(wd * tau));
}

// Sum of multiple target changes (seek-safe, zero carried state)
export function springTrack(t, keys, freqHz = 2.0, zeta = 0.82) {
  if (!keys.length) return 0;
  let val = keys[0].val;
  for (let i = 1; i < keys.length; i++) {
    const prev = keys[i - 1];
    const curr = keys[i];
    if (t >= curr.t) {
      val += springStep(t, curr.t, 0, curr.val - prev.val, curr.freq ?? freqHz, curr.zeta ?? zeta);
    }
  }
  return val;
}

// Impact decay shake (exp(-14 * dt)) with alternating frame sign
export function impactShake(t, hitTime, ampPx = 14, freq = 58, decay = 14) {
  const dt = t - hitTime;
  if (dt < 0 || dt > 0.6) return { x: 0, y: 0, roll: 0 };
  const env = Math.exp(-decay * dt);
  const s1 = Math.sin(dt * freq * Math.PI);
  const s2 = Math.cos(dt * (freq * 0.77) * Math.PI);
  return {
    x: ampPx * env * s1,
    y: ampPx * 0.85 * env * s2,
    roll: (ampPx / 320) * env * s1,
  };
}

// 2D Value + Gradient Noise & FBM for Western Ghats terrain and clouds
function fade5(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function noise2D(x, z, seed = 101) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fade5(fx);
  const uz = fade5(fz);
  const grad = (gx, gz, dx, dz) => {
    const h = Math.floor(hash2(gx, gz, seed) * 8);
    switch (h & 7) {
      case 0: return dx + dz;
      case 1: return -dx + dz;
      case 2: return dx - dz;
      case 3: return -dx - dz;
      case 4: return dx * 1.414;
      case 5: return -dx * 1.414;
      case 6: return dz * 1.414;
      default: return -dz * 1.414;
    }
  };
  const n00 = grad(ix, iz, fx, fz);
  const n10 = grad(ix + 1, iz, fx - 1, fz);
  const n01 = grad(ix, iz + 1, fx, fz - 1);
  const n11 = grad(ix + 1, iz + 1, fx - 1, fz - 1);
  return lerp(lerp(n00, n10, ux), lerp(n01, n11, ux), uz);
}

export function fbm2D(x, z, octaves = 5, lacunarity = 2.04, gain = 0.5, seed = 101) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2D(x * freq, z * freq, seed + i * 79);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / Math.max(1e-6, norm);
}

export function ridged2D(x, z, octaves = 4, lacunarity = 2.1, gain = 0.52, seed = 313) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise2D(x * freq, z * freq, seed + i * 97));
    n = n * n * weight;
    weight = clamp(n * 1.8, 0.15, 1.0);
    sum += n * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / Math.max(1e-6, norm);
}

// Catmull-Rom spline with analytic tangent for railway curves & ropeway sag
export class RailSpline {
  constructor(points, closed = false) {
    this.points = points.map((p) => ({ x: p[0], y: p[1], z: p[2] }));
    this.closed = closed;
    this.samples = [];
    this.totalLength = 0;
    this._bake(400);
  }

  _rawAt(u) {
    const pts = this.points;
    const n = pts.length;
    if (n < 2) return { ...(pts[0] || { x: 0, y: 0, z: 0 }) };
    const maxSeg = this.closed ? n : n - 1;
    const scaled = clamp(u, 0, 1) * maxSeg;
    const i = Math.min(maxSeg - 1, Math.floor(scaled));
    const t = scaled - i;
    const get = (idx) => {
      if (this.closed) return pts[((idx % n) + n) % n];
      return pts[clamp(idx, 0, n - 1)];
    };
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const t2 = t * t;
    const t3 = t2 * t;
    const evalCoord = (k) =>
      0.5 *
      (2 * p1[k] +
        (-p0[k] + p2[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
    return { x: evalCoord('x'), y: evalCoord('y'), z: evalCoord('z') };
  }

  _bake(steps) {
    this.samples = [];
    let len = 0;
    let prev = this._rawAt(0);
    this.samples.push({ u: 0, s: 0, ...prev });
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const cur = this._rawAt(u);
      const ds = Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z);
      len += ds;
      this.samples.push({ u, s: len, ...cur });
      prev = cur;
    }
    this.totalLength = len;
  }

  atDistance(sDist) {
    const s = clamp(sDist, 0, this.totalLength);
    let lo = 0;
    let hi = this.samples.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (this.samples[mid].s <= s) lo = mid;
      else hi = mid;
    }
    const a = this.samples[lo];
    const b = this.samples[hi];
    const span = Math.max(1e-6, b.s - a.s);
    const k = clamp((s - a.s) / span, 0, 1);
    const pos = {
      x: lerp(a.x, b.x, k),
      y: lerp(a.y, b.y, k),
      z: lerp(a.z, b.z, k),
    };
    const nextSample = this.samples[Math.min(this.samples.length - 1, hi + 1)];
    const prevSample = this.samples[Math.max(0, lo - 1)];
    const tx = nextSample.x - prevSample.x;
    const ty = nextSample.y - prevSample.y;
    const tz = nextSample.z - prevSample.z;
    const tl = Math.max(1e-6, Math.hypot(tx, ty, tz));
    const tan = { x: tx / tl, y: ty / tl, z: tz / tl };
    const yaw = Math.atan2(tan.x, tan.z);
    const pitch = -Math.asin(clamp(tan.y, -0.99, 0.99));
    // Right vector (tan x worldUp) so travelling -Z gives right = +X (open valley side)
    const rx = -tan.z;
    const rz = tan.x;
    const rl = Math.max(1e-6, Math.hypot(rx, rz));
    const right = { x: rx / rl, y: 0, z: rz / rl };
    return { pos, tan, right, yaw, pitch, s };
  }
}

// World -> screen projection in pixel coordinates (for framing & sight checks)
export function projectToScreen(worldVec3, camera, width = 1080, height = 1920) {
  const v = worldVec3.clone().project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * width,
    y: (-v.y * 0.5 + 0.5) * height,
    z: v.z,
    visible: v.z >= -1 && v.z <= 1,
  };
}

// Catenary cable curve between two 3D anchors with realistic sag
export function catenaryPoint(p0, p1, sag, u) {
  const x = lerp(p0.x, p1.x, u);
  const z = lerp(p0.z, p1.z, u);
  const yLin = lerp(p0.y, p1.y, u);
  const drop = Math.sin(clamp(u, 0, 1) * Math.PI) * sag;
  return { x, y: yLin - drop, z };
}
