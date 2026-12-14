import { MutableRefObject, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { CameraViewMode, MovementMode, PairTrackingState } from '../types/scene';

interface CameraRigProps {
  cameraMode: CameraViewMode;
  movementMode: MovementMode;
  resetNonce: number;
  trackingRef: MutableRefObject<PairTrackingState>;
  isSoftwareGl: boolean;
}

interface PresetSpec {
  forward: number;
  right: number;
  up: number;
  lookUp: number;
  lookForward: number;
  fov: number;
}

const CAMERA_PRESETS: Record<CameraViewMode, PresetSpec> = {
  follow: {
    forward: -4.4,
    right: 1.55,
    up: 2.35,
    lookUp: 1.05,
    lookForward: 0.75,
    fov: 44,
  },
  front: {
    forward: 4.15,
    right: 1.05,
    up: 1.65,
    lookUp: 0.98,
    lookForward: -0.1,
    fov: 42,
  },
  side: {
    forward: 0.45,
    right: 4.5,
    up: 1.55,
    lookUp: 0.96,
    lookForward: 0.15,
    fov: 40,
  },
  closeup: {
    forward: 2.35,
    right: 1.35,
    up: 1.18,
    lookUp: 0.88,
    lookForward: 0.05,
    fov: 38,
  },
};

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _deltaMove = new THREE.Vector3();
const _prevAnchor = new THREE.Vector3();

/**
 * Smooth exponential-damping camera controller supporting Follow, Front, Side, and Close-Up presets.
 * In Trail mode, gracefully orbits to keep the ideal preset angle along curves.
 * In Free-Roam mode, smoothly carries the camera with the characters without fighting camera-relative steering,
 * while still gliding smoothly to any chosen camera preset or Reset Camera click.
 */
export function CameraRig({
  cameraMode,
  movementMode,
  resetNonce,
  trackingRef,
  isSoftwareGl,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const initializedRef = useRef(false);
  const userInteractingRef = useRef(false);
  const manualOrbitActiveRef = useRef(false);
  const transitionActiveRef = useRef(true);

  useEffect(() => {
    manualOrbitActiveRef.current = false;
    transitionActiveRef.current = true;
  }, [cameraMode, resetNonce]);

  // When switching back to guided trail mode, re-enable smooth cinematic follow
  useEffect(() => {
    if (movementMode === 'trail') {
      manualOrbitActiveRef.current = false;
      transitionActiveRef.current = true;
    }
  }, [movementMode]);

  const computePresetTargets = (
    track: PairTrackingState,
    spec: PresetSpec,
    outPos: THREE.Vector3,
    outTarget: THREE.Vector3,
  ) => {
    outTarget
      .copy(track.position)
      .addScaledVector(track.forward, spec.lookForward);
    outTarget.y += spec.lookUp;

    outPos
      .copy(track.position)
      .addScaledVector(track.forward, spec.forward)
      .addScaledVector(track.right, spec.right);
    outPos.y += spec.up;
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const track = trackingRef.current;
    const controls = controlsRef.current;
    if (!controls) return;

    const spec = CAMERA_PRESETS[cameraMode];

    if (!initializedRef.current) {
      computePresetTargets(track, spec, _desiredPos, _desiredTarget);
      camera.position.copy(_desiredPos);
      controls.target.copy(_desiredTarget);
      _prevAnchor.copy(track.position);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = spec.fov;
        camera.updateProjectionMatrix();
      }
      controls.update();
      initializedRef.current = true;
      return;
    }

    // Carry both camera and OrbitControls target along with the walking pair's displacement
    _deltaMove.subVectors(track.position, _prevAnchor);
    _prevAnchor.copy(track.position);

    camera.position.add(_deltaMove);
    controls.target.add(_deltaMove);

    // In Trail mode: continuously damp to preset unless manually orbiting.
    // In Free-Roam mode: damp cleanly during preset/reset transitions, then hold the user's viewing angle
    // so WASD / Arrow / Joystick movement stays rock-steady and intuitive!
    const shouldDampPreset =
      !userInteractingRef.current &&
      ((movementMode === 'trail' && !manualOrbitActiveRef.current) ||
        transitionActiveRef.current);

    if (shouldDampPreset) {
      computePresetTargets(track, spec, _desiredPos, _desiredTarget);
      const lambda = transitionActiveRef.current ? 4.4 : 2.6;
      const alpha = 1 - Math.exp(-lambda * dt);

      camera.position.lerp(_desiredPos, alpha);
      controls.target.lerp(_desiredTarget, alpha);

      if (camera instanceof THREE.PerspectiveCamera) {
        const nextFov = THREE.MathUtils.damp(camera.fov, spec.fov, 4.0, dt);
        if (Math.abs(nextFov - camera.fov) > 0.01) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
      }

      if (
        transitionActiveRef.current &&
        camera.position.distanceTo(_desiredPos) < 0.09
      ) {
        transitionActiveRef.current = false;
      }
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      enablePan={false}
      minDistance={1.8}
      maxDistance={18}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI * 0.475}
      rotateSpeed={0.75}
      zoomSpeed={0.9}
      onStart={() => {
        userInteractingRef.current = true;
        manualOrbitActiveRef.current = true;
        transitionActiveRef.current = false;
      }}
      onEnd={() => {
        userInteractingRef.current = false;
      }}
    />
  );
}
