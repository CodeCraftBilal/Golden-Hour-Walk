import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { createDogAnimationClips } from './dogClips';
import { getProceduralTextures } from '../textures';

interface DogCharacterProps {
  isWalking: boolean;
  walkSpeed: number;
  barkNonce: number;
  onBarkClick: () => void;
  collarAnchorOut: THREE.Vector3;
}

/**
 * Adorable stylized white puppy with distinctive royal-blue spots inspired by the reference artwork:
 * - Plump smooth white body with cobalt-blue flank, hip, and eye-patch spots
 * - Perky upright triangular ears (one royal blue, one crisp white)
 * - Cobalt-blue collar with cute white/silver bone tag & leash ring
 * - Curved upright white tail wagging continuously + occasional glances at owner + click-to-bark
 */
export function DogCharacter({
  isWalking,
  walkSpeed,
  barkNonce,
  onBarkClick,
  collarAnchorOut,
}: DogCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const headGlanceRef = useRef<THREE.Group>(null);
  const collarSocketRef = useRef<THREE.Object3D>(null);
  const barkRingRef = useRef<THREE.Mesh>(null);
  const barkTimerRef = useRef(0);
  const lastBarkNonceRef = useRef(barkNonce);
  const isWalkingRef = useRef(isWalking);
  isWalkingRef.current = isWalking;
  const glanceClockRef = useRef({ nextAt: 3.0, activeUntil: 0 });
  const [hovered, setHovered] = useState(false);

  const textures = useMemo(() => getProceduralTextures(), []);
  const clips = useMemo(() => createDogAnimationClips(), []);
  const { actions } = useAnimations(clips, rootRef);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useEffect(() => {
    const walkAction = actions['Walk'];
    const idleAction = actions['Idle'];
    if (!walkAction || !idleAction) return;

    if (isWalking) {
      idleAction.fadeOut(0.28);
      walkAction.reset().fadeIn(0.28).play();
    } else {
      walkAction.fadeOut(0.28);
      idleAction.reset().fadeIn(0.28).play();
    }
  }, [actions, isWalking]);

  useEffect(() => {
    if (barkNonce === lastBarkNonceRef.current) return;
    lastBarkNonceRef.current = barkNonce;
    barkTimerRef.current = 0.98;

    const barkAction = actions['Bark'];
    const baseAction = actions[isWalkingRef.current ? 'Walk' : 'Idle'];
    if (!barkAction) return;

    barkAction.reset();
    barkAction.setLoop(THREE.LoopOnce, 1);
    barkAction.clampWhenFinished = false;
    barkAction.fadeIn(0.1).play();
    if (baseAction) {
      baseAction.fadeOut(0.12);
    }

    const timeout = window.setTimeout(() => {
      barkAction.fadeOut(0.22);
      const resume = actions[isWalkingRef.current ? 'Walk' : 'Idle'];
      if (resume) {
        resume.reset().fadeIn(0.22).play();
      }
    }, 850);

    return () => window.clearTimeout(timeout);
  }, [barkNonce, actions]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    const walkAction = actions['Walk'];
    if (walkAction) {
      walkAction.timeScale = 0.85 * walkSpeed + 0.2;
    }

    // Occasional affectionate upward glance toward the man (+X, +Y in dog frame)
    if (headGlanceRef.current) {
      const gc = glanceClockRef.current;
      if (t > gc.nextAt) {
        gc.activeUntil = t + 2.1;
        gc.nextAt = t + 5.0 + (Math.sin(t * 7.3) * 0.5 + 0.5) * 3.6;
      }
      const lookingAtOwner = t < gc.activeUntil || barkTimerRef.current > 0;
      const targetYaw = lookingAtOwner ? 0.52 : Math.sin(t * 0.75) * 0.12;
      const targetPitch = lookingAtOwner ? -0.34 : 0.0;
      const targetRoll = lookingAtOwner ? 0.16 : 0;

      headGlanceRef.current.rotation.y = THREE.MathUtils.damp(
        headGlanceRef.current.rotation.y,
        targetYaw,
        5.5,
        dt,
      );
      headGlanceRef.current.rotation.x = THREE.MathUtils.damp(
        headGlanceRef.current.rotation.x,
        targetPitch,
        5.5,
        dt,
      );
      headGlanceRef.current.rotation.z = THREE.MathUtils.damp(
        headGlanceRef.current.rotation.z,
        targetRoll,
        5.5,
        dt,
      );
    }

    if (barkRingRef.current) {
      if (barkTimerRef.current > 0) {
        barkTimerRef.current = Math.max(0, barkTimerRef.current - dt);
        const progress = 1 - barkTimerRef.current / 0.98;
        const pulse = (progress * 2) % 1;
        barkRingRef.current.visible = true;
        barkRingRef.current.scale.setScalar(0.38 + pulse * 1.4);
        const mat = barkRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - pulse) * 0.55;
      } else {
        barkRingRef.current.visible = false;
      }
    }

    if (collarSocketRef.current) {
      collarSocketRef.current.getWorldPosition(collarAnchorOut);
    }
  });

  const mats = useMemo(() => {
    return {
      whiteCoat: new THREE.MeshPhysicalMaterial({
        color: '#f6f8fd',
        roughness: 0.44,
        metalness: 0.0,
        clearcoat: 0.14,
        clearcoatRoughness: 0.55,
      }),
      blueSpot: new THREE.MeshPhysicalMaterial({
        color: '#315de8',
        roughness: 0.42,
        metalness: 0.02,
        clearcoat: 0.18,
        clearcoatRoughness: 0.48,
      }),
      earInner: new THREE.MeshStandardMaterial({
        color: '#c9d7f5',
        roughness: 0.65,
        metalness: 0.0,
      }),
      collarBlue: new THREE.MeshStandardMaterial({
        color: '#2849c9',
        roughness: 0.42,
        metalness: 0.08,
      }),
      tagSilver: new THREE.MeshStandardMaterial({
        color: '#edf2fa',
        roughness: 0.22,
        metalness: 0.72,
      }),
      noseBlack: new THREE.MeshStandardMaterial({
        color: '#17171c',
        roughness: 0.14,
        metalness: 0.14,
      }),
      eyeBlack: new THREE.MeshStandardMaterial({
        color: '#14151c',
        roughness: 0.1,
        metalness: 0.18,
      }),
      tonguePink: new THREE.MeshStandardMaterial({
        color: '#f08294',
        roughness: 0.35,
        metalness: 0.0,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onBarkClick();
  };

  return (
    <group
      ref={rootRef}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Grounded Soft Contact Shadow */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[0.7, 0.88]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.44}
          depthWrite={false}
        />
      </mesh>

      {/* CHUBBY COMPACT PUPPY BODY ROOT */}
      <group name="dogBody" position={[0, 0.34, 0]}>
        {/* Plump Smooth White Barrel Torso */}
        <mesh
          material={mats.whiteCoat}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.02, 0.96, 1.0]}
          castShadow
          receiveShadow
        >
          <capsuleGeometry args={[0.145, 0.24, 12, 20]} />
        </mesh>
        {/* Soft Rounded Chest */}
        <mesh material={mats.whiteCoat} position={[0, -0.01, 0.14]} scale={[0.96, 1.0, 0.9]} castShadow>
          <sphereGeometry args={[0.142, 16, 14]} />
        </mesh>

        {/* Signature Royal-Blue Body Spots (sculpted cleanly flush onto torso contour) */}
        {/* Large Left-Flank Saddle Spot (+X) */}
        <mesh
          material={mats.blueSpot}
          position={[0.088, 0.045, 0.015]}
          rotation={[0.08, 0.18, -0.58]}
          scale={[0.52, 0.85, 0.92]}
        >
          <sphereGeometry args={[0.118, 16, 14]} />
        </mesh>
        {/* Smaller Left-Rump Spot (+X, -Z) */}
        <mesh
          material={mats.blueSpot}
          position={[0.086, 0.018, -0.145]}
          rotation={[0, -0.35, -0.22]}
          scale={[0.45, 0.72, 0.65]}
        >
          <sphereGeometry args={[0.072, 14, 12]} />
        </mesh>
        {/* Balancing Right-Back Spot (-X) so silhouette reads playfully from all angles */}
        <mesh
          material={mats.blueSpot}
          position={[-0.082, 0.055, -0.055]}
          rotation={[0, -0.2, 0.55]}
          scale={[0.48, 0.75, 0.78]}
        >
          <sphereGeometry args={[0.088, 14, 12]} />
        </mesh>

        {/* Cobalt-Blue Collar + Cute Silver/White Bone ID Tag */}
        <group position={[0, 0.068, 0.175]} rotation={[0.46, 0, 0]}>
          <mesh material={mats.collarBlue} castShadow>
            <torusGeometry args={[0.112, 0.022, 10, 22]} />
          </mesh>
          {/* Top Leash Attachment Ring */}
          <mesh material={mats.tagSilver} position={[0, 0.118, -0.01]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.02, 0.0055, 6, 12]} />
          </mesh>
          {/* Cute Bone-Shaped Collar Charm hanging on Chest */}
          <group position={[0, -0.132, 0.035]} rotation={[-0.35, 0, 0]}>
            <mesh material={mats.tagSilver} castShadow>
              <boxGeometry args={[0.052, 0.024, 0.014]} />
            </mesh>
            <mesh material={mats.tagSilver} position={[-0.026, 0.011, 0]}>
              <sphereGeometry args={[0.013, 8, 8]} />
            </mesh>
            <mesh material={mats.tagSilver} position={[-0.026, -0.011, 0]}>
              <sphereGeometry args={[0.013, 8, 8]} />
            </mesh>
            <mesh material={mats.tagSilver} position={[0.026, 0.011, 0]}>
              <sphereGeometry args={[0.013, 8, 8]} />
            </mesh>
            <mesh material={mats.tagSilver} position={[0.026, -0.011, 0]}>
              <sphereGeometry args={[0.013, 8, 8]} />
            </mesh>
          </group>
          <object3D ref={collarSocketRef} position={[0, 0.13, -0.01]} />
        </group>

        {/* NECK & STYLIZED SPOTTED PUPPY HEAD */}
        <group name="dogNeck" position={[0, 0.095, 0.185]}>
          <group ref={headGlanceRef} position={[0, 0.105, 0.06]}>
            {/* Smooth Rounded Toy-Like White Head */}
            <mesh material={mats.whiteCoat} scale={[1.0, 0.95, 1.06]} castShadow>
              <sphereGeometry args={[0.132, 20, 18]} />
            </mesh>
            {/* Chubby Short Tapered Snout */}
            <mesh
              material={mats.whiteCoat}
              position={[0, -0.024, 0.102]}
              scale={[0.88, 0.72, 1.0]}
              castShadow
            >
              <sphereGeometry args={[0.072, 16, 14]} />
            </mesh>

            {/* Iconic Royal-Blue Eye Patch on Left Cheek/Eye (+X) */}
            <mesh
              material={mats.blueSpot}
              position={[0.056, 0.002, 0.072]}
              rotation={[0.05, 0.45, -0.1]}
              scale={[0.82, 0.92, 0.58]}
            >
              <sphereGeometry args={[0.068, 16, 14]} />
            </mesh>

            {/* Glossy Round Black Button Nose */}
            <mesh material={mats.noseBlack} position={[0, -0.008, 0.172]} scale={[1.18, 0.92, 0.85]}>
              <sphereGeometry args={[0.027, 12, 10]} />
            </mesh>

            {/* Expressive Glossy Bead Eyes + Specular Catchlights */}
            <mesh material={mats.eyeBlack} position={[0.064, 0.018, 0.11]}>
              <sphereGeometry args={[0.019, 12, 12]} />
            </mesh>
            <mesh position={[0.069, 0.024, 0.125]}>
              <sphereGeometry args={[0.0055, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>

            <mesh material={mats.eyeBlack} position={[-0.064, 0.018, 0.11]}>
              <sphereGeometry args={[0.019, 12, 12]} />
            </mesh>
            <mesh position={[-0.059, 0.024, 0.125]}>
              <sphereGeometry args={[0.0055, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>

            {/* Hinged Lower Jaw + Pink Tongue (opens on Bark) */}
            <group name="dogJaw" position={[0, -0.058, 0.055]}>
              <mesh material={mats.whiteCoat} position={[0, -0.006, 0.045]} scale={[0.78, 0.45, 0.95]}>
                <sphereGeometry args={[0.052, 12, 10]} />
              </mesh>
              <mesh material={mats.tonguePink} position={[0, 0.002, 0.072]} rotation={[0.32, 0, 0]}>
                <capsuleGeometry args={[0.016, 0.036, 6, 8]} />
              </mesh>
            </group>

            {/* PERKY UPRIGHT POINTED EARS: Left Ear (+X) WHITE, Right Ear (-X) ROYAL BLUE */}
            <group name="dogLEar" position={[0.088, 0.095, -0.01]}>
              <mesh
                material={mats.whiteCoat}
                position={[0.008, 0.055, 0]}
                rotation={[0.08, 0, -0.18]}
                scale={[0.85, 1.18, 0.58]}
                castShadow
              >
                <coneGeometry args={[0.056, 0.12, 14]} />
              </mesh>
              <mesh
                material={mats.earInner}
                position={[0.008, 0.052, 0.018]}
                rotation={[0.08, 0, -0.18]}
                scale={[0.55, 0.85, 0.35]}
              >
                <coneGeometry args={[0.042, 0.09, 10]} />
              </mesh>
            </group>

            <group name="dogREar" position={[-0.088, 0.095, -0.01]}>
              <mesh
                material={mats.blueSpot}
                position={[-0.008, 0.055, 0]}
                rotation={[0.08, 0, 0.18]}
                scale={[0.85, 1.18, 0.58]}
                castShadow
              >
                <coneGeometry args={[0.056, 0.12, 14]} />
              </mesh>
            </group>

            {/* Acoustic Bark Ring */}
            <mesh ref={barkRingRef} position={[0, -0.005, 0.24]} visible={false}>
              <ringGeometry args={[0.05, 0.07, 24]} />
              <meshBasicMaterial
                color="#dceaff"
                transparent
                opacity={0.5}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>

        {/* CURVED UPRIGHT WHITE TAPERED TAIL */}
        <group name="dogTailBase" position={[0, 0.085, -0.215]}>
          <mesh material={mats.whiteCoat} position={[0, 0.048, -0.032]} rotation={[-0.45, 0, 0]} castShadow>
            <capsuleGeometry args={[0.034, 0.068, 8, 10]} />
          </mesh>
          <group name="dogTailMid" position={[0, 0.095, -0.055]}>
            <mesh material={mats.whiteCoat} position={[0, 0.045, -0.015]} rotation={[-0.22, 0, 0]} castShadow>
              <capsuleGeometry args={[0.026, 0.06, 8, 10]} />
            </mesh>
            <group name="dogTailTip" position={[0, 0.085, -0.022]}>
              <mesh material={mats.whiteCoat} position={[0, 0.036, 0.005]} rotation={[0.18, 0, 0]} castShadow>
                <coneGeometry args={[0.024, 0.08, 10]} />
              </mesh>
            </group>
          </group>
        </group>

        {/* FOUR CHUNKY WHITE PUPPY LEGS */}
        {/* Front Left (+X, +Z) */}
        <group name="dogFLHip" position={[0.088, -0.055, 0.135]}>
          <mesh material={mats.whiteCoat} position={[0, -0.075, 0]} castShadow>
            <capsuleGeometry args={[0.048, 0.085, 8, 12]} />
          </mesh>
          <group name="dogFLKnee" position={[0, -0.145, 0]}>
            <mesh material={mats.whiteCoat} position={[0, -0.055, 0]} castShadow>
              <capsuleGeometry args={[0.042, 0.065, 8, 12]} />
            </mesh>
            <mesh material={mats.whiteCoat} position={[0, -0.112, 0.02]} scale={[1.05, 0.72, 1.25]} castShadow>
              <sphereGeometry args={[0.044, 10, 10]} />
            </mesh>
          </group>
        </group>

        {/* Front Right (-X, +Z) */}
        <group name="dogFRHip" position={[-0.088, -0.055, 0.135]}>
          <mesh material={mats.whiteCoat} position={[0, -0.075, 0]} castShadow>
            <capsuleGeometry args={[0.048, 0.085, 8, 12]} />
          </mesh>
          <group name="dogFRKnee" position={[0, -0.145, 0]}>
            <mesh material={mats.whiteCoat} position={[0, -0.055, 0]} castShadow>
              <capsuleGeometry args={[0.042, 0.065, 8, 12]} />
            </mesh>
            <mesh material={mats.whiteCoat} position={[0, -0.112, 0.02]} scale={[1.05, 0.72, 1.25]} castShadow>
              <sphereGeometry args={[0.044, 10, 10]} />
            </mesh>
          </group>
        </group>

        {/* Back Left (+X, -Z) */}
        <group name="dogBLHip" position={[0.09, -0.045, -0.145]}>
          <mesh material={mats.whiteCoat} position={[0, -0.075, -0.01]} rotation={[0.14, 0, 0]} castShadow>
            <capsuleGeometry args={[0.052, 0.085, 8, 12]} />
          </mesh>
          <group name="dogBLKnee" position={[0, -0.145, -0.015]}>
            <mesh material={mats.whiteCoat} position={[0, -0.058, 0.008]} rotation={[-0.08, 0, 0]} castShadow>
              <capsuleGeometry args={[0.042, 0.065, 8, 12]} />
            </mesh>
            <mesh material={mats.whiteCoat} position={[0, -0.115, 0.024]} scale={[1.05, 0.72, 1.25]} castShadow>
              <sphereGeometry args={[0.044, 10, 10]} />
            </mesh>
          </group>
        </group>

        {/* Back Right (-X, -Z) */}
        <group name="dogBRHip" position={[-0.09, -0.045, -0.145]}>
          <mesh material={mats.whiteCoat} position={[0, -0.075, -0.01]} rotation={[0.14, 0, 0]} castShadow>
            <capsuleGeometry args={[0.052, 0.085, 8, 12]} />
          </mesh>
          <group name="dogBRKnee" position={[0, -0.145, -0.015]}>
            <mesh material={mats.whiteCoat} position={[0, -0.058, 0.008]} rotation={[-0.08, 0, 0]} castShadow>
              <capsuleGeometry args={[0.042, 0.065, 8, 12]} />
            </mesh>
            <mesh material={mats.whiteCoat} position={[0, -0.115, 0.024]} scale={[1.05, 0.72, 1.25]} castShadow>
              <sphereGeometry args={[0.044, 10, 10]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
