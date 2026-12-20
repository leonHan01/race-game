import test from 'node:test';
import assert from 'node:assert/strict';
import { RallyAudio } from '../src/audio.ts';
import { EVENT_IDS, type EventId } from '../src/content/events.ts';
import { eventSelection, type RaceMode } from '../src/content/modes.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { settings } from '../src/settings.ts';

test('one stereo wind loop follows speed across disciplines, events and direction changes', () => {
  // Observe the Web Audio graph without opening an audio device.
  const audio = new RallyAudio();
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const gain = param(), frequency = param(), pan = param();
  const connect = (node: unknown) => node;
  let starts = 0;
  const context = {
    currentTime: 0, sampleRate: 24000,
    createBuffer(channels: number, length: number) {
      assert.equal(channels, 2);
      return { getChannelData: () => new Float32Array(length) };
    },
    createBufferSource() { return { connect, start() { starts++; } }; },
    createGain() { return { gain, connect }; },
    createStereoPanner() { return { pan, connect }; },
    createBiquadFilter() { return { frequency, Q: param(), connect }; },
  };
  Object.assign(audio, { context, master: { gain: param() }, engine: { frequency: param() },
    overtone: { frequency: param() }, engineGain: { gain: param() }, noiseFilter: { frequency: param() },
    noiseGain: { gain: param() }, lastCountdown: 0 });
  const { sound, voice } = settings;
  const check = (event: EventId, mode: RaceMode, vehicle: string, stage = 'pine') => {
    const choice = eventSelection(event, mode, stage, vehicle);
    const race = new Race(new Track(choice.stage), choice.vehicle, event);
    assert.equal(race.eventId, event);
    race.phase = 'racing';
    const sample = (speed: number) => {
      race.speed = speed;
      audio.update(race);
      return gain.value;
    };
    assert.equal(sample(0), 0);
    let previous = 0;
    for (const speed of race.isFlying ? [15, 60, 120, 220, 310] : [3, 12, 25, 48, 72, 95]) {
      const cutoff = frequency.value;
      const level = sample(speed);
      assert.ok(level > previous && frequency.value > cutoff, `${event} ${vehicle} at ${speed}`);
      previous = level;
    }
    race.steerVisual = .7;
    assert.ok(sample(10) < previous && pan.value < 0);
    if (!race.isAircraft && !race.isLongboard) assert.equal(sample(-10), sample(10));
    if (race.downhillTraffic) {
      const cruising = sample(50);
      race.railBrush = { start: 0, lastContact: 0, impactSpeed: 40, impulse: 1 };
      const underClang = sample(50);
      assert.ok(underClang > 0 && underClang < cruising);
      race.elapsed = .3;
      assert.ok(sample(50) > underClang);
      race.railBrush = undefined;
      race.downhillTraffic.fall = { startedAt: 0, cause: 'car', severity: 1, side: 1 };
      assert.equal(sample(40), 0);
      race.downhillTraffic.fall = undefined;
    }
    race.phase = 'paused';
    assert.equal(sample(40), 0);
    race.phase = 'racing';
    race.spectating = true;
    assert.equal(sample(40), 0);
    race.spectating = false;
    assert.ok(sample(40) > 0);
    settings.sound = false;
    assert.equal(sample(40), 0);
    settings.sound = true;
  };
  try {
    settings.sound = true; settings.voice = false;
    for (const event of EVENT_IDS) check(event, 'classic', 'falcon');
    check('race', 'classic', 'apex');
    check('race', 'classic', 'model3');
    check('race', 'downhill', 'longboard');
    check('free', 'mountain', 'g63', 'granite-pass');
    check('free', 'mountain', 'defender', 'mud-flats');
    check('mixed', 'classic', 'kestrel');
    check('mixed', 'classic', 'longboard');
    check('race', 'flight', 'skyboard');
    check('free', 'flight', 'cloud');
    assert.equal(starts, 1);
  } finally { settings.sound = sound; settings.voice = voice; }
});
