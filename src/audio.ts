import type { Race } from './simulation/race';
import { windLoad } from './longboard-wind';
import { GloveScrapeVoice, ScrapeVoice, WheelSlideVoice } from './scrape-audio';
import { crossSlideStrength, railForce } from './simulation/longboard-motion';
import { OncomingAudio } from './oncoming-audio';
import { RailAudio } from './rail-audio';
import type { Camera } from 'three';
import { settings } from './settings';

export class RallyAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private engine?: OscillatorNode;
  private overtone?: OscillatorNode;
  private engineGain?: GainNode;
  private noiseGain?: GainNode;
  private noiseFilter?: BiquadFilterNode;
  private roadNoise?: AudioBufferSourceNode;
  private scrapes?: ScrapeVoice[];
  private glove?: GloveScrapeVoice;
  private wheelSlide?: WheelSlideVoice;
  private oncoming?: OncomingAudio;
  private rail?: RailAudio;
  private wind?: { gain: GainNode; filter: BiquadFilterNode; pan: StereoPannerNode };
  private lastVolley = 0;
  private lastLaunch = 0;
  private lastKills = 0;
  private lastDamage = 0;
  private lastGate = 0;
  private lastNote = -1;
  private lastJump = -1;
  private lastCountdown = -1;

  async unlock() {
    try {
      if (!this.context) this.create();
      await this.context!.resume();
    } catch { /* Gameplay is fully usable when audio is unavailable. */ }
  }
  /** Tap the same post-volume mix as the speakers, without capturing a microphone. */
  connectRecording(stream: MediaStream) {
    void this.unlock();
    const master = this.master;
    if (master && this.context?.createMediaStreamDestination) {
      const output = this.context.createMediaStreamDestination();
      stream.addTrack(output.stream.getAudioTracks()[0]);
      master.connect(output);
      return () => master.disconnect(output);
    }
    return () => {};
  }
  private create() {
    const c = this.context = new AudioContext();
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(c.destination);
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 680;
    this.engineGain = c.createGain(); this.engineGain.gain.value = 0.12;
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engine = c.createOscillator(); this.engine.type = 'sawtooth'; this.engine.frequency.value = 35;
    this.overtone = c.createOscillator(); this.overtone.type = 'triangle'; this.overtone.frequency.value = 71;
    this.engine.connect(filter); this.overtone.connect(filter);
    this.engine.start(); this.overtone.start();
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    const source = this.roadNoise = c.createBufferSource(); source.buffer = noise; source.loop = true;
    const gravelFilter = this.noiseFilter = c.createBiquadFilter(); gravelFilter.type = 'bandpass'; gravelFilter.frequency.value = 950;
    this.noiseGain = c.createGain(); this.noiseGain.gain.value = 0;
    source.connect(gravelFilter); gravelFilter.connect(this.noiseGain); this.noiseGain.connect(this.master); source.start();
  }
  private createWind(c: AudioContext) {
    // Independent left and right turbulence. Keep wheel noise in the centre.
    const noise = c.createBuffer(2, c.sampleRate * 3, c.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = noise.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = c.createBufferSource(); source.buffer = noise; source.loop = true;
    const gain = c.createGain(); gain.gain.value = 0;
    const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = -3;
    const pan = c.createStereoPanner();
    source.connect(filter).connect(pan).connect(gain).connect(this.master!);
    source.start();
    return { gain, filter, pan };
  }
  private updateWind(race: Race, c: AudioContext, active: boolean) {
    if (!active || race.phase !== 'racing' || race.spectating || race.crashed || race.downhillTraffic?.fall) {
      this.wind?.gain.gain.setTargetAtTime(0, c.currentTime, .025);
      return 0;
    }
    const wind = this.wind ??= this.createWind(c);
    // Use travel speed, independent of gear changes and wheel slip. Keep room
    // for more wind at jet speeds and let it pick up earlier on mountain trails.
    const speed = Math.abs(race.speed);
    const scale = race.isFlying ? 170 : race.isMTB ? 17 : race.isMountain ? 24 : 48;
    const load = race.isLongboard ? windLoad(speed) : speed / Math.hypot(speed, scale);
    const exposed = race.isBoard || race.isMTB || race.vehicleMode === 'motorcycle';
    const tuck = race.isMTB ? Number(race.tucking) : race.isBoard ? race.longboard.pose.tuck : 0;
    const exposure = 1 - .21 * tuck + .09 * Math.abs(race.steerVisual);
    const gust = .95 + .03 * Math.sin(race.elapsed * 3.3) + .02 * Math.sin(race.elapsed * 8.7);
    const level = exposed ? .86 : race.isAircraft ? .62 : .68;
    // Leave space for the clang, then let the wind return under the sustained scrape.
    const brush = race.railBrush;
    const duck = brush ? .45 * railForce(brush) * Math.max(0, 1 - (race.elapsed - brush.start) / .24) : 0;
    wind.filter.frequency.setTargetAtTime(225 + (exposed ? 2480 : 2000) * load * load * exposure * gust, c.currentTime, .14);
    wind.gain.gain.setTargetAtTime(level * load * gust * exposure * (1 - duck), c.currentTime, duck ? .016 : load ? .11 : .04);
    wind.pan.pan.setTargetAtTime(-race.steerVisual * (exposed ? .32 : .18), c.currentTime, .15);
    return load;
  }
  reset() { this.lastVolley = this.lastLaunch = this.lastKills = this.lastDamage = 0; this.lastGate = 0; this.lastNote = -1; this.lastJump = -1; this.lastCountdown = -1; this.silence(); }
  silence() {
    if (this.context) this.wind?.gain.gain.setTargetAtTime(0, this.context.currentTime, .025);
    this.rail?.silence();
    if (this.context) this.wheelSlide?.silence(this.context.currentTime);
    if (this.context) this.glove?.silence(this.context.currentTime);
    if (this.context) this.oncoming?.silence(this.context.currentTime);
    if (this.context) this.scrapes?.forEach(voice => voice.silence(this.context!.currentTime));
    if (this.context && this.master) this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.06);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }
  update(race: Race, elapsed = race.elapsed, camera?: Camera, reduced = false, gloveScrape?: readonly [number, number]) {
    if (!this.context || !this.master) return;
    const c = this.context;
    const active = (race.phase === 'racing' || race.phase === 'countdown') && settings.sound;
    this.master.gain.setTargetAtTime(active ? 0.5 : 0, c.currentTime, 0.1);
    const traffic = race.downhillTraffic;
    const load = this.updateWind(race, c, active);
    const riding = active && race.phase === 'racing' && race.isLongboard && !race.spectating && !traffic?.fall && !race.airborne;
    const sliding = riding && race.longboard.crossBraking && !race.longboard.switching && !race.footbraking
      && race.speed > 1.5 && Math.abs(race.lane) < race.track.roadWidth / 2;
    const friction = sliding ? crossSlideStrength(race.speed, race.driftAngle) : 0;
    if (friction && this.roadNoise) {
      this.wheelSlide ??= new WheelSlideVoice(c, this.roadNoise, this.master);
      this.wheelSlide.update(friction, elapsed, c.currentTime);
    } else this.wheelSlide?.silence(c.currentTime);
    if (riding && gloveScrape && (gloveScrape[0] || gloveScrape[1])) {
      this.glove ??= new GloveScrapeVoice(c, this.master);
      this.glove.update(gloveScrape[0], gloveScrape[1], c.currentTime);
    } else this.glove?.silence(c.currentTime);
    const car = traffic?.car;
    const gap = car ? car.distanceAt(race.elapsed) - race.distance : 0;
    if (active && race.phase === 'racing' && !race.spectating && !traffic?.fall && car && this.roadNoise) {
      this.oncoming ??= new OncomingAudio(c, this.roadNoise, this.master);
      this.oncoming.update(car, race, gap, c.currentTime);
    } else this.oncoming?.silence(c.currentTime);
    if (active && race.phase === 'racing' && this.roadNoise &&
      (race.scrapes.size || traffic?.fall || (traffic && race.opponents.cars.some(car => car.active && car.fall)))) {
      this.scrapes ??= [new ScrapeVoice('metal', c, this.roadNoise, this.master), new ScrapeVoice('rider', c, this.roadNoise, this.master)];
      for (const voice of this.scrapes) voice.update(race, elapsed, c.currentTime, camera, reduced);
    } else if (this.scrapes) {
      for (const voice of this.scrapes) voice.silence(c.currentTime);
    }
    const rail = riding ? race.scrapes.get('player') : undefined;
    if (riding && this.roadNoise && (race.railBrush || rail?.railImpact !== undefined)) {
      this.rail ??= new RailAudio(c, this.roadNoise, this.master);
      this.rail.update(race.railBrush, rail, elapsed);
    } else this.rail?.silence();
    if (!active) { this.lastGate = race.splits.length; return; }
    if (race.spectating) {
      // Only spatial scrapes belong to the spectator camera.
      this.engineGain!.gain.setTargetAtTime(0, c.currentTime, .015);
      this.noiseGain!.gain.setTargetAtTime(0, c.currentTime, .015);
      return;
    }
    const electric = !!race.vehicle.electric;
    const waveform = electric ? 'sine' : 'sawtooth';
    if (this.engine!.type !== waveform) this.engine!.type = waveform;
    const revs = race.engineRevs;
    const boost = race.boosting ? 1 : 0;
    if (race.isMTB) {
      this.engineGain!.gain.setTargetAtTime(0, c.currentTime, .02);
      this.noiseFilter!.frequency.setTargetAtTime(420 + load * 560 + race.rearWheelSlip * 800, c.currentTime, .06);
      this.noiseGain!.gain.setTargetAtTime(race.airborne ? 0 : load * (.36 + race.rearWheelSlip), c.currentTime, .05);
    } else if (race.isLongboard) {
      // The board leaves the motor voices free for an uphill pass.
      let motor = 0;
      if (car) {
        const pitch = (66 + car.speed * 1.8) * (1 + .18 * Math.tanh(gap / 5));
        this.engine!.frequency.setTargetAtTime(pitch, c.currentTime, .03);
        this.overtone!.frequency.setTargetAtTime(pitch * 2.01, c.currentTime, .03);
        motor = .21 / (1 + (gap / 16) ** 2);
      }
      this.engineGain!.gain.setTargetAtTime(motor, c.currentTime, .03);
      const slide = race.longboard.pose.slide;
      const impact = traffic?.fall ? Math.exp(-12 * (race.elapsed - traffic.fall.startedAt)) : 0;
      this.noiseFilter!.frequency.setTargetAtTime(impact ? 180 + 1600 * impact : 560 + load * 380 + slide * 650, c.currentTime, impact ? .015 : .08);
      this.noiseGain!.gain.setTargetAtTime(load * (.43 + .61 * slide) + 3 * impact, c.currentTime, impact ? .01 : .08);
    } else if (race.isAircraft) {
      // Reuse the two engine voices and the filtered noise loop for turbine and airflow.
      this.engine!.frequency.setTargetAtTime(38 + revs * 46 + boost * 13, c.currentTime, 0.18);
      this.overtone!.frequency.setTargetAtTime(220 + revs * 285 + boost * 85, c.currentTime, 0.25);
      this.engineGain!.gain.setTargetAtTime(race.isMagicRide ? 0 : 0.026 + revs * 0.017 + boost * 0.012, c.currentTime, 0.1);
      this.noiseFilter!.frequency.setTargetAtTime(310 + revs * 820 + boost * 430, c.currentTime, 0.16);
      this.noiseGain!.gain.setTargetAtTime(0.32 + revs * .72 + boost * 0.36, c.currentTime, 0.16);
      if (race.splits.length > this.lastGate) {
        const missed = race.splits.at(-1)!.missed;
        this.beep(missed ? 260 : 760, 0.19, missed ? 145 : 1140);
      }
      const combat = race.challenge.combat;
      if (combat) {
        if (combat.damage !== this.lastDamage) this.beep(180, 0.3, 48);
        else if (combat.kills !== this.lastKills) this.beep(510, 0.24, 1460);
        else if (combat.launches !== this.lastLaunch) this.beep(230, 0.34, 930);
        else if (combat.shots !== this.lastVolley) this.beep(750, 0.064, 180);
        this.lastDamage = combat.damage; this.lastKills = combat.kills;
        this.lastVolley = combat.shots; this.lastLaunch = combat.launches;
      }
      this.lastGate = race.splits.length;
    } else {
      const rpm = electric ? 95 + revs * 415 : race.vehicleMode === 'motorcycle' ? 68 + revs * 128 : 42 + revs * 81.6;
      this.engine!.frequency.setTargetAtTime(rpm, c.currentTime, 0.08);
      this.overtone!.frequency.setTargetAtTime(rpm * (electric ? 1.51 : 2.01), c.currentTime, 0.08);
      this.engineGain!.gain.setTargetAtTime(electric ? Math.min(1, revs * 12) * (.021 + boost * .014) : 0.12, c.currentTime, 0.1);
      this.noiseFilter!.frequency.setTargetAtTime(950, c.currentTime, 0.1);
      this.noiseGain!.gain.setTargetAtTime(race.airborne ? 0 : Math.min(0.8, Math.abs(race.speed) / 95 + race.rearWheelSlip * 0.38), c.currentTime, 0.1);
    }
    if (race.isFree) return;
    if (race.phase === 'countdown') {
      const count = Math.ceil(race.countdown);
      if (count !== this.lastCountdown && count <= 3) { this.beep(440, 0.1); this.lastCountdown = count; }
    } else if (this.lastCountdown !== 0) { this.beep(880, 0.3); this.lastCountdown = 0; }
    const voiceEnabled = race.mode === 'downhill' ? settings.downhillVoice : settings.voice;
    if (race.isFlying || !voiceEnabled) return;
    const note = race.nextNote;
    const jump = race.nextJump;
    if (race.phase === 'racing' && jump && jump.distance !== this.lastJump && jump.distance - race.distance < 115 && (!note || jump.distance < note.distance)) {
      this.lastJump = jump.distance;
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance('前方坡顶，稳住起跳方向');
        utterance.lang = 'zh-CN'; utterance.rate = 1.2; utterance.volume = 0.75;
        window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
      }
    } else if (race.phase === 'racing' && note && note.distance !== this.lastNote && note.distance - race.distance < 115 && (!jump || note.distance < jump.distance)) {
      this.lastNote = note.distance;
      if ('speechSynthesis' in window) {
        const words = `${note.direction === 'left' ? '左' : '右'}${note.severity}，${note.severity <= 3 ? (race.isLongboard || race.isMTB ? '减速，提前制动' : '收油，晚切弯') : '保持路线'}`;
        const utterance = new SpeechSynthesisUtterance(words);
        utterance.lang = 'zh-CN'; utterance.rate = 1.2; utterance.volume = 0.75;
        window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
      }
    }
  }
  private beep(frequency: number, duration: number, endFrequency?: number) {
    const c = this.context!;
    const oscillator = c.createOscillator(); oscillator.frequency.setValueAtTime(frequency, c.currentTime);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, c.currentTime + duration * 0.65);
    const envelope = c.createGain(); envelope.gain.setValueAtTime(endFrequency ? 0.1 : 0.18, c.currentTime);
    envelope.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    oscillator.connect(envelope); envelope.connect(this.master!);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    oscillator.start(); oscillator.stop(c.currentTime + duration);
  }
}
