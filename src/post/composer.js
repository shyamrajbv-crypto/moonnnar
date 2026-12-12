// Cinematic HDR Post-Processing Pipeline:
// RenderPass (HalfFloat) -> N8AOPostPass -> DepthOfField -> Mipmap Bloom -> ACES Filmic Grade -> SMAA.

import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  DepthOfFieldEffect,
  SMAAEffect,
  SMAAPreset,
  Effect,
  BlendFunction,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export function createPostComposer({ renderer, scene, camera, width, height }) {
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: 0,
  });
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));

  const n8aoPass = new N8AOPostPass(scene, camera, width, height);
  n8aoPass.autosetGamma = false;
  n8aoPass.configuration.halfRes = false;
  n8aoPass.configuration.aoSamples = 16;
  n8aoPass.configuration.denoiseSamples = 8;
  n8aoPass.configuration.denoiseRadius = 10;
  n8aoPass.configuration.aoRadius = 1.65;
  n8aoPass.configuration.distanceFalloff = 0.7;
  n8aoPass.configuration.intensity = 2.4;
  n8aoPass.configuration.gammaCorrection = false;
  n8aoPass.configuration.color = new THREE.Color('#141210');
  composer.addPass(n8aoPass);

  const dofEffect = new DepthOfFieldEffect(camera, {
    focusDistance: 0.04,
    focalLength: 0.036,
    bokehScale: 2.2,
    resolutionScale: 1.0,
  });
  const dofPass = new EffectPass(camera, dofEffect);
  dofPass.enabled = false;
  composer.addPass(dofPass);

  const bloomEffect = new BloomEffect({
    mipmapBlur: true,
    intensity: 0.22,
    luminanceThreshold: 1.05,
    luminanceSmoothing: 0.3,
    radius: 0.55,
  });

  const uniforms = new Map([
    ['uExp', new THREE.Uniform(0.92)],
    ['uTeal', new THREE.Uniform(0.06)],
    ['uWarm', new THREE.Uniform(0.05)],
    ['uCon', new THREE.Uniform(1.08)],
    ['uSat', new THREE.Uniform(0.92)],
    ['uVig', new THREE.Uniform(0.66)],
    ['uRays', new THREE.Uniform(0.16)],
    ['uFade', new THREE.Uniform(0.0)],
    ['uFlash', new THREE.Uniform(0.0)],
    ['uLift', new THREE.Uniform(new THREE.Vector3(0.008, 0.009, 0.012))],
    ['uSun', new THREE.Uniform(new THREE.Vector2(0.5, 0.85))],
    ['uShTint', new THREE.Uniform(new THREE.Vector3(0.84, 0.94, 1.06))],
  ]);

  const frag = `
    uniform float uExp, uTeal, uWarm, uCon, uSat, uVig, uRays, uFade, uFlash;
    uniform vec3 uLift, uShTint;
    uniform vec2 uSun;

    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }
    vec3 sunRays(vec2 uv) {
      vec2 d = (uv - uSun) / 24.0;
      vec2 p = uv;
      float il = 1.0;
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 24; i++) {
        p -= d;
        vec3 s = texture2D(inputBuffer, clamp(p, 0.001, 0.999)).rgb;
        float b = max(0.0, dot(s, vec3(0.3, 0.59, 0.11)) - 0.85);
        acc += s * b * il;
        il *= 0.94;
      }
      return acc * 0.055 * uRays;
    }

    void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
      // HalfFloatType RenderPass delivers linear HDR color
      vec3 c = max(inputColor.rgb, vec3(0.0)) * clamp(uExp, 0.5, 1.6);
      if (uRays > 0.01) {
        c += sunRays(uv) * vec3(1.0, 0.88, 0.72);
      }
      c = aces(c);
      // Convert linear ACES output -> display sRGB
      c = pow(c, vec3(1.0 / 2.2));

      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * uShTint, (1.0 - l) * uTeal);
      c = mix(c, c * vec3(1.08, 1.0, 0.90), l * uWarm);
      c = (c - 0.5) * mix(1.0, uCon, 0.65) + 0.5;
      c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, uSat);

      float v = smoothstep(1.18, 0.28, length((uv - 0.5) * vec2(1.0, 1.25)));
      c *= mix(max(0.68, uVig), 1.0, v);
      c = c + uLift;
      c = mix(c, vec3(0.92, 0.94, 0.96), clamp(uFlash, 0.0, 1.0));
      c *= (1.0 - clamp(uFade, 0.0, 1.0));
      outputColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }
  `;

  class GradeEffect extends Effect {
    constructor() {
      super('MunnarDocumentaryGrade', frag, {
        blendFunction: BlendFunction.NORMAL,
        uniforms,
      });
    }
  }

  const gradeEffect = new GradeEffect();
  composer.addPass(new EffectPass(camera, bloomEffect, gradeEffect));
  composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.HIGH })));

  function applyPreset(preset, flashAmount = 0, fadeAmount = 0) {
    uniforms.get('uExp').value = preset.exposure;
    uniforms.get('uTeal').value = preset.teal;
    uniforms.get('uWarm').value = preset.warm;
    uniforms.get('uCon').value = preset.contrast;
    uniforms.get('uSat').value = preset.saturation;
    uniforms.get('uVig').value = preset.vignette;
    uniforms.get('uRays').value = preset.rays;
    uniforms.get('uLift').value.set(preset.lift[0], preset.lift[1], preset.lift[2]);
    uniforms.get('uFlash').value = flashAmount;
    uniforms.get('uFade').value = fadeAmount;
    bloomEffect.intensity = preset.bloomStrength;
    bloomEffect.luminanceMaterial.threshold = preset.bloomThreshold;
  }

  function setDof(enabled, focusWorldDist = 12, bokehScale = 2.2) {
    dofPass.enabled = enabled;
    if (enabled) {
      const normalized = Math.min(1, Math.max(0.002, focusWorldDist / 120));
      dofEffect.cocMaterial.focusDistance = normalized;
      dofEffect.bokehScale = bokehScale;
    }
  }

  return {
    composer,
    uniforms,
    applyPreset,
    setDof,
    render() {
      composer.render();
    },
  };
}
