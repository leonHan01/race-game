import type { Camera } from 'three';
import type { Race } from './simulation/race';
import type { RiderFall } from './simulation/downhill-traffic';
import type { TrackPoint } from './simulation/track';
import { scrapeStrength } from './simulation/scrapes';
import { fallMotion } from './longboard-fall';

type Listener = Pick<Camera, 'position' | 'matrixWorld'>;

/** Mix metal scrapes and sliding riders into two voices, independent of pack size. */
export class ScrapeVoice {
  private readonly gain: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly pan: StereoPannerNode;
  private playing = false;

  constructor(private readonly part: 'metal' | 'rider', context: AudioContext, noise: AudioNode, master: GainNode) {
    this.filter = context.createBiquadFilter();
    this.filter.type = 'bandpass';
    this.filter.Q.value = part === 'metal' ? 1.4 : .65;
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    this.pan = context.createStereoPanner();
    noise.connect(this.filter).connect(this.gain).connect(this.pan).connect(master);
  }

  silence(now: number) {
    if (this.playing) this.gain.gain.setTargetAtTime(0, now, .012);
    this.playing = false;
  }

  update(race: Race, elapsed: number, now: number, camera: Listener | undefined, reduced: boolean) {
    const ear = camera?.position ?? race.position;
    const right = camera?.matrixWorld.elements;
    let power = 0, balance = 0;
    const metal = this.part === 'metal';
    const mix = (source: TrackPoint, friction: number, player: boolean) => {
      const dx = source.x - ear.x, dy = source.y - ear.y, dz = source.z - ear.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (!player && d2 > 90 ** 2) return;
      const across = right ? dx * right[0] + dy * right[1] + dz * right[2]
        : dx * Math.cos(race.heading) - dz * Math.sin(race.heading);
      const level = friction * (player ? 1 : .85 / (1 + d2 / 24 ** 2));
      power += level * level;
      balance += level * level * Math.tanh(across / 8);
    };
    if (metal) {
      for (const hit of race.scrapes.values()) {
        mix(hit, Math.sqrt(scrapeStrength(hit, elapsed)), hit.player);
      }
    }
    const add = (fall: RiderFall, distance: number, lane: number, player: boolean) => {
      const { friction, reach, side } = fallMotion(fall, elapsed, metal ? 'board' : 'rider', reduced);
      if (friction) mix(race.track.position(distance + reach, lane + side), friction, player);
    };
    const fall = race.downhillTraffic?.fall;
    if (fall && !race.spectating) add(fall, race.distance, race.lane, true);
    for (const car of race.opponents.cars) {
      if (car.active && car.fall) add(car.fall, car.distance, car.lane, false);
    }
    if (!power) { this.silence(now); return; }
    // Steel rails and trucks rasp at a higher frequency than clothing and pads.
    const level = Math.tanh(Math.sqrt(power));
    const grain = .92 + .13 * Math.sin(elapsed * (metal ? 83 : 51)) + .08 * Math.sin(elapsed * 37);
    const pitch = metal ? 1900 + 2700 * level : 380 + 1000 * level;
    this.filter.frequency.setTargetAtTime(pitch * grain, now, .018);
    this.pan.pan.setTargetAtTime(balance / power, now, .035);
    this.gain.gain.setTargetAtTime((metal ? 1.35 : 1.85) * level * grain, now, .012);
    this.playing = true;
  }
}
