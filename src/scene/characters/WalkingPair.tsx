import { MutableRefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MoveInputState, MovementMode, PairTrackingState } from '../../types/scene';
import {
  findNearestPathProgress,
  isWalkableParkPoint,
  PARK_PATH_LENGTH,
  resolveParkMove,
  samplePathFrame,
  walkSurfaceHeightAt,
} from '../pathMath';
import { HumanCharacter } from './HumanCharacter';
import { DogCharacter } from './DogCharacter';
import { Leash } from './Leash';

interface WalkingPairProps {
  isWalking: boolean;
  movementMode: MovementMode;
  walkSpeed: number;
  barkNonce: number;
  moveInputRef: MutableRefObject<MoveInputState>;
  onToggleWalk: () => void;
  onBarkClick: () => void;
  trackingRef: MutableRefObject<PairTrackingState>;
}

const _pathPos = new THREE.Vector3();
const _pathFwd = new THREE.Vector3();
const _pathRight = new THREE.Vector3();
const _dogPathPos = new THREE.Vector3();
const _dogPathFwd = new THREE.Vector3();
const _dogPathRight = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _resolved = { x: 0, z: 0 };

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

/**
 * Coordinates the young man, spotted puppy, and retractable leash in both:
 * 1. Guided Trail Auto-Walk along the winding park loop & wooden bridge
 * 2. Whole-Park Free-Roam Exploration controlled by WASD / Arrow Keys, 4-button pad, or Mobile Joystick
 */
export function WalkingPair({
  isWalking,
  movementMode,
  walkSpeed,
  barkNonce,
  moveInputRef,
  onToggleWalk,
  onBarkClick,
  trackingRef,
}: WalkingPairProps) {
  const { camera } = useThree();
  const manGroupRef = useRef<THREE.Group>(null);
  const dogGroupRef = useRef<THREE.Group>(null);

  // Local animation state so characters crossfade smoothly between Walk and Idle in Free-Roam
  const [roamMoving, setRoamMoving] = useState(false);
  const roamMovingRef = useRef(false);

  // Live world-space kinematic state for seamless mode transitions without snapping
  const manPosRef = useRef(new THREE.Vector3());
  const manYawRef = useRef(0);
  const dogPosRef = useRef(new THREE.Vector3());
  const dogYawRef = useRef(0);
  const speedSmoothedRef = useRef(isWalking ? walkSpeed : 0);
  const prevModeRef = useRef<MovementMode>(movementMode);

  // When switching back from Free-Roam -> Trail Auto-Walk, snap pathProgress to the nearest point on the trail
  useEffect(() => {
    if (prevModeRef.current === 'roam' && movementMode === 'trail') {
      trackingRef.current.pathProgress = findNearestPathProgress(
        manPosRef.current.x,
        manPosRef.current.z,
      );
    }
    if (movementMode === 'trail' && roamMovingRef.current) {
      roamMovingRef.current = false;
      setRoamMoving(false);
    }
    prevModeRef.current = movementMode;
  }, [movementMode, trackingRef]);

  const placeOnTrailImmediate = (progress: number) => {
    const track = trackingRef.current;
    samplePathFrame(progress, _pathPos, _pathFwd, _pathRight);
    const manX = _pathPos.x + _pathRight.x * -0.34;
    const manZ = _pathPos.z + _pathRight.z * -0.34;
    const manY = walkSurfaceHeightAt(manX, manZ);
    const manYaw = Math.atan2(_pathFwd.x, _pathFwd.z);

    manPosRef.current.set(manX, manY, manZ);
    manYawRef.current = manYaw;

    const dogU = (progress + 0.22 / PARK_PATH_LENGTH) % 1;
    samplePathFrame(dogU, _dogPathPos, _dogPathFwd, _dogPathRight);
    const dogX = _dogPathPos.x + _dogPathRight.x * 0.54;
    const dogZ = _dogPathPos.z + _dogPathRight.z * 0.54;
    const dogY = walkSurfaceHeightAt(dogX, dogZ);
    const dogYaw = Math.atan2(_dogPathFwd.x, _dogPathFwd.z);

    dogPosRef.current.set(dogX, dogY, dogZ);
    dogYawRef.current = dogYaw;

    if (manGroupRef.current) {
      manGroupRef.current.position.copy(manPosRef.current);
      manGroupRef.current.rotation.y = manYaw;
    }
    if (dogGroupRef.current) {
      dogGroupRef.current.position.copy(dogPosRef.current);
      dogGroupRef.current.rotation.y = dogYaw;
    }

    track.manPosition.copy(manPosRef.current);
    track.dogPosition.copy(dogPosRef.current);
    track.position.set(
      manX * 0.62 + dogX * 0.38,
      Math.min(manY, dogY),
      manZ * 0.62 + dogZ * 0.38,
    );
    track.forward.copy(_pathFwd);
    track.right.copy(_pathRight);
  };

  useLayoutEffect(() => {
    placeOnTrailImmediate(trackingRef.current.pathProgress);
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const track = trackingRef.current;

    if (movementMode === 'trail') {
      // ---------------- GUIDED TRAIL AUTO-WALK MODE ----------------
      const targetSpeed = isWalking ? walkSpeed : 0;
      speedSmoothedRef.current = THREE.MathUtils.damp(
        speedSmoothedRef.current,
        targetSpeed,
        6.0,
        dt,
      );

      const metersPerSec = 1.48 * speedSmoothedRef.current;
      track.pathProgress = (track.pathProgress + (metersPerSec * dt) / PARK_PATH_LENGTH) % 1;

      samplePathFrame(track.pathProgress, _pathPos, _pathFwd, _pathRight);
      const targetManX = _pathPos.x + _pathRight.x * -0.34;
      const targetManZ = _pathPos.z + _pathRight.z * -0.34;
      const targetManY = walkSurfaceHeightAt(targetManX, targetManZ);
      const targetManYaw = Math.atan2(_pathFwd.x, _pathFwd.z);

      // Smoothly converge back onto the trail if returning from free-roam
      const blend = 1 - Math.exp(-5.0 * dt);
      manPosRef.current.x = THREE.MathUtils.lerp(manPosRef.current.x, targetManX, blend);
      manPosRef.current.z = THREE.MathUtils.lerp(manPosRef.current.z, targetManZ, blend);
      manPosRef.current.y = walkSurfaceHeightAt(manPosRef.current.x, manPosRef.current.z);
      manYawRef.current = dampAngle(manYawRef.current, targetManYaw, 8.0, dt);

      const dogLeadMeters = 0.22 + Math.sin(t * 0.55) * 0.14;
      const dogU = (track.pathProgress + dogLeadMeters / PARK_PATH_LENGTH) % 1;
      samplePathFrame(dogU, _dogPathPos, _dogPathFwd, _dogPathRight);

      const dogLateral = 0.54 + Math.sin(t * 0.72 + 1.1) * 0.1;
      const targetDogX = _dogPathPos.x + _dogPathRight.x * dogLateral;
      const targetDogZ = _dogPathPos.z + _dogPathRight.z * dogLateral;
      const targetDogYaw =
        Math.atan2(_dogPathFwd.x, _dogPathFwd.z) + Math.cos(t * 0.72 + 1.1) * 0.06;

      dogPosRef.current.x = THREE.MathUtils.lerp(dogPosRef.current.x, targetDogX, blend);
      dogPosRef.current.z = THREE.MathUtils.lerp(dogPosRef.current.z, targetDogZ, blend);
      dogPosRef.current.y = walkSurfaceHeightAt(dogPosRef.current.x, dogPosRef.current.z);
      dogYawRef.current = dampAngle(dogYawRef.current, targetDogYaw, 8.5, dt);

      // Suppress unused warning while guaranteeing terrain sync
      void targetManY;
    } else {
      // ---------------- WHOLE-PARK FREE-ROAM EXPLORATION MODE ----------------
      const input = moveInputRef.current;
      const rawMag = Math.hypot(input.x, input.y);
      const clampedMag = Math.min(1, rawMag);
      const isActivelyMoving = clampedMag > 0.04;

      if (isActivelyMoving !== roamMovingRef.current) {
        roamMovingRef.current = isActivelyMoving;
        setRoamMoving(isActivelyMoving);
      }

      if (isActivelyMoving) {
        // Compute camera-relative horizontal basis so Up/W always walks forward into the view
        camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        if (_camFwd.lengthSq() < 1e-5) {
          _camFwd.set(0, 0, -1);
        } else {
          _camFwd.normalize();
        }
        _camRight.crossVectors(_camFwd, _up).normalize();

        _moveDir
          .set(0, 0, 0)
          .addScaledVector(_camFwd, input.y)
          .addScaledVector(_camRight, input.x);
        if (_moveDir.lengthSq() > 1e-6) {
          _moveDir.normalize();
        }

        const speed = 2.45 * walkSpeed * clampedMag;
        const nextX = manPosRef.current.x + _moveDir.x * speed * dt;
        const nextZ = manPosRef.current.z + _moveDir.z * speed * dt;

        // Smooth shoreline, bridge-railing, dock, and park-perimeter collision sliding
        resolveParkMove(manPosRef.current.x, manPosRef.current.z, nextX, nextZ, _resolved);
        manPosRef.current.x = _resolved.x;
        manPosRef.current.z = _resolved.z;
        manPosRef.current.y = walkSurfaceHeightAt(_resolved.x, _resolved.z);

        const desiredYaw = Math.atan2(_moveDir.x, _moveDir.z);
        manYawRef.current = dampAngle(manYawRef.current, desiredYaw, 10.5, dt);
      }

      // Compute man's forward & right axes from his live facing yaw
      const sinY = Math.sin(manYawRef.current);
      const cosY = Math.cos(manYawRef.current);
      // Forward = (sinY, 0, cosY), Right = Forward x Up = (-cosY, 0, sinY)
      const fwdX = sinY;
      const fwdZ = cosY;
      const rightX = -cosY;
      const rightZ = sinY;

      // Loyal puppy target spot: walking cheerfully beside the man's right side + subtle curiosity weave
      const weave = isActivelyMoving ? Math.sin(t * 1.4) * 0.08 : 0;
      let idealDogX = manPosRef.current.x + rightX * (0.86 + weave) + fwdX * 0.24;
      let idealDogZ = manPosRef.current.z + rightZ * (0.86 + weave) + fwdZ * 0.24;

      // If the right side is over water (e.g. strolling close to the lake edge), tuck onto the dry left/rear side!
      if (!isWalkableParkPoint(idealDogX, idealDogZ)) {
        const altLeftX = manPosRef.current.x - rightX * 0.82 + fwdX * 0.15;
        const altLeftZ = manPosRef.current.z - rightZ * 0.82 + fwdZ * 0.15;
        if (isWalkableParkPoint(altLeftX, altLeftZ)) {
          idealDogX = altLeftX;
          idealDogZ = altLeftZ;
        } else {
          idealDogX = manPosRef.current.x - fwdX * 0.72;
          idealDogZ = manPosRef.current.z - fwdZ * 0.72;
        }
      }

      const dogStepAlpha = 1 - Math.exp(-5.4 * dt);
      const nextDogX = THREE.MathUtils.lerp(dogPosRef.current.x, idealDogX, dogStepAlpha);
      const nextDogZ = THREE.MathUtils.lerp(dogPosRef.current.z, idealDogZ, dogStepAlpha);
      resolveParkMove(dogPosRef.current.x, dogPosRef.current.z, nextDogX, nextDogZ, _resolved);

      const dxDog = _resolved.x - dogPosRef.current.x;
      const dzDog = _resolved.z - dogPosRef.current.z;
      dogPosRef.current.x = _resolved.x;
      dogPosRef.current.z = _resolved.z;
      dogPosRef.current.y = walkSurfaceHeightAt(_resolved.x, _resolved.z);

      if (Math.hypot(dxDog, dzDog) > 0.004) {
        const travelYaw = Math.atan2(dxDog, dzDog);
        dogYawRef.current = dampAngle(dogYawRef.current, travelYaw, 9.0, dt);
      } else {
        dogYawRef.current = dampAngle(dogYawRef.current, manYawRef.current, 5.5, dt);
      }
    }

    // Apply transforms to scene groups
    if (manGroupRef.current) {
      manGroupRef.current.position.copy(manPosRef.current);
      manGroupRef.current.rotation.y = manYawRef.current;
    }
    if (dogGroupRef.current) {
      dogGroupRef.current.position.copy(dogPosRef.current);
      dogGroupRef.current.rotation.y = dogYawRef.current;
    }

    // Publish live shared tracking frame for CameraRig & Shadow-tracking Sun
    track.manPosition.copy(manPosRef.current);
    track.dogPosition.copy(dogPosRef.current);
    track.position.set(
      manPosRef.current.x * 0.62 + dogPosRef.current.x * 0.38,
      Math.min(manPosRef.current.y, dogPosRef.current.y),
      manPosRef.current.z * 0.62 + dogPosRef.current.z * 0.38,
    );

    const fSin = Math.sin(manYawRef.current);
    const fCos = Math.cos(manYawRef.current);
    track.forward.set(fSin, 0, fCos).normalize();
    track.right.set(-fCos, 0, fSin).normalize();
  });

  const effectiveWalking = movementMode === 'trail' ? isWalking : roamMoving;
  const effectiveAnimSpeed = movementMode === 'trail' ? walkSpeed : Math.max(0.9, walkSpeed * 1.15);

  return (
    <group>
      <group ref={manGroupRef}>
        <HumanCharacter
          isWalking={effectiveWalking}
          walkSpeed={effectiveAnimSpeed}
          onToggleWalk={onToggleWalk}
          handAnchorOut={trackingRef.current.handAnchor}
        />
      </group>

      <group ref={dogGroupRef}>
        <DogCharacter
          isWalking={effectiveWalking}
          walkSpeed={effectiveAnimSpeed}
          barkNonce={barkNonce}
          onBarkClick={onBarkClick}
          collarAnchorOut={trackingRef.current.collarAnchor}
        />
      </group>

      <Leash
        startAnchor={trackingRef.current.handAnchor}
        endAnchor={trackingRef.current.collarAnchor}
      />
    </group>
  );
}
