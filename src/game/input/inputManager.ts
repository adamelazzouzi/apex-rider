import type { InputState } from '../core/types';

export interface TouchControlState {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
}

export class InputManager {
  private readonly keys = new Set<string>();
  private readonly touch: TouchControlState = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
  };
  private onPausePressed: (() => void) | null = null;
  private onStartPressed: (() => void) | null = null;
  private onCameraToggle: (() => void) | null = null;
  private attached = false;

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (e.repeat) {
      this.keys.add(code);
      return;
    }

    if (code === 'Escape') {
      this.onPausePressed?.();
      return;
    }

    if (code === 'KeyC') {
      this.onCameraToggle?.();
      return;
    }

    if (code === 'Enter' || code === 'Space') {
      this.onStartPressed?.();
    }

    this.keys.add(code);
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public attach(callbacks: {
    onPause?: () => void;
    onStart?: () => void;
    onCameraToggle?: () => void;
  }): void {
    if (this.attached) return;
    this.onPausePressed = callbacks.onPause ?? null;
    this.onStartPressed = callbacks.onStart ?? null;
    this.onCameraToggle = callbacks.onCameraToggle ?? null;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    this.attached = true;
  }

  public detach(): void {
    if (!this.attached) return;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.clearAll();
    this.attached = false;
  }

  public setTouchControl(control: keyof TouchControlState, active: boolean): void {
    this.touch[control] = active;
  }

  public clearAll(): void {
    this.keys.clear();
    this.touch.left = false;
    this.touch.right = false;
    this.touch.throttle = false;
    this.touch.brake = false;
  }

  public getState(): InputState {
    const throttle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.throttle;
    const brake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.brake;
    const left =
      this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.left;
    const right =
      this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.right;

    // Brake has priority over throttle (LEYES.md)
    return {
      throttle: throttle && !brake,
      brake,
      left,
      right,
    };
  }
}
