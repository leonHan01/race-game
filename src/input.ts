import { idleControls, type Controls } from './simulation/race';

const bikeCommands: Record<string, string> = {
  BikeJump: 'KeyJ', BikeWhip: 'KeyU', BikeTabletop: 'KeyI', BikeNoFooter: 'KeyO',
  BikeFrontFlip: 'KeyK', BikeBackFlip: 'KeyL',
  BikeSpinLeft: 'KeyG', BikeSpinRight: 'KeyH',
};
const bikeKeys = new Set(['KeyF', ...Object.values(bikeCommands)]);

export const climbKeys: Record<string,string> = {
  KeyZ: 'front-lock', KeyX: 'rear-lock', KeyT: 'steer-mode', KeyH: 'winch', KeyG: 'climb-trail',
};

const drivingCodes = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE', 'KeyX']);
export class Input {
  private keys = new Set<string>();
  private lastSide: -1 | 1 = -1;
  // Keep camera input out of replay data and vehicle physics. If both keys
  // are down the latest press wins until that key is released.
  get sideView(): -1 | 0 | 1 {
    if (!this.enabled || this.flightMode) return 0;
    const left = this.keys.has('KeyQ'), right = this.keys.has('KeyE');
    return left && right ? this.lastSide : left ? -1 : right ? 1 : 0;
  }
  private touches = new Map<number, string>();
  private buttonKeys = new Map<string, string>();
  private readonly pressedControls = new Set<string>();
  private orbitDrag?: { canvas: HTMLCanvasElement; id: number; x: number; y: number };
  private spaceDownAt: number | null = null;
  private spaceTapAt: number | null = null;
  private spaceHeld = false;
  enabled = false;
  flightMode = false;
  longboardMode = false;
  mtbMode = false;
  combatMode = false;
  onCommand: (command: string) => void = () => {};
  onResetView: () => boolean = () => false;
  /** Return true when the mode accepts the gesture; flight keeps its ascent hold. */
  onDoubleSpace: () => boolean = () => false;

  constructor() {
    // Consume a view reset before a focused HUD button can also activate.
    window.addEventListener('keydown', event => {
      if (event.code !== 'Enter' && event.code !== 'NumpadEnter') return;
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable="true"]')) return;
      if (event.repeat ? !this.keys.has(event.code) : !this.onResetView()) return;
      this.keys.add(event.code);
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true });
    window.addEventListener('keydown', event => {
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea')) return;
      if (this.enabled && ((this.mtbMode && bikeKeys.has(event.code)) || (this.downhill && event.code === 'KeyF'))) {
        if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
        event.preventDefault();
        if (event.code === 'KeyF') this.keys.add(event.code);
        else if (!event.repeat) this.onCommand(event.code);
        return;
      }
      if (event.code === 'KeyN' || event.code === 'KeyV' || event.code === 'KeyB' || event.code === 'KeyM') {
        if (!event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey && !event.isComposing) this.onCommand(event.code);
        return;
      }
      const focusedCommand = event.target instanceof HTMLElement
        ? event.target.closest('[data-action="switch-stance"]') ? 'KeyQ' : null : null;
      if (focusedCommand && event.code === 'Enter') {
        event.preventDefault();
        if (this.enabled && !event.repeat) this.onCommand(focusedCommand);
        return;
      }
      if (this.enabled && (drivingCodes.has(event.code) || (this.downhill && event.code === 'KeyG') || (this.combatMode && ['KeyJ', 'KeyK'].includes(event.code)))) event.preventDefault();
      if (event.code === 'Escape') event.preventDefault();
      if (event.code === 'Space' && this.enabled) this.pressSpace(event);
      if (!event.repeat && (event.code === 'KeyQ' || event.code === 'KeyE')) {
        this.lastSide = event.code === 'KeyQ' ? -1 : 1;
      }
      if (event.code !== 'Enter' && event.code !== 'NumpadEnter') this.keys.add(event.code);
      if (this.downhill && event.code === 'KeyG') return;
      if (!event.repeat && (climbKeys[event.code] || ['Escape', 'KeyP', 'KeyC', 'KeyL', 'KeyF', 'KeyR', 'KeyQ', 'Enter'].includes(event.code))) this.onCommand(event.code);
    });
    window.addEventListener('keyup', event => {
      if (event.code === 'Space') this.releaseSpace(event.timeStamp);
      this.keys.delete(event.code);
      if (this.buttonKeys.delete(event.code)) this.updatePressedButtons();
    });
    window.addEventListener('blur', () => this.clear());
    document.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button => {
      const bikeCommand = bikeCommands[button.dataset.control!];
      button.addEventListener('pointerdown', event => {
        if (!this.enabled || button.disabled || event.button !== 0) return;
        event.preventDefault();
        if (bikeCommand) {
          if (this.mtbMode) this.onCommand(bikeCommand);
          return;
        }
        button.setPointerCapture(event.pointerId);
        this.touches.set(event.pointerId, button.dataset.control!);
        this.pressedControls.add(button.dataset.control!);
        button.classList.add('pressed');
      });
      const release = (event: PointerEvent) => {
        if (this.touches.delete(event.pointerId)) this.updatePressedButtons();
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('keydown', event => {
        // Space always brakes when riding, even with a HUD button focused.
        if ((this.longboardMode || this.mtbMode) && event.code === 'Space') return;
        if (!['Space', 'Enter'].includes(event.code)) return;
        event.preventDefault(); event.stopPropagation();
        if (!this.enabled || button.disabled) return;
        if (bikeCommand) {
          if (this.mtbMode && !event.repeat) this.onCommand(bikeCommand);
          return;
        }
        if (event.code === 'Space' && (button.dataset.control === 'Space' || (this.flightMode && button.dataset.control === 'Ascend'))) {
          this.pressSpace(event);
        }
        this.buttonKeys.set(event.code, button.dataset.control!);
        this.updatePressedButtons();
      });
      button.addEventListener('blur', () => {
        if (button.dataset.control === 'Space' || button.dataset.control === 'Ascend') this.resetSpace();
        for (const [code, control] of this.buttonKeys) if (control === button.dataset.control) this.buttonKeys.delete(code);
        this.updatePressedButtons();
      });
    });
  }
  bindOrbit(canvas: HTMLCanvasElement, enabled: () => boolean, rotate: (dx: number, dy: number) => void,
    zoom: (pixels: number) => void) {
    const events = new AbortController();
    const options = { signal: events.signal };
    canvas.addEventListener('wheel', event => {
      if (!event.deltaY || event.ctrlKey || !enabled()) return;
      event.preventDefault();
      zoom(event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 200 : 1));
    }, { ...options, passive: false });
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 1 || this.orbitDrag || !enabled()) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add('orbiting');
      this.orbitDrag = { canvas, id: event.pointerId, x: event.clientX, y: event.clientY };
    }, options);
    canvas.addEventListener('pointermove', event => {
      const drag = this.orbitDrag;
      if (!drag || drag.id !== event.pointerId) return;
      if (!(event.buttons & 4) || !enabled()) return this.endOrbitDrag();
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      drag.x = event.clientX; drag.y = event.clientY;
      if (dx || dy) rotate(dx, dy);
    }, options);
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      canvas.addEventListener(name, event => {
        if (this.orbitDrag?.id === event.pointerId) this.endOrbitDrag();
      }, options);
    }
    canvas.addEventListener('auxclick', event => {
      if (event.button === 1 && enabled()) event.preventDefault();
    }, options);
    return () => { this.endOrbitDrag(); events.abort(); };
  }
  endOrbitDrag() {
    const drag = this.orbitDrag;
    if (!drag) return;
    this.orbitDrag = undefined;
    drag.canvas.classList.remove('orbiting');
    if (drag.canvas.hasPointerCapture(drag.id)) drag.canvas.releasePointerCapture(drag.id);
  }
  clear() {
    this.endOrbitDrag();
    this.keys.clear(); this.touches.clear(); this.buttonKeys.clear(); this.pressedControls.clear();
    this.resetSpace();
    document.querySelectorAll('[data-control].pressed').forEach(button => button.classList.remove('pressed'));
  }
  private pressSpace(event: KeyboardEvent) {
    if (!this.flightMode || this.longboardMode || event.repeat || this.spaceHeld) return;
    this.spaceHeld = true;
    const gap = this.spaceTapAt === null ? Infinity : event.timeStamp - this.spaceTapAt;
    this.spaceTapAt = null; this.spaceDownAt = event.timeStamp;
    if (gap >= 0 && gap <= 320 && this.onDoubleSpace()) {
      this.spaceDownAt = null;
    }
  }
  private releaseSpace(now: number) {
    // A long ascent cannot start a double-tap roll.
    const duration = this.spaceDownAt === null ? Infinity : now - this.spaceDownAt;
    this.spaceTapAt = this.enabled && duration >= 0 && duration <= 220 ? this.spaceDownAt : null;
    this.spaceDownAt = null; this.spaceHeld = false;
  }
  private resetSpace() {
    this.spaceDownAt = null; this.spaceTapAt = null; this.spaceHeld = false;
  }
  private updatePressedButtons() {
    // Rebuild only on input events. Multiple pointers can hold one control.
    this.pressedControls.clear();
    for (const code of this.touches.values()) this.pressedControls.add(code);
    for (const code of this.buttonKeys.values()) this.pressedControls.add(code);
    document.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button =>
      button.classList.toggle('pressed', this.pressedControls.has(button.dataset.control!)));
  }
  private held(code: string) {
    return this.keys.has(code) || this.pressedControls.has(code);
  }
  private get downhill() { return this.longboardMode && !this.flightMode; }
  read(): Controls {
    if (!this.enabled) return idleControls();
    const shift = this.held('ShiftLeft') || this.held('ShiftRight');
    const controls: Controls = {
      throttle: this.held('KeyW') || this.held('ArrowUp'),
      brake: this.held('KeyS') || this.held('ArrowDown'),
      steering: Number(this.held('KeyD') || this.held('ArrowRight')) - Number(this.held('KeyA') || this.held('ArrowLeft')),
      drift: this.held('Space'),
      nitro: shift || (this.downhill && this.held('KeyG')) || this.held('Nitro'),
    };
    if (this.held('Digit1') || this.held('Numpad1')) controls.cruise = true;
    if (this.mtbMode && this.held('KeyF')) controls.standPedal = true;
    if (this.downhill && this.held('KeyF')) controls.dive = true;
    if (this.downhill && (shift || this.held('Tuck'))) controls.tuck = true;
    if (this.held('KeyX') || this.held('Standup')) controls.standupSlide = true;
    if (this.combatMode && (this.held('KeyJ') || this.held('Fire'))) controls.fire = true;
    if (this.combatMode && (this.held('KeyK') || this.held('Missile'))) controls.missile = true;
    if (this.flightMode) {
      const climb = this.longboardMode ? this.held('KeyE') : controls.drift;
      const descend = this.held(this.longboardMode ? 'KeyZ' : 'KeyQ');
      controls.lift = Number(climb || this.held('Ascend')) - Number(descend || this.held('Descend'));
    }
    return controls;
  }
}
