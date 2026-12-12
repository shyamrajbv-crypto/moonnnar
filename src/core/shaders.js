// Atmospheric GLSL shaders: overcast misty Munnar sky dome, wind-swaying PBR tea foliage,
// and dark muddy 1924 floodwater with animated normal-perturbed ripples & FogExp2 matching.

import * as THREE from 'three';

export function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#56646c') },
      uMid: { value: new THREE.Color('#7c8b91') },
      uHorizon: { value: new THREE.Color('#9aa8ad') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.7).normalize() },
      uSunCol: { value: new THREE.Color('#ffd9a8') },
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
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.25, h));
        sky = mix(sky, uTop, smoothstep(0.20, 0.85, h));
        sky = mix(sky, uHorizon * 0.78, smoothstep(0.0, -0.18, h));

        // Dense overcast Munnar stratus & valley cloud layers
        vec2 uv = d.xz / max(0.16, abs(h) + 0.22);
        float cBase = fbm(uv * 1.25 + vec2(uTime * 0.008, uTime * 0.003));
        float cDetail = fbm(uv * 3.1 - vec2(uTime * 0.012, 0.0));
        float cl = cBase * 0.68 + cDetail * 0.32;
        float cloudMask = smoothstep(0.36 - uStorm * 0.12, 0.72, cl) * smoothstep(0.01, 0.28, h);
        vec3 cloudLit = mix(vec3(0.74, 0.78, 0.80), vec3(0.24, 0.28, 0.32), uStorm);
        vec3 cloudShadow = mix(vec3(0.45, 0.51, 0.55), vec3(0.14, 0.17, 0.20), uStorm);
        vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.42, 0.75, cl + h * 0.18));
        sky = mix(sky, cloudCol, cloudMask * 0.85);

        // Soft diffused Mie glow behind overcast mist (never harsh cartoon sun)
        float mu = max(0.0, dot(d, normalize(uSunDir)));
        float sunGlow = pow(mu, 10.0) * 0.24 + pow(mu, 64.0) * 0.35;
        sky += uSunCol * sunGlow * (1.0 - uStorm * 0.92);

        // Thick horizon mist band blending seamlessly with FogExp2
        float mistBand = exp(-abs(h) * 9.5);
        sky = mix(sky, uHorizon, mistBand * 0.75);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

export function createTeaBushMaterial(pbrLeaf) {
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: pbrLeaf.map,
    normalMap: pbrLeaf.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: pbrLeaf.roughnessMap,
    roughness: 0.78,
    metalness: 0.02,
  });
  mat.userData.uTime = { value: 0 };
  mat.userData.uWind = { value: 1.0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = mat.userData.uTime;
    shader.uniforms.uWind = mat.userData.uWind;
    shader.vertexShader =
      `uniform float uTime, uWind;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wp4 = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
         float sway = sin(uTime * 1.9 + wp4.x * 0.55 + wp4.z * 0.43) * 0.035 * uWind;
         float heightMask = smoothstep(0.15, 0.95, position.y + 0.45);
         transformed.x += sway * heightMask;
         transformed.z += cos(uTime * 1.5 + wp4.z * 0.6) * 0.02 * uWind * heightMask;`
      );
  };
  mat.customProgramCacheKey = () => 'teaBushPBR_DocV3';
  return mat;
}

export function createRiverMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0.0 },
      uFlood: { value: 0.0 },
      uCleanCol: { value: new THREE.Color('#273a3b') },
      uFloodCol: { value: new THREE.Color('#3b2e22') },
      uFoamCol: { value: new THREE.Color('#8f8476') },
      uFogColor: { value: new THREE.Color('#9aa8ad') },
      uFogDensity: { value: 0.014 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.4, -0.7).normalize() },
      uSunCol: { value: new THREE.Color('#ffd9a8') },
    },
    vertexShader: `
      uniform float uTime, uFlood;
      varying vec2 vUv;
      varying float vWave;
      varying float vDepth;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        float amp = mix(0.03, 0.42, uFlood);
        float w1 = sin(p.z * 0.52 - uTime * mix(2.0, 7.2, uFlood) + p.x * 0.75);
        float w2 = cos(p.x * 1.25 - uTime * mix(1.4, 5.6, uFlood) - p.z * 0.35);
        p.y += (w1 * 0.6 + w2 * 0.4) * amp;
        vWave = w1 * 0.5 + 0.5;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime, uFlood, uFogDensity;
      uniform vec3 uCleanCol, uFloodCol, uFoamCol, uFogColor, uSunDir, uSunCol;
      varying vec2 vUv;
      varying float vWave;
      varying float vDepth;
      varying vec3 vWorldPos;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        return noise(p) * 0.55 + noise(p * 2.2 + 3.7) * 0.3 + noise(p * 4.8 - 1.9) * 0.15;
      }

      void main() {
        float flowSpeed = mix(0.45, 1.85, uFlood);
        vec2 uvFlow = vec2(vWorldPos.x * 0.25 - uTime * flowSpeed, vWorldPos.z * 0.55);
        float n1 = fbm(uvFlow * 1.6);
        float n2 = fbm(uvFlow * 3.8 + vec2(uTime * 0.4, -uTime * 0.2));

        // Perturbed ripple normal for wet specular sheen
        float eps = 0.12;
        float nx = fbm((uvFlow + vec2(eps, 0.0)) * 2.5) - n1;
        float nz = fbm((uvFlow + vec2(0.0, eps)) * 2.5) - n1;
        vec3 N = normalize(vec3(-nx * 2.4, 1.0, -nz * 2.4));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(normalize(uSunDir) + V);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float spec = pow(max(dot(N, H), 0.0), mix(48.0, 26.0, uFlood)) * 0.55;

        vec3 base = mix(uCleanCol, uFloodCol, uFlood);
        base *= 0.78 + 0.42 * n2;
        float foamStreak = smoothstep(0.68 - uFlood * 0.22, 0.88, n1 * 0.68 + vWave * 0.34);
        float bankFoam = smoothstep(0.40, 0.495, abs(vUv.x - 0.5));
        vec3 col = mix(base, uFoamCol, clamp(foamStreak * 0.72 + bankFoam * 0.55, 0.0, 0.85));
        col += mix(uFogColor * 0.45, uSunCol * 0.5, 0.5) * fresnel * 0.45 + uSunCol * spec;

        float fogK = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
        col = mix(col, uFogColor, clamp(fogK, 0.0, 1.0));
        gl_FragColor = vec4(col, mix(0.90, 0.98, uFlood));
      }
    `,
  });
}
