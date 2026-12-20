export type RecordingState = 'idle' | 'requesting' | 'recording' | 'paused' | 'saving';

const MAX_BYTES = 256 * 1024 * 1024;
const FPS = 30;

function startRecorder(stream: MediaStream) {
  const formats = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
  // A browser may advertise a format but reject it for this particular stream.
  for (const mimeType of [...formats, undefined]) {
    if (mimeType && MediaRecorder.isTypeSupported?.(mimeType) === false) continue;
    try {
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
      recorder.start(1000);
      return recorder;
    } catch (error) {
      if (!mimeType || !(error instanceof DOMException) || error.name !== 'NotSupportedError') throw error;
    }
  }
  throw new Error('No available recording format');
}

function release(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

/** Owns capture tracks only for the lifetime of one clip. No work on the render loop. */
export class GameRecorder {
  private state: RecordingState = 'idle';
  private generation = 0;
  private recorder?: MediaRecorder;
  private disconnect?: () => void;
  private timer?: ReturnType<typeof setInterval>;
  private elapsed = 0;
  private since = 0;
  private paused = false;

  constructor(
    private readonly update: (state: RecordingState, seconds: number, message?: string) => void,
    private readonly save: (blob: Blob, filename: string) => void,
  ) {}

  get active() { return this.state !== 'idle'; }

  private report(message?: string) {
    const running = this.state === 'recording' ? performance.now() - this.since : 0;
    this.update(this.state, Math.floor((this.elapsed + running) / 1000), message);
  }

  async start(canvas: HTMLCanvasElement, includeHUD: boolean, connectAudio: (stream: MediaStream) => () => void) {
    if (this.active) return;
    this.elapsed = 0;
    this.paused = false;
    if (typeof MediaRecorder === 'undefined') return this.report('浏览器不支持录屏');
    if (includeHUD && !navigator.mediaDevices?.getDisplayMedia) {
      return this.report('当前页面无法共享标签页，请在设置中关闭「录制仪表界面」');
    }
    if (!includeHUD && !canvas.captureStream) return this.report('浏览器不支持录制游戏画面');

    const id = ++this.generation;
    this.state = 'requesting';
    this.report();
    let stream: MediaStream | undefined;
    try {
      if (includeHUD) {
        const options = {
          video: { displaySurface: 'browser', frameRate: { max: FPS } }, audio: false,
          preferCurrentTab: true, monitorTypeSurfaces: 'exclude', surfaceSwitching: 'exclude',
        };
        stream = await navigator.mediaDevices.getDisplayMedia(options);
        if (id !== this.generation) return release(stream);
      } else {
        stream = canvas.captureStream(FPS);
      }
      const video = stream.getVideoTracks()[0];
      if (!video || video.readyState === 'ended') throw new Error('No live video track');
      if (includeHUD && video.getSettings().displaySurface !== 'browser') {
        release(stream);
        this.state = 'idle';
        return this.report('请选择游戏标签页，或在设置中关闭「录制仪表界面」');
      }

      this.disconnect = connectAudio(stream);
      const recorder = this.recorder = startRecorder(stream);
      const chunks: Blob[] = [];
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      let bytes = 0;
      let notice = '';
      video.onended = () => { if (this.recorder === recorder) this.stop(); };
      recorder.ondataavailable = event => {
        if (!event.data.size || id !== this.generation) return;
        chunks.push(event.data);
        bytes += event.data.size;
        if (bytes >= MAX_BYTES && this.state !== 'saving') {
          notice = '已达 256 MB，录屏已自动结束';
          this.stop();
        }
      };
      recorder.onerror = () => {
        notice = '录屏中断，视频可能不完整';
        if (this.recorder === recorder) this.stop();
      };
      // The final dataavailable is delivered after stop() and before this event.
      recorder.onstop = () => {
        if (id !== this.generation) return;
        this.cleanup();
        if (!bytes) return this.report('未录到视频，请稍后重试');
        const type = chunks.find(chunk => chunk.type)?.type || recorder.mimeType;
        const extension = type.toLowerCase().startsWith('video/mp4') ? 'mp4' : 'webm';
        try {
          this.save(new Blob(chunks, { type }), `Dustline-${stamp}.${extension}`);
          this.report(notice || `${extension === 'mp4' ? 'MP4' : 'WebM'} 录屏已生成 · 可在设置中再次下载`);
        } catch {
          this.report('无法下载录屏，请检查浏览器下载权限');
        }
      };
      this.state = 'recording';
      this.since = performance.now();
      this.timer = setInterval(() => this.report(), 1000);
      if (this.paused) this.setPaused(true);
      else this.report();
    } catch (error) {
      if (id !== this.generation) return;
      if (stream && !this.recorder) release(stream);
      this.cleanup();
      this.report(error instanceof DOMException && error.name === 'NotAllowedError'
        ? '未授权共享，录屏未开始' : '无法开始录屏，请检查浏览器支持或降低画质');
    }
  }

  setPaused(paused: boolean) {
    this.paused = paused; // The tab chooser can cause the game to lose focus.
    if (!this.recorder || this.recorder.state === 'inactive') return;
    if (paused && this.state === 'recording') {
      this.recorder.pause();
      this.elapsed += performance.now() - this.since;
      this.state = 'paused';
    } else if (!paused && this.state === 'paused') {
      this.recorder.resume();
      this.since = performance.now();
      this.state = 'recording';
    } else return;
    this.report();
  }

  stop() {
    if (this.state === 'requesting') return this.dispose();
    if (!this.recorder || this.state === 'saving') return;
    if (this.state === 'recording') this.elapsed += performance.now() - this.since;
    this.state = 'saving';
    this.report();
    if (this.recorder.state !== 'inactive') this.recorder.stop();
  }

  private cleanup() {
    clearInterval(this.timer);
    this.disconnect?.();
    this.disconnect = undefined;
    if (this.recorder) release(this.recorder.stream);
    this.recorder = undefined;
    this.state = 'idle';
  }

  dispose() {
    ++this.generation;
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    this.cleanup();
    this.report();
  }
}
