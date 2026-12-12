// Browser entry point: initializes Three.js WebGL2 renderer, loads timeline.json + timing.json,
// builds the 3D Munnar production via director.js, and exposes window.seek(t) + window.frame(t).

import * as THREE from 'three';
import { createPostComposer } from './post/composer.js';
import { createFilmDirector } from './scenes/director.js';

const params = new URLSearchParams(location.search);
const W = parseInt(params.get('w') || '1080', 10);
const H = parseInt(params.get('h') || '1920', 10);
const NO_POST = params.get('nopost') === '1';
const NO_SHADOW = params.get('noshadow') === '1';

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(W, H);
renderer.shadowMap.enabled = !NO_SHADOW;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.25, 3000);

const post = NO_POST
  ? {
      uniforms: new Map([['uSun', new THREE.Uniform(new THREE.Vector2(0.5, 0.8))]]),
      applyPreset: () => {},
      setDof: () => {},
      render: () => {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.92;
        renderer.render(scene, camera);
      },
    }
  : createPostComposer({ renderer, scene, camera, width: W, height: H });

window.READY = (async () => {
  const [timelineRes, timingRes] = await Promise.all([
    fetch('./timeline.json'),
    fetch('./src/audio/timing.json'),
  ]);
  const timelineData = await timelineRes.json();
  const timingData = await timingRes.json();

  const director = await createFilmDirector({
    scene,
    camera,
    renderer,
    post,
    width: W,
    height: H,
    timelineData,
    timingData,
  });

  window.DUR = director.dur;
  window.FPS = director.fps;
  window.CUES = timelineData;

  window.seek = async (t) => {
    director.seek(t);
  };

  window.frame = async (t) => {
    director.seek(t);
    return renderer.domElement.toDataURL('image/jpeg', 0.98);
  };

  // Render frame 0 immediately so initial paint is ready
  director.seek(0);
  window.ready = true;
  return true;
})();
