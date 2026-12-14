import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface LeashProps {
  startAnchor: THREE.Vector3;
  endAnchor: THREE.Vector3;
}

const SEGMENTS = 18;
const RADIAL = 6;
const RADIUS = 0.0052;

const _p = new THREE.Vector3();
const _pPrev = new THREE.Vector3();
const _pNext = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _side = new THREE.Vector3();
const _binorm = new THREE.Vector3();

/**
 * Sleek pale-blue retractable leash cord connecting the man's sky-blue leash handle
 * directly to the puppy's cobalt-blue collar ring. Updates in-place with zero GC.
 */
export function Leash({ startAnchor, endAnchor }: LeashProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const claspRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const vertCount = (SEGMENTS + 1) * RADIAL;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    for (let i = 0; i < SEGMENTS; i++) {
      for (let j = 0; j < RADIAL; j++) {
        const jNext = (j + 1) % RADIAL;
        const a = i * RADIAL + j;
        const b = (i + 1) * RADIAL + j;
        const c = (i + 1) * RADIAL + jNext;
        const d = i * RADIAL + jNext;
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const sampleCatenary = (t: number, sag: number, out: THREE.Vector3) => {
    out.lerpVectors(startAnchor, endAnchor, t);
    out.y -= Math.sin(t * Math.PI) * sag;
  };

  useFrame(() => {
    if (!meshRef.current) return;
    const dist = startAnchor.distanceTo(endAnchor);
    if (dist < 0.01) return;

    // Retractable cord stays lightly taut with gentle organic droop
    const sag = THREE.MathUtils.clamp((1.45 - dist) * 0.22, 0.02, 0.14);

    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const normAttr = geometry.attributes.normal as THREE.BufferAttribute;

    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      sampleCatenary(t, sag, _p);
      sampleCatenary(Math.max(0, t - 0.03), sag, _pPrev);
      sampleCatenary(Math.min(1, t + 0.03), sag, _pNext);

      _tan.subVectors(_pNext, _pPrev).normalize();
      _side.crossVectors(_tan, _up);
      if (_side.lengthSq() < 1e-4) {
        _side.set(1, 0, 0);
      } else {
        _side.normalize();
      }
      _binorm.crossVectors(_side, _tan).normalize();

      for (let j = 0; j < RADIAL; j++) {
        const ang = (j / RADIAL) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const nx = _side.x * ca + _binorm.x * sa;
        const ny = _side.y * ca + _binorm.y * sa;
        const nz = _side.z * ca + _binorm.z * sa;

        const idx = i * RADIAL + j;
        posAttr.setXYZ(idx, _p.x + nx * RADIUS, _p.y + ny * RADIUS, _p.z + nz * RADIUS);
        normAttr.setXYZ(idx, nx, ny, nz);
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;

    if (claspRef.current) {
      claspRef.current.position.copy(endAnchor);
    }
  });

  return (
    <group>
      <mesh ref={meshRef} geometry={geometry} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#dceaff" roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh ref={claspRef} frustumCulled={false}>
        <sphereGeometry args={[0.016, 8, 8]} />
        <meshStandardMaterial color="#6ea5f5" roughness={0.28} metalness={0.25} />
      </mesh>
    </group>
  );
}
