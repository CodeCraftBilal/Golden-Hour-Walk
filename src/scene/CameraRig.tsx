import { MutableRefObject, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { CameraViewMode, PairTrackingState } from '../types/scene';

interface CameraRigProps {
  cameraMode: CameraViewMode;
  resetNonce: number;
  trackingRef: MutableRefObject<PairTrackingState>;
  isSoftwareGl: boolean;
}

interface PresetSpec {
  // Local offset expressed in the walking pair's coordinate frame:
  // forward (+), right (+), up (+)
  forward: number;
  right: number;
  up: number;
  lookUp: number;
  lookForward: number;
  fov: number;
}

const CAMERA_PRESETS: Record<CameraViewMode, PresetSpec> = {
  // Default Third-Person Follow: frames both man & dog strolling into the golden-hour park
  follow: {
    forward: -4.2,
    right: 1.55,
    up: 2.25,
    lookUp: 1.05,
    lookForward: 0.75,
    fov: 44,
  },
  // Front View: glides smoothly ahead of the pair looking back at their faces & dog
  front: {
    forward: 4.15,
    right: 1.05,
    up: 1.65,
    lookUp: 0.98,
    lookForward: -0.1,
    fov: 42,
  },
  // Cinematic Side Tracking: lateral dolly framing synchronized stride + mountain backdrop
  side: {
    forward: 0.45,
    right: 4.5,
    up: 1.55,
    lookUp: 0.96,
    lookForward: 0.15,
    fov: 40,
  },
  // Intimate Close-Up: warm portrait of both the young man and his Golden Retriever
  closeup: {
    forward: 2.35,
    right: 1.35,
    up: 1.18,
    lookUp: 0.88,
    lookForward: 0.05,
    fov: 38,
  },
};

// Scratch vectors for zero-GC camera damping
const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _deltaMove = new THREE.Vector3();
const _prevAnchor = new THREE.Vector3();

/**
 * Smooth exponential-damping camera controller with Follow, Front, Side, and Close-Up presets.
 * Supports full OrbitControls mouse drag and scroll zoom relative to the moving characters
 * so manual exploration never fights the follow camera, plus smooth Reset Camera return.
 */
export function CameraRig({
  cameraMode,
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

  // Trigger smooth camera transition whenever mode changes or Reset Camera is clicked
  useEffect(() => {
    manualOrbitActiveRef.current = false;
    transitionActiveRef.current = true;
  }, [cameraMode, resetNonce]);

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

    // Snap immediately on very first frame so initial load starts in ideal framing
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

    // If user hasn't manually orbited away, smoothly damp toward the active preset framing
    if (!userInteractingRef.current && !manualOrbitActiveRef.current) {
      computePresetTargets(track, spec, _desiredPos, _desiredTarget);
      const lambda = transitionActiveRef.current ? 4.2 : 2.6;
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
        camera.position.distanceTo(_desiredPos) < 0.08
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
      maxDistance={15}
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
