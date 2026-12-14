import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { CameraViewMode, MoveInputState, MovementMode } from './types/scene';
import { ParkScene } from './scene/ParkScene';
import { ControlOverlay } from './components/ControlOverlay';
import { ActiveDirections } from './components/MovementControls';
import { AmbientParkAudio, detectSoftwareGl, playDogBark } from './utils/webgl';

export default function App() {
  const [isWalking, setIsWalking] = useState(true);
  const [movementMode, setMovementMode] = useState<MovementMode>('trail');
  const [walkSpeed, setWalkSpeed] = useState(1.0);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('follow');
  const [barkNonce, setBarkNonce] = useState(0);
  const [resetCameraNonce, setResetCameraNonce] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [feedbackText, setFeedbackText] = useState<string | null>(null);
  const [activeKeys, setActiveKeys] = useState<ActiveDirections>({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  // Mutable input sources combined into moveInputRef without causing per-frame React re-renders
  const keyStateRef = useRef<ActiveDirections>({ up: false, down: false, left: false, right: false });
  const btnStateRef = useRef<ActiveDirections>({ up: false, down: false, left: false, right: false });
  const joyStateRef = useRef<MoveInputState>({ x: 0, y: 0 });
  const moveInputRef = useRef<MoveInputState>({ x: 0, y: 0 });
  const movementModeRef = useRef<MovementMode>(movementMode);
  movementModeRef.current = movementMode;

  const feedbackTimerRef = useRef<number | null>(null);
  const ambientAudioRef = useRef<AmbientParkAudio | null>(null);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);

  useEffect(() => {
    ambientAudioRef.current = new AmbientParkAudio();
    return () => {
      ambientAudioRef.current?.dispose();
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    ambientAudioRef.current?.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const showFeedback = useCallback((message: string) => {
    setFeedbackText(message);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackText(null);
    }, 1800);
  }, []);

  const recomputeMoveVector = useCallback(
    (autoSwitchToRoam: boolean) => {
      const k = keyStateRef.current;
      const b = btnStateRef.current;
      const j = joyStateRef.current;

      const up = k.up || b.up;
      const down = k.down || b.down;
      const left = k.left || b.left;
      const right = k.right || b.right;

      const digitalX = (right ? 1 : 0) - (left ? 1 : 0);
      const digitalY = (up ? 1 : 0) - (down ? 1 : 0);

      const x = THREE.MathUtils.clamp(digitalX + j.x, -1, 1);
      const y = THREE.MathUtils.clamp(digitalY + j.y, -1, 1);
      moveInputRef.current.x = x;
      moveInputRef.current.y = y;

      setActiveKeys((prev) =>
        prev.up === up && prev.down === down && prev.left === left && prev.right === right
          ? prev
          : { up, down, left, right },
      );

      if (autoSwitchToRoam && Math.hypot(x, y) > 0.05 && movementModeRef.current !== 'roam') {
        setMovementMode('roam');
        showFeedback('Free-roam park exploration');
      }
    },
    [showFeedback],
  );

  // Global keyboard controls (WASD & Arrow Keys)
  useEffect(() => {
    const mapKeyToDir = (code: string): keyof ActiveDirections | null => {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          return 'up';
        case 'KeyS':
        case 'ArrowDown':
          return 'down';
        case 'KeyA':
        case 'ArrowLeft':
          return 'left';
        case 'KeyD':
        case 'ArrowRight':
          return 'right';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const dir = mapKeyToDir(e.code);
      if (!dir) return;
      e.preventDefault();
      if (!keyStateRef.current[dir]) {
        keyStateRef.current[dir] = true;
        recomputeMoveVector(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dir = mapKeyToDir(e.code);
      if (!dir) return;
      if (keyStateRef.current[dir]) {
        keyStateRef.current[dir] = false;
        recomputeMoveVector(false);
      }
    };

    const onBlur = () => {
      keyStateRef.current = { up: false, down: false, left: false, right: false };
      btnStateRef.current = { up: false, down: false, left: false, right: false };
      joyStateRef.current = { x: 0, y: 0 };
      recomputeMoveVector(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [recomputeMoveVector]);

  const handleButtonDirectionChange = useCallback(
    (dir: keyof ActiveDirections, pressed: boolean) => {
      btnStateRef.current[dir] = pressed;
      recomputeMoveVector(pressed);
    },
    [recomputeMoveVector],
  );

  const handleJoystickChange = useCallback(
    (vec: MoveInputState) => {
      joyStateRef.current.x = vec.x;
      joyStateRef.current.y = vec.y;
      recomputeMoveVector(Math.hypot(vec.x, vec.y) > 0.08);
    },
    [recomputeMoveVector],
  );

  const handleToggleWalk = useCallback(() => {
    if (movementModeRef.current === 'roam') {
      setMovementMode('trail');
      setIsWalking(true);
      showFeedback('Switched to Auto Trail walk');
      return;
    }
    setIsWalking((prev) => {
      const next = !prev;
      showFeedback(next ? 'Resumed walking' : 'Paused — Idle mode');
      return next;
    });
  }, [showFeedback]);

  const handleMovementModeChange = useCallback(
    (mode: MovementMode) => {
      setMovementMode(mode);
      if (mode === 'trail') {
        setIsWalking(true);
        showFeedback('Auto Trail walk along park path');
      } else {
        showFeedback('Explore mode — use WASD, Arrows, or Joystick');
      }
    },
    [showFeedback],
  );

  const handleBark = useCallback(() => {
    setBarkNonce((n) => n + 1);
    playDogBark();
    showFeedback('Woof! Playful spotted pup');
  }, [showFeedback]);

  const handleCameraModeChange = useCallback(
    (mode: CameraViewMode) => {
      setCameraMode(mode);
      const labels: Record<CameraViewMode, string> = {
        follow: 'Third-person follow view',
        front: 'Front view',
        side: 'Cinematic side view',
        closeup: 'Close-up view',
      };
      showFeedback(labels[mode]);
    },
    [showFeedback],
  );

  const handleResetCamera = useCallback(() => {
    setResetCameraNonce((n) => n + 1);
    showFeedback('Camera view reset');
  }, [showFeedback]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      showFeedback(next ? 'Park ambience on' : 'Park ambience muted');
      return next;
    });
  }, [showFeedback]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#121614]">
      {/* Dedicated Full-Bleed WebGL Canvas Container */}
      <div className="absolute inset-0 h-full w-full">
        {contextLost ? (
          <div className="flex h-full w-full items-center justify-center bg-[#181e1a] p-6 text-center">
            <div className="max-w-sm space-y-3">
              <h2 className="font-display text-xl text-[#f5f2eb]">3D view paused</h2>
              <p className="text-sm text-[#c7c0b2]">
                The graphics context was interrupted. Reload to restore the park scene.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-[#e6a953] px-4 py-2 text-xs font-semibold text-[#171a16]"
              >
                Restore Scene
              </button>
            </div>
          </div>
        ) : (
          <Canvas
            frameloop={isSoftwareGl ? 'demand' : 'always'}
            shadows={!isSoftwareGl}
            dpr={isSoftwareGl ? 1 : [1, 2]}
            camera={{ fov: 44, near: 0.15, far: 420, position: [6, 4, 28] }}
            gl={{
              antialias: !isSoftwareGl,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            onCreated={({ gl }) => {
              gl.outputColorSpace = THREE.SRGBColorSpace;
              const canvas = gl.domElement;
              canvas.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setContextLost(true);
              });
              canvas.addEventListener('webglcontextrestored', () => {
                setContextLost(false);
              });
            }}
          >
            <ParkScene
              isWalking={isWalking}
              movementMode={movementMode}
              walkSpeed={walkSpeed}
              cameraMode={cameraMode}
              barkNonce={barkNonce}
              resetCameraNonce={resetCameraNonce}
              isSoftwareGl={isSoftwareGl}
              moveInputRef={moveInputRef}
              onToggleWalk={handleToggleWalk}
              onBarkClick={handleBark}
            />
          </Canvas>
        )}
      </div>

      {/* Sibling Collapsible HUD & Movement Controls */}
      <ControlOverlay
        isWalking={isWalking}
        movementMode={movementMode}
        walkSpeed={walkSpeed}
        cameraMode={cameraMode}
        soundEnabled={soundEnabled}
        feedbackText={feedbackText}
        activeKeys={activeKeys}
        onToggleWalk={handleToggleWalk}
        onMovementModeChange={handleMovementModeChange}
        onSpeedChange={setWalkSpeed}
        onCameraModeChange={handleCameraModeChange}
        onBark={handleBark}
        onResetCamera={handleResetCamera}
        onToggleSound={handleToggleSound}
        onButtonDirectionChange={handleButtonDirectionChange}
        onJoystickChange={handleJoystickChange}
      />
    </main>
  );
}
