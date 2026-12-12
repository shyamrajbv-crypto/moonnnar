// Custom GLSL shaders for Munnar 3D atmospheric sky, wind-animated tea foliage,
// Mudirapuzha floodwaters, distant misty hills, and screen-space brush ink outlines.

import * as THREE from 'three';

export function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#2E6FC4') },
      uMid: { value: new THREE.Color('#72B0E8') },
      uHorizon: { value: new THREE.Color('#CFE6F4') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.7).normalize() },
      uSunCol: { value: new THREE.Color('#FFE8BD') },
      uStorm: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHorizon, uSunDir, uSunCol;
      uniform float uStorm, uTime;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        sky = mix(sky, uTop, smoothstep(0.18, 0.78, h));
        sky = mix(sky, uHorizon * 0.85, smoothstep(0.0, -0.14, h));

        // Sculpted stylized cumulus clouds (warm sunlit tops, cool slate-blue undersides)
        vec2 uv = d.xz / max(0.14, abs(h) + 0.16);
        float cBase = fbm(uv * 1.15 + vec2(uTime * 0.012, uTime * 0.005));
        float cDetail = fbm(uv * 2.8 - vec2(uTime * 0.018, 0.0));
        float cl = cBase * 0.72 + cDetail * 0.28;
        float cloudMask = smoothstep(0.46 - uStorm * 0.14, 0.66 - uStorm * 0.10, cl) * smoothstep(0.015, 0.24, h);
        float topShade = smoothstep(0.48, 0.76, cl + h * 0.25);
        vec3 cloudLit = mix(vec3(0.99, 0.98, 0.95), vec3(0.30, 0.34, 0.42), uStorm);
        vec3 cloudShadow = mix(vec3(0.70, 0.80, 0.92), vec3(0.18, 0.22, 0.28), uStorm);
        vec3 cloudCol = mix(cloudShadow, cloudLit, topShade);
        sky = mix(sky, cloudCol, cloudMask * mix(0.88, 0.92, uStorm));

        // Sun disc & Mie scattering glow (suppressed in monsoon storm)
        float mu = max(0.0, dot(d, normalize(uSunDir)));
        float sunGlow = pow(mu, 18.0) * 0.45 + smoothstep(0.9965, 0.9994, mu) * 1.15;
        sky += uSunCol * sunGlow * (1.0 - uStorm * 0.92);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

export function createTeaBushMaterial(teaTexture, rimUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: teaTexture,
    roughness: 0.72,
    metalness: 0.03,
  });
  mat.userData.uTime = { value: 0 };
  mat.userData.uWind = { value: 1.0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = mat.userData.uTime;
    shader.uniforms.uWind = mat.userData.uWind;
    if (rimUniforms) {
      shader.uniforms.rimDir = rimUniforms.dir;
      shader.uniforms.rimCol = rimUniforms.col;
    }
    shader.vertexShader =
      `uniform float uTime, uWind;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wp4 = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
         float sway = sin(uTime * 2.1 + wp4.x * 0.55 + wp4.z * 0.43) * 0.045 * uWind;
         float heightMask = smoothstep(0.15, 0.95, position.y + 0.5);
         transformed.x += sway * heightMask;
         transformed.z += cos(uTime * 1.7 + wp4.z * 0.6) * 0.025 * uWind * heightMask;`
      );
  };
  mat.customProgramCacheKey = () => 'teaBushWindPBR_v2';
  return mat;
}

export function createRiverMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0.0 },
      uFlood: { value: 0.0 },
      uCleanCol: { value: new THREE.Color('#2E7685') },
      uFloodCol: { value: new THREE.Color('#66432B') },
      uFoamCol: { value: new THREE.Color('#DFD8CC') },
      uFogColor: { value: new THREE.Color('#C9E1EE') },
      uFogNear: { value: 28.0 },
      uFogFar: { value: 420.0 },
    },
    vertexShader: `
      uniform float uTime, uFlood;
      varying vec2 vUv;
      varying float vWave;
      varying float vDepth;
      void main() {
        vUv = uv;
        vec3 p = position;
        float amp = mix(0.04, 0.36, uFlood);
        float w1 = sin(p.z * 0.45 - uTime * mix(2.2, 6.8, uFlood) + p.x * 0.8);
        float w2 = cos(p.x * 1.15 - uTime * mix(1.6, 5.2, uFlood) - p.z * 0.3);
        p.y += (w1 * 0.6 + w2 * 0.4) * amp;
        vWave = w1 * 0.5 + 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime, uFlood, uFogNear, uFogFar;
      uniform vec3 uCleanCol, uFloodCol, uFoamCol, uFogColor;
      varying vec2 vUv;
      varying float vWave;
      varying float vDepth;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        float flowSpeed = mix(0.35, 1.45, uFlood);
        vec2 uvFlow = vec2(vUv.x * 6.0, vUv.y * 42.0 - uTime * flowSpeed);
        float n = noise(uvFlow) * 0.6 + noise(uvFlow * 2.3 + 4.1) * 0.4;
        vec3 base = mix(uCleanCol, uFloodCol, uFlood);
        float foamEdge = smoothstep(0.64 - uFlood * 0.18, 0.88, n * 0.7 + vWave * 0.35);
        // edge foam along banks
        float bankFoam = smoothstep(0.38, 0.49, abs(vUv.x - 0.5));
        vec3 col = mix(base, uFoamCol, clamp(foamEdge + bankFoam * 0.65, 0.0, 1.0));
        float fogK = smoothstep(uFogNear, uFogFar, vDepth);
        col = mix(col, uFogColor, fogK);
        gl_FragColor = vec4(col, mix(0.86, 0.96, uFlood));
      }
    `,
  });
}

// Screen-space pixel-width ink outline shader (consistent width at any distance)
export function createScreenInkMaterial(pxWidth = 3.2, colorHex = '#1B1416', resVec2 = new THREE.Vector2(1080, 1920)) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      res: { value: resVec2 },
      px: { value: pxWidth },
      col: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      uniform vec2 res;
      uniform float px;
      void main() {
        vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec3 vn = normalize(normalMatrix * normal);
        vec2 d = (projectionMatrix * vec4(vn, 0.0)).xy;
        float L = length(d);
        d = L > 1e-5 ? d / L : vec2(0.0);
        float brush = 0.84 + 0.16 * sin(position.x * 19.0 + position.y * 13.0);
        c.xy += d * px * (res.y / 1000.0) * brush * 2.0 / res * c.w;
        c.z += 0.00045 * c.w;
        gl_Position = c;
      }
    `,
    fragmentShader: `
      uniform vec3 col;
      void main() {
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
