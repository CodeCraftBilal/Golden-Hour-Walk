import * as THREE from 'three';

export type CameraViewMode = 'follow' | 'front' | 'side' | 'closeup';

export interface PairTrackingState {
  position: THREE.Vector3;
  forward: THREE.Vector3;
  right: THREE.Vector3;
  manPosition: THREE.Vector3;
  dogPosition: THREE.Vector3;
  handAnchor: THREE.Vector3;
  collarAnchor: THREE.Vector3;
  pathProgress: number;
}

export interface SceneControlState {
  isWalking: boolean;
  walkSpeed: number;
  cameraMode: CameraViewMode;
  barkNonce: number;
  resetCameraNonce: number;
  soundEnabled: boolean;
}
