import { DrivingInputState } from '../core/types';

export interface PointerState {
  normalizedX: number; // -1..1
  normalizedY: number; // -1..1
  isDragging: boolean;
  dragDeltaX: number;
  dragDeltaY: number;
  wheelDelta: number;
}

export interface TouchDrivingState {
  steerLeft: boolean;
  steerRight: boolean;
  accelerate: boolean;
  brake: boolean;
  handbrake: boolean;
}

export class InputManager {
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private pointer: PointerState = {
    normalizedX: 0,
    normalizedY: 0,
    isDragging: false,
    dragDeltaX: 0,
    dragDeltaY: 0,
    wheelDelta: 0,
  };
  private touchState: TouchDrivingState = {
    steerLeft: false,
    steerRight: false,
    accelerate: false,
    brake: false,
    handbrake: false,
  };
  private lastPointerX = 0;
  private lastPointerY = 0;
  private onInteractUnlock?: () => void;
  private attachedElement: HTMLElement | null = null;

  attach(element: HTMLElement, onUserGesture?: () => void): () => void {
    this.attachedElement = element;
    this.onInteractUnlock = onUserGesture;

    const onKeyDown = (e: KeyboardEvent) => {
      this.onInteractUnlock?.();
      if (!this.heldKeys.has(e.code)) {
        this.justPressedKeys.add(e.code);
      }
      this.heldKeys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.heldKeys.delete(e.code);
    };

    const onPointerDown = (e: PointerEvent) => {
      this.onInteractUnlock?.();
      this.pointer.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = this.attachedElement?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        this.pointer.normalizedX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.normalizedY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      }
      if (this.pointer.isDragging) {
        this.pointer.dragDeltaX += e.clientX - this.lastPointerX;
        this.pointer.dragDeltaY += e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    };

    const onPointerUp = () => {
      this.pointer.isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      this.pointer.wheelDelta += e.deltaY;
    };

    const clearHeldInputs = () => {
      this.heldKeys.clear();
      this.justPressedKeys.clear();
      this.resetTouchControls();
      this.pointer.isDragging = false;
      this.pointer.dragDeltaX = 0;
      this.pointer.dragDeltaY = 0;
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeldInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);
    element.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    element.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      element.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('wheel', onWheel);
      this.attachedElement = null;
      this.resetTouchControls();
    };
  }

  setTouchControl(key: keyof TouchDrivingState, active: boolean): void {
    this.onInteractUnlock?.();
    this.touchState[key] = active;
  }

  resetTouchControls(): void {
    this.touchState.steerLeft = false;
    this.touchState.steerRight = false;
    this.touchState.accelerate = false;
    this.touchState.brake = false;
    this.touchState.handbrake = false;
  }

  getDrivingInput(): DrivingInputState {
    const accelKey = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp');
    const brakeKey = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');
    const leftKey = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft');
    const rightKey = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight');
    const handbrakeKey = this.heldKeys.has('Space');

    const throttle = accelKey || this.touchState.accelerate ? 1 : 0;
    const brake = brakeKey || this.touchState.brake ? 1 : 0;
    const steerLeft = leftKey || this.touchState.steerLeft ? 1 : 0;
    const steerRight = rightKey || this.touchState.steerRight ? 1 : 0;

    return {
      throttle,
      brake,
      steer: steerLeft - steerRight, // +1 left, -1 right
      handbrake: handbrakeKey || this.touchState.handbrake,
    };
  }

  isHeld(code: string): boolean {
    return this.heldKeys.has(code);
  }

  consumeJustPressed(code: string): boolean {
    if (!this.justPressedKeys.has(code)) return false;
    this.justPressedKeys.delete(code);
    return true;
  }

  consumePointerSnapshot(): PointerState {
    const snapshot: PointerState = { ...this.pointer };
    this.pointer.dragDeltaX = 0;
    this.pointer.dragDeltaY = 0;
    this.pointer.wheelDelta = 0;
    return snapshot;
  }

  endFrame(): void {
    this.justPressedKeys.clear();
  }
}
