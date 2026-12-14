import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BRIDGE_FRAME,
  BRIDGE_HALF_LENGTH,
  BRIDGE_HALF_WIDTH,
  bridgeDeckHeightAtAlong,
  DOCK_FRAME,
  groundHeightAt,
  LAKE_CENTER,
  LAKE_RADIUS_X,
  LAKE_RADIUS_Z,
  lakeSignedMetric,
  mulberry32,
  STREAM_CURVE,
  STREAM_HALF_WIDTH,
  WATER_LEVEL,
} from '../pathMath';
import { getProceduralTextures } from '../textures';

/**
 * Animated sunlit park lake, flowing stream crossing beneath the trail,
 * handcrafted arched wooden footbridge with warm lanterns, wooden lakeside pier,
 * floating lily pads with blossoms, swaying shoreline reeds/cattails, and river stones.
 */
export function WaterAndBridge() {
  const textures = useMemo(() => getProceduralTextures(), []);
  const waterTimeRef = useRef({ value: 0 });
  const lilyGroupRef = useRef<THREE.Group>(null);

  // ---------------- ANIMATED PBR LAKE WATER ----------------
  const { lakeGeo, lakeMat } = useMemo(() => {
    const radialSegs = 72;
    const rings = 14;
    const positions: number[] = [LAKE_CENTER.x, WATER_LEVEL, LAKE_CENTER.y];
    const uvs: number[] = [0.5, 0.5];
    const indices: number[] = [];

    for (let r = 1; r <= rings; r++) {
      const rf = (r / rings) * 1.16; // extend slightly past shoreline so banks hide seam cleanly
      for (let i = 0; i < radialSegs; i++) {
        const ang = (i / radialSegs) * Math.PI * 2;
        const wobble =
          1.0 +
          0.14 * Math.sin(ang * 2.0 + 0.6) +
          0.08 * Math.cos(ang * 3.0 - 0.8) +
          0.04 * Math.sin(ang * 5.0 + 1.2);
        const x = LAKE_CENTER.x + Math.cos(ang) * LAKE_RADIUS_X * wobble * rf;
        const z = LAKE_CENTER.y + Math.sin(ang) * LAKE_RADIUS_Z * wobble * rf;
        positions.push(x, WATER_LEVEL, z);
        uvs.push(0.5 + Math.cos(ang) * 0.5 * rf, 0.5 + Math.sin(ang) * 0.5 * rf);
      }
    }

    for (let i = 0; i < radialSegs; i++) {
      const next = (i + 1) % radialSegs;
      indices.push(0, 1 + next, 1 + i);
    }
    for (let r = 1; r < rings; r++) {
      const ringA = 1 + (r - 1) * radialSegs;
      const ringB = 1 + r * radialSegs;
      for (let i = 0; i < radialSegs; i++) {
        const next = (i + 1) % radialSegs;
        indices.push(ringA + i, ringA + next, ringB + i);
        indices.push(ringA + next, ringB + next, ringB + i);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: '#3493a8',
      roughness: 0.12,
      metalness: 0.16,
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 1.45,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterTimeRef.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWaterTime;
           varying vec3 vWaterWorld;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float w1 = sin(position.x * 0.85 + uWaterTime * 1.6) * cos(position.z * 0.72 - uWaterTime * 1.25);
           float w2 = sin((position.x - position.z) * 1.45 + uWaterTime * 2.1);
           transformed.y += (w1 * 0.022 + w2 * 0.012);
           vWaterWorld = transformed;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWaterTime;
           varying vec3 vWaterWorld;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float shimmer = sin(vWaterWorld.x * 2.4 + uWaterTime * 2.4) * cos(vWaterWorld.z * 2.1 - uWaterTime * 1.9);
           float glint = smoothstep(0.62, 0.96, shimmer);
           vec3 shallowCol = vec3(0.28, 0.68, 0.72);
           vec3 deepCol = vec3(0.11, 0.42, 0.56);
           float radial = length((vWaterWorld.xz - vec2(${LAKE_CENTER.x.toFixed(2)}, ${LAKE_CENTER.y.toFixed(2)})) / vec2(${LAKE_RADIUS_X.toFixed(2)}, ${LAKE_RADIUS_Z.toFixed(2)}));
           diffuseColor.rgb = mix(deepCol, shallowCol, smoothstep(0.25, 0.95, radial));
           diffuseColor.rgb += vec3(0.32, 0.28, 0.18) * glint * 0.45;`,
        );
    };

    return { lakeGeo: geo, lakeMat: mat };
  }, []);

  // ---------------- ANIMATED FLOWING STREAM RIBBON ----------------
  const { streamGeo, streamMat } = useMemo(() => {
    const lengthSegs = 120;
    const widthSegs = 6;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= lengthSegs; i++) {
      const t = i / lengthSegs;
      STREAM_CURVE.getPointAt(t, pt);
      STREAM_CURVE.getTangentAt(t, tan);
      tan.y = 0;
      tan.normalize();
      right.crossVectors(tan, up).normalize();

      // Stream widens organically near mouth and narrows playfully under the bridge
      const halfW = (STREAM_HALF_WIDTH + 0.42) * (1.0 + 0.14 * Math.sin(t * Math.PI * 5));
      for (let j = 0; j <= widthSegs; j++) {
        const s = j / widthSegs;
        const lat = (s - 0.5) * 2 * halfW;
        positions.push(pt.x + right.x * lat, WATER_LEVEL + 0.008, pt.z + right.z * lat);
        uvs.push(s, t * 14);
      }
    }

    const stride = widthSegs + 1;
    for (let i = 0; i < lengthSegs; i++) {
      for (let j = 0; j < widthSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: '#46a8bd',
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.85,
      envMapIntensity: 1.35,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterTimeRef.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWaterTime;
           varying vec2 vStreamUv;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vStreamUv = uv;
           transformed.y += sin(uv.y * 5.0 - uWaterTime * 4.2 + uv.x * 3.0) * 0.014;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWaterTime;
           varying vec2 vStreamUv;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float flow1 = sin(vStreamUv.y * 6.5 - uWaterTime * 4.8 + sin(vStreamUv.x * 6.0) * 1.4);
           float flow2 = cos(vStreamUv.y * 11.0 - uWaterTime * 6.2 - vStreamUv.x * 5.0);
           float foam = smoothstep(0.68, 0.96, (flow1 + flow2) * 0.5);
           float bankFoam = smoothstep(0.36, 0.5, abs(vStreamUv.x - 0.5)) * 0.45;
           diffuseColor.rgb = mix(vec3(0.2, 0.62, 0.72), vec3(0.45, 0.82, 0.86), 0.5 + 0.5 * flow1);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.97, 1.0), clamp(foam * 0.42 + bankFoam * 0.55, 0.0, 0.72));`,
        );
    };

    return { streamGeo: geo, streamMat: mat };
  }, []);

  // ---------------- ARCHED WOODEN FOOTBRIDGE GEOMETRY ----------------
  const bridgeData = useMemo(() => {
    const plankCount = 29;
    const planks: Array<{ z: number; y: number; pitch: number; shade: number }> = [];
    for (let i = 0; i < plankCount; i++) {
      const f = i / (plankCount - 1);
      const z = THREE.MathUtils.lerp(-BRIDGE_HALF_LENGTH, BRIDGE_HALF_LENGTH, f);
      const y = bridgeDeckHeightAtAlong(z);
      const yNext = bridgeDeckHeightAtAlong(Math.min(BRIDGE_HALF_LENGTH, z + 0.15));
      const yPrev = bridgeDeckHeightAtAlong(Math.max(-BRIDGE_HALF_LENGTH, z - 0.15));
      const slope = (yNext - yPrev) / 0.3;
      planks.push({
        z,
        y,
        pitch: -Math.atan(slope),
        shade: 0.92 + ((i * 37) % 10) * 0.016,
      });
    }

    // Curved arch stringers & smooth top/mid handrails via TubeGeometry
    const makeArchCurve = (xOffset: number, yOffset: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const f = i / 16;
        const z = THREE.MathUtils.lerp(-BRIDGE_HALF_LENGTH - 0.15, BRIDGE_HALF_LENGTH + 0.15, f);
        pts.push(new THREE.Vector3(xOffset, bridgeDeckHeightAtAlong(z) + yOffset, z));
      }
      return new THREE.CatmullRomCurve3(pts);
    };

    const leftHandrailGeo = new THREE.TubeGeometry(
      makeArchCurve(BRIDGE_HALF_WIDTH - 0.08, 0.94),
      28,
      0.055,
      8,
      false,
    );
    const rightHandrailGeo = new THREE.TubeGeometry(
      makeArchCurve(-(BRIDGE_HALF_WIDTH - 0.08), 0.94),
      28,
      0.055,
      8,
      false,
    );
    const leftMidRailGeo = new THREE.TubeGeometry(
      makeArchCurve(BRIDGE_HALF_WIDTH - 0.08, 0.48),
      24,
      0.032,
      6,
      false,
    );
    const rightMidRailGeo = new THREE.TubeGeometry(
      makeArchCurve(-(BRIDGE_HALF_WIDTH - 0.08), 0.48),
      24,
      0.032,
      6,
      false,
    );
    const leftBeamGeo = new THREE.TubeGeometry(
      makeArchCurve(BRIDGE_HALF_WIDTH - 0.25, -0.14),
      24,
      0.13,
      8,
      false,
    );
    const rightBeamGeo = new THREE.TubeGeometry(
      makeArchCurve(-(BRIDGE_HALF_WIDTH - 0.25), -0.14),
      24,
      0.13,
      8,
      false,
    );

    const postZs = [-4.45, -3.0, -1.5, 0, 1.5, 3.0, 4.45];

    return {
      planks,
      postZs,
      leftHandrailGeo,
      rightHandrailGeo,
      leftMidRailGeo,
      rightMidRailGeo,
      leftBeamGeo,
      rightBeamGeo,
    };
  }, []);

  // ---------------- SHORELINE REEDS, RIVER STONES & LILY PADS ----------------
  const shoreDetails = useMemo(() => {
    const rand = mulberry32(30917);

    // Floating lily pads with occasional lotus blossoms on the lake
    const lilies: Array<{ x: number; z: number; scale: number; rot: number; hasFlower: boolean; phase: number }> = [];
    for (let i = 0; i < 18; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 0.42 + rand() * 0.42;
      const x = LAKE_CENTER.x + Math.cos(ang) * LAKE_RADIUS_X * dist;
      const z = LAKE_CENTER.y + Math.sin(ang) * LAKE_RADIUS_Z * dist;
      if (lakeSignedMetric(x, z) > -0.12) continue;
      lilies.push({
        x,
        z,
        scale: 0.72 + rand() * 0.65,
        rot: rand() * Math.PI * 2,
        hasFlower: i % 3 === 0,
        phase: rand() * Math.PI * 2,
      });
    }

    // Shoreline reeds & cattails around lake & stream banks
    const reedPositions: Array<{ x: number; y: number; z: number; h: number; rot: number; hasCattail: boolean }> = [];
    for (let i = 0; i < 68; i++) {
      const ang = (i / 68) * Math.PI * 2 + (rand() - 0.5) * 0.12;
      // Leave small opening where the wooden lakeside dock sits (east-north shore)
      if (Math.abs(ang - 0.15) < 0.25) continue;
      const wobble =
        1.0 +
        0.14 * Math.sin(ang * 2.0 + 0.6) +
        0.08 * Math.cos(ang * 3.0 - 0.8) +
        0.04 * Math.sin(ang * 5.0 + 1.2);
      const rFactor = 0.96 + rand() * 0.12;
      const x = LAKE_CENTER.x + Math.cos(ang) * LAKE_RADIUS_X * wobble * rFactor;
      const z = LAKE_CENTER.y + Math.sin(ang) * LAKE_RADIUS_Z * wobble * rFactor;
      reedPositions.push({
        x,
        y: groundHeightAt(x, z),
        z,
        h: 0.75 + rand() * 0.65,
        rot: rand() * Math.PI * 2,
        hasCattail: rand() > 0.45,
      });
    }

    // Smooth wet river boulders along the stream banks & shoreline
    const riverStones: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < 44; i++) {
      const t = 0.08 + (i / 44) * 0.84;
      STREAM_CURVE.getPointAt(t, pt);
      STREAM_CURVE.getTangentAt(t, tan);
      tan.y = 0;
      tan.normalize();
      right.crossVectors(tan, up).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * (STREAM_HALF_WIDTH - 0.15 + rand() * 0.85);
      const x = pt.x + right.x * lat;
      const z = pt.z + right.z * lat;
      // Skip directly inside bridge abutment footprint
      if (Math.hypot(x - BRIDGE_FRAME.center.x, z - BRIDGE_FRAME.center.z) < 3.6) continue;
      riverStones.push({
        x,
        y: Math.max(groundHeightAt(x, z), WATER_LEVEL - 0.12),
        z,
        sx: 0.28 + rand() * 0.45,
        sy: 0.18 + rand() * 0.25,
        sz: 0.26 + rand() * 0.4,
        rot: rand() * Math.PI * 2,
      });
    }

    return { lilies, reedPositions, riverStones };
  }, []);

  // Instanced reeds & river boulders for 60fps performance
  const { reedStemsMesh, cattailHeadsMesh, riverStoneMesh } = useMemo(() => {
    const stemGeo = new THREE.CylinderGeometry(0.015, 0.024, 1.0, 5);
    stemGeo.translate(0, 0.5, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#4d7a39', roughness: 0.82 });

    const headGeo = new THREE.CapsuleGeometry(0.036, 0.16, 5, 8);
    const headMat = new THREE.MeshStandardMaterial({ color: '#5c3b24', roughness: 0.9 });

    const stoneGeo = new THREE.DodecahedronGeometry(0.55, 1);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#7c817c',
      roughness: 0.58,
      metalness: 0.05,
    });

    const totalBlades = shoreDetails.reedPositions.length * 3;
    const stems = new THREE.InstancedMesh(stemGeo, stemMat, totalBlades);
    const heads = new THREE.InstancedMesh(headGeo, headMat, shoreDetails.reedPositions.length);
    const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, shoreDetails.riverStones.length);
    stones.castShadow = true;
    stones.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let bladeIdx = 0;
    let headIdx = 0;
    shoreDetails.reedPositions.forEach((r, idx) => {
      for (let b = 0; b < 3; b++) {
        const ox = Math.cos(r.rot + b * 2.1) * 0.14;
        const oz = Math.sin(r.rot + b * 2.1) * 0.14;
        const h = r.h * (0.85 + b * 0.12);
        dummy.position.set(r.x + ox, r.y - 0.08, r.z + oz);
        dummy.rotation.set((b - 1) * 0.1, r.rot + b, (idx % 2 === 0 ? 1 : -1) * 0.08);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        stems.setMatrixAt(bladeIdx++, dummy.matrix);
      }
      if (r.hasCattail) {
        dummy.position.set(r.x, r.y + r.h * 0.85, r.z);
        dummy.rotation.set(0.06, r.rot, 0.05);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        heads.setMatrixAt(headIdx++, dummy.matrix);
      }
    });
    stems.count = bladeIdx;
    heads.count = headIdx;
    stems.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    stems.computeBoundingSphere();
    heads.computeBoundingSphere();

    const cTmp = new THREE.Color();
    shoreDetails.riverStones.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0.15, s.rot, 0.1);
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      stones.setMatrixAt(i, dummy.matrix);
      cTmp.setHSL(0.1, 0.08, 0.42 + (i % 5) * 0.04);
      stones.setColorAt(i, cTmp);
    });
    stones.instanceMatrix.needsUpdate = true;
    if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
    stones.computeBoundingSphere();

    return { reedStemsMesh: stems, cattailHeadsMesh: heads, riverStoneMesh: stones };
  }, [shoreDetails]);

  // Shared wood & stone bridge materials
  const bridgeMats = useMemo(() => {
    return {
      plank: new THREE.MeshStandardMaterial({
        map: textures.woodPlankAlbedo,
        bumpMap: textures.woodPlankBump,
        bumpScale: 0.06,
        color: '#b88254',
        roughness: 0.82,
        metalness: 0.02,
      }),
      timberDark: new THREE.MeshStandardMaterial({
        map: textures.woodPlankAlbedo,
        color: '#734b2e',
        roughness: 0.88,
        metalness: 0.02,
      }),
      stone: new THREE.MeshStandardMaterial({
        color: '#8f897e',
        roughness: 0.92,
        metalness: 0.03,
      }),
      iron: new THREE.MeshStandardMaterial({
        color: '#2b302e',
        roughness: 0.42,
        metalness: 0.8,
      }),
      lanternGlow: new THREE.MeshStandardMaterial({
        color: '#fff3d6',
        emissive: '#ffbe5c',
        emissiveIntensity: 0.95,
        roughness: 0.2,
      }),
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      lakeGeo.dispose();
      lakeMat.dispose();
      streamGeo.dispose();
      streamMat.dispose();
      bridgeData.leftHandrailGeo.dispose();
      bridgeData.rightHandrailGeo.dispose();
      bridgeData.leftMidRailGeo.dispose();
      bridgeData.rightMidRailGeo.dispose();
      bridgeData.leftBeamGeo.dispose();
      bridgeData.rightBeamGeo.dispose();
      reedStemsMesh.geometry.dispose();
      (reedStemsMesh.material as THREE.Material).dispose();
      cattailHeadsMesh.geometry.dispose();
      (cattailHeadsMesh.material as THREE.Material).dispose();
      riverStoneMesh.geometry.dispose();
      (riverStoneMesh.material as THREE.Material).dispose();
      Object.values(bridgeMats).forEach((m) => m.dispose());
    };
  }, [
    lakeGeo,
    lakeMat,
    streamGeo,
    streamMat,
    bridgeData,
    reedStemsMesh,
    cattailHeadsMesh,
    riverStoneMesh,
    bridgeMats,
  ]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    waterTimeRef.current.value = t;
    if (lilyGroupRef.current) {
      lilyGroupRef.current.position.y = WATER_LEVEL + 0.028 + Math.sin(t * 1.6) * 0.014;
    }
  });

  // Lakeside dock position synced directly with DOCK_FRAME for walkable free-roam alignment
  const dockX = DOCK_FRAME.anchorX;
  const dockZ = DOCK_FRAME.anchorZ;

  return (
    <group>
      {/* Tranquil Shimmering Park Lake */}
      <mesh geometry={lakeGeo} material={lakeMat} receiveShadow renderOrder={2} />

      {/* Sparkling Flowing Stream passing under the Bridge */}
      <mesh geometry={streamGeo} material={streamMat} receiveShadow renderOrder={2} />

      {/* Floating Lily Pads & Lotus Blossoms */}
      <group ref={lilyGroupRef} position={[0, WATER_LEVEL + 0.03, 0]}>
        {shoreDetails.lilies.map((lily, idx) => (
          <group
            key={idx}
            position={[lily.x, 0, lily.z]}
            rotation={[0, lily.rot, 0]}
            scale={lily.scale}
          >
            {/* Notched Green Lily Pad */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[0.38, 16, 0.25, Math.PI * 1.85]} />
              <meshStandardMaterial color="#488a45" roughness={0.62} metalness={0.02} />
            </mesh>
            {/* Delicate Pink / Cream Water Lily Blossom */}
            {lily.hasFlower && (
              <group position={[0.04, 0.05, 0.02]}>
                <mesh position={[0, 0.02, 0]}>
                  <dodecahedronGeometry args={[0.085, 0]} />
                  <meshStandardMaterial
                    color={idx % 2 === 0 ? '#ffd2dc' : '#fff8e6'}
                    roughness={0.55}
                  />
                </mesh>
                <mesh position={[0, 0.06, 0]}>
                  <sphereGeometry args={[0.036, 8, 8]} />
                  <meshStandardMaterial color="#f5c942" roughness={0.5} />
                </mesh>
              </group>
            )}
          </group>
        ))}
      </group>

      {/* Swaying Shoreline Cattails & Smooth River Stones */}
      <primitive object={reedStemsMesh} />
      <primitive object={cattailHeadsMesh} />
      <primitive object={riverStoneMesh} />

      {/* Rustic Wooden Lakeside Pier / Dock */}
      <group position={[dockX, WATER_LEVEL + 0.28, dockZ]} rotation={[0, -Math.PI * 0.5, 0]}>
        {/* Timber Support Pilings */}
        {[
          [-1.05, -0.75],
          [1.05, -0.75],
          [-1.05, 1.35],
          [1.05, 1.35],
          [-1.05, 3.25],
          [1.05, 3.25],
        ].map(([px, pz], idx) => (
          <mesh key={idx} material={bridgeMats.timberDark} position={[px, -0.42, pz]} castShadow>
            <cylinderGeometry args={[0.095, 0.11, 1.65, 10]} />
          </mesh>
        ))}
        {/* Dock Joist Beams */}
        <mesh material={bridgeMats.timberDark} position={[-0.9, -0.06, 1.25]} castShadow>
          <boxGeometry args={[0.14, 0.14, 4.4]} />
        </mesh>
        <mesh material={bridgeMats.timberDark} position={[0.9, -0.06, 1.25]} castShadow>
          <boxGeometry args={[0.14, 0.14, 4.4]} />
        </mesh>
        {/* Horizontal Weathered Cedar Dock Planks */}
        {Array.from({ length: 13 }).map((_, idx) => (
          <mesh
            key={idx}
            material={bridgeMats.plank}
            position={[0, 0.04, -0.8 + idx * 0.34]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[2.35, 0.065, 0.29]} />
          </mesh>
        ))}
        {/* End Mooring Bollards */}
        <mesh material={bridgeMats.timberDark} position={[-1.02, 0.34, 3.25]} castShadow>
          <cylinderGeometry args={[0.095, 0.105, 0.65, 10]} />
        </mesh>
        <mesh material={bridgeMats.timberDark} position={[1.02, 0.34, 3.25]} castShadow>
          <cylinderGeometry args={[0.095, 0.105, 0.65, 10]} />
        </mesh>
      </group>

      {/* HANDCRAFTED ARCHED WOODEN FOOTBRIDGE SPANNING OVER THE STREAM */}
      <group
        position={[BRIDGE_FRAME.center.x, 0, BRIDGE_FRAME.center.z]}
        rotation={[0, BRIDGE_FRAME.yaw, 0]}
      >
        {/* Anchored Stone Masonry Abutments at Both Ends */}
        {[-BRIDGE_HALF_LENGTH - 0.18, BRIDGE_HALF_LENGTH + 0.18].map((az, idx) => (
          <group key={idx} position={[0, BRIDGE_FRAME.abutmentY - 0.45, az]}>
            <mesh material={bridgeMats.stone} castShadow receiveShadow>
              <boxGeometry args={[BRIDGE_HALF_WIDTH * 2 + 0.5, 1.15, 1.05]} />
            </mesh>
            {/* Flared Stone Wing Walls */}
            <mesh
              material={bridgeMats.stone}
              position={[BRIDGE_HALF_WIDTH + 0.16, 0.55, 0]}
              castShadow
            >
              <boxGeometry args={[0.42, 0.55, 0.95]} />
            </mesh>
            <mesh
              material={bridgeMats.stone}
              position={[-(BRIDGE_HALF_WIDTH + 0.16), 0.55, 0]}
              castShadow
            >
              <boxGeometry args={[0.42, 0.55, 0.95]} />
            </mesh>
          </group>
        ))}

        {/* Curved Heavy Timber Arch Support Beams */}
        <mesh geometry={bridgeData.leftBeamGeo} material={bridgeMats.timberDark} castShadow />
        <mesh geometry={bridgeData.rightBeamGeo} material={bridgeMats.timberDark} castShadow />

        {/* Individual Arched Cedar Deck Planks */}
        {bridgeData.planks.map((p, idx) => (
          <mesh
            key={idx}
            material={bridgeMats.plank}
            position={[0, p.y - 0.015, p.z]}
            rotation={[p.pitch, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[BRIDGE_HALF_WIDTH * 2, 0.085, 0.28]} />
          </mesh>
        ))}

        {/* Sweeping Curved Handrails & Mid-Rails */}
        <mesh geometry={bridgeData.leftHandrailGeo} material={bridgeMats.timberDark} castShadow />
        <mesh geometry={bridgeData.rightHandrailGeo} material={bridgeMats.timberDark} castShadow />
        <mesh geometry={bridgeData.leftMidRailGeo} material={bridgeMats.plank} castShadow />
        <mesh geometry={bridgeData.rightMidRailGeo} material={bridgeMats.plank} castShadow />

        {/* Turned Timber Balustrade Posts & Entrance Lanterns */}
        {bridgeData.postZs.map((pz, idx) => {
          const deckY = bridgeDeckHeightAtAlong(pz);
          const isEndPost = idx === 0 || idx === bridgeData.postZs.length - 1;
          return (
            <group key={idx}>
              {[BRIDGE_HALF_WIDTH - 0.08, -(BRIDGE_HALF_WIDTH - 0.08)].map((px, sideIdx) => (
                <group key={sideIdx} position={[px, deckY, pz]}>
                  <mesh
                    material={bridgeMats.timberDark}
                    position={[0, isEndPost ? 0.54 : 0.48, 0]}
                    castShadow
                  >
                    <boxGeometry
                      args={[isEndPost ? 0.16 : 0.1, isEndPost ? 1.12 : 0.98, isEndPost ? 0.16 : 0.1]}
                    />
                  </mesh>
                  {/* Warm Glowing Post Lanterns on the 4 Entrance Pillars */}
                  {isEndPost && (
                    <group position={[0, 1.18, 0]}>
                      <mesh material={bridgeMats.iron} position={[0, -0.05, 0]}>
                        <boxGeometry args={[0.2, 0.06, 0.2]} />
                      </mesh>
                      <mesh material={bridgeMats.lanternGlow} position={[0, 0.09, 0]}>
                        <cylinderGeometry args={[0.095, 0.08, 0.22, 6]} />
                      </mesh>
                      <mesh material={bridgeMats.iron} position={[0, 0.24, 0]}>
                        <coneGeometry args={[0.15, 0.11, 6]} />
                      </mesh>
                    </group>
                  )}
                </group>
              ))}
            </group>
          );
        })}
      </group>
    </group>
  );
}
