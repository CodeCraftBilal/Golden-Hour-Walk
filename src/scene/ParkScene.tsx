import { MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CameraViewMode,
  MoveInputState,
  MovementMode,
  PairTrackingState,
} from '../types/scene';
import { samplePathFrame, walkSurfaceHeightAt } from './pathMath';
import { SkyAndClouds, SUN_DIRECTION } from './environment/SkyAndClouds';
import { ParkTerrain } from './environment/ParkTerrain';
import { WaterAndBridge } from './environment/WaterAndBridge';
import { ParkFoliage } from './environment/ParkFoliage';
import { AmbientWildlife } from './environment/AmbientWildlife';
import { WalkingPair } from './characters/WalkingPair';
import { CameraRig } from './CameraRig';

interface ParkSceneProps {
  isWalking: boolean;
  movementMode: MovementMode;
  walkSpeed: number;
  cameraMode: CameraViewMode;
  barkNonce: number;
  resetCameraNonce: number;
  isSoftwareGl: boolean;
  moveInputRef: MutableRefObject<MoveInputState>;
  onToggleWalk: () => void;
  onBarkClick: () => void;
}

/**
 * Generates procedural RoomEnvironment IBL reflections once via PMREMGenerator
 * so metallic accents (brass collar tag, sneaker aglets, eyes, wet nose) look realistic.
 */
function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;
    return () => {
      scene.environment = null;
      envTarget.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
}

/**
 * Paces software WebGL (SwiftShader / llvmpipe) frames using WebGL2 fenceSync + 80ms pause
 * so continuous animations render cleanly without starving the browser main thread.
 */
function SoftwareFramePacer({ enabled }: { enabled: boolean }) {
  const { gl, invalidate } = useThree();

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let timerId = 0;

    const scheduleNext = () => {
      if (!alive) return;
      const ctx = gl.getContext() as WebGL2RenderingContext;
      if (ctx && typeof ctx.fenceSync === 'function') {
        const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        ctx.flush();
        const poll = () => {
          if (!alive) {
            if (sync) ctx.deleteSync(sync);
            return;
          }
          const status = sync ? ctx.getSyncParameter(sync, ctx.SYNC_STATUS) : ctx.SIGNALED;
          if (status === ctx.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
          } else {
            if (sync) ctx.deleteSync(sync);
            timerId = window.setTimeout(() => {
              if (!alive) return;
              invalidate();
              scheduleNext();
            }, 80);
          }
        };
        timerId = window.setTimeout(poll, 8);
      } else {
        timerId = window.setTimeout(() => {
          if (!alive) return;
          invalidate();
          scheduleNext();
        }, 100);
      }
    };

    invalidate();
    scheduleNext();
    return () => {
      alive = false;
      window.clearTimeout(timerId);
    };
  }, [enabled, gl, invalidate]);

  return null;
}

/**
 * Complete Golden-Hour Park 3D Scene:
 * - Warm golden-hour directional sun with dynamic shadow frustum tracking the walking pair
 * - Cool sky / warm moss HemisphereLight + subtle warm rim backlight
 * - Horizon-matched atmospheric FogExp2
 * - Terrain, winding pathway, distant mountains, composite foliage, wildlife, and animated characters
 */
export function ParkScene({
  isWalking,
  movementMode,
  walkSpeed,
  cameraMode,
  barkNonce,
  resetCameraNonce,
  isSoftwareGl,
  moveInputRef,
  onToggleWalk,
  onBarkClick,
}: ParkSceneProps) {
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const sunTargetRef = useRef<THREE.Object3D>(new THREE.Object3D());

  // Initialize shared tracking state accurately at path u = 0.04
  const trackingRef = useRef<PairTrackingState>(
    (() => {
      const pos = new THREE.Vector3();
      const fwd = new THREE.Vector3();
      const right = new THREE.Vector3();
      samplePathFrame(0.04, pos, fwd, right);
      const y = walkSurfaceHeightAt(pos.x, pos.z);
      pos.y = y;
      return {
        position: pos.clone(),
        forward: fwd.clone(),
        right: right.clone(),
        manPosition: pos.clone(),
        dogPosition: pos.clone().addScaledVector(right, 0.85),
        handAnchor: pos.clone().add(new THREE.Vector3(0, 1.05, 0)),
        collarAnchor: pos.clone().addScaledVector(right, 0.85).add(new THREE.Vector3(0, 0.55, 0)),
        pathProgress: 0.04,
      };
    })(),
  );

  const sunOffset = useMemo(() => SUN_DIRECTION.clone().multiplyScalar(28), []);

  // Keep the tight directional shadow frustum centered around the strolling man & dog
  useFrame(() => {
    const sun = sunLightRef.current;
    if (!sun) return;
    const anchor = trackingRef.current.position;
    sun.position.set(anchor.x + sunOffset.x, anchor.y + sunOffset.y, anchor.z + sunOffset.z);
    sunTargetRef.current.position.copy(anchor);
    sunTargetRef.current.updateMatrixWorld();
  });

  return (
    <>
      <color attach="background" args={['#e8c69f']} />
      <fogExp2 attach="fog" args={['#e9c9a3', 0.0082]} />

      <StudioEnvironment />
      <SoftwareFramePacer enabled={isSoftwareGl} />

      {/* Warm Golden-Hour Directional Key Sun with tight dynamic shadow frustum */}
      <primitive object={sunTargetRef.current} />
      <directionalLight
        ref={sunLightRef}
        target={sunTargetRef.current}
        color="#ffdba8"
        intensity={2.65}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={4}
        shadow-camera-far={72}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />

      {/* Cool Cerulean Sky / Sunlit Meadow Hemisphere Fill */}
      <hemisphereLight args={['#a9ccf0', '#58693e', 0.82]} />

      {/* Subtle Warm Rim Light from opposing horizon for cinematic character separation */}
      <directionalLight position={[-24, 10, 22]} color="#ffc894" intensity={0.45} />

      {/* Sky, Clouds, Lake, Stream, Bridge & Park World */}
      <SkyAndClouds />
      <ParkTerrain />
      <WaterAndBridge />
      <ParkFoliage />
      <AmbientWildlife trackingRef={trackingRef} />

      {/* Animated Young Man, Spotted Puppy & Retractable Leash */}
      <WalkingPair
        isWalking={isWalking}
        movementMode={movementMode}
        walkSpeed={walkSpeed}
        barkNonce={barkNonce}
        moveInputRef={moveInputRef}
        onToggleWalk={onToggleWalk}
        onBarkClick={onBarkClick}
        trackingRef={trackingRef}
      />

      {/* Smooth Damped Multi-Mode Camera & OrbitControls */}
      <CameraRig
        cameraMode={cameraMode}
        movementMode={movementMode}
        resetNonce={resetCameraNonce}
        trackingRef={trackingRef}
        isSoftwareGl={isSoftwareGl}
      />
    </>
  );
}
