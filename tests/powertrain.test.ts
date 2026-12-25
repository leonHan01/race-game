import assert from 'node:assert/strict';
import test from 'node:test';
import { retired } from './retired-cars.ts';
import { testAudio } from './audio-context.ts';
import { engineVoice } from '../src/content/engine-voices.ts';
import { carEngineNote, exhaustWave, Turbo } from '../src/car-engine-audio.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { getStage } from '../src/content/stages.ts';
import { mixedVehicle, MIXED_SPEED } from '../src/content/mixed.ts';
import { motors, velocityMotors } from '../src/content/powertrains.ts';
import { getVehicle, OFFROAD_VEHICLES, VEHICLES } from '../src/content/vehicles.ts';
import { settings } from '../src/settings.ts';
import { motorAcceleration } from '../src/simulation/powertrain.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { motorSpecs } from '../src/ui/motor-specs.ts';

test('every motor vehicle uses its chassis tune, including all paint variants', () => {
  const models = new Set<string>();
  for (const v of [...VEHICLES, ...OFFROAD_VEHICLES]) {
    const key = v.id === 'amggtcc' ? 'amggt' : v.edition ?? v.id;
    if (!v.velocity) models.add(key);
    const expected = v.velocity ? velocityMotors[v.id as keyof typeof velocityMotors] : motors[key as keyof typeof motors];
    assert.equal(v.engineSound, expected.engineSound, v.id);
    assert.equal(v.topSpeed, expected.topSpeed, v.id);
    assert.equal(v.torque, expected.torque, v.id);
    assert.ok(v.power > 0 && v.weight > 0 && v.torque > 0, v.id);
    assert.equal(v.engineSound.name === '电机', !!v.electric, v.id);
    assert.equal(motorSpecs(v), `${v.topSpeed} KM/H · ${v.power} HP · ${v.torque} N·m`);
  }
  // Some older retirements kept their audio presets outside the garage.
  assert.deepEqual(models, new Set(Object.keys(motors).filter(id => !retired.includes(id))));
  // GAHA has its own body ID but retains the M4 GT3 powertrain.
  const { m4gaha, ...chassis } = motors;
  assert.deepEqual(m4gaha, chassis.m4gt3);
  const tunes = Object.values(chassis);
  assert.equal(new Set(tunes.map(t => t.topSpeed)).size, tunes.length);
  const voices = [...tunes, ...Object.values(velocityMotors)];
  assert.equal(new Set(voices.map(t => JSON.stringify(t.engineSound))).size, voices.length);
  assert.ok(AIRCRAFT.every(jet => !jet.engineSound && !jet.torque));
});

test('torque controls launch and horsepower controls high speed pull, relative to mass', () => {
  // Keep the original reference ratios after the Falcon left the garage.
  const v = { ...getVehicle('m4'), torque:410, power:300, weight:1230 };
  const fast = v.topSpeed * .85 / 3.6;
  const torquey = { ...v, torque: v.torque! * 1.5 };
  const powerful = { ...v, power: v.power * 1.5 };
  assert.ok(motorAcceleration(torquey, 0) > motorAcceleration(powerful, 0));
  assert.ok(motorAcceleration(powerful, fast) > motorAcceleration(torquey, fast));
  for (const speed of [0, 12, fast]) {
    assert.ok(motorAcceleration({ ...v, weight: v.weight * 1.25 }, speed) < motorAcceleration(v, speed));
    assert.equal(motorAcceleration(v, speed), v.acceleration);
  }
  for (const id of ['veyron', 'swift', 'jimny', 'apex']) {
    const mixed = mixedVehicle(id);
    assert.equal(mixed.topSpeed, MIXED_SPEED);
    assert.equal(motorAcceleration(mixed, 10, true), mixed.acceleration);
  }
});

test('switching vehicles retunes both oscillators and the filter without an audio device', () => {
  const graph = testAudio(), { audio } = graph;
  const engine = audio['engine']!, overtone = audio['overtone']!;
  const engineFilter = audio['engineFilter']!, engineGain = audio['engineGain']!;
  let changes = 0;
  let activeVoice;
  const previous = settings.sound;
  try {
    settings.sound = true;
    for (const vehicle of [...VEHICLES, ...OFFROAD_VEHICLES]) {
      const note = vehicle.engineSound;
      const car = vehicle.mode === 'car' && !vehicle.electric;
      const voice = car ? engineVoice(note) : undefined;
      const idle = voice ? voice.idle / 120 : note.idleHz;
      const peak = voice ? voice.limit / 120 : note.peakHz;
      if (voice && activeVoice !== voice) changes++;
      activeVoice = voice;
      const sample = (gear: number, engineRevs: number, boosting = false) => {
        audio.update({ phase: 'countdown', elapsed: 0, vehicle, gear, engineRevs, boosting,
          feedback: { engineLoad: gear ? 1 : 0, shiftCut: 0, flame: 0 }, isFree: true,
          track: { definition: {} }, scrapes: new Map(), speed: 0, rearWheelSlip: 0 } as unknown as Race);
        return engine.frequency.value;
      };
      assert.equal(sample(0, 0), idle);
      assert.equal(engineGain.gain.value === 0, !!vehicle.electric);
      assert.equal(engine.type, car ? 'custom' : note.wave);
      if (voice) assert.equal(audio['resonance']!.frequency.value, voice.resonance);
      else {
        assert.equal(audio['resonance']!.gain.value, 0);
        assert.equal(audio['overtoneGain']!.gain.value, 1);
        assert.equal(audio['intake']?.gain.gain.value ?? 0, 0);
      }
      const cutoff = engineFilter.frequency.value;
      assert.equal(sample(1, 1), peak);
      if (!car) assert.equal(overtone.frequency.value, note.peakHz * note.harmonic);
      else assert.ok(overtone.frequency.value > 0);
      assert.ok(engineFilter.frequency.value > cutoff && engineGain.gain.value > 0);
      if (!vehicle.electric) {
        const shifted = sample(2, 0);
        assert.ok(shifted > idle && shifted < peak);
      }
      if (car || vehicle.electric) {
        const level = engineGain.gain.value;
        assert.equal(sample(1, 1, true), peak, 'nitro does not raise the rev limit');
        assert.ok(engineGain.gain.value > level);
        if (car) assert.ok(audio['intake']!.gain.gain.value > 0);
      } else assert.ok(sample(1, 1, true) > peak);
    }
    assert.equal(graph.oscillators, 2);
    assert.deepEqual(graph.sources, [1]);
    assert.equal(graph.waves.length, changes);
    for (const { real, imag } of graph.waves) {
      assert.equal(real[0], 0);
      assert.equal(imag[0], 0);
      const power = real.reduce((sum, x, i) => sum + x*x + imag[i]**2, 0) / 2;
      assert.ok(Math.abs(Math.sqrt(power) - .41) < 1e-6);
    }
  } finally { settings.sound = previous; }
});

test('car load opens the intake, lifts the overtones and cuts briefly on an upshift', () => {
  const sound = motors.thunder.engineSound;
  const sample = (engineLoad: number, shiftCut = 0, flame = 0, gear = 3, revs = .5) =>
    carEngineNote(sound, gear, revs, 0, { engineLoad, shiftCut, flame }, 0);
  const coast = sample(0), pull = sample(1), cut = sample(1, 1), blip = sample(0, 0, 1);
  assert.equal(coast.pitch, pull.pitch);
  assert.equal(coast.intake, 0);
  assert.ok(pull.intake > 0 && pull.overtone > coast.overtone);
  assert.ok(pull.level > coast.level && pull.cutoff > coast.cutoff);
  assert.ok(cut.level < coast.level && cut.response < pull.response && cut.intake === 0);
  assert.deepEqual(sample(1, 1, .6), cut);
  assert.ok(blip.level > coast.level && blip.response < coast.response);
  assert.ok(sample(1, 0, 0, 6, 0).pitch > sample(1, 0, 0, 2, 0).pitch);
  assert.ok(sample(1, 0, 0, 1, .1).pitch > sample(1, 0, 0, 1, 0).pitch);
});

test('grid revving, automatic throttle, braking and reverse follow drive inputs, not speed', () => {
  const race = new Race(new Track(getStage('pine')), getVehicle('falcon'));
  const step = 1 / 60, idle = idleControls(), throttle = { ...idle, throttle: true };
  race.phase = 'countdown';
  race.autoThrottle = true;
  race.update(step, idle);
  assert.equal(race.feedback.engineLoad, 0);
  race.update(step, throttle);
  assert.equal(race.feedback.engineLoad, 1);
  assert.equal(race.speed, 0);
  race.phase = 'racing';
  race.speed = race.gearSpeed / 3.6 - .001;
  race.update(step, idle);
  assert.equal(race.gear, 2);
  assert.equal(race.feedback.shiftCut, 1);
  for (let i = 0; i < 9; i++) race.update(step, idle);
  assert.equal(race.feedback.shiftCut, 0);
  assert.equal(race.feedback.engineLoad, 1);
  race.update(step, { ...idle, brake: true });
  assert.equal(race.feedback.engineLoad, 0);
  race.speed = 0;
  race.update(step, { ...idle, brake: true });
  assert.ok(race.speed < 0 && race.feedback.engineLoad > 0 && race.feedback.engineLoad < 1);
  race.reset();
  assert.equal(race.feedback.engineLoad, 0);
});

test('firing frequency follows engine speed, cylinder count and rotary shaft speed', () => {
  const pitch = (sound: typeof motors.r8.engineSound) =>
    carEngineNote(sound, 1, 1, 0, { engineLoad: 1, shiftCut: 0, flame: 0 }, 0).pitch;
  assert.equal(pitch(motors.m4.engineSound), 360);
  assert.equal(pitch(motors.gt3rs.engineSound), 450);
  assert.equal(pitch(motors.f458.engineSound), 600);
  assert.equal(pitch(motors.r8.engineSound), 725);
  assert.equal(pitch(motors.aventador.engineSound), 850);
  assert.equal(pitch(motors.rx7fd.engineSound), 8000 / 30);
  assert.equal(engineVoice(motors.m4gt3.engineSound), engineVoice(motors.m4gaha.engineSound));
  assert.notDeepEqual(engineVoice(motors.m4.engineSound), engineVoice(motors.m4gt3.engineSound));
});

test('uneven exhaust beats add low orders missing from evenly spaced banks', () => {
  const { context, waves } = testAudio();
  const partial = (sound: typeof motors.r8.engineSound, h: number) => {
    exhaustWave(context as unknown as AudioContext, engineVoice(sound));
    const { real, imag } = waves.at(-1)!;
    return Math.hypot(real[h], imag[h]);
  };
  assert.ok(partial(motors.amggt3.engineSound, 3) > partial(motors.f458.engineSound, 3) + .05);
  assert.ok(partial(motors.r8.engineSound, 5) > partial(motors.gallardo.engineSound, 5) + .05);
  assert.ok(partial(motors.quartz.engineSound, 1) > partial(motors.ae86.engineSound, 1) + .05);
});

test('only turbo engines build boost and vent it briefly on lift', () => {
  const turbo = new Turbo();
  const sample = (now: number, engineLoad: number, sound = motors.m4.engineSound) =>
    carEngineNote(sound, 4, .6, 0, { engineLoad, shiftCut: 0, flame: 0 }, now, turbo);
  const first = sample(0, 1);
  for (let i = 1; i < 60; i++) sample(i / 60, 1);
  const full = sample(1, 1);
  assert.ok(full.toneHz > first.toneHz && full.overtone > first.overtone);
  const lift = sample(1.02, 0);
  assert.ok(lift.intakeHz > full.intakeHz && lift.intake > full.intake);
  assert.equal(sample(1.03, 0, motors.f458.engineSound).intake, 0);
  assert.equal(sample(1.03, 0, motors.xkrgt3.engineSound).intake, 0);
  for (let i = 1; i <= 40; i++) sample(1.02 + i / 60, 0);
  assert.ok(sample(1.7, 0).intake < .01);
  turbo.reset();
  assert.equal(sample(1.8, 0).intake, 0);
});

test('electric drive stays quiet at rest and follows road speed after a turbo car', () => {
  const { audio, context } = testAudio();
  const previous = settings.sound;
  try {
    settings.sound = true;
    const track = new Track(getStage('pine'));
    const ice = new Race(track, getVehicle('m4'), 'free');
    ice.phase = 'racing';
    ice.feedback.engineLoad = 1;
    ice.speed = 45;
    for (let frame = 0; frame <= 20; frame++) {
      context.currentTime = frame / 30;
      audio.update(ice);
    }
    assert.ok(audio['overtoneGain']!.gain.value > 0 && audio['intake']!.gain.gain.value > 0);
    const ev = new Race(track, getVehicle('model3'), 'free');
    ev.phase = 'racing';
    ev.feedback.engineLoad = 1;
    audio.update(ev);
    assert.equal(audio['engineGain']!.gain.value, 0);
    assert.equal(audio['intake']!.gain.gain.value, 0);
    ev.speed = 6;
    audio.update(ev);
    const hz = audio['engine']!.frequency.value, level = audio['engineGain']!.gain.value;
    ev.speed = -6;
    ev.feedback.engineLoad = 0;
    audio.update(ev);
    assert.equal(audio['engine']!.frequency.value, hz);
    assert.ok(audio['engineGain']!.gain.value < level);
    ice.feedback.engineLoad = 0;
    audio.update(ice);
    assert.equal(audio['intake']!.gain.gain.value, 0);
  } finally { settings.sound = previous; }
});
