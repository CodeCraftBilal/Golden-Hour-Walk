import * as THREE from 'three';

/**
 * Deterministic rolling park terrain height, carved lake basin & stream channel,
 * closed scenic winding pathway, and arched footbridge surface math.
 */

export const PATH_HALF_WIDTH = 1.85;
export const WATER_LEVEL = -0.58;

// Tranquil park lake centered inside the southern-east meadow basin
export const LAKE_CENTER = new THREE.Vector2(3.2, -1.2);
export const LAKE_RADIUS_X = 12.8;
export const LAKE_RADIUS_Z = 9.4;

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

// Base rolling meadow height before water basin carving (used for path curve reference)
function baseMeadowHeight(x: number, z: number): number {
  const broadRolling =
    Math.sin(x * 0.032 + 0.4) * Math.cos(z * 0.028 - 0.3) * 0.7 +
    Math.sin(x * 0.017 - z * 0.019) * 0.48;
  const microUndulation = Math.sin(x * 0.11) * Math.cos(z * 0.095) * 0.1;

  // Rise softly into foothills far from the park loop (radius > 44m)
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

// Bridge sits right at u = 0.095 (~9m ahead of starting point u = 0.04 so it's immediately visible!)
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

// Stream winds out of the southern-east shore of the lake, crosses perpendicularly UNDER the bridge,
// and meanders into the distant sunlit meadow!
const bc = BRIDGE_FRAME.center;
const br = BRIDGE_FRAME.right; // Perpendicular to bridge deck!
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

// Pre-sampled dense arrays for fast distance queries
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

/**
 * Signed organic radial value for the park lake:
 * < 0 inside lake shoreline, 0 at water's edge, > 0 outside.
 */
export function lakeSignedMetric(x: number, z: number): number {
  const dx = (x - LAKE_CENTER.x) / LAKE_RADIUS_X;
  const dz = (z - LAKE_CENTER.y) / LAKE_RADIUS_Z;
  const angle = Math.atan2(dz, dx);
  // Gentle kidney-like organic shoreline lobe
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

/**
 * Returns local bridge coordinates { along, across } relative to BRIDGE_FRAME.
 */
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

/**
 * True if (x, z) lies inside the lake, stream channel, or immediate muddy shoreline.
 */
export function isInWaterZone(x: number, z: number, shorelinePad = 0.65): boolean {
  const lakeM = lakeSignedMetric(x, z);
  if (lakeM < shorelinePad / 10.0) return true;
  if (distanceToStreamXZ(x, z) < STREAM_HALF_WIDTH + shorelinePad) return true;
  return false;
}

/**
 * True terrain ground height with carved lake basin and meandering stream bed.
 */
export function groundHeightAt(x: number, z: number): number {
  let h = baseMeadowHeight(x, z);

  // Smoothly carve the tranquil lake basin below WATER_LEVEL
  const lakeM = lakeSignedMetric(x, z);
  if (lakeM < 0.34) {
    const t = THREE.MathUtils.clamp((0.34 - lakeM) / 0.56, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    const basinFloor = WATER_LEVEL - 1.15;
    h = THREE.MathUtils.lerp(h, basinFloor, smooth);
  }

  // Smoothly carve the meandering stream channel below WATER_LEVEL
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

/**
 * Exact vertical arch profile of the wooden footbridge deck for local coordinate `along`
 * in [-BRIDGE_HALF_LENGTH, +BRIDGE_HALF_LENGTH].
 */
export function bridgeDeckHeightAtAlong(along: number): number {
  const norm = THREE.MathUtils.clamp(along / BRIDGE_HALF_LENGTH, -1, 1);
  // Smooth raised cosine arch from abutmentY at both ends up to +BRIDGE_ARCH_HEIGHT at center
  const arch = 0.5 * (1 + Math.cos(norm * Math.PI));
  return BRIDGE_FRAME.abutmentY + arch * BRIDGE_ARCH_HEIGHT;
}

/**
 * Elevation for characters and pathway surface: follows groundHeightAt everywhere
 * except across the wooden footbridge span where it smoothly climbs the arched deck!
 */
export function walkSurfaceHeightAt(x: number, z: number): number {
  const { along, across } = getBridgeLocalCoords(x, z);
  const rampOuter = BRIDGE_HALF_LENGTH + 1.4;
  if (Math.abs(along) < rampOuter && Math.abs(across) < BRIDGE_HALF_WIDTH + 0.8) {
    const groundY = groundHeightAt(x, z) + 0.05;
    if (Math.abs(along) <= BRIDGE_HALF_LENGTH) {
      return bridgeDeckHeightAtAlong(along) + 0.04;
    }
    // Smooth approach ramp blending gravel path into bridge abutment
    const blend = 1 - (Math.abs(along) - BRIDGE_HALF_LENGTH) / 1.4;
    const smooth = blend * blend * (3 - 2 * blend);
    return THREE.MathUtils.lerp(groundY, BRIDGE_FRAME.abutmentY + 0.04, smooth);
  }
  return groundHeightAt(x, z) + 0.05;
}

const _up = new THREE.Vector3(0, 1, 0);

/**
 * Samples position, unit forward tangent, and unit right vector along the closed pathway
 * with exact walkable height (terrain or bridge arch).
 */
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

/**
 * Deterministic pseudo-random generator for consistent, art-directed park layout.
 */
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
