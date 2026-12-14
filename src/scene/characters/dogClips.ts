import * as THREE from 'three';

/**
 * Builds Three.js AnimationClips ('Walk', 'Idle', 'Bark') using QuaternionKeyframeTrack
 * and VectorKeyframeTrack for the cute stylized white & royal-blue spotted puppy.
 * Tuned for perky upright pointed ears, lively bouncy trot, and cheerful upright wagging tail.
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

export function createDogAnimationClips(): THREE.AnimationClip[] {
  // ---------------- WALK CLIP (0.56s lively puppy trot) ----------------
  const walkDuration = 0.56;
  const steps = 16;
  const wTimes: number[] = [];

  const bodyPos: Array<[number, number, number]> = [];
  const bodyRot: Array<[number, number, number]> = [];
  const neckRot: Array<[number, number, number]> = [];
  const jawRot: Array<[number, number, number]> = [];
  const lEarRot: Array<[number, number, number]> = [];
  const rEarRot: Array<[number, number, number]> = [];

  const tailBase: Array<[number, number, number]> = [];
  const tailMid: Array<[number, number, number]> = [];
  const tailTip: Array<[number, number, number]> = [];

  const flHip: Array<[number, number, number]> = [];
  const flKnee: Array<[number, number, number]> = [];
  const frHip: Array<[number, number, number]> = [];
  const frKnee: Array<[number, number, number]> = [];
  const blHip: Array<[number, number, number]> = [];
  const blKnee: Array<[number, number, number]> = [];
  const brHip: Array<[number, number, number]> = [];
  const brKnee: Array<[number, number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const t = f * walkDuration;
    const p = f * Math.PI * 2;
    wTimes.push(t);

    const bounce = Math.abs(Math.sin(p)) * 0.045;
    bodyPos.push([Math.sin(p) * 0.014, 0.34 + bounce, 0]);
    bodyRot.push([Math.cos(p * 2) * 0.045, Math.sin(p) * 0.05, Math.sin(p) * 0.055]);

    neckRot.push([-0.08 + Math.sin(p * 2) * 0.05, 0, 0]);
    jawRot.push([0.08 + Math.sin(p * 2) * 0.03, 0, 0]);

    // Perky upright triangular ears bobbing cheerfully
    const earBob = Math.sin(p * 2 - 0.4) * 0.09;
    lEarRot.push([0.05 + earBob * 0.5, 0, -0.14 - earBob]);
    rEarRot.push([0.05 + earBob * 0.5, 0, 0.14 + earBob]);

    // Upright curved white tail wagging enthusiastically
    const wagPhase = p * 2;
    tailBase.push([0.15, Math.sin(wagPhase) * 0.46, Math.sin(wagPhase) * 0.18]);
    tailMid.push([0.1, Math.sin(wagPhase - 0.65) * 0.42, Math.sin(wagPhase - 0.65) * 0.14]);
    tailTip.push([0.06, Math.sin(wagPhase - 1.2) * 0.38, 0]);

    // Playful diagonal puppy trot
    const diagA = Math.sin(p);
    const diagB = Math.sin(p + Math.PI);

    flHip.push([-diagA * 0.55, 0, 0]);
    flKnee.push([Math.max(0.04, Math.cos(p) * 0.45 + 0.12), 0, 0]);

    brHip.push([-diagA * 0.52, 0, 0]);
    brKnee.push([Math.max(0.04, -Math.cos(p) * 0.35 + 0.14), 0, 0]);

    frHip.push([-diagB * 0.55, 0, 0]);
    frKnee.push([Math.max(0.04, Math.cos(p + Math.PI) * 0.45 + 0.12), 0, 0]);

    blHip.push([-diagB * 0.52, 0, 0]);
    blKnee.push([Math.max(0.04, -Math.cos(p + Math.PI) * 0.35 + 0.14), 0, 0]);
  }

  const walkClip = new THREE.AnimationClip('Walk', walkDuration, [
    makePosTrack('dogBody', wTimes, bodyPos),
    makeQuatTrack('dogBody', wTimes, bodyRot),
    makeQuatTrack('dogNeck', wTimes, neckRot),
    makeQuatTrack('dogJaw', wTimes, jawRot),
    makeQuatTrack('dogLEar', wTimes, lEarRot),
    makeQuatTrack('dogREar', wTimes, rEarRot),
    makeQuatTrack('dogTailBase', wTimes, tailBase),
    makeQuatTrack('dogTailMid', wTimes, tailMid),
    makeQuatTrack('dogTailTip', wTimes, tailTip),
    makeQuatTrack('dogFLHip', wTimes, flHip),
    makeQuatTrack('dogFLKnee', wTimes, flKnee),
    makeQuatTrack('dogFRHip', wTimes, frHip),
    makeQuatTrack('dogFRKnee', wTimes, frKnee),
    makeQuatTrack('dogBLHip', wTimes, blHip),
    makeQuatTrack('dogBLKnee', wTimes, blKnee),
    makeQuatTrack('dogBRHip', wTimes, brHip),
    makeQuatTrack('dogBRKnee', wTimes, brKnee),
  ]);

  // ---------------- IDLE CLIP (2.2s alert puppy stance & continuous tail wag) ----------------
  const idleDuration = 2.2;
  const iSteps = 16;
  const iTimes: number[] = [];

  const iBodyPos: Array<[number, number, number]> = [];
  const iBodyRot: Array<[number, number, number]> = [];
  const iNeckRot: Array<[number, number, number]> = [];
  const iJawRot: Array<[number, number, number]> = [];
  const iLEar: Array<[number, number, number]> = [];
  const iREar: Array<[number, number, number]> = [];
  const iTailBase: Array<[number, number, number]> = [];
  const iTailMid: Array<[number, number, number]> = [];
  const iTailTip: Array<[number, number, number]> = [];
  const iZeroLeg: Array<[number, number, number]> = [];
  const iZeroKnee: Array<[number, number, number]> = [];

  for (let i = 0; i <= iSteps; i++) {
    const f = i / iSteps;
    const t = f * idleDuration;
    const p = f * Math.PI * 2;
    iTimes.push(t);

    const breathe = Math.sin(p * 2);
    iBodyPos.push([0, 0.34 + breathe * 0.008, 0]);
    iBodyRot.push([breathe * 0.015, 0, Math.sin(p) * 0.014]);
    iNeckRot.push([-0.1 + breathe * 0.025, 0, 0]);
    iJawRot.push([0.08 + Math.sin(p * 4) * 0.035, 0, 0]);

    iLEar.push([0.02, 0, -0.14 + Math.sin(p) * 0.05]);
    iREar.push([0.02, 0, 0.14 - Math.sin(p) * 0.05]);

    const wag = p * 3;
    iTailBase.push([0.15, Math.sin(wag) * 0.38, Math.sin(wag) * 0.14]);
    iTailMid.push([0.1, Math.sin(wag - 0.65) * 0.36, 0]);
    iTailTip.push([0.06, Math.sin(wag - 1.2) * 0.32, 0]);

    iZeroLeg.push([0, 0, 0]);
    iZeroKnee.push([0.03, 0, 0]);
  }

  const idleClip = new THREE.AnimationClip('Idle', idleDuration, [
    makePosTrack('dogBody', iTimes, iBodyPos),
    makeQuatTrack('dogBody', iTimes, iBodyRot),
    makeQuatTrack('dogNeck', iTimes, iNeckRot),
    makeQuatTrack('dogJaw', iTimes, iJawRot),
    makeQuatTrack('dogLEar', iTimes, iLEar),
    makeQuatTrack('dogREar', iTimes, iREar),
    makeQuatTrack('dogTailBase', iTimes, iTailBase),
    makeQuatTrack('dogTailMid', iTimes, iTailMid),
    makeQuatTrack('dogTailTip', iTimes, iTailTip),
    makeQuatTrack('dogFLHip', iTimes, iZeroLeg),
    makeQuatTrack('dogFLKnee', iTimes, iZeroKnee),
    makeQuatTrack('dogFRHip', iTimes, iZeroLeg),
    makeQuatTrack('dogFRKnee', iTimes, iZeroKnee),
    makeQuatTrack('dogBLHip', iTimes, iZeroLeg),
    makeQuatTrack('dogBLKnee', iTimes, iZeroKnee),
    makeQuatTrack('dogBRHip', iTimes, iZeroLeg),
    makeQuatTrack('dogBRKnee', iTimes, iZeroKnee),
  ]);

  // ---------------- BARK CLIP (0.95s excited hop, double bark & hyper wag) ----------------
  const barkDuration = 0.95;
  const bSteps = 18;
  const bTimes: number[] = [];

  const bBodyPos: Array<[number, number, number]> = [];
  const bBodyRot: Array<[number, number, number]> = [];
  const bNeckRot: Array<[number, number, number]> = [];
  const bJawRot: Array<[number, number, number]> = [];
  const bLEar: Array<[number, number, number]> = [];
  const bREar: Array<[number, number, number]> = [];
  const bTailBase: Array<[number, number, number]> = [];
  const bTailMid: Array<[number, number, number]> = [];
  const bTailTip: Array<[number, number, number]> = [];
  const bFrontLeg: Array<[number, number, number]> = [];
  const bFrontKnee: Array<[number, number, number]> = [];
  const bBackLeg: Array<[number, number, number]> = [];
  const bBackKnee: Array<[number, number, number]> = [];

  for (let i = 0; i <= bSteps; i++) {
    const f = i / bSteps;
    const t = f * barkDuration;
    bTimes.push(t);

    const bark1 = Math.exp(-Math.pow((f - 0.24) / 0.11, 2));
    const bark2 = Math.exp(-Math.pow((f - 0.6) / 0.11, 2));
    const barkAmp = Math.min(1, bark1 + bark2);
    const hop = Math.sin(f * Math.PI) * 0.065;

    bBodyPos.push([0, 0.34 + hop + barkAmp * 0.035, 0]);
    bBodyRot.push([-barkAmp * 0.18, 0, Math.sin(f * Math.PI * 6) * 0.06]);

    bNeckRot.push([-0.14 - barkAmp * 0.34, 0.2 * Math.sin(f * Math.PI), 0]);
    bJawRot.push([0.08 + barkAmp * 0.58, 0, 0]);

    bLEar.push([-0.12 - barkAmp * 0.18, 0, -0.22 - barkAmp * 0.14]);
    bREar.push([-0.12 - barkAmp * 0.18, 0, 0.22 + barkAmp * 0.14]);

    const fastWag = f * Math.PI * 10;
    bTailBase.push([0.22, Math.sin(fastWag) * 0.68, Math.sin(fastWag) * 0.25]);
    bTailMid.push([0.14, Math.sin(fastWag - 0.6) * 0.62, 0]);
    bTailTip.push([0.08, Math.sin(fastWag - 1.2) * 0.55, 0]);

    bFrontLeg.push([-barkAmp * 0.28, 0, 0]);
    bFrontKnee.push([0.08 + barkAmp * 0.32, 0, 0]);
    bBackLeg.push([barkAmp * 0.14, 0, 0]);
    bBackKnee.push([0.08, 0, 0]);
  }

  const barkClip = new THREE.AnimationClip('Bark', barkDuration, [
    makePosTrack('dogBody', bTimes, bBodyPos),
    makeQuatTrack('dogBody', bTimes, bBodyRot),
    makeQuatTrack('dogNeck', bTimes, bNeckRot),
    makeQuatTrack('dogJaw', bTimes, bJawRot),
    makeQuatTrack('dogLEar', bTimes, bLEar),
    makeQuatTrack('dogREar', bTimes, bREar),
    makeQuatTrack('dogTailBase', bTimes, bTailBase),
    makeQuatTrack('dogTailMid', bTimes, bTailMid),
    makeQuatTrack('dogTailTip', bTimes, bTailTip),
    makeQuatTrack('dogFLHip', bTimes, bFrontLeg),
    makeQuatTrack('dogFLKnee', bTimes, bFrontKnee),
    makeQuatTrack('dogFRHip', bTimes, bFrontLeg),
    makeQuatTrack('dogFRKnee', bTimes, bFrontKnee),
    makeQuatTrack('dogBLHip', bTimes, bBackLeg),
    makeQuatTrack('dogBLKnee', bTimes, bBackKnee),
    makeQuatTrack('dogBRHip', bTimes, bBackLeg),
    makeQuatTrack('dogBRKnee', bTimes, bBackKnee),
  ]);

  return [walkClip, idleClip, barkClip];
}
