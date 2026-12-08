/**
 * Handles Keyboard, Mouse, Gamepad API (with deadzone & vibration),
 * and Mobile Touch controls with customizable keybindings and assists.
 */
export class InputManager {
  constructor(storage) {
    this.storage = storage;
    this.keys = new Set();
    this.touchState = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
    this.callbacks = {};
    this.listenersAttached = false;
  }

  on(event, fn) {
    this.callbacks[event] = fn;
  }

  attach() {
    if (this.listenersAttached) return;
    this.listenersAttached = true;

    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      this.keys.add(e.code);

      const c = this.storage.state.settings.controls;
      if (e.code === c.keyCamera) this.callbacks.cameraCycle?.();
      if (e.code === c.keyResetCar) this.callbacks.resetCar?.();
      if (e.code === c.keyGearUp) this.callbacks.gearUp?.();
      if (e.code === c.keyGearDown) this.callbacks.gearDown?.();
      if (e.code === 'Escape') this.callbacks.pause?.();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.bindTouchButtons();
  }

  bindTouchButtons() {
    const mapBtn = (id, field, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      const start = (e) => { e.preventDefault(); this.touchState[field] = val; };
      const end = (e) => { e.preventDefault(); this.touchState[field] = typeof val === 'boolean' ? false : 0; };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointerleave', end);
      el.addEventListener('pointercancel', end);
    };

    mapBtn('touch-left', 'steer', -1);
    mapBtn('touch-right', 'steer', 1);
    mapBtn('touch-accel', 'throttle', 1);
    mapBtn('touch-brake', 'brake', 1);
    mapBtn('touch-drift', 'handbrake', true);
    mapBtn('touch-nitro', 'nitro', true);
  }

  pollControls() {
    const c = this.storage.state.settings.controls;
    const acc = this.storage.state.settings.accessibility;

    let throttle = (this.keys.has(c.keyAccelerate) || this.keys.has('ArrowUp') || c.autoAccelerate || acc.simplifiedControls) ? 1 : 0;
    let brake = (this.keys.has(c.keyBrake) || this.keys.has('ArrowDown')) ? 1 : 0;
    let steer = 0;

    if (this.keys.has(c.keyLeft) || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has(c.keyRight) || this.keys.has('ArrowRight')) steer += 1;

    let handbrake = this.keys.has(c.keyHandbrake);
    let nitro = this.keys.has(c.keyNitro);

    // Touch override
    if (this.touchState.throttle) throttle = this.touchState.throttle;
    if (this.touchState.brake) brake = this.touchState.brake;
    if (this.touchState.steer !== 0) steer = this.touchState.steer;
    if (this.touchState.handbrake) handbrake = true;
    if (this.touchState.nitro) nitro = true;

    // Gamepad API polling
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gamepads?.[0];
    if (gp) {
      const dead = c.deadZone ?? 0.12;
      const axisX = Math.abs(gp.axes[0] || 0) > dead ? gp.axes[0] : 0;
      if (axisX !== 0) steer = axisX;
      if (gp.buttons[7]?.value > 0.05) throttle = Math.max(throttle, gp.buttons[7].value);
      if (gp.buttons[6]?.value > 0.05) brake = Math.max(brake, gp.buttons[6].value);
      if (gp.buttons[0]?.pressed) handbrake = true;
      if (gp.buttons[2]?.pressed) nitro = true;
    }

    steer = Math.max(-1, Math.min(1, steer * (c.steeringSensitivity || 1)));
    brake = Math.max(0, Math.min(1, brake * (c.brakeSensitivity || 1)));

    return { throttle, brake, steer, handbrake, nitro };
  }

  vibrate(durationMs = 120, intensity = 0.5) {
    if (!this.storage.state.settings.controls.controllerVibration) return;
    const gp = navigator.getGamepads?.()?.[0];
    if (gp?.vibrationActuator?.playEffect) {
      gp.vibrationActuator.playEffect('dual-rumble', {
        duration: durationMs,
        strongMagnitude: intensity,
        weakMagnitude: intensity * 0.6
      }).catch(() => {});
    }
  }
}
