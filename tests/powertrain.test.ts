import assert from 'node:assert/strict';
import test from 'node:test';
import { RallyAudio } from '../src/audio.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { mixedVehicle, MIXED_SPEED } from '../src/content/mixed.ts';
import { motors, velocityMotors } from '../src/content/powertrains.ts';
import { getVehicle, OFFROAD_VEHICLES, VEHICLES } from '../src/content/vehicles.ts';
import { settings } from '../src/settings.ts';
import { motorAcceleration } from '../src/simulation/powertrain.ts';
import type { Race } from '../src/simulation/race.ts';
import { motorSpecs } from '../src/ui/motor-specs.ts';

test('every motor vehicle uses its chassis tune, including all paint variants', () => {
  const models = new Set<string>();
  for (const v of [...VEHICLES, ...OFFROAD_VEHICLES]) {
    const key = v.edition ?? v.id;
    if (!v.velocity) models.add(key);
    const expected = v.velocity ? velocityMotors[v.id as keyof typeof velocityMotors] : motors[key as keyof typeof motors];
    assert.equal(v.engineSound, expected.engineSound, v.id);
    assert.equal(v.topSpeed, expected.topSpeed, v.id);
    assert.equal(v.torque, expected.torque, v.id);
    assert.ok(v.power > 0 && v.weight > 0 && v.torque > 0, v.id);
    assert.equal(v.engineSound.name === '电机', !!v.electric, v.id);
    assert.equal(motorSpecs(v), `${v.topSpeed} KM/H · ${v.power} HP · ${v.torque} N·m`);
  }
  assert.deepEqual(models, new Set(Object.keys(motors)));
  const tunes = Object.values(motors);
  assert.equal(new Set(tunes.map(t => t.topSpeed)).size, models.size);
  const voices = [...tunes, ...Object.values(velocityMotors)];
  assert.equal(new Set(voices.map(t => JSON.stringify(t.engineSound))).size, voices.length);
  assert.ok(AIRCRAFT.every(jet => !jet.engineSound && !jet.torque));
});

test('torque controls launch and horsepower controls high speed pull, relative to mass', () => {
  const v = getVehicle('falcon');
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
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const audio = new RallyAudio();
  const engine = { type: '', frequency: param() }, overtone = { frequency: param() };
  const engineFilter = { frequency: param() }, engineGain = { gain: param() };
  Object.assign(audio, { context: { currentTime: 0 }, master: { gain: param() }, engine, overtone,
    engineGain, engineFilter, noiseGain: { gain: param() }, noiseFilter: { frequency: param() } });
  const previous = settings.sound;
  try {
    settings.sound = true;
    for (const vehicle of [...VEHICLES, ...OFFROAD_VEHICLES]) {
      const note = vehicle.engineSound;
      const sample = (gear: number, engineRevs: number, boosting = false) => {
        audio.update({ phase: 'countdown', elapsed: 0, vehicle, gear, engineRevs, boosting,
          isFree: true, track: { definition: {} }, scrapes: new Map(), speed: 0, rearWheelSlip: 0 } as unknown as Race);
        return engine.frequency.value;
      };
      assert.equal(sample(0, 0), note.idleHz);
      assert.equal(engineGain.gain.value === 0, !!vehicle.electric);
      assert.equal(engine.type, note.wave);
      const cutoff = engineFilter.frequency.value;
      assert.equal(sample(1, 1), note.peakHz);
      assert.equal(overtone.frequency.value, note.peakHz * note.harmonic);
      assert.ok(engineFilter.frequency.value > cutoff && engineGain.gain.value > 0);
      if (!vehicle.electric) {
        const shifted = sample(2, 0);
        assert.ok(shifted > note.idleHz && shifted < note.peakHz);
      }
      assert.ok(sample(1, 1, true) > note.peakHz);
    }
  } finally { settings.sound = previous; }
});
