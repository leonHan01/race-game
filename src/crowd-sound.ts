// Bake one short stereo bed per audio context. Groups of fans clap at their
// own tempo, with a softer second impact and a delayed return from the roof.
const beds = new WeakMap<AudioContext, AudioBuffer>();

export function crowdSound(context: AudioContext) {
  const cached = beds.get(context);
  if (cached) return cached;
  const rate = 16000, samples = 6 * rate;
  const buffer = context.createBuffer(2, samples, rate);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  let state = 7129;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let group = 0; group < 56; group++) {
    const pan = random(), volume = .044 + .16 * random() ** 3;
    const tempo = rate * (.22 + random() * .18);
    const start = random() * samples;
    const brightness = .35 + random() * .56;
    const beats = 4 + Math.floor(random() * 7);
    for (let beat = 0; beat < beats; beat++) {
      const onset = Math.floor(start + beat * tempo + random() * 470);
      let low = 0, high = 0;
      const amp = volume * (.55 + .45 * random());
      for (let i = 0; i < 760; i++) {
        high += brightness * (random() * 2 - 1 - high);
        low += .29 * (high - low);
        const decay = 1 - i / 760;
        const envelope = decay * decay * decay * decay * (i < 120 ? 1 : i < 181 ? .35 : .72);
        const impact = amp * envelope * (high - low);
        const j = (onset + i) % samples;
        left[j] += impact * (1 - .8 * pan);
        right[j] += impact * (.2 + .8 * pan);
        left[(j + 1377) % samples] += impact * .15;
        right[(j + 1559) % samples] += impact * .14;
      }
    }
  }
  // Pitch sweeps with strong second and third harmonics above the lower
  // crowd rumble. Wrap tails around the loop rather than clipping a shout.
  const wave = new Float32Array(512);
  for (let i = 0; i < wave.length; i++) {
    const a = i * Math.PI * 2 / wave.length;
    wave[i] = .43 * Math.sin(a) + .72 * Math.sin(2*a) + .58 * Math.sin(3*a) + .22 * Math.sin(4*a);
  }
  for (let n = 0; n < 74; n++) {
    const start = Math.floor(random() * samples), length = Math.floor(rate * (.38 + .82 * random()));
    const base = (139 + 225 * random()) * wave.length / rate;
    const sweep = .14 + random() * .57, pan = random();
    const level = .006 + .018 * random(), vibrato = .14 + .1 * random();
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length, arch = 4 * t * (1 - t);
      phase += base * (1 + sweep * arch + .018 * wave[(vibrato * i) & 511]);
      const voice = wave[phase & 511] * arch * level;
      const j = (start + i) % samples;
      left[j] += voice * (1 - .78 * pan);
      right[j] += voice * (.22 + .78 * pan);
    }
  }
  beds.set(context, buffer);
  return buffer;
}
