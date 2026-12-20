import { railForce, type RailBrush } from './simulation/longboard-motion';
import { railSlideStrength, type Scrape } from './simulation/scrapes';

/** A low buckling thud, inharmonic steel modes and a loose panel rattling back. */
function steelImpact(context: AudioContext) {
  const rate = 24000;
  const buffer = context.createBuffer(1, rate * .68, rate);
  const samples = buffer.getChannelData(0);
  const tau = 2 * Math.PI;
  let seed = 71;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    const thud = Math.sin(tau * (73 * t + 3.2 * (1 - Math.exp(-45 * t)))) * Math.exp(-18 * t);
    const ring = .36 * Math.sin(tau * 184 * t) * Math.exp(-8 * t)
      + .29 * Math.sin(tau * 473 * t) * Math.exp(-6 * t)
      + .22 * Math.sin(tau * 793 * t) * Math.exp(-9 * t)
      + .16 * Math.sin(tau * 1487 * t) * Math.exp(-14 * t)
      + .12 * Math.sin(tau * 2933 * t) * Math.exp(-27 * t);
    const rattle = Math.exp(-105 * t) + .42 * Math.exp(-92 * Math.abs(t - .043))
      + .21 * Math.exp(-105 * Math.abs(t - .096));
    samples[i] = Math.tanh(.94 * thud + ring + noise * rattle * .8)
      * Math.min(1, i / 10, (samples.length - 1 - i) / 480);
  }
  return buffer;
}

/** Close-up rail sounds for the player, above the spatial scrape shared by the pack. */
export class RailAudio {
  private readonly impact: AudioBuffer;
  private readonly clang: GainNode;
  private readonly grind: GainNode;
  private readonly pan: StereoPannerNode;
  private readonly steel: BiquadFilterNode;
  private readonly edge: BiquadFilterNode;
  private last?: RailBrush;
  private source?: AudioBufferSourceNode;
  private scraping = false;

  constructor(private readonly context: AudioContext, noise: AudioNode, master: GainNode) {
    this.impact = steelImpact(context);
    this.pan = context.createStereoPanner();
    this.pan.connect(master);
    this.clang = context.createGain();
    this.grind = context.createGain();
    this.clang.gain.value = this.grind.gain.value = 0;
    this.clang.connect(this.pan);
    this.grind.connect(this.pan);
    this.steel = context.createBiquadFilter();
    this.edge = context.createBiquadFilter();
    this.steel.type = this.edge.type = 'bandpass';
    this.steel.Q.value = 21;
    this.edge.Q.value = 34;
    noise.connect(this.steel).connect(this.grind);
    noise.connect(this.edge).connect(this.grind);
  }

  update(brush: RailBrush | undefined, hit: Scrape | undefined, elapsed: number) {
    const now = this.context.currentTime;
    const side = Math.sign(hit?.lane ?? brush?.impulse ?? 0);
    if (side) this.pan.pan.setTargetAtTime(.62 * side, now, .009);
    if (brush && elapsed >= brush.start && elapsed - brush.start < .16) {
      const force = railForce(brush);
      if (brush !== this.last) {
        this.last = brush;
        this.source?.stop();
        const sound = this.source = this.context.createBufferSource();
        sound.buffer = this.impact;
        sound.playbackRate.value = 1.09 - .24 * force;
        sound.connect(this.clang);
        sound.onended = () => {
          sound.disconnect();
          if (this.source === sound) this.source = undefined;
        };
        this.clang.gain.value = 1.62 * force;
        sound.start();
      }
      // The first few physics ticks can raise the peak without another strike.
      if (this.source) this.clang.gain.setTargetAtTime(1.62 * force, now, .006);
    }
    const load = hit ? railSlideStrength(hit, elapsed) : 0;
    if (!load) {
      if (this.scraping) this.grind.gain.setTargetAtTime(0, now, .018);
      this.scraping = false;
      return;
    }
    const chatter = .065 * Math.sin(elapsed * 71) + .038 * Math.sin(elapsed * 113);
    this.steel.frequency.setTargetAtTime((1550 + 1320 * load) * (1 + chatter), now, .012);
    this.edge.frequency.setTargetAtTime((3210 + 1560 * load) * (1 - chatter), now, .009);
    this.grind.gain.setTargetAtTime(3.4 * load * (1 + 1.8 * chatter), now, .014);
    this.scraping = true;
  }

  silence() {
    const now = this.context.currentTime;
    if (this.source) {
      this.clang.gain.setTargetAtTime(0, now, .005);
      this.source.stop(now + .025);
      this.source = undefined;
    }
    if (this.scraping) this.grind.gain.setTargetAtTime(0, now, .012);
    this.scraping = false;
  }
}
