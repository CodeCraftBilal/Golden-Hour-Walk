import { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Dog,
  Pause,
  Play,
  RotateCcw,
  Route,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraViewMode, MoveInputState, MovementMode } from '../types/scene';
import { ActiveDirections, MovementControls } from './MovementControls';

interface ControlOverlayProps {
  isWalking: boolean;
  movementMode: MovementMode;
  walkSpeed: number;
  cameraMode: CameraViewMode;
  soundEnabled: boolean;
  feedbackText: string | null;
  activeKeys: ActiveDirections;
  onToggleWalk: () => void;
  onMovementModeChange: (mode: MovementMode) => void;
  onSpeedChange: (speed: number) => void;
  onCameraModeChange: (mode: CameraViewMode) => void;
  onBark: () => void;
  onResetCamera: () => void;
  onToggleSound: () => void;
  onButtonDirectionChange: (dir: keyof ActiveDirections, pressed: boolean) => void;
  onJoystickChange: (vec: MoveInputState) => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraViewMode; label: string }> = [
  { id: 'follow', label: 'Follow' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'closeup', label: 'Close-Up' },
];

/**
 * Viewport-first HUD overlay:
 * - Minimal top-left title & interaction hint
 * - Responsive bottom-left MovementControls (4-button directional pad / mobile analog joystick)
 * - Single collapsible bottom control dock (solid rgba surface, no backdrop-filter over WebGL)
 */
export function ControlOverlay({
  isWalking,
  movementMode,
  walkSpeed,
  cameraMode,
  soundEnabled,
  feedbackText,
  activeKeys,
  onToggleWalk,
  onMovementModeChange,
  onSpeedChange,
  onCameraModeChange,
  onBark,
  onResetCamera,
  onToggleSound,
  onButtonDirectionChange,
  onJoystickChange,
}: ControlOverlayProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((prev) => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        onToggleWalk();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleWalk]);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top-Left Minimal Scene Title (zero pills, zero pulsing dots) */}
      <div className="flex items-start justify-between gap-4">
        <div
          className="pointer-events-auto rounded-xl border border-white/10 px-4 py-2.5"
          style={{ backgroundColor: 'rgba(20, 24, 21, 0.84)' }}
        >
          <h1 className="font-display text-lg font-medium tracking-tight text-[#f7f3ea] leading-tight">
            Golden Hour Walk
          </h1>
          <p className="mt-0.5 text-xs text-[#c7c0b2]">
            WASD / Arrows or Joystick to roam park · Drag to orbit · Click man or dog
          </p>
        </div>

        {/* Fleeting Interaction Feedback Banner */}
        <div
          aria-live="polite"
          className={`transition-all duration-200 ${
            feedbackText ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
          }`}
        >
          {feedbackText && (
            <div
              className="rounded-lg border border-amber-300/25 px-3.5 py-2 text-xs font-medium text-[#f8e6c2]"
              style={{ backgroundColor: 'rgba(26, 29, 24, 0.88)' }}
            >
              {feedbackText}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Area: Movement Pad/Joystick + Collapsible Control Dock */}
      <div className="flex flex-col gap-3">
        {/* Corner Movement Pad / Mobile Joystick (positioned clear of center viewport) */}
        {!collapsed && (
          <div className="flex items-end justify-end sm:justify-start">
            <MovementControls
              activeKeys={activeKeys}
              onButtonDirectionChange={onButtonDirectionChange}
              onJoystickChange={onJoystickChange}
            />
          </div>
        )}

        {/* Collapsible Bottom Control Dock (Cinema Mode drawer) */}
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-lg rounded-b-md border border-white/12 px-3 py-1 text-xs font-medium text-[#dfd8ca] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            style={{ backgroundColor: 'rgba(20, 24, 21, 0.88)' }}
          >
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span className="whitespace-nowrap">
              {collapsed ? 'Show Controls' : 'Hide Controls'}
            </span>
          </button>

          <div
            className={`pointer-events-auto w-full max-w-[980px] rounded-2xl border border-white/12 px-3.5 py-2.5 shadow-2xl transition-all duration-300 ${
              collapsed
                ? 'translate-y-[120%] opacity-0 pointer-events-none h-0 py-0 overflow-hidden border-transparent'
                : 'translate-y-0 opacity-100'
            }`}
            style={{ backgroundColor: 'rgba(20, 24, 21, 0.9)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2.5">
              {/* Exploration Mode Switch (Free Roam vs Auto Trail) + Walk/Idle + Bark */}
              <div className="flex items-center gap-2">
                <div
                  role="group"
                  aria-label="Movement mode"
                  className="flex items-center gap-1 rounded-lg bg-black/35 p-1"
                >
                  <button
                    type="button"
                    onClick={() => onMovementModeChange('roam')}
                    className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      movementMode === 'roam'
                        ? 'bg-[#e6a953] text-[#171a16]'
                        : 'text-[#ccc5b8] hover:text-white'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Explore</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onMovementModeChange('trail')}
                    className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      movementMode === 'trail'
                        ? 'bg-[#e6a953] text-[#171a16]'
                        : 'text-[#ccc5b8] hover:text-white'
                    }`}
                  >
                    <Route className="h-3.5 w-3.5" />
                    <span>Auto Trail</span>
                  </button>
                </div>

                {movementMode === 'trail' && (
                  <button
                    type="button"
                    onClick={onToggleWalk}
                    className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                      isWalking
                        ? 'bg-[#f5f2eb] text-[#171a16] hover:bg-white'
                        : 'bg-white/10 text-[#f5f2eb] hover:bg-white/16'
                    }`}
                  >
                    {isWalking ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{isWalking ? 'Walking' : 'Idle'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onBark}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-3 text-xs font-medium text-[#f5f2eb] transition-colors hover:bg-white/14 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <Dog className="h-3.5 w-3.5 text-[#f0b45a]" />
                  <span>Bark</span>
                </button>
              </div>

              {/* Walking Speed Slider */}
              <div className="flex items-center gap-2 min-w-[155px]">
                <label
                  htmlFor="walk-speed-slider"
                  className="text-xs font-medium text-[#c9c2b4] whitespace-nowrap"
                >
                  Pace
                </label>
                <input
                  id="walk-speed-slider"
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  value={walkSpeed}
                  onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
                  className="speed-slider w-20 sm:w-24"
                />
                <span className="w-8 text-right text-xs font-medium tabular-nums text-[#f5f2eb]">
                  {walkSpeed.toFixed(1)}x
                </span>
              </div>

              {/* Camera View Segmented Selector */}
              <div className="flex items-center gap-1.5">
                <Camera className="hidden sm:block h-3.5 w-3.5 text-[#b5ae9f] shrink-0" />
                <div
                  role="group"
                  aria-label="Camera views"
                  className="flex items-center gap-1 rounded-lg bg-black/35 p-1"
                >
                  {CAMERA_OPTIONS.map((opt) => {
                    const active = cameraMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onCameraModeChange(opt.id)}
                        className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-400 ${
                          active
                            ? 'bg-[#f5f2eb] text-[#171a16]'
                            : 'text-[#ccc5b8] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Audio & Reset Camera Utilities */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={soundEnabled ? 'Mute sound' : 'Enable park sound'}
                  title={soundEnabled ? 'Mute sound' : 'Enable park sound'}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/6 text-[#dfd8ca] transition-colors hover:bg-white/14 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-[#f0b45a]" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onResetCamera}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-3 text-xs font-medium text-[#dfd8ca] transition-colors hover:bg-white/14 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
