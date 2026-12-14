import * as THREE from 'three';

/**
 * Builds Three.js AnimationClips ('Walk' and 'Idle') using QuaternionKeyframeTrack
 * and VectorKeyframeTrack for the articulated HumanCharacter rig.
 * Driven via Drei's useAnimations (THREE.AnimationMixer).
 */

function makeQuatTrack(
  nodeName: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < eulers.length; i++) {
    e.set(eulers[i][0], eulers[i][1], eulers[i][2], 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function makePosTrack(
  nodeName: string,
  times: number[],
  positions: Array<[number, number, number]>,
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (let i = 0; i < positions.length; i++) {
    values.push(positions[i][0], positions[i][1], positions[i][2]);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

export function createHumanAnimationClips(): THREE.AnimationClip[] {
  // ---------------- WALK CLIP (1.1s natural relaxed stroll cycle) ----------------
  const walkDuration = 1.1;
  const steps = 16;
  const walkTimes: number[] = [];

  const pelvisPos: Array<[number, number, number]> = [];
  const pelvisRot: Array<[number, number, number]> = [];
  const torsoRot: Array<[number, number, number]> = [];
  const headRot: Array<[number, number, number]> = [];

  const lHipRot: Array<[number, number, number]> = [];
  const lKneeRot: Array<[number, number, number]> = [];
  const lAnkleRot: Array<[number, number, number]> = [];

  const rHipRot: Array<[number, number, number]> = [];
  const rKneeRot: Array<[number, number, number]> = [];
  const rAnkleRot: Array<[number, number, number]> = [];

  const lShoulderRot: Array<[number, number, number]> = [];
  const lElbowRot: Array<[number, number, number]> = [];
  const rShoulderRot: Array<[number, number, number]> = [];
  const rElbowRot: Array<[number, number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const t = f * walkDuration;
    const phase = f * Math.PI * 2;
    walkTimes.push(t);

    // Double-frequency vertical gait bob & subtle lateral weight transfer
    const bobY = 0.92 + Math.abs(Math.sin(phase)) * 0.042 - 0.015;
    const swayX = Math.sin(phase) * 0.022;
    pelvisPos.push([swayX, bobY, 0]);
    pelvisRot.push([
      0.03 + Math.cos(phase * 2) * 0.015,
      Math.sin(phase) * 0.08,
      Math.sin(phase) * 0.032,
    ]);

    // Upper torso counter-rotation for natural athletic balance
    torsoRot.push([
      0.04 + Math.sin(phase * 2) * 0.015,
      -Math.sin(phase) * 0.11,
      -Math.sin(phase) * 0.025,
    ]);

    // Subtle relaxed head stability with gentle gaze across the park & toward dog
    headRot.push([
      -0.02 + Math.sin(phase * 2) * 0.018,
      Math.sin(phase) * 0.055 - 0.04,
      Math.cos(phase) * 0.015,
    ]);

    // Left leg stride (negative X rot swings forward +Z)
    const lSwing = Math.sin(phase);
    const lHipX = -lSwing * 0.44;
    const lKneeX = Math.max(0.04, Math.sin(phase - 1.15) * 0.62 + 0.2);
    const lAnkleX = -lSwing * 0.14 - lKneeX * 0.25;
    lHipRot.push([lHipX, 0, 0.02]);
    lKneeRot.push([lKneeX, 0, 0]);
    lAnkleRot.push([lAnkleX, 0, 0]);

    // Right leg stride (180 degrees out of phase)
    const rPhase = phase + Math.PI;
    const rSwing = Math.sin(rPhase);
    const rHipX = -rSwing * 0.44;
    const rKneeX = Math.max(0.04, Math.sin(rPhase - 1.15) * 0.62 + 0.2);
    const rAnkleX = -rSwing * 0.14 - rKneeX * 0.25;
    rHipRot.push([rHipX, 0, -0.02]);
    rKneeRot.push([rKneeX, 0, 0]);
    rAnkleRot.push([rAnkleX, 0, 0]);

    // Left arm swings freely opposite left leg
    const lArmX = lSwing * 0.38;
    const lElbowX = -0.22 - Math.max(0, -lSwing) * 0.24;
    lShoulderRot.push([lArmX, 0, 0.08]);
    lElbowRot.push([lElbowX, 0, 0]);

    // Right arm holds the dog's leash slightly forward & relaxed with soft gait follow-through
    const rArmX = -0.26 + rSwing * 0.12;
    const rElbowX = -0.46 + Math.sin(phase) * 0.08;
    rShoulderRot.push([rArmX, -0.06, -0.1]);
    rElbowRot.push([rElbowX, 0.08, 0]);
  }

  const walkClip = new THREE.AnimationClip('Walk', walkDuration, [
    makePosTrack('humanPelvis', walkTimes, pelvisPos),
    makeQuatTrack('humanPelvis', walkTimes, pelvisRot),
    makeQuatTrack('humanTorso', walkTimes, torsoRot),
    makeQuatTrack('humanHead', walkTimes, headRot),
    makeQuatTrack('humanLHip', walkTimes, lHipRot),
    makeQuatTrack('humanLKnee', walkTimes, lKneeRot),
    makeQuatTrack('humanLAnkle', walkTimes, lAnkleRot),
    makeQuatTrack('humanRHip', walkTimes, rHipRot),
    makeQuatTrack('humanRKnee', walkTimes, rKneeRot),
    makeQuatTrack('humanRAnkle', walkTimes, rAnkleRot),
    makeQuatTrack('humanLShoulder', walkTimes, lShoulderRot),
    makeQuatTrack('humanLElbow', walkTimes, lElbowRot),
    makeQuatTrack('humanRShoulder', walkTimes, rShoulderRot),
    makeQuatTrack('humanRElbow', walkTimes, rElbowRot),
  ]);

  // ---------------- IDLE CLIP (3.6s relaxed park breathing & glancing at dog) ----------------
  const idleDuration = 3.6;
  const idleSteps = 12;
  const idleTimes: number[] = [];

  const iPelvisPos: Array<[number, number, number]> = [];
  const iPelvisRot: Array<[number, number, number]> = [];
  const iTorsoRot: Array<[number, number, number]> = [];
  const iHeadRot: Array<[number, number, number]> = [];
  const iLHip: Array<[number, number, number]> = [];
  const iLKnee: Array<[number, number, number]> = [];
  const iLAnkle: Array<[number, number, number]> = [];
  const iRHip: Array<[number, number, number]> = [];
  const iRKnee: Array<[number, number, number]> = [];
  const iRAnkle: Array<[number, number, number]> = [];
  const iLShoulder: Array<[number, number, number]> = [];
  const iLElbow: Array<[number, number, number]> = [];
  const iRShoulder: Array<[number, number, number]> = [];
  const iRElbow: Array<[number, number, number]> = [];

  for (let i = 0; i <= idleSteps; i++) {
    const f = i / idleSteps;
    const t = f * idleDuration;
    const p = f * Math.PI * 2;
    idleTimes.push(t);

    const breathe = Math.sin(p);
    const shift = Math.sin(p * 0.5) * 0.015;
    iPelvisPos.push([shift, 0.915 + breathe * 0.008, 0]);
    iPelvisRot.push([0.01, Math.sin(p) * 0.02, Math.sin(p) * 0.015]);
    iTorsoRot.push([0.015 - breathe * 0.018, Math.sin(p) * 0.03, -Math.sin(p) * 0.012]);

    // Looks down warmly toward his dog on the right (-X => negative Y rot) then across the meadow
    const lookDog = Math.sin(p - 0.5);
    iHeadRot.push([
      0.06 + Math.max(0, lookDog) * 0.14,
      -0.12 - Math.max(0, lookDog) * 0.24 + Math.max(0, -lookDog) * 0.15,
      Math.sin(p) * 0.025,
    ]);

    iLHip.push([-0.03, 0.05, 0.03]);
    iLKnee.push([0.06, 0, 0]);
    iLAnkle.push([-0.03, 0, 0]);

    iRHip.push([0.02, -0.05, -0.03]);
    iRKnee.push([0.04, 0, 0]);
    iRAnkle.push([-0.03, 0, 0]);

    iLShoulder.push([0.03 + breathe * 0.02, 0, 0.09 + breathe * 0.015]);
    iLElbow.push([-0.18 - breathe * 0.02, 0, 0]);

    iRShoulder.push([-0.22 + breathe * 0.02, -0.06, -0.1]);
    iRElbow.push([-0.42 - breathe * 0.025, 0.08, 0]);
  }

  const idleClip = new THREE.AnimationClip('Idle', idleDuration, [
    makePosTrack('humanPelvis', idleTimes, iPelvisPos),
    makeQuatTrack('humanPelvis', idleTimes, iPelvisRot),
    makeQuatTrack('humanTorso', idleTimes, iTorsoRot),
    makeQuatTrack('humanHead', idleTimes, iHeadRot),
    makeQuatTrack('humanLHip', idleTimes, iLHip),
    makeQuatTrack('humanLKnee', idleTimes, iLKnee),
    makeQuatTrack('humanLAnkle', idleTimes, iLAnkle),
    makeQuatTrack('humanRHip', idleTimes, iRHip),
    makeQuatTrack('humanRKnee', idleTimes, iRKnee),
    makeQuatTrack('humanRAnkle', idleTimes, iRAnkle),
    makeQuatTrack('humanLShoulder', idleTimes, iLShoulder),
    makeQuatTrack('humanLElbow', idleTimes, iLElbow),
    makeQuatTrack('humanRShoulder', idleTimes, iRShoulder),
    makeQuatTrack('humanRElbow', idleTimes, iRElbow),
  ]);

  return [walkClip, idleClip];
}
