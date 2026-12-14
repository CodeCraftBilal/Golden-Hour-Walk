import { MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PairTrackingState } from '../../types/scene';
import { groundHeightAt, mulberry32, PARK_PATH_CURVE } from '../pathMath';
import { getProceduralTextures } from '../textures';

interface AmbientWildlifeProps {
  trackingRef: MutableRefObject<PairTrackingState>;
}

interface ButterflySpec {
  centerX: number;
  centerZ: number;
  baseY: number;
  radius: number;
  speed: number;
  phase: number;
  color: string;
}

interface BirdSpec {
  radius: number;
  altitude: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

const _dummy = new THREE.Object3D();

/**
 * Living golden-hour ambient details: fluttering butterflies near wildflowers,
 * soaring birds circling high in the sunlit sky, drifting warm leaves, and
 * glowing golden pollen motes following the strolling pair.
 */
export function AmbientWildlife({ trackingRef }: AmbientWildlifeProps) {
  const textures = useMemo(() => getProceduralTextures(), []);

  const butterflyRefs = useRef<Array<THREE.Group | null>>([]);
  const butterflyWingLRefs = useRef<Array<THREE.Mesh | null>>([]);
  const butterflyWingRRefs = useRef<Array<THREE.Mesh | null>>([]);

  const birdRefs = useRef<Array<THREE.Group | null>>([]);
  const birdWingLRefs = useRef<Array<THREE.Mesh | null>>([]);
  const birdWingRRefs = useRef<Array<THREE.Mesh | null>>([]);

  const pollenRef = useRef<THREE.Points>(null);
  const leavesRef = useRef<THREE.InstancedMesh>(null);

  // Butterflies positioned near scenic turns of the park path
  const butterflies = useMemo<ButterflySpec[]>(() => {
    const rand = mulberry32(20261);
    const palette = ['#f7c64d', '#f58b67', '#a8d5f7', '#fff2c2'];
    const list: ButterflySpec[] = [];
    for (let i = 0; i < 14; i++) {
      const u = i / 14 + rand() * 0.04;
      const pt = PARK_PATH_CURVE.getPointAt(u % 1);
      const ang = rand() * Math.PI * 2;
      const dist = 1.8 + rand() * 5.2;
      const cx = pt.x + Math.cos(ang) * dist;
      const cz = pt.z + Math.sin(ang) * dist;
      list.push({
        centerX: cx,
        centerZ: cz,
        baseY: groundHeightAt(cx, cz) + 0.75 + rand() * 0.9,
        radius: 1.0 + rand() * 1.4,
        speed: 0.7 + rand() * 0.6,
        phase: rand() * Math.PI * 2,
        color: palette[i % palette.length],
      });
    }
    return list;
  }, []);

  // Soaring birds gliding overhead against the golden-hour clouds
  const birds = useMemo<BirdSpec[]>(() => {
    const rand = mulberry32(60412);
    return Array.from({ length: 7 }, (_, i) => ({
      radius: 26 + rand() * 28,
      altitude: 16 + rand() * 13,
      speed: 0.14 + rand() * 0.08,
      phase: (i / 7) * Math.PI * 2 + rand() * 0.6,
      flapSpeed: 4.5 + rand() * 2.2,
    }));
  }, []);

  // Sunlit floating pollen motes centered dynamically around the walking characters
  const pollenData = useMemo(() => {
    const rand = mulberry32(99104);
    const count = 180;
    const baseOffsets = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      baseOffsets[i * 3] = (rand() - 0.5) * 26;
      baseOffsets[i * 3 + 1] = 0.4 + rand() * 4.2;
      baseOffsets[i * 3 + 2] = (rand() - 0.5) * 26;
      phases[i] = rand() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return { count, baseOffsets, phases, geo };
  }, []);

  // Drifting golden/olive floating leaves caught on the park breeze
  const leafSeeds = useMemo(() => {
    const rand = mulberry32(48821);
    return Array.from({ length: 42 }, () => ({
      ox: (rand() - 0.5) * 24,
      oy: 0.6 + rand() * 5.2,
      oz: (rand() - 0.5) * 24,
      speed: 0.35 + rand() * 0.4,
      phase: rand() * Math.PI * 2,
      scale: 0.7 + rand() * 0.7,
      color: rand() > 0.45 ? '#d9a441' : '#85a64b',
    }));
  }, []);

  const leafGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.06, 0.06, 0, 0.15);
    shape.quadraticCurveTo(-0.06, 0.06, 0, 0);
    return new THREE.ShapeGeometry(shape, 4);
  }, []);

  useEffect(() => {
    if (leavesRef.current) {
      const c = new THREE.Color();
      leafSeeds.forEach((s, idx) => {
        c.set(s.color);
        leavesRef.current!.setColorAt(idx, c);
      });
      if (leavesRef.current.instanceColor) {
        leavesRef.current.instanceColor.needsUpdate = true;
      }
    }
    return () => {
      pollenData.geo.dispose();
      leafGeo.dispose();
    };
  }, [leafSeeds, pollenData, leafGeo]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const anchor = trackingRef.current.position;

    // Animate fluttering butterflies
    for (let i = 0; i < butterflies.length; i++) {
      const g = butterflyRefs.current[i];
      if (!g) continue;
      const b = butterflies[i];
      const ang = t * b.speed + b.phase;
      const nx = b.centerX + Math.cos(ang) * b.radius;
      const nz = b.centerZ + Math.sin(ang * 1.4) * b.radius * 0.75;
      const ny = b.baseY + Math.sin(t * 2.6 + b.phase) * 0.35;

      const dx = -Math.sin(ang) * b.radius * b.speed;
      const dz = Math.cos(ang * 1.4) * b.radius * 0.75 * b.speed * 1.4;
      g.position.set(nx, ny, nz);
      g.rotation.y = Math.atan2(dx, dz);

      const flap = Math.sin(t * 16 + b.phase) * 0.85;
      const wl = butterflyWingLRefs.current[i];
      const wr = butterflyWingRRefs.current[i];
      if (wl) wl.rotation.z = flap;
      if (wr) wr.rotation.z = -flap;
    }

    // Animate soaring sky birds
    for (let i = 0; i < birds.length; i++) {
      const g = birdRefs.current[i];
      if (!g) continue;
      const bd = birds[i];
      const ang = t * bd.speed + bd.phase;
      const x = Math.cos(ang) * bd.radius;
      const z = Math.sin(ang) * bd.radius;
      const y = bd.altitude + Math.sin(t * 0.6 + bd.phase) * 1.4;
      g.position.set(x, y, z);
      g.rotation.y = -ang;
      g.rotation.z = 0.16;

      // Alternate between rhythmic wingbeats and peaceful soaring glides
      const glideGate = Math.max(0, Math.sin(t * 0.55 + bd.phase));
      const flap = Math.sin(t * bd.flapSpeed + bd.phase) * 0.45 * glideGate + 0.08;
      const wl = birdWingLRefs.current[i];
      const wr = birdWingRRefs.current[i];
      if (wl) wl.rotation.z = flap;
      if (wr) wr.rotation.z = -flap;
    }

    // Animate golden sunlit pollen motes surrounding the characters
    if (pollenRef.current) {
      const posAttr = pollenData.geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pollenData.count; i++) {
        const ph = pollenData.phases[i];
        const bx = pollenData.baseOffsets[i * 3];
        const by = pollenData.baseOffsets[i * 3 + 1];
        const bz = pollenData.baseOffsets[i * 3 + 2];

        // Wrap smoothly around current character anchor
        const wx = anchor.x + ((((bx + t * 0.35 - anchor.x) % 26) + 39) % 26) - 13;
        const wz = anchor.z + ((((bz + Math.sin(t * 0.25 + ph) * 1.2 - anchor.z) % 26) + 39) % 26) - 13;
        const wy = anchor.y + by + Math.sin(t * 0.9 + ph) * 0.32;
        posAttr.setXYZ(i, wx, wy, wz);
      }
      posAttr.needsUpdate = true;
    }

    // Animate drifting leaves around the walking path
    if (leavesRef.current) {
      for (let i = 0; i < leafSeeds.length; i++) {
        const s = leafSeeds[i];
        const fallProgress = (t * s.speed * 0.22 + s.phase) % 1;
        const wx = anchor.x + ((((s.ox + t * 0.6 - anchor.x) % 24) + 36) % 24) - 12;
        const wz = anchor.z + ((((s.oz + Math.sin(t * 0.7 + s.phase) * 1.4 - anchor.z) % 24) + 36) % 24) - 12;
        const wy = groundHeightAt(wx, wz) + (1 - fallProgress) * 5.2 + 0.15;

        _dummy.position.set(wx, wy, wz);
        _dummy.rotation.set(
          t * 1.4 + s.phase,
          t * 0.9 + s.phase * 2,
          Math.sin(t * 2.1 + s.phase) * 0.9,
        );
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        leavesRef.current.setMatrixAt(i, _dummy.matrix);
      }
      leavesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Fluttering Butterflies */}
      {butterflies.map((b, idx) => (
        <group
          key={idx}
          ref={(el) => {
            butterflyRefs.current[idx] = el;
          }}
        >
          <mesh
            ref={(el) => {
              butterflyWingLRefs.current[idx] = el;
            }}
            position={[0.032, 0, 0]}
          >
            <planeGeometry args={[0.068, 0.085]} />
            <meshStandardMaterial
              color={b.color}
              roughness={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh
            ref={(el) => {
              butterflyWingRRefs.current[idx] = el;
            }}
            position={[-0.032, 0, 0]}
          >
            <planeGeometry args={[0.068, 0.085]} />
            <meshStandardMaterial
              color={b.color}
              roughness={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Soaring Park Birds */}
      {birds.map((_, idx) => (
        <group
          key={idx}
          ref={(el) => {
            birdRefs.current[idx] = el;
          }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.045, 0.22, 4, 6]} />
            <meshStandardMaterial color="#3c3a39" roughness={0.8} />
          </mesh>
          <mesh
            ref={(el) => {
              birdWingLRefs.current[idx] = el;
            }}
            position={[0.24, 0.02, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.48, 0.16]} />
            <meshStandardMaterial color="#4a4643" roughness={0.85} side={THREE.DoubleSide} />
          </mesh>
          <mesh
            ref={(el) => {
              birdWingRRefs.current[idx] = el;
            }}
            position={[-0.24, 0.02, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.48, 0.16]} />
            <meshStandardMaterial color="#4a4643" roughness={0.85} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* Sunlit Floating Golden Pollen Motes */}
      <points ref={pollenRef} geometry={pollenData.geo} frustumCulled={false}>
        <pointsMaterial
          map={textures.softGlow}
          color="#ffe7a8"
          size={0.14}
          sizeAttenuation
          transparent
          opacity={0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Drifting Wind-Blown Leaves */}
      <instancedMesh
        ref={leavesRef}
        args={[leafGeo, undefined, leafSeeds.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial roughness={0.75} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
