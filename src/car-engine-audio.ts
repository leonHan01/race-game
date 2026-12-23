import { engineVoice, type EngineVoice } from './content/engine-voices';
import type { EngineSound } from './content/powertrains';
import type { DrivingFeedback } from './simulation/driving-feedback';

const crossPlane = [1, -1, 1, 1, -1, 1, -1, -1];

// One oscillator period spans 720 crank degrees. Each exhaust event adds a
// phase-shifted pulse. Different pipe lengths and bank levels leave audible
// low orders even when cylinders fire at regular intervals.
export function exhaustWave(context: AudioContext, voice: EngineVoice) {
  const { pulses, pattern, brightness } = voice;
  const real = new Float32Array(1 + pulses * 8), imag = new Float32Array(real.length);
  for (let i = 0; i < pulses; i++) {
    const bank = pattern === 'cross' ? crossPlane[i] : i % 2 ? -1 : 1;
    let beat = i, strength = 1;
    if (pattern === 'cross') {
      beat += bank * .07;
      strength += bank * .56;
    } else if (pattern === 'odd') {
      // Common-pin 90° V10, alternating 54° and 90° intervals.
      if (i % 2) beat -= .25;
      strength += bank * .22;
    } else if (pattern === 'unequal') {
      if (i >= 2) beat += .29;
      strength += bank * .18;
    } else if (pattern === 'quad') {
      strength += [.95, -.49, .03, -.49][i % 4];
      beat += .09 * (i % 4);
    } else if (pattern === 'rotary') {
      strength += bank * .06;
    } else {
      strength += bank * (.36 - .19 * brightness);
      beat += bank * .025;
    }
    for (let h = 1; h < real.length; h++) {
      const phase = 2 * Math.PI * h * beat / pulses;
      real[h] -= strength * Math.sin(phase);
      imag[h] += strength * Math.cos(phase);
    }
  }
  // The eccentric shaft of a twin-rotor fires twice per revolution. Its
  // sharper exhaust port pulses retain more upper harmonics than a piston.
  const slope = pattern === 'rotary' ? 1.05 : 2.3 - brightness * 1.12;
  let power = 0;
  for (let h = 1; h < real.length; h++) {
    const order = h / pulses;
    const shape = 1 / (.65 + order ** slope);
    real[h] *= shape;
    imag[h] *= shape;
    if (h === 2) imag[h] += pulses * .12; // crank rotation
    power += real[h] ** 2 + imag[h] ** 2;
  }
  // Equalise RMS rather than peak so a narrow pulse isn't lost in the wind.
  const scale = .41 * Math.sqrt(2 / power);
  for (let h = 1; h < real.length; h++) {
    real[h] *= scale;
    imag[h] *= scale;
  }
  return context.createPeriodicWave(real, imag, { disableNormalization: true });
}

export class Turbo {
  private pressure = 0;
  private lastTime = 0;

  reset() { this.pressure = this.lastTime = 0; }

  update(target: number, now: number) {
    const dt = Math.max(0, now - this.lastTime);
    this.lastTime = now;
    if (dt > .5) this.pressure = 0;
    const lag = target > this.pressure ? .19 : .105;
    this.pressure += (target - this.pressure) * (1 - Math.exp(-Math.min(dt, .05) / lag));
    return this.pressure;
  }
}

export function carEngineNote(sound: EngineSound, gear: number, revs: number, boost: number,
  feedback: Pick<DrivingFeedback, 'engineLoad' | 'shiftCut' | 'flame'>, now: number, turbo?: Turbo) {
  const { engineLoad, shiftCut, flame } = feedback;
  const { idle, limit, pulses, induction, resonance, brightness } = engineVoice(sound);
  // The exhaust can still crack while the gearbox cuts engine torque.
  const load = Math.max(engineLoad, .8 * flame) * (1 - shiftCut);
  const floor = gear > 1 ? 1 - .9 / gear : 0;
  const slip = gear <= 1 ? .26 * load * (1 - revs) ** 3 : 0;
  const speed = floor + (1 - floor) * revs + slip;
  // A slight speed ripple keeps a held note from becoming a pure steady buzz.
  // Strongest at idle, small enough at speed to keep adjacent gears distinct.
  const ripple = .6 * Math.sin(now * 13) + .4 * Math.sin(now * 23);
  const flutter = (.003 + .017 * Math.max(0, 1 - speed * 4)) * ripple;
  const rpm = Math.min(limit, (idle + (limit - idle) * speed) * (1 + flutter));
  const pitch = rpm * pulses / 120;
  // A turbo spins down briefly on lift or gear cut. Only that excess
  // pressure opens the bypass hiss. A belt-driven blower follows crank RPM.
  const target = load * Math.min(1, Math.max(0, (speed - .12) * 1.6));
  const pressure = induction === 'turbo' ? turbo?.update(target, now) ?? target : 0;
  const vent = Math.max(0, pressure - target);
  const toneHz = induction === 'turbo' ? 640 + 1120 * pressure + .55 * resonance
    : induction === 'blower' ? rpm / 60 * 13 : pitch * (pulses >= 6 ? .5 : 2);
  const overtone = induction === 'turbo' ? .095 * pressure
    : induction === 'blower' ? .04 + load * (.06 + .15 * speed) : .07 + .16 * load + .06 * speed;
  return {
    pitch, cycleHz: rpm / 120, toneHz, overtone,
    cutoff: 290 + .65 * resonance + (610 + 1460 * brightness) * (.48 * speed + .65 * load + .1 * boost),
    level: sound.gain * (.78 + .2 * speed + .48 * load + .08 * boost) * (1 - .46 * shiftCut),
    intakeHz: 290 + resonance + speed * (480 + 720 * brightness) + 180 * load + 1580 * vent,
    intake: load * (.75 + 1.55 * speed + .4 * boost) + pressure * .62 + 4.3 * vent,
    response: shiftCut > 0 || flame > 0 ? .018 : .055,
  };
}
