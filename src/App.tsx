import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { CameraViewMode } from './types/scene';
import { ParkScene } from './scene/ParkScene';
import { ControlOverlay } from './components/ControlOverlay';
import { AmbientParkAudio, detectSoftwareGl, playDogBark } from './utils/webgl';

export default function App() {
  const [isWalking, setIsWalking] = useState(true);
  const [walkSpeed, setWalkSpeed] = useState(1.0);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('follow');
  const [barkNonce, setBarkNonce] = useState(0);
  const [resetCameraNonce, setResetCameraNonce] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [feedbackText, setFeedbackText] = useState<string | null>(null);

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

  const handleToggleWalk = useCallback(() => {
    setIsWalking((prev) => {
      const next = !prev;
      showFeedback(next ? 'Resumed walking' : 'Paused — Idle mode');
      return next;
    });
  }, [showFeedback]);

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
              walkSpeed={walkSpeed}
              cameraMode={cameraMode}
              barkNonce={barkNonce}
              resetCameraNonce={resetCameraNonce}
              isSoftwareGl={isSoftwareGl}
              onToggleWalk={handleToggleWalk}
              onBarkClick={handleBark}
            />
          </Canvas>
        )}
      </div>

      {/* Sibling Collapsible HUD Overlay */}
      <ControlOverlay
        isWalking={isWalking}
        walkSpeed={walkSpeed}
        cameraMode={cameraMode}
        soundEnabled={soundEnabled}
        feedbackText={feedbackText}
        onToggleWalk={handleToggleWalk}
        onSpeedChange={setWalkSpeed}
        onCameraModeChange={handleCameraModeChange}
        onBark={handleBark}
        onResetCamera={handleResetCamera}
        onToggleSound={handleToggleSound}
      />
    </main>
  );
}
