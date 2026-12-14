import { PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gamepad2 } from 'lucide-react';
import { MoveInputState } from '../types/scene';

export interface ActiveDirections {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

interface MovementControlsProps {
  activeKeys: ActiveDirections;
  onButtonDirectionChange: (dir: keyof ActiveDirections, pressed: boolean) => void;
  onJoystickChange: (vec: MoveInputState) => void;
}

const JOYSTICK_MAX_RADIUS = 34;

/**
 * Responsive on-screen character movement controls:
 * - Four-button directional control pad (Up / Down / Left / Right with W/A/S/D labels)
 * - Analog touch/pointer virtual joystick (auto-selected on mobile/touch viewports)
 * Includes a compact toggle so users on any device can test either control style.
 */
export function MovementControls({
  activeKeys,
  onButtonDirectionChange,
  onJoystickChange,
}: MovementControlsProps) {
  const [useJoystick, setUseJoystick] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
  });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggingStick, setDraggingStick] = useState(false);
  const stickBaseRef = useRef<HTMLDivElement>(null);
  const stickPointerIdRef = useRef<number | null>(null);

  // Sync automatically if viewport crosses mobile/desktop breakpoint
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setUseJoystick(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Reset joystick vector cleanly if switching away from joystick mode
  useEffect(() => {
    if (!useJoystick) {
      setKnobOffset({ x: 0, y: 0 });
      setDraggingStick(false);
      stickPointerIdRef.current = null;
      onJoystickChange({ x: 0, y: 0 });
    }
  }, [useJoystick, onJoystickChange]);

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const base = stickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOYSTICK_MAX_RADIUS) {
      const scale = JOYSTICK_MAX_RADIUS / dist;
      dx *= scale;
      dy *= scale;
    }
    setKnobOffset({ x: dx, y: dy });
    // Screen Y down is backward (-y), screen Y up is forward (+y)
    onJoystickChange({
      x: dx / JOYSTICK_MAX_RADIUS,
      y: -dy / JOYSTICK_MAX_RADIUS,
    });
  };

  const handleStickPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    stickPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingStick(true);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickRelease = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    stickPointerIdRef.current = null;
    setDraggingStick(false);
    setKnobOffset({ x: 0, y: 0 });
    onJoystickChange({ x: 0, y: 0 });
  };

  const bindDirButton = (dir: keyof ActiveDirections) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      onButtonDirectionChange(dir, true);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onButtonDirectionChange(dir, false);
    },
    onPointerCancel: () => onButtonDirectionChange(dir, false),
    onLostPointerCapture: () => onButtonDirectionChange(dir, false),
  });

  const dirButtonClass = (pressed: boolean) =>
    `flex h-11 w-11 flex-col items-center justify-center rounded-xl border transition-colors touch-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
      pressed
        ? 'border-[#f0b45a] bg-[#e6a953] text-[#161915]'
        : 'border-white/14 bg-[#141815]/90 text-[#f2eee4] hover:bg-[#1e2420]'
    }`;

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2">
      {useJoystick ? (
        /* Analog Touch / Pointer Virtual Joystick (Mobile-first) */
        <div
          ref={stickBaseRef}
          role="slider"
          aria-label="Movement joystick"
          aria-valuetext={draggingStick ? 'Moving' : 'Centered'}
          onPointerDown={handleStickPointerDown}
          onPointerMove={handleStickPointerMove}
          onPointerUp={handleStickRelease}
          onPointerCancel={handleStickRelease}
          className="relative flex h-[116px] w-[116px] items-center justify-center rounded-full border border-white/16 touch-none select-none shadow-xl"
          style={{ backgroundColor: 'rgba(20, 24, 21, 0.84)' }}
        >
          {/* Subtle Cardinal Direction Indicators */}
          <ArrowUp className="pointer-events-none absolute top-2 h-3 w-3 text-white/30" />
          <ArrowDown className="pointer-events-none absolute bottom-2 h-3 w-3 text-white/30" />
          <ArrowLeft className="pointer-events-none absolute left-2 h-3 w-3 text-white/30" />
          <ArrowRight className="pointer-events-none absolute right-2 h-3 w-3 text-white/30" />

          {/* Inner Guide Ring */}
          <div className="pointer-events-none h-14 w-14 rounded-full border border-white/10" />

          {/* Movable Thumbstick Puck */}
          <div
            className="pointer-events-none absolute flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#181c19] shadow-md"
            style={{
              backgroundColor: draggingStick ? '#f2ba66' : '#e6a953',
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
              transition: draggingStick ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <div className="h-3.5 w-3.5 rounded-full bg-[#1a1f1b]/30" />
          </div>
        </div>
      ) : (
        /* Four-Button Directional Control Pad (Arrow / WASD synced) */
        <div
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/12 p-2 shadow-xl"
          style={{ backgroundColor: 'rgba(20, 24, 21, 0.86)' }}
        >
          <button
            type="button"
            aria-label="Move forward (W or Up Arrow)"
            {...bindDirButton('up')}
            className={dirButtonClass(activeKeys.up)}
          >
            <ArrowUp className="h-4 w-4" />
            <span className="text-[9px] font-semibold leading-none opacity-75">W</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Move left (A or Left Arrow)"
              {...bindDirButton('left')}
              className={dirButtonClass(activeKeys.left)}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="text-[9px] font-semibold leading-none opacity-75">A</span>
            </button>

            <button
              type="button"
              aria-label="Move backward (S or Down Arrow)"
              {...bindDirButton('down')}
              className={dirButtonClass(activeKeys.down)}
            >
              <ArrowDown className="h-4 w-4" />
              <span className="text-[9px] font-semibold leading-none opacity-75">S</span>
            </button>

            <button
              type="button"
              aria-label="Move right (D or Right Arrow)"
              {...bindDirButton('right')}
              className={dirButtonClass(activeKeys.right)}
            >
              <ArrowRight className="h-4 w-4" />
              <span className="text-[9px] font-semibold leading-none opacity-75">D</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Control Style Switch (4-Button Pad <-> Virtual Joystick) */}
      <button
        type="button"
        onClick={() => setUseJoystick((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg border border-white/12 px-2.5 py-1 text-[11px] font-medium text-[#d8d1c2] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        style={{ backgroundColor: 'rgba(20, 24, 21, 0.86)' }}
      >
        <Gamepad2 className="h-3 w-3 text-[#f0b45a]" />
        <span className="whitespace-nowrap">{useJoystick ? '4-Button Pad' : 'Joystick'}</span>
      </button>
    </div>
  );
}
