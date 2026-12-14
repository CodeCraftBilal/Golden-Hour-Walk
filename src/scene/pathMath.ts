import * as THREE from 'three';

/**
 * Deterministic rolling park terrain height, carved lake basin & stream channel,
 * closed scenic winding pathway, arched footbridge, walkable lakeside dock,
 * and whole-park free-roam collision / sliding helpers.
 */

export const PATH_HALF_WIDTH = 1.85;
export const WATER_LEVEL = -0.58;
export const PARK_EXPLORE_RADIUS = 47.0;

// Tranquil park lake centered inside the southern-east meadow basin
export const LAKE_CENTER = new THREE.Vector2(3.2, -1.2);
export const LAKE_RADIUS_X = 12.8;
export const LAKE_RADIUS_Z = 9.4;

// Walkable lakeside wooden pier on the calm eastern cove extending out over the water (-X toward lake center)
export const DOCK_FRAME = {
  anchorX: LAKE_CENTER.x + LAKE_RADIUS_X * 0.96,
  anchorZ: LAKE_CENTER.y + 1.4,
  deckY: WATER_LEVEL + 0.34,
  minLocalX: -3.55, // waterward end (toward lake center)
  maxLocalX: 1.15, // shoreward end (connecting into meadow bank)
  halfWidthZ: 1.12,
};

// Control waypoints for a lush, gently curving ~145m park promenade loop
const RAW_WAYPOINTS: Array<[number, number]> = [
  [0, 24],
  [14, 21],
  [24, 10],
  [26, -6],
  [18, -20],
  [3, -25],
  [-13, -21],
  [-24, -10],
  [-25, 6],
  [-16, 19],
];

function baseMeadowHeight(x: number, z: number): number {
  const broadRolling =
    Math.sin(x * 0.032 + 0.4) * Math.cos(z * 0.028 - 0.3) * 0.7 +
    Math.sin(x * 0.017 - z * 0.019) * 0.48;
  const microUndulation = Math.sin(x * 0.11) * Math.cos(z * 0.095) * 0.1;

  const dist = Math.hypot(x, z);
  const rimLift = Math.max(0, (dist - 44) * 0.14);
  const rimHills =
    rimLift > 0
      ? rimLift * (1.0 + 0.55 * Math.sin(Math.atan2(z, x) * 5.0 + dist * 0.05))
      : 0;

  return broadRolling + microUndulation + rimHills + 0.35;
}

const pathPointsXZ = RAW_WAYPOINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
export const PARK_PATH_CURVE = new THREE.CatmullRomCurve3(pathPointsXZ, true, 'catmullrom', 0.5);
export const PARK_PATH_LENGTH = PARK_PATH_CURVE.getLength();

// Bridge sits right at u = 0.095 (~9m ahead of starting point u = 0.04)
export const BRIDGE_PATH_U = 0.095;
export const BRIDGE_HALF_LENGTH = 4.6;
export const BRIDGE_HALF_WIDTH = 2.05;
export const BRIDGE_ARCH_HEIGHT = 0.92;

const _bridgeCenter = PARK_PATH_CURVE.getPointAt(BRIDGE_PATH_U);
const _bridgeForward = PARK_PATH_CURVE.getTangentAt(BRIDGE_PATH_U).setY(0).normalize();
const _bridgeRight = new THREE.Vector3()
  .crossVectors(_bridgeForward, new THREE.Vector3(0, 1, 0))
  .normalize();

export const BRIDGE_FRAME = {
  center: new THREE.Vector3(
    _bridgeCenter.x,
    baseMeadowHeight(_bridgeCenter.x, _bridgeCenter.z),
    _bridgeCenter.z,
  ),
  forward: _bridgeForward.clone(),
  right: _bridgeRight.clone(),
  yaw: Math.atan2(_bridgeForward.x, _bridgeForward.z),
  abutmentY: baseMeadowHeight(_bridgeCenter.x, _bridgeCenter.z) + 0.06,
};

const bc = BRIDGE_FRAME.center;
const br = BRIDGE_FRAME.right;
const bf = BRIDGE_FRAME.forward;

const STREAM_CONTROL_POINTS = [
  new THREE.Vector3(LAKE_CENTER.x + 2.5, WATER_LEVEL, LAKE_CENTER.y + 3.0),
  new THREE.Vector3(LAKE_CENTER.x + 6.5, WATER_LEVEL, LAKE_CENTER.y + 8.8),
  new THREE.Vector3(
    bc.x - br.x * 7.2 - bf.x * 1.2,
    WATER_LEVEL,
    bc.z - br.z * 7.2 - bf.z * 1.2,
  ),
  new THREE.Vector3(bc.x - br.x * 2.8, WATER_LEVEL, bc.z - br.z * 2.8),
  new THREE.Vector3(bc.x, WATER_LEVEL, bc.z),
  new THREE.Vector3(bc.x + br.x * 3.2, WATER_LEVEL, bc.z + br.z * 3.2),
  new THREE.Vector3(
    bc.x + br.x * 9.5 + bf.x * 2.2,
    WATER_LEVEL,
    bc.z + br.z * 9.5 + bf.z * 2.2,
  ),
  new THREE.Vector3(
    bc.x + br.x * 18.5 - bf.x * 2.5,
    WATER_LEVEL,
    bc.z + br.z * 18.5 - bf.z * 2.5,
  ),
  new THREE.Vector3(
    bc.x + br.x * 30.0 + bf.x * 3.5,
    WATER_LEVEL,
    bc.z + br.z * 30.0 + bf.z * 3.5,
  ),
  new THREE.Vector3(
    bc.x + br.x * 46.0 + bf.x * 1.0,
    WATER_LEVEL,
    bc.z + br.z * 46.0 + bf.z * 1.0,
  ),
];

export const STREAM_CURVE = new THREE.CatmullRomCurve3(STREAM_CONTROL_POINTS, false, 'catmullrom', 0.5);
export const STREAM_HALF_WIDTH = 2.05;

const PATH_SAMPLE_COUNT = 240;
const PATH_SAMPLES: Array<{ x: number; z: number }> = [];
for (let i = 0; i < PATH_SAMPLE_COUNT; i++) {
  const p = PARK_PATH_CURVE.getPointAt(i / PATH_SAMPLE_COUNT);
  PATH_SAMPLES.push({ x: p.x, z: p.z });
}

const STREAM_SAMPLE_COUNT = 160;
const STREAM_SAMPLES: Array<{ x: number; z: number; t: number }> = [];
for (let i = 0; i <= STREAM_SAMPLE_COUNT; i++) {
  const t = i / STREAM_SAMPLE_COUNT;
  const p = STREAM_CURVE.getPointAt(t);
  STREAM_SAMPLES.push({ x: p.x, z: p.z, t });
}

export function lakeSignedMetric(x: number, z: number): number {
  const dx = (x - LAKE_CENTER.x) / LAKE_RADIUS_X;
  const dz = (z - LAKE_CENTER.y) / LAKE_RADIUS_Z;
  const angle = Math.atan2(dz, dx);
  const wobble =
    1.0 +
    0.14 * Math.sin(angle * 2.0 + 0.6) +
    0.08 * Math.cos(angle * 3.0 - 0.8) +
    0.04 * Math.sin(angle * 5.0 + 1.2);
  return Math.hypot(dx, dz) / wobble - 1.0;
}

export function distanceToStreamXZ(x: number, z: number): number {
  let minSq = Infinity;
  for (let i = 0; i < STREAM_SAMPLES.length; i++) {
    const dx = x - STREAM_SAMPLES[i].x;
    const dz = z - STREAM_SAMPLES[i].z;
    const sq = dx * dx + dz * dz;
    if (sq < minSq) minSq = sq;
  }
  return Math.sqrt(minSq);
}

export function distanceToPathXZ(x: number, z: number): number {
  let minSq = Infinity;
  for (let i = 0; i < PATH_SAMPLES.length; i++) {
    const dx = x - PATH_SAMPLES[i].x;
    const dz = z - PATH_SAMPLES[i].z;
    const sq = dx * dx + dz * dz;
    if (sq < minSq) minSq = sq;
  }
  return Math.sqrt(minSq);
}

export function getBridgeLocalCoords(x: number, z: number): { along: number; across: number } {
  const dx = x - BRIDGE_FRAME.center.x;
  const dz = z - BRIDGE_FRAME.center.z;
  const along = dx * BRIDGE_FRAME.forward.x + dz * BRIDGE_FRAME.forward.z;
  const across = dx * BRIDGE_FRAME.right.x + dz * BRIDGE_FRAME.right.z;
  return { along, across };
}

export function isOnBridgeFootprint(x: number, z: number, margin = 0): boolean {
  const { along, across } = getBridgeLocalCoords(x, z);
  return (
    Math.abs(along) <= BRIDGE_HALF_LENGTH + margin &&
    Math.abs(across) <= BRIDGE_HALF_WIDTH + margin
  );
}

export function isOnDockFootprint(x: number, z: number, margin = 0): boolean {
  const lx = x - DOCK_FRAME.anchorX;
  const lz = z - DOCK_FRAME.anchorZ;
  return (
    lx >= DOCK_FRAME.minLocalX - margin &&
    lx <= DOCK_FRAME.maxLocalX + margin &&
    Math.abs(lz) <= DOCK_FRAME.halfWidthZ + margin
  );
}

export function isInWaterZone(x: number, z: number, shorelinePad = 0.65): boolean {
  const lakeM = lakeSignedMetric(x, z);
  if (lakeM < shorelinePad / 10.0) return true;
  if (distanceToStreamXZ(x, z) < STREAM_HALF_WIDTH + shorelinePad) return true;
  return false;
}

export function groundHeightAt(x: number, z: number): number {
  let h = baseMeadowHeight(x, z);

  const lakeM = lakeSignedMetric(x, z);
  if (lakeM < 0.34) {
    const t = THREE.MathUtils.clamp((0.34 - lakeM) / 0.56, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    const basinFloor = WATER_LEVEL - 1.15;
    h = THREE.MathUtils.lerp(h, basinFloor, smooth);
  }

  const dStream = distanceToStreamXZ(x, z);
  const channelBank = STREAM_HALF_WIDTH + 2.25;
  if (dStream < channelBank) {
    const t = THREE.MathUtils.clamp((channelBank - dStream) / (channelBank - 0.65), 0, 1);
    const smooth = t * t * (3 - 2 * t);
    const streamBed = WATER_LEVEL - 0.78;
    h = Math.min(h, THREE.MathUtils.lerp(h, streamBed, smooth));
  }

  return h;
}

export function bridgeDeckHeightAtAlong(along: number): number {
  const norm = THREE.MathUtils.clamp(along / BRIDGE_HALF_LENGTH, -1, 1);
  const arch = 0.5 * (1 + Math.cos(norm * Math.PI));
  return BRIDGE_FRAME.abutmentY + arch * BRIDGE_ARCH_HEIGHT;
}

/**
 * Elevation for walkable surfaces anywhere in the park:
 * supports the rolling meadow, gravel path, arched wooden footbridge, and wooden lakeside pier!
 */
export function walkSurfaceHeightAt(x: number, z: number): number {
  // Check arched wooden footbridge first
  const { along, across } = getBridgeLocalCoords(x, z);
  const rampOuter = BRIDGE_HALF_LENGTH + 1.4;
  if (Math.abs(along) < rampOuter && Math.abs(across) < BRIDGE_HALF_WIDTH + 0.8) {
    const groundY = groundHeightAt(x, z) + 0.05;
    if (Math.abs(along) <= BRIDGE_HALF_LENGTH) {
      return bridgeDeckHeightAtAlong(along) + 0.04;
    }
    const blend = 1 - (Math.abs(along) - BRIDGE_HALF_LENGTH) / 1.4;
    const smooth = blend * blend * (3 - 2 * blend);
    return THREE.MathUtils.lerp(groundY, BRIDGE_FRAME.abutmentY + 0.04, smooth);
  }

  // Check wooden lakeside pier
  if (isOnDockFootprint(x, z, 0.15)) {
    const gY = groundHeightAt(x, z) + 0.05;
    return Math.max(gY, DOCK_FRAME.deckY);
  }

  return groundHeightAt(x, z) + 0.05;
}

/**
 * Checks whether a character can stand at (x, z) during whole-park free-roam exploration.
 * Allows the entire meadow, gravel trail, arched wooden bridge over the stream, and lakeside pier,
 * while preventing walking into deep lake/stream water or beyond the park hills.
 */
export function isWalkableParkPoint(x: number, z: number): boolean {
  if (Math.hypot(x, z) > PARK_EXPLORE_RADIUS) return false;

  // Always walkable on the arched wooden bridge (within the handrails!)
  const { along, across } = getBridgeLocalCoords(x, z);
  if (Math.abs(along) <= BRIDGE_HALF_LENGTH + 0.35 && Math.abs(across) <= BRIDGE_HALF_WIDTH - 0.25) {
    return true;
  }

  // Always walkable on the wooden lakeside dock!
  if (isOnDockFootprint(x, z, -0.15)) {
    return true;
  }

  // Prevent walking sideways off the bridge railing into the stream
  if (Math.abs(along) <= BRIDGE_HALF_LENGTH && Math.abs(across) <= BRIDGE_HALF_WIDTH + 0.35) {
    return false;
  }

  // Keep out of deep water (allow wading right up to the sandy shore)
  const groundY = groundHeightAt(x, z);
  if (groundY < WATER_LEVEL + 0.06) return false;

  return true;
}

/**
 * Resolves free-roam movement from (prevX, prevZ) -> (targetX, targetZ) with smooth
 * axis-sliding along lake shores, stream banks, bridge railings, and park edges.
 */
export function resolveParkMove(
  prevX: number,
  prevZ: number,
  targetX: number,
  targetZ: number,
  outXZ: { x: number; z: number },
): void {
  if (isWalkableParkPoint(targetX, targetZ)) {
    outXZ.x = targetX;
    outXZ.z = targetZ;
    return;
  }
  // Try sliding smoothly along X or Z independently so shores feel natural
  if (isWalkableParkPoint(targetX, prevZ)) {
    outXZ.x = targetX;
    outXZ.z = prevZ;
    return;
  }
  if (isWalkableParkPoint(prevX, targetZ)) {
    outXZ.x = prevX;
    outXZ.z = targetZ;
    return;
  }
  // Stay put if cornered
  outXZ.x = prevX;
  outXZ.z = prevZ;
}

/**
 * Finds the nearest normalized trail progress `u` (0..1) to an arbitrary world point,
 * used when smoothly transitioning back from Free-Roam into Auto Trail mode.
 */
export function findNearestPathProgress(x: number, z: number): number {
  let bestIdx = 0;
  let minSq = Infinity;
  for (let i = 0; i < PATH_SAMPLES.length; i++) {
    const dx = x - PATH_SAMPLES[i].x;
    const dz = z - PATH_SAMPLES[i].z;
    const sq = dx * dx + dz * dz;
    if (sq < minSq) {
      minSq = sq;
      bestIdx = i;
    }
  }
  return bestIdx / PATH_SAMPLES.length;
}

const _up = new THREE.Vector3(0, 1, 0);

export function samplePathFrame(
  uRaw: number,
  outPos: THREE.Vector3,
  outForward: THREE.Vector3,
  outRight: THREE.Vector3,
): void {
  const u = ((uRaw % 1) + 1) % 1;
  PARK_PATH_CURVE.getPointAt(u, outPos);
  PARK_PATH_CURVE.getTangentAt(u, outForward);

  outForward.y = 0;
  if (outForward.lengthSq() < 1e-6) {
    outForward.set(0, 0, -1);
  } else {
    outForward.normalize();
  }

  outRight.crossVectors(outForward, _up).normalize();
  outPos.y = walkSurfaceHeightAt(outPos.x, outPos.z);
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
