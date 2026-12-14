import { useMemo } from 'react';
import * as THREE from 'three';
import {
  BRIDGE_HALF_LENGTH,
  distanceToPathXZ,
  distanceToStreamXZ,
  getBridgeLocalCoords,
  groundHeightAt,
  isInWaterZone,
  isOnBridgeFootprint,
  lakeSignedMetric,
  mulberry32,
  PARK_PATH_CURVE,
  PATH_HALF_WIDTH,
  STREAM_HALF_WIDTH,
  walkSurfaceHeightAt,
  WATER_LEVEL,
} from '../pathMath';
import { getProceduralTextures } from '../textures';

/**
 * Rolling green park meadow with carved sandy/pebble lakebed & stream banks,
 * natural winding gravel pathway that cleanly meets the arched wooden bridge,
 * and a majestic multi-layered distant mountain range ringing the horizon.
 */
export function ParkTerrain() {
  const textures = useMemo(() => getProceduralTextures(), []);

  // Rolling meadow ground extending seamlessly to the distant horizon with natural shoreline tinting
  const terrainGeo = useMemo(() => {
    const size = 300;
    const segs = 152;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cLush = new THREE.Color('#5a7e3d');
    const cWarm = new THREE.Color('#809446');
    const cPathEdge = new THREE.Color('#737e45');
    const cShoreSand = new THREE.Color('#b69e74');
    const cDeepBed = new THREE.Color('#4a5f58');
    const cHill = new THREE.Color('#4a6939');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z);
      pos.setY(i, y);

      const dPath = distanceToPathXZ(x, z);
      const dStream = distanceToStreamXZ(x, z);
      const lakeM = lakeSignedMetric(x, z);
      const distCenter = Math.hypot(x, z);
      const sunPatch = (Math.sin(x * 0.08) * Math.cos(z * 0.07) + 1) * 0.5;

      tmp.copy(cLush).lerp(cWarm, sunPatch * 0.55);

      if (dPath < PATH_HALF_WIDTH + 2.2) {
        const edgeMix = 1 - Math.min(1, Math.max(0, (dPath - PATH_HALF_WIDTH) / 2.2));
        tmp.lerp(cPathEdge, edgeMix * 0.65);
      }

      // Sandy pebble bank & dark submerged riverbed/lakebed colors
      if (y < WATER_LEVEL + 0.35 || lakeM < 0.14 || dStream < STREAM_HALF_WIDTH + 1.2) {
        const shoreFactor = THREE.MathUtils.clamp((WATER_LEVEL + 0.35 - y) / 0.55, 0, 1);
        tmp.lerp(cShoreSand, shoreFactor * 0.85);
        if (y < WATER_LEVEL - 0.18) {
          const depthFactor = THREE.MathUtils.clamp((WATER_LEVEL - 0.18 - y) / 0.9, 0, 1);
          tmp.lerp(cDeepBed, depthFactor * 0.82);
        }
      }

      if (distCenter > 55) {
        tmp.lerp(cHill, Math.min(1, (distCenter - 55) / 65) * 0.65);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Winding gravel pathway ribbon hugging the rolling terrain and stopping cleanly at the bridge deck
  const pathGeo = useMemo(() => {
    const lengthSegs = 280;
    const widthSegs = 6;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const rowInsideBridge: boolean[] = [];

    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= lengthSegs; i++) {
      const u = (i % lengthSegs) / lengthSegs;
      PARK_PATH_CURVE.getPointAt(u, pt);
      PARK_PATH_CURVE.getTangentAt(u, tan);
      tan.y = 0;
      tan.normalize();
      right.crossVectors(tan, up).normalize();

      const { along, across } = getBridgeLocalCoords(pt.x, pt.z);
      const isSpan = Math.abs(along) < BRIDGE_HALF_LENGTH - 0.25 && Math.abs(across) < 3.2;
      rowInsideBridge.push(isSpan);

      const wFactor = 1.0 + Math.sin(u * Math.PI * 10) * 0.06;
      const halfW = PATH_HALF_WIDTH * wFactor;

      for (let j = 0; j <= widthSegs; j++) {
        const s = j / widthSegs;
        const lat = (s - 0.5) * 2 * halfW;
        const wx = pt.x + right.x * lat;
        const wz = pt.z + right.z * lat;
        const edgeDip = Math.pow(Math.abs(s - 0.5) * 2, 3) * 0.05;
        const wy = walkSurfaceHeightAt(wx, wz) + 0.005 - edgeDip;

        positions.push(wx, wy, wz);
        uvs.push(s, i / lengthSegs);
      }
    }

    const row = widthSegs + 1;
    for (let i = 0; i < lengthSegs; i++) {
      // Leave clean open gap across the arched wooden bridge so planks sit unobstructed above the stream
      if (rowInsideBridge[i] && rowInsideBridge[i + 1]) continue;
      for (let j = 0; j < widthSegs; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + (j + 1);
        const d = i * row + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Instanced natural edging pebbles bordering the gravel path (skipped along the bridge & stream)
  const edgingPebbles = useMemo(() => {
    const rand = mulberry32(99021);
    const maxCount = 240;
    const geo = new THREE.DodecahedronGeometry(0.14, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: '#a89f91',
      roughness: 0.9,
      metalness: 0.04,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.receiveShadow = true;
    mesh.castShadow = true;

    const dummy = new THREE.Object3D();
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const cTmp = new THREE.Color();

    let placed = 0;
    for (let i = 0; i < maxCount; i++) {
      const u = (i / maxCount + rand() * 0.004) % 1;
      const side = i % 2 === 0 ? 1 : -1;
      PARK_PATH_CURVE.getPointAt(u, pt);
      PARK_PATH_CURVE.getTangentAt(u, tan);
      tan.y = 0;
      tan.normalize();
      right.crossVectors(tan, up).normalize();

      const offset = side * (PATH_HALF_WIDTH + 0.05 + rand() * 0.25);
      const px = pt.x + right.x * offset;
      const pz = pt.z + right.z * offset;

      if (isOnBridgeFootprint(px, pz, 1.3) || isInWaterZone(px, pz, 0.4)) continue;

      const py = groundHeightAt(px, pz) + 0.02;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      dummy.scale.set(0.8 + rand() * 0.9, 0.45 + rand() * 0.35, 0.7 + rand() * 0.8);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);

      cTmp.setHSL(0.09 + (rand() - 0.5) * 0.04, 0.14, 0.52 + rand() * 0.18);
      mesh.setColorAt(placed, cTmp);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    return mesh;
  }, []);

  // Multi-layered distant mountain range ringing the far horizon
  const mountainMeshData = useMemo(() => {
    const buildMountainRing = (
      innerR: number,
      outerR: number,
      baseHeight: number,
      peakHeight: number,
      seed: number,
      lowColor: string,
      highColor: string,
      snowThreshold: number,
    ) => {
      const radialSegs = 96;
      const depthSegs = 6;
      const positions: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];

      const cLow = new THREE.Color(lowColor);
      const cHigh = new THREE.Color(highColor);
      const cSnow = new THREE.Color('#f7ebe0');
      const tmp = new THREE.Color();

      for (let i = 0; i <= radialSegs; i++) {
        const theta = (i / radialSegs) * Math.PI * 2;
        const ridgeWave =
          Math.sin(theta * 3 + seed) * 0.35 +
          Math.sin(theta * 7 - seed * 1.4) * 0.28 +
          Math.sin(theta * 13 + seed * 2.1) * 0.17 +
          Math.cos(theta * 19 + seed * 0.7) * 0.1 +
          0.55;
        const ridge = Math.max(0.12, ridgeWave);

        for (let j = 0; j <= depthSegs; j++) {
          const f = j / depthSegs;
          const r = THREE.MathUtils.lerp(innerR, outerR, f);
          const profile = Math.sin(f * Math.PI);
          const h =
            baseHeight +
            profile * peakHeight * ridge * (0.85 + 0.15 * Math.sin(theta * 29 + j * 1.7));

          positions.push(Math.cos(theta) * r, h, Math.sin(theta) * r);

          const normH = Math.min(1, Math.max(0, (h - baseHeight) / (peakHeight * 1.05)));
          tmp.copy(cLow).lerp(cHigh, normH);
          if (normH > snowThreshold) {
            const snowAmt = THREE.MathUtils.smoothstep(normH, snowThreshold, snowThreshold + 0.22);
            tmp.lerp(cSnow, snowAmt * 0.78);
          }
          colors.push(tmp.r, tmp.g, tmp.b);
        }
      }

      const stride = depthSegs + 1;
      for (let i = 0; i < radialSegs; i++) {
        for (let j = 0; j < depthSegs; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1);
          const d = i * stride + (j + 1);
          indices.push(a, d, b, b, d, c);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const nearFoothills = buildMountainRing(
      105,
      165,
      -2,
      24,
      1.3,
      '#4f664b',
      '#78856d',
      0.99,
    );
    const farPeaks = buildMountainRing(
      148,
      230,
      -4,
      54,
      4.7,
      '#6d7891',
      '#9b9ab0',
      0.66,
    );

    return { nearFoothills, farPeaks };
  }, []);

  return (
    <group>
      {/* Rolling Sunlit Meadow with Carved Lakebed & Stream Banks */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={textures.grassAlbedo}
          bumpMap={textures.grassBump}
          bumpScale={0.08}
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Natural Winding Gravel Pathway meeting the Wooden Bridge */}
      <mesh geometry={pathGeo} receiveShadow>
        <meshStandardMaterial
          map={textures.pathAlbedo}
          bumpMap={textures.pathBump}
          bumpScale={0.09}
          roughness={0.9}
          metalness={0.02}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Natural Path Edging Stones */}
      <primitive object={edgingPebbles} />

      {/* Layered Distant Mountain Ranges */}
      <mesh geometry={mountainMeshData.nearFoothills} receiveShadow={false}>
        <meshStandardMaterial vertexColors roughness={0.95} metalness={0.0} flatShading />
      </mesh>
      <mesh geometry={mountainMeshData.farPeaks} receiveShadow={false}>
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0.0} flatShading />
      </mesh>
    </group>
  );
}
