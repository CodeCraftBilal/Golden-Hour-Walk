import { MutableRefObject, useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PairTrackingState } from '../../types/scene';
import { PARK_PATH_LENGTH, samplePathFrame, walkSurfaceHeightAt } from '../pathMath';
import { HumanCharacter } from './HumanCharacter';
import { DogCharacter } from './DogCharacter';
import { Leash } from './Leash';

interface WalkingPairProps {
  isWalking: boolean;
  walkSpeed: number;
  barkNonce: number;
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

/**
 * Coordinates the synchronized stroll of the young man and his loyal Golden Retriever
 * along the closed winding park pathway, maintaining ground contact and sharing live
 * anchor coordinates with the camera system and sun shadow frustum.
 */
export function WalkingPair({
  isWalking,
  walkSpeed,
  barkNonce,
  onToggleWalk,
  onBarkClick,
  trackingRef,
}: WalkingPairProps) {
  const manGroupRef = useRef<THREE.Group>(null);
  const dogGroupRef = useRef<THREE.Group>(null);
  const speedSmoothedRef = useRef(isWalking ? walkSpeed : 0);

  const applyPairTransform = (progress: number, elapsed: number) => {
    const track = trackingRef.current;

    // Sample main path frame for the man (slightly left of path center)
    samplePathFrame(progress, _pathPos, _pathFwd, _pathRight);
    const manLateral = -0.34;
    const manX = _pathPos.x + _pathRight.x * manLateral;
    const manZ = _pathPos.z + _pathRight.z * manLateral;
    const manY = walkSurfaceHeightAt(manX, manZ);

    if (manGroupRef.current) {
      manGroupRef.current.position.set(manX, manY, manZ);
      manGroupRef.current.rotation.y = Math.atan2(_pathFwd.x, _pathFwd.z);
    }

    // Sample dog's position slightly ahead and on the man's right side with organic curiosity weave
    const dogLeadMeters = 0.22 + Math.sin(elapsed * 0.55) * 0.14;
    const dogU = (progress + dogLeadMeters / PARK_PATH_LENGTH) % 1;
    samplePathFrame(dogU, _dogPathPos, _dogPathFwd, _dogPathRight);

    const dogLateral = 0.54 + Math.sin(elapsed * 0.72 + 1.1) * 0.1;
    const dogX = _dogPathPos.x + _dogPathRight.x * dogLateral;
    const dogZ = _dogPathPos.z + _dogPathRight.z * dogLateral;
    const dogY = walkSurfaceHeightAt(dogX, dogZ);

    if (dogGroupRef.current) {
      dogGroupRef.current.position.set(dogX, dogY, dogZ);
      dogGroupRef.current.rotation.y =
        Math.atan2(_dogPathFwd.x, _dogPathFwd.z) + Math.cos(elapsed * 0.72 + 1.1) * 0.06;
    }

    // Publish shared tracking frame for CameraRig & Shadow-tracking Sun
    track.manPosition.set(manX, manY, manZ);
    track.dogPosition.set(dogX, dogY, dogZ);
    track.position.set(
      manX * 0.62 + dogX * 0.38,
      Math.min(manY, dogY),
      manZ * 0.62 + dogZ * 0.38,
    );
    track.forward.copy(_pathFwd);
    track.right.copy(_pathRight);
  };

  useLayoutEffect(() => {
    applyPairTransform(trackingRef.current.pathProgress, 0);
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const track = trackingRef.current;

    // Smooth acceleration/deceleration so pausing & resuming feels weighty and natural
    const targetSpeed = isWalking ? walkSpeed : 0;
    speedSmoothedRef.current = THREE.MathUtils.damp(
      speedSmoothedRef.current,
      targetSpeed,
      6.0,
      dt,
    );

    // Base comfortable walking velocity ~1.48 m/s at 1.0x slider
    const metersPerSec = 1.48 * speedSmoothedRef.current;
    track.pathProgress = (track.pathProgress + (metersPerSec * dt) / PARK_PATH_LENGTH) % 1;

    applyPairTransform(track.pathProgress, t);
  });

  return (
    <group>
      <group ref={manGroupRef}>
        <HumanCharacter
          isWalking={isWalking}
          walkSpeed={walkSpeed}
          onToggleWalk={onToggleWalk}
          handAnchorOut={trackingRef.current.handAnchor}
        />
      </group>

      <group ref={dogGroupRef}>
        <DogCharacter
          isWalking={isWalking}
          walkSpeed={walkSpeed}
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
