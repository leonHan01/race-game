import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FlightCue, FlightView } from '../src/render/flight-view.ts';
import { WingVapor } from '../src/render/wing-vapor.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { AIRFRAMES, airframeContacts } from '../src/content/airframes.ts';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { capturePose } from '../src/presentation.ts';
import { flightGates, FLIGHT_CLEARANCE } from '../src/simulation/flight.ts';
import { movingFlightGate } from '../src/simulation/air-obstacles.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { RallyAudio } from '../src/audio.ts';
import { settings } from '../src/settings.ts';

test('flight camera banks gently, widens with speed and boost and respects reduced motion', () => {
  const race = new Race(new Track(FLIGHT_STAGES[0]));
  const pose = capturePose(race); const position = new THREE.Vector3(), look = new THREE.Vector3();
  for (const low of [false, true]) {
    const view = new FlightView();
    pose.steerVisual = 1; pose.speed = 0;
    view.frame(pose, position, look, low, 0.55, 0, 0, false);
    const base = view.fov;
    pose.speed = 280;
    for (let i = 0; i < 60; i++) view.frame(pose, position, look, low, 0.55, 0, 1 / 60, false);
    assert.ok(view.bank < -0.07 && view.bank > -0.13);
    const cruise = view.fov; assert.ok(cruise > base);
    view.frame(pose, position, look, low, 0.55, 1, 1 / 60, false);
    assert.ok(view.fov > cruise && view.fov <= 90);
    view.frame(pose, position, look, low, 0.55, 1, 1 / 60, true);
    assert.equal(view.bank, 0); assert.equal(view.fov, base);
    view.reset(); assert.equal(view.bank, 0);
  }
});

test('path cue projects onto the actual gate, respects vertical motion, clearance and the moving target at arrival', () => {
  for (const event of ['race', 'air-obstacles'] as const) {
    const track = new Track(FLIGHT_STAGES[0]); const race = new Race(track, undefined, event);
    race.phase = 'racing'; race.speed = 100;
    const gate = flightGates(track)[0]; const cue = new FlightCue();
    const camera = new THREE.PerspectiveCamera(64, 16 / 9, 2, 6500);
    const pose = capturePose(race); pose.heading = gate.heading;
    const lane = track.definition.flight!.radius - FLIGHT_CLEARANCE + 1;
    pose.position = { x: gate.x - gate.tx * 200 + gate.rx * lane, y: gate.y, z: gate.z - gate.tz * 200 + gate.rz * lane };
    camera.position.set(pose.position.x, gate.y + 4, pose.position.z);
    camera.lookAt(gate.x, gate.y, gate.z); camera.updateMatrixWorld();
    cue.update(camera, pose, race);
    assert.ok(cue.visible);
    assert.equal(cue.state, event === 'race' ? 'adjust' : 'aligned');
    const hit = cue.point.clone().unproject(camera);
    const target = event === 'race' ? gate : movingFlightGate(track, 0, 2);
    assert.ok(Math.abs((hit.x - target.x) * target.tx + (hit.z - target.z) * target.tz) < 1e-8);
    race.flight.verticalSpeed = 22;
    cue.update(camera, pose, race); assert.equal(cue.state, 'adjust');
    pose.speed = 0; cue.update(camera, pose, race); assert.equal(cue.visible, false); assert.equal(cue.state, 'neutral');
    pose.speed = 100; pose.heading += Math.PI; cue.update(camera, pose, race); assert.equal(cue.visible, false);
    pose.heading = gate.heading; race.phase = 'paused'; cue.update(camera, pose, race); assert.equal(cue.visible, false);
  }
});

test('vapor follows both tips across the fleet and sweep range with bounded reusable buffers', () => {
  const pose = capturePose(new Race(new Track(FLIGHT_STAGES[0])));
  const matrix = new THREE.Matrix4(), camera = new THREE.Vector3(0, 4, 15);
  for (const frame of AIRFRAMES) {
    const vapor = new WingVapor(frame);
    try {
      const positions = vapor.mesh.geometry.getAttribute('position');
      assert.ok(positions.count < 100);
      for (let i = 0; i < 25; i++) {
        pose.speed = 90 + i * 9; pose.elapsed = i / 60;
        vapor.update(pose, matrix.makeTranslation(0, 0, -i * 3), camera, 1);
        assert.equal(vapor.mesh.visible, i > 0);
        assert.equal(positions, vapor.mesh.geometry.getAttribute('position'));
        if (!i) continue;
        const { index, drawRange } = vapor.mesh.geometry;
        const left = index!.getX(drawRange.start), right = positions.count / 2;
        if (frame.nozzle === 'none') {
          const [x, y, z] = frame.wake;
          for (const [vertex, side] of [[left + 1, -1], [right + 1, 1]]) {
            const origin = new THREE.Vector3().fromBufferAttribute(positions, vertex);
            assert.ok(origin.distanceTo(new THREE.Vector3(x * side, y, z - i * 3)) < 1e-5, frame.id);
          }
        } else {
          const minSpan = 'deck' in frame ? .55 : 1;
          assert.ok(positions.getX(left + 1) < -minSpan && positions.getX(right + 1) > minSpan, frame.id);
        }
        assert.ok(drawRange.count < index!.count);
        const color = vapor.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
        const last = index!.getX(drawRange.start + drawRange.count - 2);
        assert.ok(color.getW(left + 1) > 0 && color.getW(right + 1) > 0);
        assert.equal(color.getW(right - 2), 0);
        assert.equal(color.getW(last - 1), 0);
        assert.deepEqual(color.updateRanges, [{ start: left * 4, count: (last + 1 - left) * 4 }]);
        assert.deepEqual((positions as THREE.BufferAttribute).updateRanges, [{ start: left * 3, count: (last + 1 - left) * 3 }]);
        assert.ok(positions.array.every(Number.isFinite));
      }
      vapor.reset(); assert.equal(vapor.mesh.visible, false);
      vapor.update(pose, matrix, camera, 1); assert.equal(vapor.mesh.visible, false);
    } finally { disposeObject(vapor.mesh); }
  }
});

test('flight sound rises continuously through car gear boundaries and distinguishes each gate once without audio output', () => {
  const race = new Race(new Track(FLIGHT_STAGES[0])); race.phase = 'racing';
  const audio = new RallyAudio(), notes: number[] = [];
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const engine = { frequency: param() }, noiseGain = { gain: param() };
  Object.assign(audio, { context: { currentTime: 0 }, master: { gain: param() }, engine, overtone: { frequency: param() },
    wind: { gain: { gain: param() }, filter: { frequency: param() }, pan: { pan: param() } },
    engineGain: { gain: param() }, noiseGain, noiseFilter: { frequency: param() }, lastCountdown: 0,
    beep(frequency: number) { notes.push(frequency); } });
  const sound = settings.sound;
  try {
    settings.sound = true;
    for (let i = 1; i <= 6; i++) {
      race.speed = i * race.gearSpeed / 3.6 - 0.1; audio.update(race);
      const before = engine.frequency.value;
      race.speed += 0.2; audio.update(race);
      assert.ok(engine.frequency.value >= before && engine.frequency.value - before < 1);
    }
    const cruise = noiseGain.gain.value; race.boosting = true; audio.update(race);
    assert.ok(noiseGain.gain.value > cruise);
    for (const missed of [false, true]) {
      race.splits.push({ missed, time: 1, total: 1, delta: 0 });
      audio.update(race); audio.update(race);
    }
    assert.equal(notes.length, 2); assert.ok(notes[0] > notes[1]);
  } finally { settings.sound = sound; }
});

test('all aircraft stay framed through a climbing roll on portrait and landscape displays', () => {
  const pose = capturePose(new Race(new Track(FLIGHT_STAGES[0])));
  const view = new FlightView(), look = new THREE.Vector3(), pixel = new THREE.Vector3();
  const rotation = new THREE.Euler(0, 0, 0, 'YXZ');
  const origin = new THREE.Vector3(pose.position.x, pose.position.y + 0.065, pose.position.z);
  for (const aspect of [0.45, 16 / 9]) for (const pitch of [-0.48, 0, 0.24, 0.48]) {
    const camera = new THREE.PerspectiveCamera(62, aspect, 2, 6500);
    pose.pitch = pitch;
    view.frame(pose, camera.position, look, false, aspect, 0, 1 / 60, false);
    camera.lookAt(look); camera.updateMatrixWorld();
    for (const frame of AIRFRAMES) for (let i = 0; i < 12; i++) {
      rotation.set(pitch, pose.heading, i * Math.PI / 6);
      for (const point of airframeContacts(frame)) {
        pixel.set(...point).applyEuler(rotation).add(origin).project(camera);
        assert.ok(Math.abs(pixel.x) < 1 && Math.abs(pixel.y) < 1 && Math.abs(pixel.z) < 1, frame.id);
      }
    }
  }
});
