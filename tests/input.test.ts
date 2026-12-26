import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import type { Input } from '../src/input.ts';
import { followCameras, nextFollowCamera, miniCameras, nextMiniCamera } from '../src/settings.ts';
import { idleControls } from '../src/simulation/race.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { getAircraft } from '../src/content/aircraft.ts';
import { MOUNTAIN } from '../src/content/free-roam.ts';
import { OFFROAD_VEHICLES } from '../src/content/vehicles.ts';
import { DOWNHILL_STAGE, MTB_STAGE, getStage } from '../src/content/stages.ts';
import { LONGBOARD, MTB, getVehicle } from '../src/content/vehicles.ts';

class Button extends EventTarget {
  disabled = false;
  dataset: { control: string };
  classes = new Set<string>();
  classList = {
    add: (name: string) => this.classes.add(name),
    remove: (name: string) => this.classes.delete(name),
    toggle: (name: string, active: boolean) => active ? this.classes.add(name) : this.classes.delete(name),
  };
  constructor(control: string) { super(); this.dataset = { control }; }
  setPointerCapture(_id: number) {}
  closest(_selector: string) { return null; }
}

const source = ts.transpileModule(readFileSync(new URL('../src/input.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function setup() {
  const window = new EventTarget();
  const nitro = new Button('Nitro'); const tuck = new Button('Tuck'); const throttle = new Button('ArrowUp'); const steer = new Button('ArrowLeft');
  const standup = new Button('Standup'); const slide = new Button('Space');
  const ascend = new Button('Ascend'); const descend = new Button('Descend');
  const jump = new Button('BikeJump'), cruise = new Button('Digit1');
  const tricks = ['BikeWhip', 'BikeTabletop', 'BikeNoFooter', 'BikeFrontFlip', 'BikeBackFlip', 'BikeSpinLeft', 'BikeSpinRight'].map(control => new Button(control));
  const buttons = [nitro, tuck, throttle, steer, standup, slide, ascend, descend, jump, cruise, ...tricks];
  const context = vm.createContext({
    window, AbortController, HTMLElement: Button, exports: {}, require: () => ({ idleControls }),
    document: { querySelectorAll: (selector: string) => buttons.filter(button => !selector.includes('.pressed') || button.classes.has('pressed')) },
  });
  vm.runInContext(source, context);
  const input: Input = new context.exports.Input(); input.enabled = true;
  return { window, input, nitro, tuck, throttle, steer, standup, slide, ascend, descend, jump, cruise, tricks };
}

function dispatch(target: EventTarget, type: string, fields: Record<string, unknown> = {}) {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(fields)) Object.defineProperty(event, key, { value });
  target.dispatchEvent(event);
  return event;
}

test('MTB tricks use the same single press commands on keyboard and touch', () => {
  const { input, window, tricks } = setup();
  const commands: string[] = [];
  input.onCommand = command => commands.push(command);
  const keys = ['KeyU', 'KeyI', 'KeyO', 'KeyK', 'KeyL', 'KeyG', 'KeyH'];
  for (const code of keys) dispatch(window, 'keydown', { code });
  assert.deepEqual(commands, ['KeyL', 'KeyG', 'KeyH'], 'off-road shortcuts remain available outside bicycle mode');
  commands.length = 0;
  input.mtbMode = true;
  for (const code of keys) {
    dispatch(window, 'keydown', { code, ctrlKey: true });
    dispatch(window, 'keydown', { code });
    dispatch(window, 'keydown', { code, repeat: true });
    dispatch(window, 'keyup', { code });
  }
  for (const button of tricks) dispatch(button, 'pointerdown', { button: 0 });
  assert.deepEqual(commands, [...keys, ...keys]);
});

test('MTB jump fires on press, ignores repeats and leaves Space for the rear brake', () => {
  const { input, window, jump } = setup();
  const commands: string[] = [];
  input.onCommand = code => commands.push(code);
  input.mtbMode = true;
  dispatch(window, 'keydown', { code: 'KeyJ', ctrlKey: true });
  dispatch(window, 'keydown', { code: 'KeyJ' });
  dispatch(window, 'keydown', { code: 'KeyJ', repeat: true });
  dispatch(window, 'keyup', { code: 'KeyJ' });
  assert.deepEqual(commands, ['KeyJ']);
  dispatch(jump, 'pointerdown', { button: 0, pointerId: 1 });
  assert.deepEqual(commands, ['KeyJ', 'KeyJ']);
  dispatch(jump, 'pointerup', { pointerId: 1 });
  jump.disabled = true;
  dispatch(jump, 'pointerdown', { button: 0, pointerId: 2 });
  dispatch(window, 'keydown', { code: 'Space' });
  assert.ok(input.read().drift);
  input.enabled = false;
  dispatch(window, 'keydown', { code: 'KeyJ' });
  assert.equal(commands.length, 2);
});

test('MTB holds F independently of W and Shift and leaves F commands available to spectators', () => {
  const { input, window } = setup();
  const commands: string[] = [];
  input.onCommand = command => commands.push(command);
  input.mtbMode = true;
  dispatch(window, 'keydown', { code: 'KeyF', metaKey: true });
  assert.ok(!input.read().standPedal);
  dispatch(window, 'keydown', { code: 'KeyF' });
  assert.ok(input.read().standPedal && !input.read().throttle);
  dispatch(window, 'keydown', { code: 'ShiftLeft' });
  assert.ok(input.read().standPedal && input.read().nitro);
  dispatch(window, 'keyup', { code: 'KeyF' });
  assert.ok(!input.read().standPedal && input.read().nitro);
  dispatch(window, 'keydown', { code: 'KeyF' });
  dispatch(window, 'blur');
  assert.ok(!input.read().standPedal && !input.read().nitro);
  assert.deepEqual(commands, []);
  input.enabled = false;
  dispatch(window, 'keydown', { code: 'KeyF' });
  assert.deepEqual(commands, ['KeyF']);
});

test('mountain orbit uses only middle drag, preserves driving and ends on release, cancellation or blur', () => {
  const { input, window } = setup();
  const race = new Race(new Track(MOUNTAIN), OFFROAD_VEHICLES[0]);
  let captured = false;
  const canvas = Object.assign(new Button(''), {
    setPointerCapture() { captured = true; }, hasPointerCapture() { return captured; },
    releasePointerCapture() { captured = false; },
  });
  const dispose = input.bindOrbit(canvas as unknown as HTMLCanvasElement,
    () => race.phase === 'racing', (x, y) => race.orbitCamera(x, y), pixels => race.zoomCamera(pixels));
  const down = (button = 1) => dispatch(canvas, 'pointerdown', { pointerId: 2, button, clientX: 0, clientY: 0 });
  const move = (pointerId = 2) => dispatch(canvas, 'pointermove', { pointerId, buttons: 4, clientX: 50, clientY: 10 });
  assert.equal(down().defaultPrevented, false);
  race.start(); race.cycleMountainCamera();
  dispatch(window, 'keydown', { code: 'KeyW' });
  for (const button of [0, 2]) assert.equal(down(button).defaultPrevented, false);
  assert.equal(down().defaultPrevented, true);
  move(3);
  assert.equal(race.cameraOrbit, undefined);
  move();
  assert.equal(input.read().throttle, true);
  assert.equal(race.mountainCameraLabel, '自由环视');
  const held = { ...race.cameraOrbit };
  assert.ok(held.yaw! > 0 && held.pitch! > .055);
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
    if (end === 'blur') dispatch(window, end); else dispatch(canvas, end, { pointerId: 2 });
    assert.equal(captured, false);
    move();
    assert.deepEqual(race.cameraOrbit, held);
    down();
  }
  race.pause(); move();
  assert.equal(captured, false); assert.deepEqual(race.cameraOrbit, held);
  race.resume(); down();
  dispose(); assert.equal(captured, false);
  assert.equal(down().defaultPrevented, false);
  race.recover(); assert.deepEqual(race.cameraOrbit, held);
  race.cycleMountainCamera(); assert.equal(race.mountainCameraLabel, '右侧观轮');
  race.cycleMountainCamera(); assert.equal(race.mountainCameraLabel, '左侧观轮');
  race.orbitCamera(0, -5000);
  assert.equal(race.cameraOrbit?.pitch, 0);
  race.orbitCamera(10000, 5000);
  assert.ok(race.cameraOrbit!.pitch < Math.PI / 2 && Math.abs(race.cameraOrbit!.yaw) < 2 * Math.PI);
  race.reset(); assert.equal(race.mountainCameraLabel, '跟随视角');
});

test('Enter restores zoom and orbit without switching presets or spectator targets, and C still works', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const bindings = main.slice(main.indexOf('const disposeOrbit ='), main.indexOf('let dirty ='))
    + main.slice(main.indexOf('ui.onAction ='), main.indexOf('ui.onSetting ='))
    + main.slice(main.indexOf('input.onCommand ='), main.indexOf('function onHidden'));
  const script = new vm.Script(ts.transpile(bindings, { target: ts.ScriptTarget.ES2022 }));
  const spectator = new Race(new Track()); spectator.spectating = true;
  const bikeSpectator = new Race(new Track(MTB_STAGE), MTB); bikeSpectator.spectating = true;
  for (const race of [new Race(new Track()), new Race(new Track(), getVehicle('apex')),
    new Race(new Track(MTB_STAGE), MTB), bikeSpectator, new Race(new Track(getStage('desktop'))),
    new Race(new Track(DOWNHILL_STAGE), LONGBOARD), new Race(new Track(getStage('cloud-gates'))),
    new Race(new Track(MOUNTAIN), OFFROAD_VEHICLES[0]), spectator]) {
    const { input, window } = setup();
    const canvas = Object.assign(new Button(''), { hasPointerCapture: () => false });
    const ui = { canvas, dialog: { open: false }, toast() {} };
    let returns = 0;
    const view = { contextAvailable: true, freeCamera: { active: false, reset() {} },
      beginCameraReturn() { returns++; }, cancelCameraReturn() {} };
    const settings = { camera: 1, miniCamera: 'follow', vehicleCamera: 'follow', longboardCamera: 'follow' };
    script.runInContext(vm.createContext({ input, ui, view, race, settings, followCameras, nextFollowCamera, miniCameras, nextMiniCamera, saveSettings() {}, dirty: false,
      climbKeys: {}, cameraInput: { setEnabled() {} } }));
    const pressC = () => {
      dispatch(window, 'keydown', { code: 'KeyC' });
      dispatch(window, 'keyup', { code: 'KeyC' });
    };
    const down = () => dispatch(canvas, 'pointerdown', { pointerId: 1, button: 1, clientX: 0, clientY: 0 });
    const wheel = (deltaY: number, deltaMode = 0) => dispatch(canvas, 'wheel', { deltaY, deltaMode });
    assert.equal(wheel(-100).defaultPrevented, false);
    race.phase = 'racing';
    if (race.spectating) {
      view.freeCamera.active = true; assert.equal(down().defaultPrevented, false);
      assert.equal(wheel(-100).defaultPrevented, false);
      view.freeCamera.active = false;
    }
    ui.dialog.open = true; assert.equal(down().defaultPrevented, false);
    assert.equal(wheel(-100).defaultPrevented, false);
    ui.dialog.open = false;
    assert.equal(wheel(-3, 1).defaultPrevented, true);
    assert.ok(race.cameraDistanceScale < 1);
    assert.equal(race.cameraOrbit, undefined);
    wheel(48); assert.equal(race.cameraDistanceScale, 1);
    wheel(1, 2); assert.ok(race.cameraDistanceScale > 1);
    assert.equal(dispatch(window, 'keydown', { code: 'Enter' }).defaultPrevented, true);
    dispatch(window, 'keyup', { code: 'Enter' });
    assert.equal(race.cameraDistanceScale, 1);
    assert.equal(returns, 1);
    assert.equal(down().defaultPrevented, true);
    dispatch(canvas, 'pointermove', { pointerId: 1, buttons: 4, clientX: 20, clientY: 10 });
    dispatch(canvas, 'pointerup', { pointerId: 1 });
    assert.ok(race.cameraOrbit);
    ui.dialog.open = true;
    assert.equal(dispatch(window, 'keydown', { code: 'Enter' }).defaultPrevented, false);
    dispatch(window, 'keyup', { code: 'Enter' });
    assert.ok(race.cameraOrbit);
    ui.dialog.open = false;
    for (const code of ['Enter', 'NumpadEnter']) {
      wheel(-100);
      assert.ok(race.cameraDistanceScale < 1);
      assert.equal(dispatch(window, 'keydown', { code }).defaultPrevented, true);
      assert.equal(dispatch(window, 'keydown', { code, repeat: true }).defaultPrevented, true);
      dispatch(window, 'keyup', { code });
      assert.equal(race.cameraOrbit, undefined);
      assert.equal(race.cameraDistanceScale, 1);
      assert.equal(settings.camera, 1); assert.equal(race.mountainCamera, 'chase');
      assert.equal(race.spectatorTarget, -1);
      dispatch(canvas, 'pointermove', { pointerId: 1, buttons: 4, clientX: 60, clientY: 10 });
      assert.equal(race.cameraOrbit, undefined, 'a reset ends an ongoing drag');
      assert.equal(dispatch(window, 'keydown', { code }).defaultPrevented, false);
      dispatch(window, 'keyup', { code });
      down();
      dispatch(canvas, 'pointermove', { pointerId: 1, buttons: 4, clientX: 40, clientY: 10 });
      assert.ok(race.cameraOrbit);
    }
    assert.equal(returns, 3, 'one transition per effective Enter, including the keypad');
    pressC();
    assert.equal(race.cameraOrbit, undefined);
    assert.equal(settings.camera, 1); assert.equal(race.mountainCamera, 'chase');
    assert.equal(race.spectatorTarget, -1);
    pressC();
    if (race.spectating) assert.equal(race.spectatorTarget, 0);
    else if (race.isMountain) assert.equal(race.mountainCamera, 'right');
    else if (race.isMini) {
      assert.equal(settings.miniCamera, 'overhead');
      for (const next of ['oblique', 'near', 'close', 'low', 'follow']) {
        wheel(-100); pressC();
        assert.equal(settings.miniCamera, next);
        assert.equal(race.cameraDistanceScale, 1);
        assert.equal(settings.vehicleCamera, 'follow');
      }
    } else if (!race.isAircraft) {
      const key = race.isDownhillRider ? 'longboardCamera' : 'vehicleCamera';
      assert.equal(settings[key], 'near');
      for (const next of ['close', 'low', 'follow']) {
        wheel(-100); pressC();
        assert.equal(settings[key], next);
        assert.equal(settings[race.isDownhillRider ? 'vehicleCamera' : 'longboardCamera'], 'follow');
        assert.equal(race.cameraDistanceScale, 1);
      }
      assert.equal(settings.camera, 1);
      assert.equal(returns, 5, 'ease into near and close follow only');
    } else assert.equal(settings.camera, 0);
  }
});

test('flight lift combines keyboard and touch holds, cancels opposite directions and clears on blur', () => {
  const { window, input, ascend, descend } = setup(); input.flightMode = true;
  dispatch(window, 'keydown', { code: 'Space', repeat: false, timeStamp: 100 });
  assert.equal(input.read().lift, 1);
  dispatch(window, 'keydown', { code: 'KeyQ', repeat: false }); assert.equal(input.read().lift, 0);
  dispatch(window, 'keyup', { code: 'Space', timeStamp: 200 }); assert.equal(input.read().lift, -1);
  dispatch(window, 'keyup', { code: 'KeyQ' }); assert.equal(input.read().lift, 0);
  dispatch(ascend, 'pointerdown', { pointerId: 1, button: 0 }); assert.equal(input.read().lift, 1);
  dispatch(descend, 'pointerdown', { pointerId: 2, button: 0 }); assert.equal(input.read().lift, 0);
  dispatch(ascend, 'lostpointercapture', { pointerId: 1 }); assert.equal(input.read().lift, -1);
  dispatch(window, 'blur'); assert.equal(input.read().lift, 0);
  dispatch(descend, 'keydown', { code: 'Enter' }); assert.equal(input.read().lift, -1);
  dispatch(window, 'keyup', { code: 'Enter' }); assert.equal(input.read().lift, 0);
  input.flightMode = false; dispatch(window, 'keydown', { code: 'KeyQ', repeat: false });
  assert.equal(input.read().lift, undefined, 'ground modes must retain their original controls');
});

test('the app maps double Space to one directional flight roll while preserving ascent holds', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const binding = main.slice(main.indexOf('input.onDoubleSpace ='), main.indexOf('input.onCommand ='));
  for (const left of [false, true]) for (const focused of [false, true]) {
    const { input, window, ascend } = setup(); input.flightMode = true;
    const race = new Race(new Track(getStage('cloud-gates'))); race.phase = 'racing'; race.speed = 80;
    const ui = { dialog: { open: false }, onAction() { assert.fail('flight must not request a board stance switch'); } };
    vm.runInContext(ts.transpile(binding, { target: ts.ScriptTarget.ES2022 }), vm.createContext({ input, race, ui }));
    const target = focused ? ascend : window;
    if (left) dispatch(window, 'keydown', { code: 'KeyA', timeStamp: 90 });
    dispatch(target, 'keydown', { code: 'Space', timeStamp: 100 });
    assert.equal(input.read().lift, 1); assert.equal(race.flight.rolling, false);
    dispatch(window, 'keyup', { code: 'Space', timeStamp: 155 });
    dispatch(target, 'keydown', { code: 'Space', timeStamp: 260 });
    assert.equal(race.flight.rolling, true); assert.equal(input.read().lift, 1);
    dispatch(target, 'keydown', { code: 'Space', timeStamp: 300, repeat: true });
    for (let tick = 0; tick < 60; tick++) race.update(1 / 60, input.read());
    assert.equal(race.flight.rolling, false); assert.equal(race.flightRoll, (left ? 1 : -1) * Math.PI * 2);
    assert.equal(input.read().lift, 1, 'holding the second press still climbs');
    dispatch(window, 'keyup', { code: 'Space', timeStamp: 1400 });
    dispatch(target, 'keydown', { code: 'Space', timeStamp: 1500 });
    assert.equal(race.flight.rolling, false, 'a third tap is the start of a new pair');
    dispatch(window, 'blur'); assert.equal(input.read().lift, 0);
  }
});

test('long ascent holds, slow taps, dialogs, spectators and inactive flight phases cannot start a roll', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const binding = main.slice(main.indexOf('input.onDoubleSpace ='), main.indexOf('input.onCommand ='));
  for (const variant of ['hold', 'slow', 'dialog', 'spectator', 'countdown', 'paused', 'finished', 'clear']) {
    const { input, window } = setup(); input.flightMode = true;
    const race = new Race(new Track(getStage('cloud-gates'))); race.phase = 'racing';
    const ui = { dialog: { open: variant === 'dialog' }, onAction() { assert.fail('unexpected stance switch'); } };
    vm.runInContext(ts.transpile(binding, { target: ts.ScriptTarget.ES2022 }), vm.createContext({ input, race, ui }));
    if (variant === 'spectator') race.spectating = true;
    if (variant === 'countdown' || variant === 'paused' || variant === 'finished') race.phase = variant;
    dispatch(window, 'keydown', { code: 'Space', timeStamp: 100 });
    if (variant === 'hold') {
      dispatch(window, 'keydown', { code: 'Space', timeStamp: 900, repeat: true });
    } else {
      dispatch(window, 'keyup', { code: 'Space', timeStamp: 155 });
      if (variant === 'clear') input.clear();
      dispatch(window, 'keydown', { code: 'Space', timeStamp: variant === 'slow' ? 450 : 260 });
    }
    assert.equal(race.flight.rolling, false, variant); assert.equal(input.read().lift, 1, variant);
  }
});

test('city cruise accepts keyboard and touch holds while low beams toggle once per press', () => {
  const { window, input, cruise } = setup();
  const commands: string[] = [];
  input.onCommand = code => commands.push(code);
  dispatch(window, 'keydown', { code: 'KeyN' });
  dispatch(window, 'keydown', { code: 'KeyN', repeat: true });
  dispatch(window, 'keydown', { code: 'KeyN', ctrlKey: true });
  assert.deepEqual(commands, ['KeyN']);
  for (const code of ['Digit1', 'Numpad1']) {
    dispatch(window, 'keydown', { code });
    assert.ok(input.read().cruise);
    dispatch(window, 'keyup', { code });
    assert.ok(!input.read().cruise);
  }
  dispatch(cruise, 'pointerdown', { pointerId: 1, button: 0 });
  assert.ok(input.read().cruise);
  dispatch(cruise, 'lostpointercapture', { pointerId: 1 });
  assert.ok(!input.read().cruise);
});

test('either Shift key holds boost, releasing one preserves the other, and blur clears input', () => {
  const { window, input } = setup();
  assert.equal(dispatch(window, 'keydown', { code: 'ShiftLeft' }).defaultPrevented, true);
  assert.equal(input.read().nitro, true);
  dispatch(window, 'keydown', { code: 'ShiftRight' });
  dispatch(window, 'keyup', { code: 'ShiftLeft' }); assert.equal(input.read().nitro, true);
  dispatch(window, 'keyup', { code: 'ShiftRight' }); assert.equal(input.read().nitro, false);
  dispatch(window, 'keydown', { code: 'ShiftLeft' }); dispatch(window, 'blur');
  assert.deepEqual({ ...input.read() }, idleControls());
});

test('nitro pointer holds combine with throttle and steering and release cleanly outside the button', () => {
  const { input, nitro, throttle, steer } = setup();
  for (const [button, pointerId] of [[nitro, 1], [throttle, 2], [steer, 3]] as const) {
    dispatch(button, 'pointerdown', { pointerId, button: 0 });
  }
  assert.deepEqual({ ...input.read() }, { ...idleControls(), nitro: true, throttle: true, steering: -1 });
  dispatch(nitro, 'lostpointercapture', { pointerId: 1 });
  assert.equal(input.read().nitro, false); assert.equal(input.read().throttle, true);
  assert.equal(nitro.classes.has('pressed'), false);
  dispatch(throttle, 'pointercancel', { pointerId: 2 }); dispatch(steer, 'pointerup', { pointerId: 3 });
  assert.deepEqual({ ...input.read() }, idleControls());
});

test('multiple touches on nitro retain the hold until the last release and clear removes all holds', () => {
  const { input, nitro } = setup();
  dispatch(nitro, 'pointerdown', { pointerId: 1, button: 0 });
  dispatch(nitro, 'pointerdown', { pointerId: 2, button: 0 });
  dispatch(nitro, 'pointerup', { pointerId: 1 });
  assert.equal(input.read().nitro, true); assert.equal(nitro.classes.has('pressed'), true);
  input.clear();
  assert.deepEqual({ ...input.read() }, idleControls()); assert.equal(nitro.classes.has('pressed'), false);
});

test('disabled controls, inactive input and secondary mouse clicks do not capture a boost hold', () => {
  const { input, nitro } = setup();
  nitro.disabled = true; dispatch(nitro, 'pointerdown', { pointerId: 1, button: 0 });
  nitro.disabled = false; input.enabled = false;
  dispatch(nitro, 'pointerdown', { pointerId: 2, button: 0 });
  input.enabled = true; dispatch(nitro, 'pointerdown', { pointerId: 3, button: 2 });
  assert.equal(input.read().nitro, false); assert.equal(nitro.classes.has('pressed'), false);
});

test('focused nitro supports Space and Enter holds without drifting or issuing menu commands', () => {
  for (const code of ['Space', 'Enter']) {
    const { input, nitro, window } = setup();
    let commands = 0; input.onCommand = () => commands++;
    assert.equal(dispatch(nitro, 'keydown', { code }).defaultPrevented, true);
    assert.equal(input.read().nitro, true); assert.equal(input.read().drift, false);
    dispatch(window, 'keyup', { code });
    assert.equal(input.read().nitro, false); assert.equal(nitro.classes.has('pressed'), false);
    dispatch(nitro, 'keydown', { code }); dispatch(nitro, 'blur');
    assert.equal(input.read().nitro, false); assert.equal(commands, 0);
  }
});


test('Q requests one switch per press and a focused switch accepts Enter but leaves Space for braking', () => {
  const { window, input } = setup(); const commands: string[] = [];
  input.onCommand = command => commands.push(command);
  dispatch(window, 'keydown', { code: 'KeyQ', repeat: false });
  dispatch(window, 'keydown', { code: 'KeyQ', repeat: true });
  assert.deepEqual(commands, ['KeyQ']); assert.deepEqual({ ...input.read() }, idleControls());
  const button = new Button('Switch');
  Object.assign(button, { closest: (selector: string) => selector === '[data-action="switch-stance"]' ? button : null });
  for (const code of ['Space', 'Enter']) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { code, repeat: false });
    Object.defineProperty(event, 'target', { value: button }); window.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true); assert.equal(input.read().drift, code === 'Space');
    dispatch(window, 'keyup', { code });
  }
  assert.deepEqual(commands, ['KeyQ', 'KeyQ']);
});

test('X and touch standing-slide holds combine with steering and clear on release, blur and capture loss', () => {
  const { window, input, standup, steer } = setup();
  dispatch(window, 'keydown', { code: 'KeyX' }); assert.equal(input.read().standupSlide, true);
  dispatch(standup, 'pointerdown', { pointerId: 4, button: 0 });
  dispatch(steer, 'pointerdown', { pointerId: 5, button: 0 });
  dispatch(window, 'keyup', { code: 'KeyX' });
  assert.equal(input.read().standupSlide, true); assert.equal(input.read().steering, -1);
  dispatch(standup, 'lostpointercapture', { pointerId: 4 }); assert.equal(Boolean(input.read().standupSlide), false);
  dispatch(standup, 'keydown', { code: 'Space' }); assert.equal(input.read().standupSlide, true);
  assert.equal(input.read().drift, false);
  dispatch(window, 'blur'); assert.deepEqual({ ...input.read() }, idleControls());
});

test('double taps, repeats and long Space holds keep braking on the ground without a stance change', () => {
  for (const vehicle of [LONGBOARD, getVehicle('falcon'), getVehicle('trail')]) {
    const { input, window } = setup();
    const race = new Race(new Track(DOWNHILL_STAGE), vehicle); race.phase = 'racing'; race.speed = 22;
    input.longboardMode = race.isLongboard;
    input.onDoubleSpace = () => assert.fail('only flight accepts a double tap');
    input.onCommand = () => assert.fail('Space cannot request Switch');
    for (const timeStamp of [100, 260]) {
      dispatch(window, 'keydown', { code: 'Space', timeStamp });
      for (let tick = 0; tick < (timeStamp === 100 ? 3 : 75); tick++) {
        if (tick === 40) dispatch(window, 'keydown', { code: 'Space', timeStamp: 930, repeat: true });
        assert.equal(input.read().drift, true);
        race.update(1 / 60, input.read());
        assert.equal(race.handbrake, true);
        assert.equal(race.longboard.switching, false);
        assert.equal(race.longboard.stance, 'regular');
      }
      dispatch(window, 'keyup', { code: 'Space', timeStamp: timeStamp === 100 ? 155 : 1600 });
      assert.equal(input.read().drift, false);
      race.update(1 / 60, input.read());
    }
  }
});

test('Q and E give momentary side views without changing driver controls', () => {
  const { window, input } = setup();
  dispatch(window, 'keydown', { code: 'KeyW' });
  dispatch(window, 'keydown', { code: 'KeyA' });
  const driving = input.read();
  assert.equal(input.sideView, 0);
  for (const first of ['KeyQ', 'KeyE']) {
    const side = first === 'KeyQ' ? -1 : 1;
    const second = first === 'KeyQ' ? 'KeyE' : 'KeyQ';
    assert.ok(dispatch(window, 'keydown', { code: first }).defaultPrevented);
    assert.equal(input.sideView, side);
    dispatch(window, 'keydown', { code: second });
    dispatch(window, 'keydown', { code: first, repeat: true });
    assert.equal(input.sideView, -side);
    assert.deepEqual(input.read(), driving);
    dispatch(window, 'keyup', { code: second });
    assert.equal(input.sideView, side);
    dispatch(window, 'keyup', { code: first });
    assert.equal(input.sideView, 0);
  }
  dispatch(window, 'keydown', { code: 'KeyQ' });
  input.flightMode = true;
  assert.equal(input.sideView, 0);
  assert.equal(input.read().lift, -1);
  input.flightMode = false;
  input.enabled = false;
  assert.equal(input.sideView, 0);
  dispatch(window, 'blur');
  input.enabled = true;
  assert.equal(input.sideView, 0);
});

test('downhill F holds the dive independently of Shift and leaves browser shortcuts alone', () => {
  const { input, window } = setup();
  input.longboardMode = true;
  input.onCommand = () => assert.fail('ground F should not trigger a flight command');
  dispatch(window, 'keydown', { code: 'KeyF', metaKey: true });
  assert.deepEqual({ ...input.read() }, idleControls());
  dispatch(window, 'keydown', { code: 'KeyF' });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), dive: true });
  dispatch(window, 'keydown', { code: 'ShiftLeft' });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), dive: true, tuck: true, nitro: true });
  dispatch(window, 'keyup', { code: 'KeyF' });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), tuck: true, nitro: true });
});

test('either downhill Shift key tucks and boosts until released', () => {
  const { input, window } = setup();
  input.longboardMode = true;
  for (const code of ['ShiftLeft', 'ShiftRight']) {
    dispatch(window, 'keydown', { code });
    assert.deepEqual({ ...input.read() }, { ...idleControls(), nitro: true, tuck: true });
    dispatch(window, 'keyup', { code });
    assert.deepEqual({ ...input.read() }, idleControls());
  }
});

test('downhill G boosts alone or alongside Shift and touch controls stay independent', () => {
  const { input, window, nitro, tuck } = setup();
  input.longboardMode = true;
  input.onCommand = () => assert.fail('downhill G should not trigger a mountain command');
  dispatch(window, 'keydown', { code: 'KeyG' });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), nitro: true });
  dispatch(window, 'keydown', { code: 'ShiftLeft' });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), nitro: true, tuck: true });
  dispatch(window, 'keyup', { code: 'KeyG' });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), nitro: true, tuck: true });
  dispatch(window, 'keyup', { code: 'ShiftLeft' });
  dispatch(tuck, 'pointerdown', { pointerId: 1, button: 0 });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), tuck: true });
  dispatch(nitro, 'pointerdown', { pointerId: 2, button: 0 });
  assert.deepEqual({ ...input.read() }, { ...idleControls(), nitro: true, tuck: true });
  dispatch(window, 'blur');
  assert.deepEqual({ ...input.read() }, idleControls());
});

test('mountain equipment commands only trigger on the first keydown', () => {
  const { input,window } = setup();
  const commands: string[] = [];
  input.onCommand = code => commands.push(code);
  const keys = ['KeyZ','KeyX','KeyH','KeyG','KeyT'];
  for (const code of keys) {
    dispatch(window,'keydown',{code});
    dispatch(window,'keydown',{code,repeat:true});
    assert.equal(input.read().nitro, false);
    dispatch(window,'keyup',{code});
  }
  assert.deepEqual(commands,keys);
});

for (const id of ['skyboard', 'carpet', 'cloud', 'sword']) test(id + ' reserves Space and Q for board actions and keeps altitude and rolls independent', () => {
  const { window, input, ascend, descend, slide } = setup();
  const race = new Race(new Track(getStage('cloud-gates')), getAircraft(id));
  race.phase = 'racing'; race.speed = 55;
  input.flightMode = race.isFlying; input.longboardMode = race.isBoard;
  dispatch(window, 'keydown', { code: 'KeyG' });
  assert.equal(input.read().nitro, false);
  dispatch(window, 'keyup', { code: 'KeyG' });
  dispatch(window, 'keydown', { code: 'ShiftRight' });
  assert.equal(input.read().nitro, true);
  dispatch(window, 'keyup', { code: 'ShiftRight' });
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const bindings = main.slice(main.indexOf('ui.onAction ='), main.indexOf('ui.onSetting ='))
    + main.slice(main.indexOf('input.onDoubleSpace ='), main.indexOf('input.onResetView ='));
  vm.runInContext(ts.transpile(bindings, { target: ts.ScriptTarget.ES2022 }),
    vm.createContext({ input, race, ui: { dialog: { open: false } }, dirty: false }));
  for (const timeStamp of [100, 230]) {
    dispatch(window, 'keydown', { code: 'Space', timeStamp });
    assert.ok(input.read().drift);
    assert.equal(input.read().lift, 0);
    dispatch(window, 'keyup', { code: 'Space', timeStamp: timeStamp + 55 });
  }
  assert.equal(race.flight.rolling, false);
  dispatch(window, 'keydown', { code: 'KeyQ' });
  assert.equal(input.read().lift, 0);
  assert.equal(race.longboard.switching, true);
  dispatch(window, 'keydown', { code: 'KeyF' });
  assert.equal(race.flight.rolling, true);
  dispatch(window, 'keydown', { code: 'KeyE' });
  assert.equal(input.read().lift, 1);
  dispatch(window, 'keyup', { code: 'KeyE' });
  dispatch(window, 'keydown', { code: 'KeyZ' });
  assert.equal(input.read().lift, -1);
  input.clear();
  dispatch(slide, 'pointerdown', { pointerId: 1, button: 0 });
  dispatch(ascend, 'pointerdown', { pointerId: 2, button: 0 });
  assert.ok(input.read().drift && input.read().lift === 1);
  dispatch(ascend, 'pointerup', { pointerId: 2 });
  dispatch(descend, 'pointerdown', { pointerId: 3, button: 0 });
  assert.ok(input.read().drift && input.read().lift === -1);
});

test('menu mode shortcut ignores repeats and modifiers and leaves E available while driving', () => {
  const { input, window } = setup();
  const commands: string[] = [];
  input.onCommand = code => commands.push(code);
  input.enabled = false;
  dispatch(window, 'keydown', { code: 'KeyE' });
  for (const modifier of ['repeat', 'ctrlKey', 'metaKey', 'altKey', 'isComposing']) {
    dispatch(window, 'keydown', { code: 'KeyE', [modifier]: true });
  }
  input.enabled = true;
  assert.equal(input.sideView, 0);
  dispatch(window, 'keydown', { code: 'KeyE' });
  assert.equal(input.sideView, 1);
  assert.deepEqual(commands, ['KeyE']);
});

test('live free garage and map shortcuts ignore key repeats and system shortcuts', () => {
  const { input, window } = setup();
  const commands: string[] = [];
  input.onCommand = code => commands.push(code);
  for (const code of ['KeyB', 'KeyM']) {
    dispatch(window, 'keydown', { code });
    for (const modifier of ['repeat', 'ctrlKey', 'metaKey', 'altKey', 'isComposing']) {
      dispatch(window, 'keydown', { code, [modifier]: true });
    }
  }
  assert.deepEqual(commands, ['KeyB', 'KeyM']);
});

test('V toggles video once per press, including spectating, without intercepting paste', () => {
  const { input, window } = setup();
  const commands: string[] = [];
  input.onCommand = code => commands.push(code);
  dispatch(window, 'keydown', { code: 'KeyV' });
  dispatch(window, 'keydown', { code: 'KeyV', repeat: true });
  dispatch(window, 'keyup', { code: 'KeyV' });
  input.enabled = false;
  dispatch(window, 'keydown', { code: 'KeyV' });
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey', 'isComposing']) {
    assert.equal(dispatch(window, 'keydown', { code: 'KeyV', [modifier]: true }).defaultPrevented, false);
  }
  assert.deepEqual(commands, ['KeyV', 'KeyV']);
});
