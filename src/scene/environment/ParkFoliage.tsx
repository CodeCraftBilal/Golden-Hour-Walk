import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  distanceToPathXZ,
  groundHeightAt,
  isInWaterZone,
  isOnBridgeFootprint,
  mulberry32,
  PARK_PATH_CURVE,
  PATH_HALF_WIDTH,
} from '../pathMath';
import { getProceduralTextures } from '../textures';

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  hueShift: number;
  phase: number;
  variant: 'oak' | 'pine' | 'birch';
}

interface BenchPlacement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  hasLamp: boolean;
}

/**
 * Multi-part composite trees, flowering shrubs, mossy park boulders, wooden park benches
 * with vintage warm-glow path lamps, and thousands of wind-swaying instanced grass tufts
 * and meadow wildflowers.
 */
export function ParkFoliage() {
  const textures = useMemo(() => getProceduralTextures(), []);
  const windTimeRef = useRef({ value: 0 });
  const canopyRefs = useRef<Array<THREE.Group | null>>([]);

  // Extend MeshStandardMaterial with gentle wind vertex sway (preserves full PBR lighting & shadows!)
  const createWindMaterial = (
    params: THREE.MeshStandardMaterialParameters,
    swayStrength: number,
  ) => {
    const mat = new THREE.MeshStandardMaterial(params);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeRef.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWindTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float windFactor = clamp(position.y, 0.0, 1.5);
           vec4 instWorld = vec4(0.0, 0.0, 0.0, 1.0);
           #ifdef USE_INSTANCING
             instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           #endif
           float wave = sin(uWindTime * 1.9 + instWorld.x * 0.35 + instWorld.z * 0.28 + position.x * 2.0);
           float gust = cos(uWindTime * 1.15 + instWorld.z * 0.22);
           transformed.x += (wave * 0.7 + gust * 0.3) * ${swayStrength.toFixed(3)} * windFactor;
           transformed.z += (gust * 0.65) * ${(swayStrength * 0.65).toFixed(3)} * windFactor;`,
        );
    };
    return mat;
  };

  // Art-directed placement of composite trees flanking the winding park path
  const trees = useMemo<TreePlacement[]>(() => {
    const rand = mulberry32(73819);
    const list: TreePlacement[] = [];
    let attempts = 0;
    while (list.length < 44 && attempts < 500) {
      attempts++;
      const angle = rand() * Math.PI * 2;
      const radius = 5 + Math.sqrt(rand()) * 62;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const dPath = distanceToPathXZ(x, z);

      // Keep clear of pathway, water zones, and bridge + generous breathing room for camera views
      if (
        dPath < PATH_HALF_WIDTH + 3.4 ||
        isInWaterZone(x, z, 2.2) ||
        isOnBridgeFootprint(x, z, 3.2)
      ) {
        continue;
      }

      let tooClose = false;
      for (let i = 0; i < list.length; i++) {
        if (Math.hypot(list[i].x - x, list[i].z - z) < 6.4) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const r = rand();
      const variant: TreePlacement['variant'] =
        r < 0.56 ? 'oak' : r < 0.82 ? 'pine' : 'birch';

      list.push({
        x,
        y: groundHeightAt(x, z),
        z,
        scale: 0.85 + rand() * 0.55,
        rotY: rand() * Math.PI * 2,
        hueShift: (rand() - 0.5) * 0.06,
        phase: rand() * Math.PI * 2,
        variant,
      });
    }
    return list;
  }, []);

  // Scenic wooden park benches & vintage warm-glow path lamps nestled beside the trail
  const benches = useMemo<BenchPlacement[]>(() => {
    const stops = [0.02, 0.31, 0.56, 0.82];
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    return stops.map((u, idx) => {
      PARK_PATH_CURVE.getPointAt(u, pt);
      PARK_PATH_CURVE.getTangentAt(u, tan);
      tan.y = 0;
      tan.normalize();
      right.crossVectors(tan, up).normalize();
      const side = idx % 2 === 0 ? -1 : 1;
      const bx = pt.x + right.x * side * (PATH_HALF_WIDTH + 1.55);
      const bz = pt.z + right.z * side * (PATH_HALF_WIDTH + 1.55);
      const rotY = Math.atan2(-right.x * side, -right.z * side);
      return {
        x: bx,
        y: groundHeightAt(bx, bz),
        z: bz,
        rotY,
        hasLamp: true,
      };
    });
  }, []);

  // Shared geometries & materials for composite trees
  const treeAssets = useMemo(() => {
    // Tapered organic trunk with slight root flare via LatheGeometry
    const trunkPts = [
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.29, 0.35),
      new THREE.Vector2(0.24, 1.4),
      new THREE.Vector2(0.18, 2.7),
      new THREE.Vector2(0.12, 3.6),
    ];
    const trunkGeo = new THREE.LatheGeometry(trunkPts, 10);
    const branchGeo = new THREE.CylinderGeometry(0.06, 0.12, 1.35, 7);
    const canopyLobeGeo = new THREE.IcosahedronGeometry(1.15, 2);
    const pineTierGeo = new THREE.ConeGeometry(1.45, 2.3, 9);

    const oakBarkMat = new THREE.MeshStandardMaterial({
      map: textures.barkAlbedo,
      bumpMap: textures.barkBump,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.0,
    });
    const birchBarkMat = new THREE.MeshStandardMaterial({
      color: '#ded7cb',
      bumpMap: textures.barkBump,
      bumpScale: 0.08,
      roughness: 0.82,
      metalness: 0.0,
    });

    const oakLeafMatA = new THREE.MeshStandardMaterial({
      color: '#4e7939',
      roughness: 0.84,
      metalness: 0.0,
    });
    const oakLeafMatB = new THREE.MeshStandardMaterial({
      color: '#6d913e',
      roughness: 0.82,
      metalness: 0.0,
    });
    const goldenLeafMat = new THREE.MeshStandardMaterial({
      color: '#b8943d',
      roughness: 0.78,
      metalness: 0.0,
    });
    const pineLeafMat = new THREE.MeshStandardMaterial({
      color: '#2e583b',
      roughness: 0.86,
      metalness: 0.0,
    });

    return {
      trunkGeo,
      branchGeo,
      canopyLobeGeo,
      pineTierGeo,
      oakBarkMat,
      birchBarkMat,
      oakLeafMatA,
      oakLeafMatB,
      goldenLeafMat,
      pineLeafMat,
    };
  }, [textures]);

  // Instanced wind-swaying grass tufts (1,800 blades across the park meadow)
  const grassMesh = useMemo(() => {
    const rand = mulberry32(31415);
    const count = 1800;

    // Crossed 3-blade tuft geometry pivoted at y = 0
    const bladeGeo = new THREE.ConeGeometry(0.045, 0.42, 3, 2);
    bladeGeo.translate(0, 0.21, 0);

    const mat = createWindMaterial(
      {
        color: '#6c9244',
        roughness: 0.85,
        metalness: 0.0,
      },
      0.16,
    );

    const mesh = new THREE.InstancedMesh(bladeGeo, mat, count);
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 5) {
      tries++;
      const angle = rand() * Math.PI * 2;
      const r = 2 + Math.sqrt(rand()) * 48;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const dPath = distanceToPathXZ(x, z);
      if (
        dPath < PATH_HALF_WIDTH + 0.15 ||
        isInWaterZone(x, z, 0.55) ||
        isOnBridgeFootprint(x, z, 1.4)
      ) {
        continue;
      }

      const y = groundHeightAt(x, z);
      dummy.position.set(x, y - 0.02, z);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      const s = 0.7 + rand() * 0.85;
      dummy.scale.set(s * 1.25, s * (0.85 + rand() * 0.5), s * 1.25);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);

      // Rich meadow grass hues with golden tips
      color.setHSL(0.22 + (rand() - 0.5) * 0.055, 0.44 + rand() * 0.14, 0.34 + rand() * 0.16);
      mesh.setColorAt(placed, color);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    return mesh;
  }, []);

  // Instanced wildflowers (daisies, golden buttercups, lavender & coral blooms)
  const flowerAssets = useMemo(() => {
    const rand = mulberry32(82913);
    const count = 420;
    const stemGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.34, 4);
    stemGeo.translate(0, 0.17, 0);
    const bloomGeo = new THREE.DodecahedronGeometry(0.072, 0);
    bloomGeo.translate(0, 0.35, 0);

    const stemMat = createWindMaterial({ color: '#4d7735', roughness: 0.85 }, 0.13);
    const bloomMat = createWindMaterial({ color: '#ffffff', roughness: 0.65 }, 0.13);

    const stems = new THREE.InstancedMesh(stemGeo, stemMat, count);
    const blooms = new THREE.InstancedMesh(bloomGeo, bloomMat, count);

    const palette = [
      new THREE.Color('#fff9e6'), // warm daisy
      new THREE.Color('#f7c948'), // golden buttercup
      new THREE.Color('#b697e8'), // meadow lavender
      new THREE.Color('#f28b7d'), // coral wildflower
      new THREE.Color('#ffd97d'), // sunlit marigold
    ];

    const dummy = new THREE.Object3D();
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 5) {
      tries++;
      // Bias flowers closer to the winding pathway so the viewer enjoys them up close
      const u = rand();
      const pt = PARK_PATH_CURVE.getPointAt(u);
      const spread = PATH_HALF_WIDTH + 0.5 + Math.pow(rand(), 1.6) * 14;
      const ang = rand() * Math.PI * 2;
      const x = pt.x + Math.cos(ang) * spread;
      const z = pt.z + Math.sin(ang) * spread;
      if (
        distanceToPathXZ(x, z) < PATH_HALF_WIDTH + 0.35 ||
        isInWaterZone(x, z, 0.65) ||
        isOnBridgeFootprint(x, z, 1.4)
      ) {
        continue;
      }

      const y = groundHeightAt(x, z);
      dummy.position.set(x, y - 0.01, z);
      dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
      const s = 0.75 + rand() * 0.7;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      stems.setMatrixAt(placed, dummy.matrix);
      blooms.setMatrixAt(placed, dummy.matrix);
      blooms.setColorAt(placed, palette[Math.floor(rand() * palette.length)]);
      placed++;
    }
    stems.count = placed;
    blooms.count = placed;
    stems.instanceMatrix.needsUpdate = true;
    blooms.instanceMatrix.needsUpdate = true;
    if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
    stems.computeBoundingSphere();
    blooms.computeBoundingSphere();
    return { stems, blooms };
  }, []);

  // Instanced lush multi-lobe park bushes & mossy boulders
  const shrubsAndRocks = useMemo(() => {
    const rand = mulberry32(55023);
    const bushCount = 120;
    const rockCount = 46;

    const bushGeo = new THREE.IcosahedronGeometry(0.62, 1);
    bushGeo.translate(0, 0.36, 0);
    const bushMat = createWindMaterial({ color: '#4c7538', roughness: 0.88 }, 0.055);
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    bushes.castShadow = true;
    bushes.receiveShadow = true;

    const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#828179',
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = true;
    rocks.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    let bPlaced = 0;
    let tries = 0;
    while (bPlaced < bushCount && tries < 600) {
      tries++;
      const ang = rand() * Math.PI * 2;
      const rad = 4 + Math.sqrt(rand()) * 46;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (
        distanceToPathXZ(x, z) < PATH_HALF_WIDTH + 1.45 ||
        isInWaterZone(x, z, 1.1) ||
        isOnBridgeFootprint(x, z, 2.0)
      ) {
        continue;
      }

      const y = groundHeightAt(x, z);
      dummy.position.set(x, y - 0.04, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(0.8 + rand() * 0.9, 0.65 + rand() * 0.65, 0.8 + rand() * 0.9);
      dummy.updateMatrix();
      bushes.setMatrixAt(bPlaced, dummy.matrix);
      color.setHSL(0.24 + (rand() - 0.5) * 0.06, 0.42, 0.28 + rand() * 0.14);
      bushes.setColorAt(bPlaced, color);
      bPlaced++;
    }
    bushes.count = bPlaced;
    bushes.instanceMatrix.needsUpdate = true;
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    bushes.computeBoundingSphere();

    let rPlaced = 0;
    tries = 0;
    while (rPlaced < rockCount && tries < 300) {
      tries++;
      const ang = rand() * Math.PI * 2;
      const rad = 5 + Math.sqrt(rand()) * 44;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (
        distanceToPathXZ(x, z) < PATH_HALF_WIDTH + 1.3 ||
        isInWaterZone(x, z, 0.9) ||
        isOnBridgeFootprint(x, z, 1.8)
      ) {
        continue;
      }

      const y = groundHeightAt(x, z);
      dummy.position.set(x, y + 0.08, z);
      dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      dummy.scale.set(0.7 + rand() * 1.1, 0.45 + rand() * 0.55, 0.7 + rand() * 1.1);
      dummy.updateMatrix();
      rocks.setMatrixAt(rPlaced, dummy.matrix);
      color.setHSL(0.11, 0.08, 0.42 + rand() * 0.16);
      rocks.setColorAt(rPlaced, color);
      rPlaced++;
    }
    rocks.count = rPlaced;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();

    return { bushes, rocks };
  }, []);

  useEffect(() => {
    return () => {
      grassMesh.geometry.dispose();
      (grassMesh.material as THREE.Material).dispose();
      flowerAssets.stems.geometry.dispose();
      (flowerAssets.stems.material as THREE.Material).dispose();
      flowerAssets.blooms.geometry.dispose();
      (flowerAssets.blooms.material as THREE.Material).dispose();
      shrubsAndRocks.bushes.geometry.dispose();
      (shrubsAndRocks.bushes.material as THREE.Material).dispose();
      shrubsAndRocks.rocks.geometry.dispose();
      (shrubsAndRocks.rocks.material as THREE.Material).dispose();
    };
  }, [grassMesh, flowerAssets, shrubsAndRocks]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    windTimeRef.current.value = t;

    // Gentle canopy sway in the golden-hour breeze
    for (let i = 0; i < trees.length; i++) {
      const canopy = canopyRefs.current[i];
      if (!canopy) continue;
      const phase = trees[i].phase;
      canopy.rotation.z = Math.sin(t * 1.15 + phase) * 0.035;
      canopy.rotation.x = Math.cos(t * 0.85 + phase * 1.3) * 0.025;
    }
  });

  return (
    <group>
      {/* Multi-part Composite Park Trees */}
      {trees.map((tree, idx) => {
        const isPine = tree.variant === 'pine';
        const isBirch = tree.variant === 'birch';
        const leafMat =
          idx % 5 === 0
            ? treeAssets.goldenLeafMat
            : idx % 2 === 0
              ? treeAssets.oakLeafMatA
              : treeAssets.oakLeafMatB;

        return (
          <group
            key={idx}
            position={[tree.x, tree.y - 0.05, tree.z]}
            rotation={[0, tree.rotY, 0]}
            scale={tree.scale}
          >
            {/* Sculpted Tapered Trunk */}
            <mesh
              geometry={treeAssets.trunkGeo}
              material={isBirch ? treeAssets.birchBarkMat : treeAssets.oakBarkMat}
              castShadow
              receiveShadow
            />

            {/* Swaying Canopy Assembly */}
            <group
              ref={(el) => {
                canopyRefs.current[idx] = el;
              }}
              position={[0, 2.7, 0]}
            >
              {isPine ? (
                <>
                  <mesh
                    geometry={treeAssets.pineTierGeo}
                    material={treeAssets.pineLeafMat}
                    position={[0, 0.3, 0]}
                    scale={1.15}
                    castShadow
                    receiveShadow
                  />
                  <mesh
                    geometry={treeAssets.pineTierGeo}
                    material={treeAssets.pineLeafMat}
                    position={[0, 1.55, 0]}
                    scale={0.88}
                    castShadow
                    receiveShadow
                  />
                  <mesh
                    geometry={treeAssets.pineTierGeo}
                    material={treeAssets.pineLeafMat}
                    position={[0, 2.65, 0]}
                    scale={0.62}
                    castShadow
                    receiveShadow
                  />
                </>
              ) : (
                <>
                  {/* Secondary structural limbs */}
                  <mesh
                    geometry={treeAssets.branchGeo}
                    material={isBirch ? treeAssets.birchBarkMat : treeAssets.oakBarkMat}
                    position={[0.42, 0.4, 0.15]}
                    rotation={[0.2, 0, -0.58]}
                    castShadow
                  />
                  <mesh
                    geometry={treeAssets.branchGeo}
                    material={isBirch ? treeAssets.birchBarkMat : treeAssets.oakBarkMat}
                    position={[-0.38, 0.55, -0.2]}
                    rotation={[-0.25, 0, 0.55]}
                    castShadow
                  />
                  {/* Multi-lobe Organic Crown */}
                  <mesh
                    geometry={treeAssets.canopyLobeGeo}
                    material={leafMat}
                    position={[0, 1.45, 0]}
                    scale={[1.3, 1.05, 1.25]}
                    castShadow
                    receiveShadow
                  />
                  <mesh
                    geometry={treeAssets.canopyLobeGeo}
                    material={treeAssets.oakLeafMatB}
                    position={[0.92, 0.92, 0.42]}
                    scale={[0.95, 0.82, 0.92]}
                    castShadow
                    receiveShadow
                  />
                  <mesh
                    geometry={treeAssets.canopyLobeGeo}
                    material={leafMat}
                    position={[-0.86, 1.05, -0.35]}
                    scale={[0.92, 0.86, 0.95]}
                    castShadow
                    receiveShadow
                  />
                  <mesh
                    geometry={treeAssets.canopyLobeGeo}
                    material={idx % 3 === 0 ? treeAssets.goldenLeafMat : treeAssets.oakLeafMatA}
                    position={[0.15, 2.25, -0.25]}
                    scale={[0.85, 0.72, 0.85]}
                    castShadow
                    receiveShadow
                  />
                </>
              )}
            </group>
          </group>
        );
      })}

      {/* Composite Wooden Park Benches & Vintage Warm Path Lanterns */}
      {benches.map((b, idx) => (
        <group key={idx} position={[b.x, b.y, b.z]} rotation={[0, b.rotY, 0]}>
          {/* Cast-iron bench legs */}
          <mesh position={[-0.75, 0.24, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.48, 0.52]} />
            <meshStandardMaterial color="#2a2f2e" roughness={0.45} metalness={0.78} />
          </mesh>
          <mesh position={[0.75, 0.24, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.48, 0.52]} />
            <meshStandardMaterial color="#2a2f2e" roughness={0.45} metalness={0.78} />
          </mesh>
          {/* Slatted warm cedar seat */}
          <mesh position={[0, 0.46, 0.08]} castShadow receiveShadow>
            <boxGeometry args={[1.76, 0.06, 0.2]} />
            <meshStandardMaterial color="#8c5a37" roughness={0.82} metalness={0.02} />
          </mesh>
          <mesh position={[0, 0.46, -0.14]} castShadow receiveShadow>
            <boxGeometry args={[1.76, 0.06, 0.2]} />
            <meshStandardMaterial color="#825332" roughness={0.82} metalness={0.02} />
          </mesh>
          {/* Angled backrest slats */}
          <mesh position={[0, 0.78, -0.24]} rotation={[-0.2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.76, 0.14, 0.05]} />
            <meshStandardMaterial color="#8c5a37" roughness={0.82} metalness={0.02} />
          </mesh>
          <mesh position={[0, 0.96, -0.28]} rotation={[-0.2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.76, 0.14, 0.05]} />
            <meshStandardMaterial color="#96633d" roughness={0.82} metalness={0.02} />
          </mesh>

          {/* Vintage Cast-Iron Park Lamp beside bench */}
          {b.hasLamp && (
            <group position={[1.42, 0, -0.2]}>
              <mesh position={[0, 0.18, 0]} castShadow>
                <cylinderGeometry args={[0.1, 0.16, 0.36, 8]} />
                <meshStandardMaterial color="#252c2a" roughness={0.42} metalness={0.82} />
              </mesh>
              <mesh position={[0, 1.55, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.07, 2.5, 8]} />
                <meshStandardMaterial color="#252c2a" roughness={0.42} metalness={0.82} />
              </mesh>
              {/* Warm amber lantern globe */}
              <mesh position={[0, 2.94, 0]}>
                <cylinderGeometry args={[0.16, 0.12, 0.34, 6]} />
                <meshStandardMaterial
                  color="#fff0cc"
                  emissive="#ffbd59"
                  emissiveIntensity={0.85}
                  roughness={0.22}
                  metalness={0.1}
                />
              </mesh>
              {/* Lantern cap */}
              <mesh position={[0, 3.19, 0]} castShadow>
                <coneGeometry args={[0.24, 0.18, 6]} />
                <meshStandardMaterial color="#252c2a" roughness={0.38} metalness={0.85} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Instanced Wind-Swaying Grass, Wildflowers, Bushes & Mossy Rocks */}
      <primitive object={grassMesh} />
      <primitive object={flowerAssets.stems} />
      <primitive object={flowerAssets.blooms} />
      <primitive object={shrubsAndRocks.bushes} />
      <primitive object={shrubsAndRocks.rocks} />
    </group>
  );
}
