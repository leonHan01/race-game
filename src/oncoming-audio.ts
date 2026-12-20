import { ONCOMING_VEHICLE, type OncomingCar } from './simulation/downhill-traffic';
import { vehicleBody } from './simulation/vehicle-collision';
import type { Race } from './simulation/race';

/** A twin-tone horn and a separate rush of air, shared by successive cars. */
export class OncomingAudio {
  private readonly low: OscillatorNode;
  private readonly high: OscillatorNode;
  private readonly horn: GainNode;
  private readonly air: GainNode;
  private readonly sweep: BiquadFilterNode;
  private readonly pan: StereoPannerNode;
  private playing = false;
  private warned?: OncomingCar;
  private warningAt = 0;

  constructor(context: AudioContext, noise: AudioNode, master: GainNode) {
    this.pan = context.createStereoPanner();
    this.pan.connect(master);
    this.horn = context.createGain();
    this.air = context.createGain();
    this.horn.gain.value = this.air.gain.value = 0;
    this.horn.connect(this.pan);
    this.air.connect(this.pan);

    const bell = context.createBiquadFilter();
    bell.type = 'lowpass';
    bell.frequency.value = 1650;
    bell.connect(this.horn);
    this.low = context.createOscillator();
    this.high = context.createOscillator();
    for (const tone of [this.low, this.high]) {
      tone.type = 'sawtooth';
      tone.connect(bell);
      tone.start();
    }
    this.sweep = context.createBiquadFilter();
    this.sweep.type = 'bandpass';
    this.sweep.Q.value = .78;
    noise.connect(this.sweep).connect(this.air);
  }

  silence(now: number) {
    if (!this.playing) return;
    this.horn.gain.setTargetAtTime(0, now, .012);
    this.air.gain.setTargetAtTime(0, now, .018);
    this.playing = false;
  }

  update(car: OncomingCar, race: Race, gap: number, now: number) {
    const closing = Math.max(1, race.speed + car.speed);
    const eta = gap / closing;
    if (eta > 3 || eta < -.56) { this.silence(now); return; }
    const offset = car.lane - race.lane;
    const speed = Math.min(1, closing / 95);
    const approach = Math.tanh(eta * 14);
    this.pan.pan.setTargetAtTime(.92 * Math.tanh(offset / (1.1 + Math.abs(gap) * .045)), now, .024);

    // Start the taps on first approach, even when boost brings a newly
    // spawned car inside the three-second warning window immediately.
    if (this.warned !== car) {
      this.warned = car;
      this.warningAt = race.elapsed;
    }
    const age = race.elapsed - this.warningAt;
    const honk = eta > -.08 && (age < .28 || (age > .45 && age < .8) || eta < 1.12);
    const doppler = 1 + (.055 + .105 * speed) * approach;
    this.low.frequency.setTargetAtTime(405 * doppler, now, .018);
    this.high.frequency.setTargetAtTime(508 * doppler, now, .018);
    const volume = (.085 + .16 / (1 + (gap / 45) ** 2)) * (.64 + .36 * approach);
    this.horn.gain.setTargetAtTime(honk ? volume : 0, now, honk ? .014 : .025);

    // Measure clearance at the body edges. The leading hiss sweeps down to
    // a lower, longer wake behind the car, with a wide enough peak at low FPS.
    const clearance = Math.abs(offset) - vehicleBody(ONCOMING_VEHICLE).halfWidth - vehicleBody(race.vehicle).halfWidth;
    const near = Math.max(0, 1 - Math.max(0, clearance) / 3.5) ** 2;
    const pulse = eta > .4 ? 0 : Math.exp(-((eta / (eta > 0 ? .135 : .25)) ** 2));
    const rush = near * pulse * (1.9 + 3.6 * speed);
    this.sweep.frequency.setTargetAtTime(360 + (1 + approach) * (820 + 620 * speed), now, .02);
    this.air.gain.setTargetAtTime(rush, now, eta > 0 ? .012 : .04);
    this.playing = true;
  }
}
