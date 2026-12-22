import type { Ambience } from './ambience';

// Reuse the existing noise source, tyre and engine buses. All returns go
// through the recording/mute master, with no feedback or separate timers.
export class AmbientAudio {
  private rain?: GainNode;
  private falls?: GainNode;
  private pan?: StereoPannerNode;
  private echo?: GainNode;
  private nextCall = 0;
  private call?: OscillatorNode;
  private readonly inputs: [AudioNode, AudioNode][] = [];

  constructor(private context: AudioContext, private noise: AudioNode,
    private engine: AudioNode, private tyres: AudioNode, private output: AudioNode) {}

  private noiseBand(hz: number, target: AudioNode) {
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = .65;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    this.noise.connect(filter).connect(gain).connect(target);
    this.inputs.push([this.noise, filter]);
    return gain;
  }

  private tunnelReturn() {
    const c = this.context;
    const delay = c.createDelay(.15);
    delay.delayTime.value = .078;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1870;
    for (const source of [this.engine, this.tyres]) {
      source.connect(delay);
      this.inputs.push([source, delay]);
    }
    const gain = c.createGain();
    gain.gain.value = 0;
    delay.connect(filter).connect(gain).connect(this.output);
    return gain;
  }

  private birdsong(now: number) {
    const c = this.context;
    const call = this.call = c.createOscillator();
    const gain = c.createGain(), pan = c.createStereoPanner();
    pan.pan.value = Math.sin(now * 3.7) * .73;
    call.connect(gain).connect(pan).connect(this.output);
    const pitch = 1960 + 380 * Math.sin(now);
    for (const beat of [0, .15]) {
      const t = now + beat;
      call.frequency.setValueAtTime(pitch * (1 + beat), t);
      call.frequency.exponentialRampToValueAtTime(pitch * 1.29, t + .037);
      call.frequency.exponentialRampToValueAtTime(pitch * .89, t + .112);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.009, t + .024);
      gain.gain.linearRampToValueAtTime(0, t + .113);
    }
    call.onended = () => {
      if (this.call === call) this.call = undefined;
      call.disconnect(); gain.disconnect(); pan.disconnect();
    };
    call.start(now);
    call.stop(now + .27);
    this.nextCall = now + 6 + 3 * Math.sin(now * 1.3);
  }

  update(state: Ambience, speed: number) {
    const c = this.context, now = c.currentTime;
    if (state.rain) this.rain ??= this.noiseBand(3500, this.output);
    if (state.water && !this.falls) {
      this.pan = c.createStereoPanner();
      this.pan.connect(this.output);
      this.falls = this.noiseBand(720, this.pan);
    }
    if (state.tunnel) this.echo ??= this.tunnelReturn();
    const showers = state.rain ? (.23 + .03 * Math.sin(now * .74)) * (1 - .93 * state.tunnel) : 0;
    this.rain?.gain.setTargetAtTime(showers, now, .09);
    this.falls?.gain.setTargetAtTime(state.water * (.82 + .07 * Math.sin(now * 2)), now, .08);
    this.pan?.pan.setTargetAtTime(state.pan, now, .06);
    this.echo?.gain.setTargetAtTime(.34 * state.tunnel, now, .065);
    if (state.birds && !state.tunnel && !state.water && Math.abs(speed) < 13) {
      if (!this.nextCall) this.nextCall = now + 1.8;
      if (now >= this.nextCall) this.birdsong(now);
    }
  }

  silence() {
    for (const bus of [this.rain, this.falls, this.echo]) bus?.gain.setTargetAtTime(0, this.context.currentTime, .025);
    this.call?.stop();
    this.call = undefined;
    this.nextCall = 0;
  }

  dispose() {
    this.silence();
    for (const [source, node] of this.inputs) source.disconnect(node);
    this.pan?.disconnect();
    this.rain?.disconnect();
    this.echo?.disconnect();
  }
}
