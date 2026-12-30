// Keep the short PCM buffer in the audio graph until we have every frame.
// The processor never writes any output, even while the mic is active.
const source = `
class ToneInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(Math.ceil(2.9 * sampleRate));
    this.offset = 0;
  }
  process(inputs) {
    const frame = inputs[0][0];
    if (!frame) return true;
    const n = Math.min(this.samples.length - this.offset, frame.length);
    this.samples.set(frame.subarray(0, n), this.offset);
    this.offset += n;
    if (this.offset < this.samples.length) return true;
    this.port.postMessage(this.samples, [this.samples.buffer]);
    return false;
  }
}
registerProcessor('ming-tone', ToneInput);`;

export async function captureTone(
  ctx: AudioContext,
  mic: MediaStream,
  signal: AbortSignal,
  onStart: () => void,
) {
  const input = ctx.createMediaStreamSource(mic);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  mute.connect(ctx.destination);
  let recorder: AudioWorkletNode | undefined;
  if (ctx.audioWorklet) {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    try {
      await ctx.audioWorklet.addModule(url);
      recorder = new AudioWorkletNode(ctx, 'ming-tone');
    } catch {
      // Some WebKit configurations block worklet modules from blob URLs.
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (signal.aborted) throw new Error('cancelled');
  onStart();
  if (recorder) {
    const node = recorder;
    return new Promise<Float32Array>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('timeout')), 4700);
      node.port.onmessage = (event: MessageEvent<Float32Array>) => {
        clearTimeout(timer);
        resolve(event.data);
      };
      const stop = () => {
        clearTimeout(timer);
        reject(new Error('cancelled'));
      };
      signal.addEventListener('abort', stop, { once: true });
      node.onprocessorerror = stop;
      input.connect(node).connect(mute);
    }).finally(() => {
      node.disconnect();
      node.port.close();
    });
  }
  const analyzer = ctx.createAnalyser();
  analyzer.fftSize = 16384;
  input.connect(analyzer).connect(mute);
  const sample = new Float32Array(Math.ceil(2.9 * ctx.sampleRate));
  const frame = new Float32Array(analyzer.fftSize);
  let n = 0;
  return new Promise<Float32Array>((resolve, reject) => {
    const start = performance.now(),
      first = ctx.currentTime;
    const id = window.setInterval(() => {
      const end = Math.min(sample.length, Math.round((ctx.currentTime - first) * ctx.sampleRate));
      if (end > n) {
        analyzer.getFloatTimeDomainData(frame);
        const count = Math.min(frame.length, end - n);
        sample.set(frame.subarray(frame.length - count), end - count);
        n = end;
      }
      if (n === sample.length || performance.now() - start > 3300) {
        clearInterval(id);
        resolve(sample);
      }
    }, 40);
    signal.addEventListener(
      'abort',
      () => {
        clearInterval(id);
        reject(new Error('cancelled'));
      },
      { once: true },
    );
  }).finally(() => frame.fill(0));
}
