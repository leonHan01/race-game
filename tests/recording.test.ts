import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { GameRecorder, type RecordingState } from '../src/recording.ts';
import { RallyAudio } from '../src/audio.ts';

function track(displaySurface = 'browser') {
  return {
    readyState: 'live', onended: () => {}, getSettings: () => ({ displaySurface }),
    stop() { this.readyState = 'ended'; },
  };
}

function capture(surface?: string) {
  const video = track(surface);
  const tracks = [video];
  return {
    video, getVideoTracks: () => [video], getTracks: () => tracks,
    addTrack: (audio: typeof video) => tracks.push(audio),
  };
}

function setup(t: TestContext) {
  const states: { state: RecordingState; seconds: number; message?: string }[] = [];
  const clips: { blob: Blob; name: string }[] = [];
  const sources: ReturnType<typeof capture>[] = [];
  const media: Encoder[] = [];
  const options = { formats: ['video/webm'], fail: false, rejectMP4: false };
  class Encoder {
    static isTypeSupported(type: string) { return options.formats.includes(type); }
    state = 'inactive';
    mimeType: string;
    onstop = () => {};
    onerror = () => {};
    ondataavailable = (_event: { data: Blob }) => {};
    constructor(public stream: MediaStream, config: MediaRecorderOptions) {
      this.mimeType = config.mimeType!;
      media.push(this);
    }
    start(ms: number) {
      assert.equal(ms, 1000);
      if (options.fail) throw new Error('Encoder unavailable');
      if (options.rejectMP4 && this.mimeType.startsWith('video/mp4')) throw new DOMException('', 'NotSupportedError');
      this.state = 'recording';
    }
    pause() { assert.equal(this.state, 'recording'); this.state = 'paused'; }
    resume() { assert.equal(this.state, 'paused'); this.state = 'recording'; }
    stop() { assert.notEqual(this.state, 'inactive'); this.state = 'inactive'; }
    push(text: string) { this.ondataavailable({ data: new Blob([text], { type: this.mimeType }) }); }
  }
  function install(name: string, value: unknown) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  install('MediaRecorder', Encoder);
  const canvas = { captureStream(fps: number) {
    assert.equal(fps, 30);
    const stream = capture();
    sources.push(stream);
    return stream;
  } } as unknown as HTMLCanvasElement;
  const recording = new GameRecorder(
    (state, seconds, message) => states.push({ state, seconds, message }),
    (blob, name) => clips.push({ blob, name }),
  );
  const audio = new RallyAudio();
  const master = { connect: t.mock.fn(), disconnect: t.mock.fn() };
  Object.assign(audio, { master, context: {
    resume() {}, createMediaStreamDestination: () => ({ stream: { getAudioTracks: () => [track()] } }),
  } });
  const start = (hud = false) => recording.start(canvas, hud, stream => audio.connectRecording(stream));
  t.after(() => recording.dispose());
  return { recording, start, states, options, media, clips, sources, master, install };
}

test('canvas recording taps game audio, skips paused time and waits for the last chunk', async t => {
  const { recording, start, media, states, clips, sources, master } = setup(t);
  let clock = 0;
  t.mock.method(performance, 'now', () => clock);
  await start();
  await start();
  assert.equal(sources.length, 1);
  assert.equal(sources[0].getTracks().length, 2);
  assert.equal(master.connect.mock.callCount(), 1);
  media[0].push('first');
  clock = 2200;
  recording.setPaused(true);
  recording.setPaused(true);
  assert.equal(media[0].state, 'paused');
  clock = 6200;
  recording.setPaused(false);
  clock = 7500;
  recording.stop();
  recording.stop();
  assert.equal(states.at(-1)?.seconds, 3);
  assert.equal(states.at(-1)?.state, 'saving');
  assert.equal(clips.length, 0);
  media[0].push('last');
  media[0].onstop();
  assert.equal(await clips[0].blob.text(), 'firstlast');
  assert.match(clips[0].name, /^Dustline-.*\.webm$/);
  assert.ok(sources[0].getTracks().every(item => item.readyState === 'ended'));
  assert.equal(master.disconnect.mock.callCount(), 1);
  assert.equal(recording.active, false);
});

test('failed and empty recordings free both tracks and allow a later MP4 capture', async t => {
  const { recording, start, options, sources, media, clips, states } = setup(t);
  options.fail = true;
  await start();
  assert.equal(recording.active, false);
  assert.ok(sources[0].getTracks().every(item => item.readyState === 'ended'));
  options.fail = false;
  await start();
  recording.stop();
  media[1].onstop();
  assert.equal(clips.length, 0);
  assert.match(states.at(-1)!.message!, /未录到/);
  options.formats = ['video/mp4'];
  await start();
  media[2].push('video');
  sources[2].video.onended();
  assert.equal(media[2].state, 'inactive');
  media[2].onstop();
  assert.match(clips[0].name, /\.mp4$/);
  assert.equal(clips[0].blob.type, 'video/mp4');
});

test('MP4 takes priority over WebM, including when H.264 and AAC are available', async t => {
  const { recording, start, options, media, clips, states } = setup(t);
  const h264 = 'video/mp4;codecs=avc1,mp4a.40.2';
  options.formats.push('video/mp4', h264, 'video/webm;codecs=vp8,opus');
  await start();
  assert.equal(media[0].mimeType, h264);
  media[0].push('video');
  recording.stop();
  media[0].onstop();
  assert.match(clips[0].name, /\.mp4$/);
  assert.equal(clips[0].blob.type, h264);
  assert.match(states.at(-1)!.message!, /MP4/);
});

test('an unavailable MP4 encoder falls back to WebM on the same capture stream', async t => {
  const { recording, start, options, media, clips, sources, states } = setup(t);
  options.formats.push('video/mp4');
  options.rejectMP4 = true;
  await start();
  assert.equal(media[0].mimeType, 'video/mp4');
  assert.equal(media[1].mimeType, 'video/webm');
  assert.equal(sources.length, 1);
  media[1].push('video');
  recording.stop();
  media[1].onstop();
  assert.match(clips[0].name, /\.webm$/);
  assert.equal(clips[0].blob.type, 'video/webm');
  assert.match(states.at(-1)!.message!, /WebM/);
});

test('HUD capture rejects desktop video, handles cancellation and respects focus loss in the chooser', async t => {
  const { recording, start, states, media, install, clips } = setup(t);
  let accept!: (source: ReturnType<typeof capture>) => void;
  install('navigator', { mediaDevices: { getDisplayMedia(options: DisplayMediaStreamOptions) {
    assert.equal(options.audio, false);
    return new Promise(resolve => { accept = resolve; });
  } } });
  const desktop = capture('monitor');
  const first = start(true);
  accept(desktop);
  await first;
  assert.equal(desktop.video.readyState, 'ended');
  assert.match(states.at(-1)!.message!, /标签页/);
  const late = capture();
  const second = start(true);
  recording.stop();
  accept(late);
  await second;
  assert.equal(late.video.readyState, 'ended');
  assert.equal(media.length, 0);
  const tab = capture();
  const third = start(true);
  recording.setPaused(true);
  accept(tab);
  await third;
  assert.equal(media[0].state, 'paused');
  recording.setPaused(false);
  media[0].push('data');
  recording.dispose();
  media[0].onstop();
  assert.equal(clips.length, 0);
  assert.ok(tab.getTracks().every(item => item.readyState === 'ended'));
});

test('missing APIs or denied sharing leave gameplay free to retry', async t => {
  const { recording, start, install, states } = setup(t);
  install('navigator', { mediaDevices: { async getDisplayMedia() { throw new DOMException('', 'NotAllowedError'); } } });
  await start(true);
  assert.match(states.at(-1)!.message!, /未授权/);
  install('MediaRecorder', undefined);
  await start();
  assert.match(states.at(-1)!.message!, /不支持/);
  assert.equal(recording.active, false);
});

test('the byte limit stops the recorder and an encoder failure preserves partial data', async t => {
  const { start, media, states, clips } = setup(t);
  await start();
  const chunk = new Blob(['chunk'], { type: 'video/webm' });
  Object.defineProperty(chunk, 'size', { value: 256 * 1024 * 1024 });
  media[0].ondataavailable({ data: chunk });
  assert.equal(media[0].state, 'inactive');
  media[0].onstop();
  assert.match(states.at(-1)!.message!, /256 MB/);
  await start();
  media[1].push('partial');
  media[1].onerror();
  media[1].onstop();
  assert.equal(await clips[1].blob.text(), 'partial');
  assert.match(states.at(-1)!.message!, /录屏中断/);
});

test('download starts immediately and keeps only the latest retry link', async t => {
  const { UI } = await import('../src/ui/ui.ts');
  const revoked: string[] = [];
  t.mock.method(URL, 'revokeObjectURL', (url: string) => revoked.push(url));
  const link = {
    href: '', download: '', click: t.mock.fn(),
    classList: { add() {}, remove() {} }, removeAttribute() { this.href = ''; },
  };
  const ui = Object.assign(Object.create(UI.prototype), { get: () => link, set() {} });
  ui.downloadRecording(new Blob(['a']), 'a.webm');
  const previous = link.href;
  assert.match(previous, /^blob:/);
  assert.deepEqual(revoked, []);
  ui.downloadRecording(new Blob(['b']), 'b.mp4');
  const latest = link.href;
  assert.deepEqual(revoked, [previous]);
  assert.equal(link.click.mock.callCount(), 2);
  assert.equal(link.download, 'b.mp4');
  ui.clearRecording();
  assert.deepEqual(revoked, [previous, latest]);
  assert.equal(link.href, '');
});
