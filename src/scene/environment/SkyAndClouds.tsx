import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from '../pathMath';

export const SUN_DIRECTION = new THREE.Vector3(0.66, 0.28, -0.7).normalize();

interface CloudSpec {
  baseAngle: number;
  radius: number;
  altitude: number;
  speed: number;
  scale: number;
  puffs: Array<{ x: number; y: number; z: number; r: number }>;
}

/**
 * Golden-hour atmospheric sky dome shader paired with slowly drifting multi-puff stylized clouds.
 */
export function SkyAndClouds() {
  const cloudGroupRefs = useRef<Array<THREE.Group | null>>([]);

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: SUN_DIRECTION.clone() },
        uZenithColor: { value: new THREE.Color('#396ea8') },
        uMidSkyColor: { value: new THREE.Color('#7caad4') },
        uHorizonColor: { value: new THREE.Color('#f7cfa0') },
        uSunGlowColor: { value: new THREE.Color('#fff0c4') },
        uGroundBounce: { value: new THREE.Color('#c8b08a') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uMidSkyColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunGlowColor;
        uniform vec3 uGroundBounce;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          // Smooth golden-hour sky gradient from warm peach horizon to crisp blue zenith
          vec3 col = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenithColor, smoothstep(0.22, 0.82, h));

          // Below horizon softly matches misty golden haze
          if (h < 0.0) {
            col = mix(uHorizonColor, uGroundBounce, smoothstep(0.0, -0.25, h));
          }

          // Warm golden scattering around the low sun
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float wideGlow = pow(sunDot, 5.0) * 0.42;
          float tightHalo = pow(sunDot, 42.0) * 0.55;
          float sunDisc = smoothstep(0.9985, 0.9994, sunDot) * 1.4;

          col += vec3(1.0, 0.72, 0.38) * wideGlow * smoothstep(-0.08, 0.35, h);
          col += uSunGlowColor * (tightHalo + sunDisc);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, []);

  const clouds = useMemo<CloudSpec[]>(() => {
    const rand = mulberry32(41209);
    const list: CloudSpec[] = [];
    for (let i = 0; i < 16; i++) {
      const puffCount = 5 + Math.floor(rand() * 4);
      const puffs: Array<{ x: number; y: number; z: number; r: number }> = [];
      for (let p = 0; p < puffCount; p++) {
        const t = (p / (puffCount - 1)) * 2 - 1;
        puffs.push({
          x: t * (4.2 + rand() * 1.8),
          y: (1 - Math.abs(t)) * (1.2 + rand() * 0.7) + (rand() - 0.5) * 0.4,
          z: (rand() - 0.5) * 2.4,
          r: 1.5 + (1 - Math.abs(t) * 0.5) * (1.4 + rand() * 0.8),
        });
      }
      list.push({
        baseAngle: (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.25,
        radius: 95 + rand() * 65,
        altitude: 32 + rand() * 24,
        speed: 0.0045 + rand() * 0.0035,
        scale: 1.1 + rand() * 0.9,
        puffs,
      });
    }
    return list;
  }, []);

  const puffGeo = useMemo(() => new THREE.SphereGeometry(1, 14, 10), []);
  const cloudMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fff6e8',
        emissive: '#f5be82',
        emissiveIntensity: 0.22,
        roughness: 0.95,
        metalness: 0.0,
        transparent: true,
        opacity: 0.92,
        fog: true,
      }),
    [],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let i = 0; i < clouds.length; i++) {
      const g = cloudGroupRefs.current[i];
      if (!g) continue;
      const spec = clouds[i];
      const ang = spec.baseAngle + t * spec.speed;
      g.position.set(
        Math.cos(ang) * spec.radius,
        spec.altitude + Math.sin(t * 0.2 + i) * 0.4,
        Math.sin(ang) * spec.radius,
      );
      g.rotation.y = -ang + Math.PI * 0.5;
    }
  });

  return (
    <group>
      {/* Atmospheric Sky Dome */}
      <mesh material={skyMaterial} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[280, 32, 24]} />
      </mesh>

      {/* Soft Drifting Multi-Puff Clouds */}
      {clouds.map((cloud, idx) => (
        <group
          key={idx}
          ref={(el) => {
            cloudGroupRefs.current[idx] = el;
          }}
          scale={[cloud.scale, cloud.scale * 0.58, cloud.scale * 0.78]}
        >
          {cloud.puffs.map((puff, pidx) => (
            <mesh
              key={pidx}
              geometry={puffGeo}
              material={cloudMat}
              position={[puff.x, puff.y, puff.z]}
              scale={puff.r}
            />
          ))}
        </group>
      ))}
    </group>
  );
}
