import * as THREE from 'three';

export type CameraViewMode = 'follow' | 'front' | 'side' | 'closeup';
export type MovementMode = 'trail' | 'roam';

export interface MoveInputState {
  /** Horizontal input: -1 (left / A) to +1 (right / D) */
  x: number;
  /** Vertical input: -1 (backward / S) to +1 (forward / W) */
  y: number;
}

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
  movementMode: MovementMode;
  walkSpeed: number;
  cameraMode: CameraViewMode;
  barkNonce: number;
  resetCameraNonce: number;
  soundEnabled: boolean;
}
