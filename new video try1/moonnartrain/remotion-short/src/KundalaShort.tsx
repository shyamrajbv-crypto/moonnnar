import React, { useEffect, useMemo, useRef } from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildMunnarWorld } from './three/world';
import { getCameraState } from './three/camera';
import { Captions } from './components/Captions';

const SceneContent: React.FC<{ frame: number }> = ({ frame }) => {
  const { gl, scene, camera } = useThree();
  const worldRef = useRef<ReturnType<typeof buildMunnarWorld> | null>(null);

  // Build world once
  const world = useMemo(() => {
    const w = buildMunnarWorld();
    worldRef.current = w;
    return w;
  }, []);

  // Configure ACES tone mapping + RoomEnvironment at ~0.2
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.22;

    return () => {
      envTex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // Synchronously update camera and world for deterministic Remotion frame rendering
  const camState = getCameraState(frame);
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = camState.fov;
    camera.position.set(camState.pos[0], camState.pos[1], camState.pos[2]);
    camera.lookAt(camState.look[0], camState.look[1], camState.look[2]);
    camera.rotation.z += camState.roll;
    camera.updateProjectionMatrix();
  }
  world.update(frame, scene);

  return <primitive object={world.root} />;
};

export const KundalaShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const camState = getCameraState(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: '#1a242b' }}>
      <Audio src={staticFile('voiceover.mp3')} />
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ fov: 70, near: 0.1, far: 250, position: [6.2, 0.42, 1.3] }}
        shadows
      >
        <SceneContent frame={frame} />
      </ThreeCanvas>

      {/* Era transition / lightning flash */}
      {camState.flash > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: '#ffffff',
            opacity: camState.flash * 0.85,
            pointerEvents: 'none',
            zIndex: 15,
          }}
        />
      )}

      <Captions />
    </AbsoluteFill>
  );
};
