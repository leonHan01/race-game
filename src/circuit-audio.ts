import type { Camera } from 'three';
import type { Track, TrackPoint } from './simulation/track';
import { standLayout } from './content/stand-layout';
import { crowdSound } from './crowd-sound';

export class CircuitAudio {
  private readonly sources;
  private readonly crowd: GainNode;
  private readonly reflection: GainNode;
  private readonly pan: StereoPannerNode;
  private readonly voice: BiquadFilterNode;
  private readonly applause: AudioBufferSourceNode;
  private readonly delay: DelayNode;
  private readonly bands: BiquadFilterNode[] = [];
  private cheering = false;
  private readonly calls = new Set<OscillatorNode>();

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
    this.applause = context.createBufferSource();
    this.applause.buffer = crowdSound(context);
    this.applause.loop = true;
    this.applause.connect(this.crowd);
    this.applause.start();
    this.crowd.connect(this.pan);
    // A single muffled return from the grandstand roof, without feedback.
    this.delay = context.createDelay(.25);
    this.delay.delayTime.value = .135;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 1600;
    engine.connect(this.delay).connect(filter).connect(this.reflection).connect(this.pan);
  }

  update(position: TrackPoint, heading: number, camera: Camera | undefined, speed: number, starting: boolean) {
    this.cheering = false;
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
    const excitement = starting ? .54 : Math.min(1, Math.abs(speed) / 53);
    this.applause.playbackRate.setTargetAtTime(.91 + .13 * excitement + .1 * swell, now, .2);
    this.pan.pan.setTargetAtTime(.8 * balance / Math.max(.12, strength), now, .12);
    this.voice.frequency.setTargetAtTime(760 + 330 * swell + 65 * level, now, .12);
    this.crowd.gain.setTargetAtTime(level * (.64 + swell + .57 * excitement), now, .16);
    this.reflection.gain.setTargetAtTime(level * .23, now, .09);
  }

  finish(seconds: number) {
    const now = this.context.currentTime;
    const rise = Math.min(1, seconds * 5);
    const fade = Math.min(1, Math.max(0, (2.36 - seconds) / .84));
    const wave = Math.sin(seconds * 9) + .55 * Math.sin(seconds * 16);
    this.applause.playbackRate.setTargetAtTime(1.04 + .08 * rise + .026 * wave, now, .09);
    this.pan.pan.setTargetAtTime(.16 * Math.sin(seconds * 4), now, .08);
    this.voice.frequency.setTargetAtTime(820 + rise * 255 + wave * 96, now, .055);
    this.crowd.gain.setTargetAtTime((1.32 + 1.16 * rise + .24 * wave) * fade, now, .06);
    this.reflection.gain.setTargetAtTime(0, now, .09);
    if (this.cheering) return;
    this.cheering = true;
    // Stagger short pitched whoops above the broad crowd roar. Each voice
    // finishes on its own and passes through the same mute and recording mix.
    for (const [delay, pitch, duration] of [[.06, 396, .73], [.17, 521, .62], [.49, 350, .93], [.91, 470, .81]]) {
      if (seconds > delay + .12) continue;
      const start = now + Math.max(0, delay - seconds);
      const call = this.context.createOscillator(), gain = this.context.createGain();
      call.type = 'triangle';
      call.frequency.setValueAtTime(pitch, start);
      call.frequency.exponentialRampToValueAtTime(pitch * 1.71, start + duration * .34);
      call.frequency.exponentialRampToValueAtTime(pitch * 1.18, start + duration);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.009, start + duration * .27);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      call.connect(gain).connect(this.crowd);
      this.calls.add(call);
      call.onended = () => { this.calls.delete(call); call.disconnect(); gain.disconnect(); };
      call.start(start);
      call.stop(start + duration);
    }
  }

  silence() {
    for (const call of this.calls) call.stop();
    this.calls.clear();
    this.crowd.gain.setTargetAtTime(0, this.context.currentTime, .03);
    this.reflection.gain.setTargetAtTime(0, this.context.currentTime, .03);
  }

  dispose() {
    this.silence();
    this.applause.stop();
    this.applause.disconnect();
    for (const band of this.bands) this.noise.disconnect(band);
    this.engine.disconnect(this.delay);
    this.pan.disconnect();
  }
}
