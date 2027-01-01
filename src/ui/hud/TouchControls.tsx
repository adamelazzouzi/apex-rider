import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import type { TouchButtonSize } from '../../game/core/types';
import type { TouchControlState } from '../../game/input/inputManager';
import { STRINGS } from '../strings';

interface TouchControlsProps {
  invertPedals: boolean;
  buttonSize: TouchButtonSize;
  onControlChange: (control: keyof TouchControlState, active: boolean) => void;
}

export function TouchControls({
  invertPedals,
  buttonSize,
  onControlChange,
}: TouchControlsProps) {
  const [active, setActive] = useState<TouchControlState>({
    left: false,
    right: false,
    throttle: false,
    brake: false,
  });
  const pointers = useRef<Map<number, keyof TouchControlState>>(new Map());

  const recompute = (): void => {
    const next: TouchControlState = { left: false, right: false, throttle: false, brake: false };
    pointers.current.forEach((ctrl) => {
      next[ctrl] = true;
    });
    setActive(next);
    (Object.keys(next) as Array<keyof TouchControlState>).forEach((k) => {
      onControlChange(k, next[k]);
    });
  };

  const handleDown =
    (control: keyof TouchControlState) => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, control);
      recompute();
    };

  const handleUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointers.current.delete(e.pointerId)) {
      recompute();
    }
  };

  const isLarge = buttonSize === 'large';
  const steerSize = isLarge ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-20 h-20 sm:w-24 sm:h-24';
  const brakeSize = isLarge ? 'w-24 h-24 text-lg' : 'w-20 h-20 text-base';
  const gasSize = isLarge ? 'w-28 h-32 sm:w-32 sm:h-36 text-2xl' : 'w-24 h-28 sm:w-28 sm:h-32 text-xl';

  const brakeButton = (
    <button
      key="brake"
      type="button"
      aria-label={STRINGS.hud.touchBrake}
      data-active={active.brake}
      className={`touch-btn touch-btn-brake ${brakeSize}`}
      onPointerDown={handleDown('brake')}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
    >
      {STRINGS.hud.touchBrake}
    </button>
  );

  const throttleButton = (
    <button
      key="throttle"
      type="button"
      aria-label={STRINGS.hud.touchThrottle}
      data-active={active.throttle}
      className={`touch-btn ${gasSize}`}
      style={{
        borderColor: active.throttle ? 'var(--accent-racing)' : 'rgba(255, 90, 54, 0.55)',
      }}
      onPointerDown={handleDown('throttle')}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
    >
      {STRINGS.hud.touchThrottle}
    </button>
  );

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 safe-touch-pad pointer-events-none">
      {/* Left/Right Steering Zone */}
      <div className="flex items-center gap-3 pointer-events-auto">
        <button
          type="button"
          aria-label={STRINGS.hud.touchLeft}
          data-active={active.left}
          className={`touch-btn ${steerSize}`}
          onPointerDown={handleDown('left')}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onLostPointerCapture={handleUp}
        >
          <ChevronLeft size={isLarge ? 40 : 34} />
        </button>
        <button
          type="button"
          aria-label={STRINGS.hud.touchRight}
          data-active={active.right}
          className={`touch-btn ${steerSize}`}
          onPointerDown={handleDown('right')}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onLostPointerCapture={handleUp}
        >
          <ChevronRight size={isLarge ? 40 : 34} />
        </button>
      </div>

      {/* Brake & Gas Zone (swappable via Settings) */}
      <div className="flex items-end gap-3 pointer-events-auto">
        {invertPedals ? [throttleButton, brakeButton] : [brakeButton, throttleButton]}
      </div>
    </div>
  );
}
