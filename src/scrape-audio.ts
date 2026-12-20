import type { Camera } from 'three';
import type { Race } from './simulation/race';
import type { RiderFall } from './simulation/downhill-traffic';
import type { TrackPoint } from './simulation/track';
import { railSlideStrength, scrapeStrength } from './simulation/scrapes';
import { fallMotion } from './longboard-fall';

type Listener = Pick<Camera, 'position' | 'matrixWorld'>;

/** Rough tread noise under a narrower, wavering urethane squeal. */
export class WheelSlideVoice {
  private readonly grit: BiquadFilterNode;
  private readonly squeal: BiquadFilterNode;
  private readonly gain: GainNode;
  private playing = false;

  constructor(context: AudioContext, noise: AudioNode, master: GainNode) {
    this.grit = context.createBiquadFilter();
    this.squeal = context.createBiquadFilter();
    this.grit.type = this.squeal.type = 'bandpass';
    this.grit.Q.value = 1.2;
    this.squeal.Q.value = 7;
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    noise.connect(this.grit).connect(this.gain);
    noise.connect(this.squeal).connect(this.gain);
    this.gain.connect(master);
  }

  update(strength: number, elapsed: number, now: number) {
    const chatter = .065 * Math.sin(77 * elapsed) + .04 * Math.sin(113 * elapsed);
    this.grit.frequency.setTargetAtTime(390 + 460 * strength, now, .025);
    this.squeal.frequency.setTargetAtTime((1370 + 1140 * strength) * (1 + chatter), now, .015);
    this.gain.gain.setTargetAtTime(1.32 * Math.sqrt(strength) * (1 + chatter), now, .018);
    this.playing = true;
  }

  silence(now: number) {
    if (this.playing) this.gain.gain.setTargetAtTime(0, now, .04);
    this.playing = false;
  }
}

/** A bed of friction punctuated by short, irregular pops. One loop serves both hands. */
export class GloveScrapeVoice {
  private readonly source: AudioBufferSourceNode;
  private readonly gain: GainNode;
  private readonly pan: StereoPannerNode;
  private playing = false;

  constructor(context: AudioContext, master: GainNode) {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, rate, rate);
    const samples = buffer.getChannelData(0);
    const decay = Math.exp(-1 / (.0025 * rate));
    let pop = 0;
    for (let i = 0; i < samples.length; i++) {
      pop = Math.random() < 54 / rate ? .38 + .44 * Math.random() : pop * decay;
      samples[i] = (Math.random() * 2 - 1) * (.18 + pop);
    }
    this.source = context.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3700;
    filter.Q.value = 1.1;
    this.pan = context.createStereoPanner();
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    this.source.connect(filter).connect(this.pan).connect(this.gain).connect(master);
    this.source.start();
  }

  update(left: number, right: number, now: number) {
    const load = Math.max(left, right);
    if (!load) return this.silence(now);
    this.source.playbackRate.setTargetAtTime(.72 + .63 * load, now, .04);
    this.pan.pan.setTargetAtTime(.58 * (right - left) / load, now, .025);
    this.gain.gain.setTargetAtTime(1.25 * load, now, .009);
    this.playing = true;
  }

  silence(now: number) {
    if (this.playing) this.gain.gain.setTargetAtTime(0, now, .014);
    this.playing = false;
  }
}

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
        const friction = hit.player && hit.railImpact !== undefined
          ? railSlideStrength(hit, elapsed) : Math.sqrt(scrapeStrength(hit, elapsed));
        mix(hit, friction, hit.player);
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
