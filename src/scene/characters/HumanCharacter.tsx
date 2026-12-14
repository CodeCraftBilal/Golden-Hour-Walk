import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { createHumanAnimationClips } from './humanClips';
import { getProceduralTextures } from '../textures';

interface HumanCharacterProps {
  isWalking: boolean;
  walkSpeed: number;
  onToggleWalk: () => void;
  handAnchorOut: THREE.Vector3;
}

/**
 * Stylized 3D young man inspired by the reference artwork:
 * - Orange baseball cap over teal-turquoise hair & silver ear hoop
 * - Warm golden-yellow oversized hoodie with cream drawstrings & white chest emblem
 * - Bright sky-blue diamond-quilted crossbody sling bag with yellow smiley charm
 * - Cream waffle-woven casual shorts, lime-yellow striped crew socks, and emerald/white sneakers
 * - Grips a sky-blue retractable leash handle in his right hand
 * Driven by Drei's useAnimations (THREE.AnimationMixer). Click to pause/resume walking.
 */
export function HumanCharacter({
  isWalking,
  walkSpeed,
  onToggleWalk,
  handAnchorOut,
}: HumanCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const handSocketRef = useRef<THREE.Object3D>(null);
  const [hovered, setHovered] = useState(false);

  const textures = useMemo(() => getProceduralTextures(), []);
  const clips = useMemo(() => createHumanAnimationClips(), []);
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
      idleAction.fadeOut(0.32);
      walkAction.reset().fadeIn(0.32).play();
    } else {
      walkAction.fadeOut(0.35);
      idleAction.reset().fadeIn(0.35).play();
    }
  }, [actions, isWalking]);

  useFrame(() => {
    const walkAction = actions['Walk'];
    if (walkAction) {
      walkAction.timeScale = 0.85 * walkSpeed + 0.15;
    }
    if (handSocketRef.current) {
      handSocketRef.current.getWorldPosition(handAnchorOut);
    }
  });

  const mats = useMemo(() => {
    return {
      skin: new THREE.MeshStandardMaterial({
        color: '#f4c7b0',
        roughness: 0.56,
        metalness: 0.0,
      }),
      hairTeal: new THREE.MeshStandardMaterial({
        color: '#2e8f96',
        roughness: 0.68,
        metalness: 0.04,
      }),
      capOrange: new THREE.MeshStandardMaterial({
        color: '#f28538',
        roughness: 0.62,
        metalness: 0.02,
      }),
      capPatch: new THREE.MeshStandardMaterial({
        color: '#fff8ec',
        roughness: 0.5,
        metalness: 0.0,
      }),
      hoodie: new THREE.MeshStandardMaterial({
        map: textures.hoodieAlbedo,
        bumpMap: textures.hoodieBump,
        bumpScale: 0.02,
        roughness: 0.84,
        metalness: 0.0,
      }),
      hoodieRib: new THREE.MeshStandardMaterial({
        color: '#eb9f30',
        roughness: 0.88,
        metalness: 0.0,
      }),
      drawstring: new THREE.MeshStandardMaterial({
        color: '#fff7e5',
        roughness: 0.72,
        metalness: 0.0,
      }),
      bagBlue: new THREE.MeshPhysicalMaterial({
        color: '#22a2f7',
        bumpMap: textures.bagQuiltBump,
        bumpScale: 0.045,
        roughness: 0.28,
        metalness: 0.05,
        clearcoat: 0.42,
        clearcoatRoughness: 0.25,
      }),
      bagStrap: new THREE.MeshStandardMaterial({
        color: '#3eb1fc',
        roughness: 0.55,
        metalness: 0.04,
      }),
      smileyYellow: new THREE.MeshStandardMaterial({
        color: '#f8d548',
        roughness: 0.35,
        metalness: 0.05,
      }),
      silver: new THREE.MeshStandardMaterial({
        color: '#dde4ec',
        roughness: 0.2,
        metalness: 0.9,
      }),
      shorts: new THREE.MeshStandardMaterial({
        map: textures.shortsAlbedo,
        bumpMap: textures.shortsBump,
        bumpScale: 0.022,
        roughness: 0.86,
        metalness: 0.0,
      }),
      sockLime: new THREE.MeshStandardMaterial({
        color: '#d4e356',
        roughness: 0.82,
        metalness: 0.0,
      }),
      whiteCrisp: new THREE.MeshStandardMaterial({
        color: '#f9f9f7',
        roughness: 0.52,
        metalness: 0.02,
      }),
      sneakerGreen: new THREE.MeshStandardMaterial({
        color: '#1d9674',
        roughness: 0.62,
        metalness: 0.03,
      }),
      leashHandle: new THREE.MeshPhysicalMaterial({
        color: '#76a9f5',
        roughness: 0.28,
        metalness: 0.05,
        clearcoat: 0.35,
      }),
      darkInk: new THREE.MeshStandardMaterial({
        color: '#1b1d24',
        roughness: 0.22,
        metalness: 0.08,
      }),
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onToggleWalk();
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
        <planeGeometry args={[0.92, 0.92]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </mesh>

      {/* PELVIS ROOT */}
      <group name="humanPelvis" position={[0, 0.92, 0]}>
        {/* Cream Waffle Shorts Waist / Hip Block */}
        <mesh material={mats.shorts} position={[0, -0.025, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.165, 0.06, 8, 16]} />
        </mesh>

        {/* TORSO & GOLDEN-YELLOW HOODIE */}
        <group name="humanTorso" position={[0, 0.05, 0]}>
          {/* Cozy Rounded Hoodie Torso */}
          <mesh material={mats.hoodie} position={[0, 0.255, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[0.185, 0.26, 12, 20]} />
          </mesh>
          {/* Soft Broad Shoulder Yoke */}
          <mesh
            material={mats.hoodie}
            position={[0, 0.425, 0]}
            scale={[1.26, 0.64, 0.8]}
            castShadow
            receiveShadow
          >
            <sphereGeometry args={[0.19, 16, 12]} />
          </mesh>
          {/* Ribbed Bottom Hem */}
          <mesh material={mats.hoodieRib} position={[0, 0.02, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.175, 0.178, 0.075, 16]} />
          </mesh>

          {/* Soft Sculpted Hood & Collar */}
          <mesh
            material={mats.hoodie}
            position={[0, 0.48, -0.105]}
            rotation={[0.42, 0, 0]}
            scale={[1.08, 0.82, 0.94]}
            castShadow
          >
            <sphereGeometry args={[0.132, 14, 10]} />
          </mesh>
          <mesh
            material={mats.hoodieRib}
            position={[0, 0.495, 0.01]}
            rotation={[Math.PI / 2 + 0.14, 0, 0]}
            castShadow
          >
            <torusGeometry args={[0.098, 0.036, 10, 18]} />
          </mesh>

          {/* Cream Hoodie Drawstrings */}
          <mesh material={mats.drawstring} position={[0.036, 0.38, 0.168]} rotation={[0.1, 0, 0.05]}>
            <cylinderGeometry args={[0.0085, 0.0085, 0.18, 8]} />
          </mesh>
          <mesh material={mats.drawstring} position={[-0.036, 0.385, 0.168]} rotation={[0.1, 0, -0.05]}>
            <cylinderGeometry args={[0.0085, 0.0085, 0.17, 8]} />
          </mesh>

          {/* Stylized White 'W' Chest Emblem (Left Chest +X) */}
          <group position={[0.085, 0.305, 0.184]} rotation={[0, 0.25, 0]}>
            <mesh material={mats.whiteCrisp} position={[-0.012, 0, 0]} rotation={[0, 0, 0.28]}>
              <capsuleGeometry args={[0.006, 0.022, 4, 6]} />
            </mesh>
            <mesh material={mats.whiteCrisp} position={[0, -0.003, 0]} rotation={[0, 0, -0.28]}>
              <capsuleGeometry args={[0.006, 0.02, 4, 6]} />
            </mesh>
            <mesh material={mats.whiteCrisp} position={[0.012, 0, 0]} rotation={[0, 0, 0.28]}>
              <capsuleGeometry args={[0.006, 0.022, 4, 6]} />
            </mesh>
          </group>

          {/* SKY-BLUE QUILTED CROSSBODY BAG & STRAP + YELLOW SMILEY CHARM */}
          <group>
            {/* Front Diagonal Strap from Right Shoulder (-X) down across chest */}
            <mesh
              material={mats.bagStrap}
              position={[-0.085, 0.34, 0.172]}
              rotation={[0.14, -0.22, 0.28]}
              castShadow
            >
              <boxGeometry args={[0.034, 0.34, 0.016]} />
            </mesh>
            {/* Over-the-Shoulder Top Strap Bridge */}
            <mesh
              material={mats.bagStrap}
              position={[-0.128, 0.495, 0.0]}
              rotation={[0, 0, 0.15]}
            >
              <boxGeometry args={[0.036, 0.02, 0.24]} />
            </mesh>
            {/* Back Diagonal Strap */}
            <mesh
              material={mats.bagStrap}
              position={[0.01, 0.29, -0.175]}
              rotation={[-0.1, 0, -0.52]}
            >
              <boxGeometry args={[0.034, 0.44, 0.016]} />
            </mesh>
            {/* Lower Side Strap Wrapping Around Left Waist (+X) */}
            <mesh
              material={mats.bagStrap}
              position={[0.145, 0.125, 0.03]}
              rotation={[0, 0.35, 0.18]}
            >
              <boxGeometry args={[0.024, 0.034, 0.28]} />
            </mesh>

            {/* Cute Yellow Smiley Pin on the Chest Strap */}
            <group position={[-0.092, 0.32, 0.188]} rotation={[0.1, -0.22, 0]}>
              <mesh material={mats.darkInk} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.027, 0.027, 0.008, 14]} />
              </mesh>
              <mesh material={mats.smileyYellow} position={[0, 0, 0.002]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.023, 0.023, 0.008, 14]} />
              </mesh>
              <mesh material={mats.darkInk} position={[-0.007, 0.005, 0.007]}>
                <sphereGeometry args={[0.0032, 6, 6]} />
              </mesh>
              <mesh material={mats.darkInk} position={[0.007, 0.005, 0.007]}>
                <sphereGeometry args={[0.0032, 6, 6]} />
              </mesh>
              <mesh material={mats.darkInk} position={[0, -0.005, 0.007]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.008, 0.0018, 6, 10, Math.PI]} />
              </mesh>
            </group>

            {/* Puffy Quilted Sky-Blue Crossbody Pouch */}
            <group position={[-0.015, 0.155, 0.2]} rotation={[0.12, 0.08, -0.36]}>
              <mesh material={mats.bagBlue} scale={[1.0, 0.95, 0.72]} castShadow>
                <boxGeometry args={[0.21, 0.135, 0.095]} />
              </mesh>
              {/* Soft rounded pouch edges */}
              <mesh material={mats.bagBlue} position={[0, 0, 0]} scale={[1.15, 0.75, 0.56]} castShadow>
                <sphereGeometry args={[0.105, 16, 12]} />
              </mesh>
              {/* Top Zipper Seam & Silver Buckle */}
              <mesh material={mats.silver} position={[-0.105, 0.045, 0.01]}>
                <boxGeometry args={[0.024, 0.024, 0.024]} />
              </mesh>
              <mesh material={mats.silver} position={[0.105, -0.02, 0.01]}>
                <boxGeometry args={[0.024, 0.024, 0.024]} />
              </mesh>
            </group>
          </group>

          {/* NECK, STYLIZED FACE, TEAL HAIR & ORANGE BASEBALL CAP */}
          <group name="humanHead" position={[0, 0.525, 0.01]}>
            {/* Smooth Neck */}
            <mesh material={mats.skin} position={[0, 0.032, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.06, 0.095, 12]} />
            </mesh>
            {/* Clean Stylized Rounded Head */}
            <mesh material={mats.skin} position={[0, 0.165, 0.006]} scale={[0.92, 1.05, 0.96]} castShadow>
              <sphereGeometry args={[0.114, 20, 18]} />
            </mesh>
            {/* Subtle Stylized Nose */}
            <mesh material={mats.skin} position={[0, 0.154, 0.112]} scale={[0.7, 0.85, 0.8]}>
              <sphereGeometry args={[0.016, 8, 8]} />
            </mesh>
            {/* Cute Rounded Ears + Silver Hoop Earring */}
            <mesh material={mats.skin} position={[0.104, 0.16, 0]} scale={[0.45, 0.78, 0.65]}>
              <sphereGeometry args={[0.032, 10, 10]} />
            </mesh>
            <mesh material={mats.skin} position={[-0.104, 0.16, 0]} scale={[0.45, 0.78, 0.65]}>
              <sphereGeometry args={[0.032, 10, 10]} />
            </mesh>
            <mesh material={mats.silver} position={[0.106, 0.132, 0.005]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.012, 0.0028, 6, 12]} />
            </mesh>

            {/* Expressive Confident Eyes & Bold Dark Eyebrows */}
            <mesh material={mats.whiteCrisp} position={[0.04, 0.175, 0.094]}>
              <sphereGeometry args={[0.017, 10, 10]} />
            </mesh>
            <mesh material={mats.darkInk} position={[0.04, 0.174, 0.105]}>
              <sphereGeometry args={[0.012, 10, 10]} />
            </mesh>
            <mesh position={[0.044, 0.179, 0.115]}>
              <sphereGeometry args={[0.0032, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>

            <mesh material={mats.whiteCrisp} position={[-0.04, 0.175, 0.094]}>
              <sphereGeometry args={[0.017, 10, 10]} />
            </mesh>
            <mesh material={mats.darkInk} position={[-0.04, 0.174, 0.105]}>
              <sphereGeometry args={[0.012, 10, 10]} />
            </mesh>
            <mesh position={[-0.036, 0.179, 0.115]}>
              <sphereGeometry args={[0.0032, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>

            {/* Determined Stylized Eyebrows */}
            <mesh material={mats.darkInk} position={[0.04, 0.203, 0.102]} rotation={[0, 0, 0.12]}>
              <boxGeometry args={[0.042, 0.012, 0.014]} />
            </mesh>
            <mesh material={mats.darkInk} position={[-0.04, 0.203, 0.102]} rotation={[0, 0, -0.12]}>
              <boxGeometry args={[0.042, 0.012, 0.014]} />
            </mesh>

            {/* Teal-Turquoise Short Hair Peeking Out Beneath Cap */}
            <mesh material={mats.hairTeal} position={[0, 0.175, -0.045]} scale={[1.04, 0.85, 0.92]} castShadow>
              <sphereGeometry args={[0.112, 16, 12]} />
            </mesh>
            <mesh material={mats.hairTeal} position={[0.088, 0.192, 0.025]} rotation={[0, 0, -0.25]}>
              <capsuleGeometry args={[0.022, 0.035, 6, 8]} />
            </mesh>
            <mesh material={mats.hairTeal} position={[-0.088, 0.192, 0.025]} rotation={[0, 0, 0.25]}>
              <capsuleGeometry args={[0.022, 0.035, 6, 8]} />
            </mesh>

            {/* Signature Orange Baseball Cap */}
            <group position={[0, 0.21, -0.004]} rotation={[-0.08, 0, 0]}>
              {/* Rounded Cap Crown */}
              <mesh material={mats.capOrange} scale={[1.05, 0.96, 1.08]} castShadow>
                <sphereGeometry args={[0.118, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              </mesh>
              {/* Top Cap Button */}
              <mesh material={mats.capOrange} position={[0, 0.114, 0]}>
                <sphereGeometry args={[0.016, 10, 8]} />
              </mesh>
              {/* Curved Forward Visor / Brim */}
              <mesh
                material={mats.capOrange}
                position={[0, 0.01, 0.118]}
                rotation={[0.14, 0, 0]}
                scale={[1.06, 0.18, 0.95]}
                castShadow
              >
                <cylinderGeometry args={[0.108, 0.115, 0.1, 18, 1, false, -Math.PI * 0.5, Math.PI]} />
              </mesh>
              {/* Crisp Small Front White Cap Emblem */}
              <mesh material={mats.capPatch} position={[0, 0.042, 0.125]} rotation={[-0.18, 0, 0]}>
                <boxGeometry args={[0.056, 0.018, 0.008]} />
              </mesh>
              {/* Side Dark Eyelet Rivet */}
              <mesh material={mats.darkInk} position={[0.118, 0.03, 0.015]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.009, 0.009, 0.01, 8]} />
              </mesh>
            </group>
          </group>

          {/* LEFT ARM (+X side, golden-yellow hoodie sleeve) */}
          <group name="humanLShoulder" position={[0.24, 0.425, 0]}>
            <mesh material={mats.hoodie} position={[0, -0.135, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.062, 0.185, 8, 14]} />
            </mesh>
            <group name="humanLElbow" position={[0, -0.275, 0]}>
              <mesh material={mats.hoodie} position={[0, -0.11, 0]} castShadow receiveShadow>
                <capsuleGeometry args={[0.054, 0.155, 8, 14]} />
              </mesh>
              <mesh material={mats.hoodieRib} position={[0, -0.21, 0]} castShadow>
                <cylinderGeometry args={[0.052, 0.044, 0.048, 12]} />
              </mesh>
              {/* Stylized Rounded Hand + Thumb */}
              <mesh material={mats.skin} position={[0, -0.275, 0.01]} scale={[0.78, 1.08, 0.95]} castShadow>
                <sphereGeometry args={[0.048, 12, 12]} />
              </mesh>
              <mesh material={mats.skin} position={[-0.032, -0.265, 0.03]} rotation={[0.4, 0, 0.4]}>
                <capsuleGeometry args={[0.014, 0.028, 6, 8]} />
              </mesh>
            </group>
          </group>

          {/* RIGHT ARM (-X side, grips sky-blue retractable leash handle) */}
          <group name="humanRShoulder" position={[-0.24, 0.425, 0]}>
            <mesh material={mats.hoodie} position={[0, -0.135, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.062, 0.185, 8, 14]} />
            </mesh>
            <group name="humanRElbow" position={[0, -0.275, 0]}>
              <mesh material={mats.hoodie} position={[0, -0.11, 0]} castShadow receiveShadow>
                <capsuleGeometry args={[0.054, 0.155, 8, 14]} />
              </mesh>
              <mesh material={mats.hoodieRib} position={[0, -0.21, 0]} castShadow>
                <cylinderGeometry args={[0.052, 0.044, 0.048, 12]} />
              </mesh>
              {/* Hand gripping sky-blue retractable leash */}
              <mesh material={mats.skin} position={[0, -0.275, 0.01]} scale={[0.78, 1.05, 0.95]} castShadow>
                <sphereGeometry args={[0.048, 12, 12]} />
              </mesh>
              {/* Ergonomic Sky-Blue Retractable Leash Handle */}
              <group position={[0, -0.305, 0.038]} rotation={[0.25, 0, 0]}>
                <mesh material={mats.leashHandle} rotation={[0, Math.PI / 2, 0]} castShadow>
                  <torusGeometry args={[0.044, 0.016, 10, 18]} />
                </mesh>
                <mesh material={mats.leashHandle} position={[0, -0.025, 0.038]} castShadow>
                  <sphereGeometry args={[0.032, 12, 10]} />
                </mesh>
                {/* Cord exit nozzle */}
                <object3D ref={handSocketRef} position={[0, -0.042, 0.055]} />
              </group>
            </group>
          </group>
        </group>

        {/* LEFT LEG (+X side: Cream Waffle Shorts -> Peach Calf -> Lime Striped Sock -> Emerald Sneaker) */}
        <group name="humanLHip" position={[0.102, -0.05, 0]}>
          {/* Relaxed Cream Waffle Shorts Leg */}
          <mesh material={mats.shorts} position={[0, -0.175, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.088, 0.094, 0.34, 14]} />
          </mesh>
          {/* Side Pocket Flap Accent */}
          <mesh material={mats.shorts} position={[0.088, -0.16, 0.01]} castShadow>
            <boxGeometry args={[0.022, 0.12, 0.1]} />
          </mesh>

          <group name="humanLKnee" position={[0, -0.42, 0]}>
            {/* Smooth Exposed Lower Leg */}
            <mesh material={mats.skin} position={[0, -0.11, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.051, 0.24, 10, 14]} />
            </mesh>
            {/* Lime-Yellow Crew Sock + Crisp White Athletic Stripes */}
            <mesh material={mats.sockLime} position={[0, -0.295, 0]} castShadow>
              <cylinderGeometry args={[0.055, 0.049, 0.14, 14]} />
            </mesh>
            <mesh material={mats.whiteCrisp} position={[0, -0.242, 0]}>
              <cylinderGeometry args={[0.0565, 0.0555, 0.015, 14]} />
            </mesh>
            <mesh material={mats.whiteCrisp} position={[0, -0.268, 0]}>
              <cylinderGeometry args={[0.0555, 0.0545, 0.015, 14]} />
            </mesh>

            {/* Chunky Emerald-Green & White Retro Sneaker */}
            <group name="humanLAnkle" position={[0, -0.39, 0]}>
              {/* Thick Crisp White Cupsole */}
              <mesh material={mats.whiteCrisp} position={[0, -0.042, 0.048]} castShadow receiveShadow>
                <boxGeometry args={[0.118, 0.042, 0.258]} />
              </mesh>
              {/* Emerald-Teal Upper */}
              <mesh material={mats.sneakerGreen} position={[0, 0.002, 0.036]} castShadow>
                <boxGeometry args={[0.106, 0.068, 0.215]} />
              </mesh>
              {/* Rounded Emerald Toe Box + White Bumper */}
              <mesh material={mats.sneakerGreen} position={[0, -0.008, 0.138]} scale={[1.05, 0.68, 0.85]} castShadow>
                <sphereGeometry args={[0.054, 12, 10]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[0, -0.032, 0.155]} scale={[1.08, 0.42, 0.65]}>
                <sphereGeometry args={[0.055, 12, 8]} />
              </mesh>
              {/* White Diagonal Athletic Side Stripes */}
              <mesh material={mats.whiteCrisp} position={[0.055, 0.0, 0.05]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[0.055, 0.0, 0.022]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[-0.055, 0.0, 0.05]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[-0.055, 0.0, 0.022]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              {/* White Tongue & Crisp Laces */}
              <mesh material={mats.whiteCrisp} position={[0, 0.036, 0.072]} rotation={[0.42, 0, 0]}>
                <boxGeometry args={[0.068, 0.016, 0.075]} />
              </mesh>
            </group>
          </group>
        </group>

        {/* RIGHT LEG (-X side) */}
        <group name="humanRHip" position={[-0.102, -0.05, 0]}>
          <mesh material={mats.shorts} position={[0, -0.175, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.088, 0.094, 0.34, 14]} />
          </mesh>
          <mesh material={mats.shorts} position={[-0.088, -0.16, 0.01]} castShadow>
            <boxGeometry args={[0.022, 0.12, 0.1]} />
          </mesh>

          <group name="humanRKnee" position={[0, -0.42, 0]}>
            <mesh material={mats.skin} position={[0, -0.11, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.051, 0.24, 10, 14]} />
            </mesh>
            <mesh material={mats.sockLime} position={[0, -0.295, 0]} castShadow>
              <cylinderGeometry args={[0.055, 0.049, 0.14, 14]} />
            </mesh>
            <mesh material={mats.whiteCrisp} position={[0, -0.242, 0]}>
              <cylinderGeometry args={[0.0565, 0.0555, 0.015, 14]} />
            </mesh>
            <mesh material={mats.whiteCrisp} position={[0, -0.268, 0]}>
              <cylinderGeometry args={[0.0555, 0.0545, 0.015, 14]} />
            </mesh>

            <group name="humanRAnkle" position={[0, -0.39, 0]}>
              <mesh material={mats.whiteCrisp} position={[0, -0.042, 0.048]} castShadow receiveShadow>
                <boxGeometry args={[0.118, 0.042, 0.258]} />
              </mesh>
              <mesh material={mats.sneakerGreen} position={[0, 0.002, 0.036]} castShadow>
                <boxGeometry args={[0.106, 0.068, 0.215]} />
              </mesh>
              <mesh material={mats.sneakerGreen} position={[0, -0.008, 0.138]} scale={[1.05, 0.68, 0.85]} castShadow>
                <sphereGeometry args={[0.054, 12, 10]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[0, -0.032, 0.155]} scale={[1.08, 0.42, 0.65]}>
                <sphereGeometry args={[0.055, 12, 8]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[0.055, 0.0, 0.05]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[0.055, 0.0, 0.022]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[-0.055, 0.0, 0.05]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[-0.055, 0.0, 0.022]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.006, 0.05, 0.014]} />
              </mesh>
              <mesh material={mats.whiteCrisp} position={[0, 0.036, 0.072]} rotation={[0.42, 0, 0]}>
                <boxGeometry args={[0.068, 0.016, 0.075]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
