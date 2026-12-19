import { idleControls, type Controls } from './simulation/race';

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
  private orbitDrag?: { canvas: HTMLCanvasElement; id: number; x: number; y: number };
  private spaceDownAt: number | null = null;
  private spaceTapAt: number | null = null;
  private spaceHeld = false;
  enabled = false;
  flightMode = false;
  longboardMode = false;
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
      const focusedCommand = event.target instanceof HTMLElement
        ? event.target.closest('[data-action="switch-stance"]') ? 'KeyQ' : null : null;
      if (focusedCommand && event.code === 'Enter') {
        event.preventDefault();
        if (this.enabled && !event.repeat) this.onCommand(focusedCommand);
        return;
      }
      if (this.enabled && (drivingCodes.has(event.code) || (this.combatMode && ['KeyJ', 'KeyK'].includes(event.code)))) event.preventDefault();
      if (event.code === 'Escape') event.preventDefault();
      if (event.code === 'Space' && this.enabled) this.pressSpace(event);
      if (!event.repeat && (event.code === 'KeyQ' || event.code === 'KeyE')) {
        this.lastSide = event.code === 'KeyQ' ? -1 : 1;
      }
      if (event.code !== 'Enter' && event.code !== 'NumpadEnter') this.keys.add(event.code);
      if (!event.repeat && (climbKeys[event.code] || ['Escape', 'KeyP', 'KeyC', 'KeyL', 'KeyF', 'KeyR', 'KeyQ', 'Enter'].includes(event.code))) this.onCommand(event.code);
    });
    window.addEventListener('keyup', event => {
      if (event.code === 'Space') this.releaseSpace(event.timeStamp);
      this.keys.delete(event.code); this.buttonKeys.delete(event.code);
      this.updatePressedButtons();
    });
    window.addEventListener('blur', () => this.clear());
    document.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button => {
      button.addEventListener('pointerdown', event => {
        if (!this.enabled || button.disabled || event.button !== 0) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.touches.set(event.pointerId, button.dataset.control!);
        button.classList.add('pressed');
      });
      const release = (event: PointerEvent) => { this.touches.delete(event.pointerId); this.updatePressedButtons(); };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('keydown', event => {
        // Let Space bubble to the brake even if a different board control has focus.
        if (this.longboardMode && event.code === 'Space') return;
        if (!['Space', 'Enter'].includes(event.code)) return;
        event.preventDefault(); event.stopPropagation();
        if (!this.enabled || button.disabled) return;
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
    this.keys.clear(); this.touches.clear(); this.buttonKeys.clear();
    this.resetSpace();
    document.querySelectorAll('[data-control].pressed').forEach(button => button.classList.remove('pressed'));
  }
  private pressSpace(event: KeyboardEvent) {
    if (!this.flightMode || event.repeat || this.spaceHeld) return;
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
    const controls = [...this.touches.values(), ...this.buttonKeys.values()];
    document.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button => button.classList.toggle('pressed', controls.includes(button.dataset.control!)));
  }
  read(): Controls {
    if (!this.enabled) return idleControls();
    const buttons = [...this.touches.values(), ...this.buttonKeys.values()];
    const held = (...codes: string[]) => codes.some(code => this.keys.has(code) || buttons.includes(code));
    return { throttle: held('KeyW', 'ArrowUp'), brake: held('KeyS', 'ArrowDown'), steering: Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft')), drift: held('Space'), nitro: held('ShiftLeft', 'ShiftRight', 'Nitro'), ...(held('KeyX', 'Standup') ? { standupSlide: true } : {}), ...(this.combatMode && held('KeyJ', 'Fire') ? { fire: true } : {}),
      ...(this.combatMode && held('KeyK', 'Missile') ? { missile: true } : {}),
      ...(this.flightMode ? { lift: Number(held('Space', 'Ascend')) - Number(held('KeyQ', 'Descend')) } : {}) };
  }
}
