import { RallyAudio } from '../src/audio.ts';

// Record the last automation targets without starting Web Audio or a browser.
export function testAudio() {
  const audio = new RallyAudio();
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const connect = (node: unknown) => node;
  const sources: number[] = [], waves: { real: Float32Array; imag: Float32Array }[] = [];
  let oscillators = 0;
  const context = {
    currentTime: 0, sampleRate: 24000,
    createBuffer(channels: number, length: number) {
      return { channels, getChannelData: () => new Float32Array(length) };
    },
    createBufferSource() {
      return { connect, buffer: { channels: 0 }, loop: false, playbackRate: param(), stop() {},
        start() { if (this.loop) sources.push(this.buffer.channels); } };
    },
    createGain: () => ({ gain: { ...param(), value: 1 }, connect }),
    createStereoPanner: () => ({ pan: param(), connect }),
    createBiquadFilter: () => ({ frequency: param(), Q: param(), gain: param(), connect }),
    createPeriodicWave(real: Float32Array, imag: Float32Array) {
      waves.push({ real, imag });
      return { real, imag };
    },
    createOscillator() {
      return { connect, frequency: param(), type: '', start() { oscillators++; },
        setPeriodicWave() { this.type = 'custom'; } };
    },
  };
  audio['create'](context as unknown as AudioContext);
  audio['lastCountdown'] = 0;
  return { audio, context, sources, waves, get oscillators() { return oscillators; } };
}
