import type { Camera } from 'three';
import type { Track, TrackPoint } from './simulation/track';
import { standLayout } from './content/stand-layout';

export class CircuitAudio {
  private readonly sources;
  private readonly crowd: GainNode;
  private readonly reflection: GainNode;
  private readonly pan: StereoPannerNode;
  private readonly voice: BiquadFilterNode;
  private readonly delay: DelayNode;
  private readonly bands: BiquadFilterNode[] = [];

  constructor(readonly track: Track, private context: AudioContext, private noise: AudioNode,
    private engine: GainNode, output: AudioNode) {
    this.sources = standLayout(track);
    this.crowd = context.createGain();
    this.reflection = context.createGain();
    this.crowd.gain.value = this.reflection.gain.value = 0;
    this.pan = context.createStereoPanner();
    this.pan.connect(output);
    // Layer a low roar and two vocal resonances over the shared noise source.
    for (const [frequency, q] of [[430, 1.6], [770, 5.5], [1370, 9]]) {
      const band = context.createBiquadFilter();
      band.type = 'bandpass'; band.frequency.value = frequency; band.Q.value = q;
      noise.connect(band).connect(this.crowd);
      this.bands.push(band);
    }
    this.voice = this.bands[1];
    this.crowd.connect(this.pan);
    // A single muffled return from the grandstand roof, without feedback.
    this.delay = context.createDelay(.25);
    this.delay.delayTime.value = .135;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 1600;
    engine.connect(this.delay).connect(filter).connect(this.reflection).connect(this.pan);
  }

  update(position: TrackPoint, heading: number, camera: Camera | undefined, speed: number, starting: boolean) {
    const ear = camera?.position ?? position;
    const axis = camera?.matrixWorld.elements;
    const rx = axis?.[0] ?? Math.cos(heading), rz = axis?.[2] ?? -Math.sin(heading);
    let strength = 0, balance = 0;
    // Measure to the nearest seat along each deck, not its midpoint.
    for (const { centre, frame, halfLength } of this.sources) {
      const dx = centre.x - ear.x, dz = centre.z - ear.z;
      const along = Math.max(-halfLength, Math.min(halfLength, dx * frame.tx + dz * frame.tz));
      const x = dx - along * frame.tx, z = dz - along * frame.tz;
      const distance = Math.hypot(x, z, centre.y + 5 - ear.y);
      if (distance >= 180) continue;
      const weight = (1 - distance / 180) / (1 + (distance / 49) ** 2);
      strength += weight;
      balance += weight * (rx * x + rz * z) / Math.max(1, distance);
    }
    const now = this.context.currentTime;
    const swell = Math.sin(2.3 * now) * .12 + Math.sin(4.9 * now) * .08;
    const level = Math.min(1.2, strength);
    this.pan.pan.setTargetAtTime(.8 * balance / Math.max(.12, strength), now, .12);
    this.voice.frequency.setTargetAtTime(760 + 330 * swell + 65 * level, now, .12);
    this.crowd.gain.setTargetAtTime(level * (.62 + swell + (starting ? .2 : Math.min(.42, Math.abs(speed) * .007))), now, .16);
    this.reflection.gain.setTargetAtTime(level * .23, now, .09);
  }

  silence() {
    this.crowd.gain.setTargetAtTime(0, this.context.currentTime, .03);
    this.reflection.gain.setTargetAtTime(0, this.context.currentTime, .03);
  }

  dispose() {
    for (const band of this.bands) this.noise.disconnect(band);
    this.engine.disconnect(this.delay);
    this.pan.disconnect();
  }
}
