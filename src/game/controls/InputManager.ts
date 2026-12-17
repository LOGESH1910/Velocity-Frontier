import { ControlBindings, DrivingInputState } from '../core/types';
import { createDefaultControlBindings } from '../../systems/settings/SettingsManager';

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

export interface TouchAnalogState {
  accelerate: number; // 0..1
  brake: number; // 0..1
  steerAxis: number | null; // -1 (right) .. +1 (left), null when using left/right buttons
}

export type TouchPulseAction = 'gearUp' | 'gearDown' | 'reverse';

export class InputManager {
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private bindings: ControlBindings = createDefaultControlBindings();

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
  private touchAnalog: TouchAnalogState = {
    accelerate: 0,
    brake: 0,
    steerAxis: null,
  };
  private touchPulses = new Set<TouchPulseAction>();
  private prevGamepadButtons = new Map<number, boolean>();

  private lastPointerX = 0;
  private lastPointerY = 0;
  private onInteractUnlock?: () => void;
  private attachedElement: HTMLElement | null = null;

  setBindings(bindings: ControlBindings): void {
    this.bindings = {
      accelerate: [...bindings.accelerate],
      brake: [...bindings.brake],
      steerLeft: [...bindings.steerLeft],
      steerRight: [...bindings.steerRight],
      handbrake: [...bindings.handbrake],
      gearUp: [...bindings.gearUp],
      gearDown: [...bindings.gearDown],
      camera: [...bindings.camera],
      pause: [...bindings.pause],
      gamepadDeadzone: bindings.gamepadDeadzone,
    };
  }

  getBindings(): ControlBindings {
    return this.bindings;
  }

  attach(element: HTMLElement, onUserGesture?: () => void): () => void {
    this.attachedElement = element;
    this.onInteractUnlock = onUserGesture;

    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore keyboard driving/shortcuts if user is typing into an input field
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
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
    if (key === 'accelerate') {
      this.touchAnalog.accelerate = active ? Math.max(0.35, this.touchAnalog.accelerate || 1) : 0;
    } else if (key === 'brake') {
      this.touchAnalog.brake = active ? Math.max(0.35, this.touchAnalog.brake || 1) : 0;
    }
  }

  setTouchAnalog(
    patch: Partial<TouchAnalogState>,
  ): void {
    this.onInteractUnlock?.();
    if (patch.accelerate !== undefined) {
      const val = Math.max(0, Math.min(1, patch.accelerate));
      this.touchAnalog.accelerate = val;
      this.touchState.accelerate = val > 0.02;
    }
    if (patch.brake !== undefined) {
      const val = Math.max(0, Math.min(1, patch.brake));
      this.touchAnalog.brake = val;
      this.touchState.brake = val > 0.02;
    }
    if (patch.steerAxis !== undefined) {
      this.touchAnalog.steerAxis =
        patch.steerAxis === null ? null : Math.max(-1, Math.min(1, patch.steerAxis));
    }
  }

  triggerTouchAction(action: TouchPulseAction): void {
    this.onInteractUnlock?.();
    this.touchPulses.add(action);
  }

  resetTouchControls(): void {
    this.touchState.steerLeft = false;
    this.touchState.steerRight = false;
    this.touchState.accelerate = false;
    this.touchState.brake = false;
    this.touchState.handbrake = false;
    this.touchAnalog.accelerate = 0;
    this.touchAnalog.brake = 0;
    this.touchAnalog.steerAxis = null;
    this.touchPulses.clear();
  }

  private isAnyBoundKeyHeld(codes: string[]): boolean {
    for (let i = 0; i < codes.length; i++) {
      if (this.heldKeys.has(codes[i])) return true;
    }
    return false;
  }

  private consumeAnyBoundKeyJustPressed(codes: string[]): boolean {
    for (let i = 0; i < codes.length; i++) {
      if (this.justPressedKeys.has(codes[i])) {
        this.justPressedKeys.delete(codes[i]);
        return true;
      }
    }
    return false;
  }

  private readGamepad(): {
    connected: boolean;
    throttle: number;
    brake: number;
    steer: number;
    handbrake: boolean;
    gearUpPressed: boolean;
    gearDownPressed: boolean;
    cameraPressed: boolean;
    pausePressed: boolean;
  } {
    const empty = {
      connected: false,
      throttle: 0,
      brake: 0,
      steer: 0,
      handbrake: false,
      gearUpPressed: false,
      gearDownPressed: false,
      cameraPressed: false,
      pausePressed: false,
    };
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return empty;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) return empty;

    const dz = this.bindings.gamepadDeadzone;
    const rawStickX = pad.axes[0] ?? 0;
    const mag = Math.abs(rawStickX);
    const stickSteer =
      mag > dz ? -Math.sign(rawStickX) * Math.min(1, (mag - dz) / Math.max(0.01, 1 - dz)) : 0;

    // Standard Gamepad mapping: RT=7, LT=6, A=0, B=1, X=2, Y=3, LB=4, RB=5, Start=9
    const rt = pad.buttons[7]?.value ?? 0;
    const lt = pad.buttons[6]?.value ?? 0;
    const handbrake = Boolean(pad.buttons[0]?.pressed || pad.buttons[1]?.pressed);

    const edge = (idx: number): boolean => {
      const pressed = Boolean(pad!.buttons[idx]?.pressed);
      const prev = this.prevGamepadButtons.get(idx) ?? false;
      this.prevGamepadButtons.set(idx, pressed);
      return pressed && !prev;
    };

    return {
      connected: true,
      throttle: rt > 0.04 ? rt : 0,
      brake: lt > 0.04 ? lt : 0,
      steer: stickSteer,
      handbrake,
      gearUpPressed: edge(5),
      gearDownPressed: edge(4),
      cameraPressed: edge(3),
      pausePressed: edge(9),
    };
  }

  getGamepadConnected(): boolean {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) return true;
    }
    return false;
  }

  getDrivingInput(): DrivingInputState {
    const accelKey = this.isAnyBoundKeyHeld(this.bindings.accelerate);
    const brakeKey = this.isAnyBoundKeyHeld(this.bindings.brake);
    const leftKey = this.isAnyBoundKeyHeld(this.bindings.steerLeft);
    const rightKey = this.isAnyBoundKeyHeld(this.bindings.steerRight);
    const handbrakeKey = this.isAnyBoundKeyHeld(this.bindings.handbrake);

    const gearUpKey = this.consumeAnyBoundKeyJustPressed(this.bindings.gearUp);
    const gearDownKey = this.consumeAnyBoundKeyJustPressed(this.bindings.gearDown);
    const touchGearUp = this.touchPulses.delete('gearUp');
    const touchGearDown = this.touchPulses.delete('gearDown');
    const touchReverse = this.touchPulses.delete('reverse');

    const gp = this.readGamepad();

    const touchThrottleVal = this.touchState.accelerate ? Math.max(0.15, this.touchAnalog.accelerate) : 0;
    const touchBrakeVal = this.touchState.brake ? Math.max(0.15, this.touchAnalog.brake) : 0;

    const throttle = Math.max(accelKey ? 1 : 0, touchThrottleVal, gp.throttle);
    const brake = Math.max(brakeKey ? 1 : 0, touchBrakeVal, gp.brake);

    const keySteer = (leftKey ? 1 : 0) - (rightKey ? 1 : 0);
    const touchBtnSteer = (this.touchState.steerLeft ? 1 : 0) - (this.touchState.steerRight ? 1 : 0);
    const touchSteer = this.touchAnalog.steerAxis !== null ? this.touchAnalog.steerAxis : touchBtnSteer;

    let steer = keySteer;
    let isAnalogSteer = false;
    if (Math.abs(touchSteer) > Math.abs(steer)) {
      steer = touchSteer;
      isAnalogSteer = this.touchAnalog.steerAxis !== null;
    }
    if (Math.abs(gp.steer) > Math.abs(steer)) {
      steer = gp.steer;
      isAnalogSteer = true;
    }

    const isAnalogThrottle =
      !accelKey && (touchThrottleVal > 0 || gp.throttle > 0);
    const isAnalogBrake =
      !brakeKey && (touchBrakeVal > 0 || gp.brake > 0);

    return {
      throttle,
      brake,
      steer,
      handbrake: handbrakeKey || this.touchState.handbrake || gp.handbrake,
      gearUpPressed: gearUpKey || touchGearUp || gp.gearUpPressed,
      gearDownPressed: gearDownKey || touchGearDown || gp.gearDownPressed,
      reverseRequested: touchReverse,
      isAnalogThrottle,
      isAnalogBrake,
      isAnalogSteer,
    };
  }

  consumeActionPressed(action: 'camera' | 'pause'): boolean {
    const codes = action === 'camera' ? this.bindings.camera : this.bindings.pause;
    if (this.consumeAnyBoundKeyJustPressed(codes)) return true;
    const gp = this.readGamepad();
    return action === 'camera' ? gp.cameraPressed : gp.pausePressed;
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
