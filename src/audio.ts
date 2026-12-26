import type { Race } from './simulation/race';
import type { EngineSound } from './content/powertrains';
import { carEngineNote, exhaustWave, Turbo } from './car-engine-audio';
import { engineVoice, type EngineVoice } from './content/engine-voices';
import { windLoad } from './longboard-wind';
import { GloveScrapeVoice, ScrapeVoice, WheelSlideVoice } from './scrape-audio';
import { crossSlideStrength, railForce } from './simulation/longboard-motion';
import { OncomingAudio } from './oncoming-audio';
import { RailAudio } from './rail-audio';
import { CircuitAudio } from './circuit-audio';
import { AmbientAudio } from './ambient-audio';
import type { Ambience } from './ambience';
import { nightFinishTime } from './circuit-finish';
import type { Camera } from 'three';
import { settings } from './settings';

export class RallyAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private engine?: OscillatorNode;
  private overtone?: OscillatorNode;
  private overtoneGain?: GainNode;
  private intake?: { filter: BiquadFilterNode; gain: GainNode };
  private resonance?: BiquadFilterNode;
  private exhaust?: EngineVoice;
  private readonly turbo = new Turbo();
  private engineGain?: GainNode;
  private engineFilter?: BiquadFilterNode;
  private noiseGain?: GainNode;
  private noiseFilter?: BiquadFilterNode;
  private roadNoise?: AudioBufferSourceNode;
  private scrapes?: ScrapeVoice[];
  private glove?: GloveScrapeVoice;
  private wheelSlide?: WheelSlideVoice;
  private oncoming?: OncomingAudio;
  private rail?: RailAudio;
  private circuit?: CircuitAudio;
  private ambient?: AmbientAudio;
  private wind?: { gain: GainNode; filter: BiquadFilterNode; pan: StereoPannerNode };
  private lastPop = 0;
  private readonly lastStrike = [0, 0];
  private readonly nextThump = [0, 0];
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
  private create(c = new AudioContext()) {
    this.context = c;
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(c.destination);
    const filter = this.engineFilter = c.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 680;
    this.engineGain = c.createGain(); this.engineGain.gain.value = 0.12;
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engine = c.createOscillator(); this.engine.type = 'sawtooth'; this.engine.frequency.value = 35;
    this.overtone = c.createOscillator(); this.overtone.type = 'triangle'; this.overtone.frequency.value = 71;
    this.overtoneGain = c.createGain();
    const resonance = this.resonance = c.createBiquadFilter();
    resonance.type = 'peaking'; resonance.Q.value = 1.35; resonance.gain.value = 0;
    this.engine.connect(resonance).connect(filter);
    this.overtone.connect(this.overtoneGain).connect(filter);
    this.engine.start(); this.overtone.start();
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    const source = this.roadNoise = c.createBufferSource(); source.buffer = noise; source.loop = true;
    const gravelFilter = this.noiseFilter = c.createBiquadFilter(); gravelFilter.type = 'bandpass'; gravelFilter.frequency.value = 950;
    this.noiseGain = c.createGain(); this.noiseGain.gain.value = 0;
    source.connect(gravelFilter); gravelFilter.connect(this.noiseGain); this.noiseGain.connect(this.master); source.start();
  }
  private tuneCar(race: Race, revs: number, now: number, boost: number) {
    const c = this.context!, sound = race.vehicle.engineSound!;
    const voice = engineVoice(sound);
    if (this.exhaust !== voice) {
      // Keep only the active wavetable, even across a large showroom session.
      this.engine!.setPeriodicWave(exhaustWave(c, voice));
      this.resonance!.frequency.setTargetAtTime(voice.resonance, now, .03);
      this.resonance!.gain.setTargetAtTime(3.5, now, .03);
      this.exhaust = voice;
      this.turbo.reset();
    }
    if (!this.intake) {
      // Share the road noise buffer, but route intake through the engine bus
      // so tyre slip and the tunnel return keep their independent levels.
      const filter = c.createBiquadFilter(), gain = c.createGain();
      filter.type = 'bandpass'; filter.Q.value = 1.15; gain.gain.value = 0;
      this.roadNoise!.connect(filter).connect(gain).connect(this.engineGain!);
      this.intake = { filter, gain };
    }
    const note = carEngineNote(sound, race.gear, revs, boost, race.feedback, now, this.turbo);
    this.engine!.frequency.setTargetAtTime(note.cycleHz, now, note.response);
    this.overtone!.frequency.setTargetAtTime(note.toneHz, now, note.response);
    this.overtoneGain!.gain.setTargetAtTime(note.overtone, now, note.response);
    this.engineFilter!.frequency.setTargetAtTime(note.cutoff, now, note.response);
    this.engineGain!.gain.setTargetAtTime(note.level, now, note.response);
    this.intake.filter.frequency.setTargetAtTime(note.intakeHz, now, .07);
    this.intake.gain.gain.setTargetAtTime(note.intake, now, note.response);
  }
  private tuneMotor(sound: EngineSound, revs: number, now: number, boost: number, doppler = 1) {
    const pitch = (sound.idleHz + (sound.peakHz - sound.idleHz) * revs) * doppler * (1 + .045 * boost);
    if (this.engine!.type !== sound.wave) this.engine!.type = sound.wave;
    this.engine!.frequency.setTargetAtTime(pitch, now, .055);
    this.overtone!.frequency.setTargetAtTime(pitch * sound.harmonic, now, .055);
    this.engineFilter?.frequency.setTargetAtTime(sound.cutoff * (.68 + .62 * revs + .18 * boost), now, .08);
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
  private drivingSounds(race: Pick<Race, 'feedback' | 'kerbs'>, active: boolean, now: number) {
    const feedback = race.feedback;
    if (feedback.pops !== this.lastPop) {
      this.lastPop = feedback.pops;
      if (active && feedback.flame > 0) this.burst(0, feedback.popStrength, true);
    }
    const kerbs = race.kerbs;
    if (kerbs) for (let side = 0; side < 2; side++) {
      if (kerbs.strikes[side] === this.lastStrike[side]) continue;
      this.lastStrike[side] = kerbs.strikes[side];
      const level = side ? kerbs.right : kerbs.left;
      if (active && level > .04 && now >= this.nextThump[side]) {
        this.nextThump[side] = now + .045;
        this.burst(side ? .76 : -.76, level, false);
      }
    }
  }

  // Short filtered bursts share the existing road-noise buffer and master
  // output, including mute and recording. No permanent extra oscillators.
  private burst(pan: number, strength: number, pop: boolean) {
    const c = this.context!;
    if (!this.roadNoise?.buffer) return;
    const source = c.createBufferSource(), gain = c.createGain(), filter = c.createBiquadFilter();
    const start = c.currentTime, duration = pop ? .048 + .087 * strength : .068;
    source.buffer = this.roadNoise.buffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(pop ? 2300 + 1900 * strength : 820, start);
    filter.frequency.exponentialRampToValueAtTime(pop ? 160 : 100, start + duration);
    gain.gain.setValueAtTime(strength * (pop ? 1.6 : 1.05), start);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    const stereo = c.createStereoPanner();
    stereo.pan.value = pan;
    source.connect(filter).connect(gain).connect(stereo).connect(this.master!);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); stereo.disconnect(); };
    source.start(start, pop ? start % 1.8 : 0, duration);
  }

  reset() {
    this.ambient?.dispose();
    this.ambient = undefined;
    this.lastPop = 0; this.lastStrike.fill(0); this.nextThump.fill(0);
    this.lastGate = 0; this.lastNote = -1; this.lastJump = -1; this.lastCountdown = -1; this.silence(); }
  silence() {
    this.turbo.reset();
    this.ambient?.silence();
    this.circuit?.silence();
    if (this.context) this.wind?.gain.gain.setTargetAtTime(0, this.context.currentTime, .025);
    this.rail?.silence();
    if (this.context) this.wheelSlide?.silence(this.context.currentTime);
    if (this.context) this.glove?.silence(this.context.currentTime);
    if (this.context) this.oncoming?.silence(this.context.currentTime);
    if (this.context) this.scrapes?.forEach(voice => voice.silence(this.context!.currentTime));
    if (this.context && this.master) this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.06);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }
  update(race: Race, elapsed = race.elapsed, camera?: Camera, reduced = false, gloveScrape?: readonly [number, number],
    ambience?: Ambience) {
    if (!this.context || !this.master) return;
    const c = this.context;
    const active = (race.phase === 'racing' || race.phase === 'countdown') && settings.sound;
    if (active && !race.spectating && !race.isFlying && ambience && this.roadNoise && this.engineGain && this.noiseGain) {
      this.ambient ??= new AmbientAudio(c, this.roadNoise, this.engineGain, this.noiseGain, this.master);
      this.ambient.update(ambience, race.speed);
    } else this.ambient?.silence();
    const finish = settings.sound ? nightFinishTime(race, settings.night) : undefined;
    const cheering = finish !== undefined && race.finishCoastRemaining > .14;
    if (this.circuit && race.track !== this.circuit.track) {
      this.circuit.dispose();
      this.circuit = undefined;
    }
    if ((active || cheering) && race.track.definition.grandstands && this.roadNoise && this.engineGain) {
      this.circuit ??= new CircuitAudio(race.track, c, this.roadNoise, this.engineGain, this.master);
      if (cheering) {
        this.engineGain.gain.setTargetAtTime(0, c.currentTime, .16);
        this.noiseGain!.gain.setTargetAtTime(0, c.currentTime, .12);
        this.circuit.finish(finish);
      } else this.circuit.update(race.position, race.heading, camera, race.speed, race.phase === 'countdown');
    } else this.circuit?.silence();
    this.master.gain.setTargetAtTime(active || cheering ? 0.5 : 0, c.currentTime, 0.1);
    if (race.motorized && !race.spectating) this.drivingSounds(race, active, c.currentTime);
    const traffic = race.downhillTraffic;
    const load = this.updateWind(race, c, active);
    const riding = active && race.phase === 'racing' && race.isDownhillRider && !race.spectating && !traffic?.fall && !race.airborne;
    const onBoard = riding && race.isLongboard;
    const sliding = onBoard && race.longboard.crossBraking && !race.longboard.switching && !race.footbraking
      && race.speed > 1.5 && Math.abs(race.lane) < race.track.roadWidth / 2;
    const friction = sliding ? crossSlideStrength(race.speed, race.driftAngle) : 0;
    if (friction && this.roadNoise) {
      this.wheelSlide ??= new WheelSlideVoice(c, this.roadNoise, this.master);
      this.wheelSlide.update(friction, elapsed, c.currentTime);
    } else this.wheelSlide?.silence(c.currentTime);
    if (onBoard && gloveScrape && (gloveScrape[0] || gloveScrape[1])) {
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
    const revs = race.engineRevs;
    const boost = race.boosting ? 1 : 0;
    const combustionCar = race.vehicle.mode === 'car' && !race.isAircraft && !race.vehicle.electric;
    if (!combustionCar && this.exhaust) {
      this.exhaust = undefined;
      this.resonance!.gain.setTargetAtTime(0, c.currentTime, .015);
      this.overtoneGain!.gain.setTargetAtTime(1, c.currentTime, .015);
      this.intake!.gain.gain.setTargetAtTime(0, c.currentTime, .015);
    }
    if (race.isMTB) {
      this.engineGain!.gain.setTargetAtTime(0, c.currentTime, .02);
      this.noiseFilter!.frequency.setTargetAtTime(420 + load * 560 + race.rearWheelSlip * 800 + boost * 950, c.currentTime, .06);
      this.noiseGain!.gain.setTargetAtTime(race.airborne ? 0 : load * (.36 + race.rearWheelSlip) + boost * .28, c.currentTime, .05);
    } else if (race.isLongboard) {
      // The board leaves the motor voices free for an uphill pass.
      let motor = 0;
      if (car?.vehicle.engineSound) {
        const sound = car.vehicle.engineSound;
        const passingRevs = Math.min(1, .35 + car.speed * 3.6 / car.vehicle.topSpeed);
        this.tuneMotor(sound, passingRevs, c.currentTime, 0, 1 + .18 * Math.tanh(gap / 5));
        motor = 2 * sound.gain / (1 + (gap / 16) ** 2);
      }
      this.engineGain!.gain.setTargetAtTime(motor, c.currentTime, .03);
      const slide = race.longboard.pose.slide;
      const impact = traffic?.fall ? Math.exp(-12 * (race.elapsed - traffic.fall.startedAt)) : 0;
      this.noiseFilter!.frequency.setTargetAtTime(impact ? 180 + 1600 * impact : 560 + load * 380 + slide * 650, c.currentTime, impact ? .015 : .08);
      this.noiseGain!.gain.setTargetAtTime(load * (.43 + .61 * slide) + 3 * impact, c.currentTime, impact ? .01 : .08);
    } else if (race.isAircraft) {
      // Reuse the two engine voices and the filtered noise loop for turbine and airflow.
      if (this.engine!.type !== 'sawtooth') this.engine!.type = 'sawtooth';
      this.engineFilter?.frequency.setTargetAtTime(680, c.currentTime, .08);
      this.engine!.frequency.setTargetAtTime(38 + revs * 46 + boost * 13, c.currentTime, 0.18);
      this.overtone!.frequency.setTargetAtTime(220 + revs * 285 + boost * 85, c.currentTime, 0.25);
      this.engineGain!.gain.setTargetAtTime(race.isMagicRide ? 0 : 0.026 + revs * 0.017 + boost * 0.012, c.currentTime, 0.1);
      this.noiseFilter!.frequency.setTargetAtTime(310 + revs * 820 + boost * 430, c.currentTime, 0.16);
      this.noiseGain!.gain.setTargetAtTime(0.32 + revs * .72 + boost * 0.36, c.currentTime, 0.16);
      if (race.splits.length > this.lastGate) {
        const missed = race.splits.at(-1)!.missed;
        this.beep(missed ? 260 : 760, 0.19, missed ? 145 : 1140);
      }
      this.lastGate = race.splits.length;
    } else {
      if (combustionCar) this.tuneCar(race, revs, c.currentTime, boost);
      else {
        const sound = race.vehicle.engineSound!;
        // A single-speed electric drive has the same pitch at the same road
        // speed in either direction. Throttle and nitro only change its level.
        const electric = race.vehicle.electric;
        const rpm = electric && race.gear < 0 ? Math.abs(race.speed) * 3.6 / race.vehicle.topSpeed
          : race.gear > 1 ? .55 + .45 * revs : revs;
        this.tuneMotor(sound, rpm, c.currentTime, electric ? 0 : boost);
        const level = electric ? Math.min(1, rpm * 12) * (.36 + .64 * race.feedback.engineLoad + .24 * boost)
          : .72 + .35 * rpm + .12 * boost;
        this.engineGain!.gain.setTargetAtTime(sound.gain * level, c.currentTime, .08);
      }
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
      this.speakNote(settings.language === 'en' ? 'Crest ahead, hold steady' : '前方坡顶，稳住起跳方向');
    } else if (race.phase === 'racing' && note && note.distance !== this.lastNote && note.distance - race.distance < 115 && (!jump || note.distance < jump.distance)) {
      this.lastNote = note.distance;
      const rider = race.isLongboard || race.isMTB;
      if (settings.language === 'en') {
        const advice = note.severity > 3 ? 'hold your line' : rider ? 'slow down, brake early' : 'lift, late apex';
        this.speakNote(`${note.direction} ${note.severity}, ${advice}`);
      } else {
        const advice = note.severity > 3 ? '保持路线' : rider ? '减速，提前制动' : '收油，晚切弯';
        this.speakNote(`${note.direction === 'left' ? '左' : '右'}${note.severity}，${advice}`);
      }
    }
  }
  private speakNote(words: string) {
    if (!('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(words);
    utterance.lang = settings.language === 'en' ? 'en-US' : 'zh-CN';
    utterance.rate = 1.2;
    utterance.volume = 0.75;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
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
