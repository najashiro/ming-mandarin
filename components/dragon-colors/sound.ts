import type { DragonStage } from './mural-art';

const effects = '/audio/dragon-colors/effects/';
const petClips = { cat: effects + 'cat.mp3', dog: effects + 'dog.mp3' };
export type PetSound = keyof typeof petClips;
export const DRAGON_GROWL: Record<DragonStage, string> = {
  hatchling: effects + 'growl-hatchling.mp3',
  young: effects + 'growl-young.mp3',
  master: effects + 'growl-master.mp3',
};
export const DRAGON_THANKS = '/audio/mandarin/l1-s-thanks.mp3';

const soundtrack = '/audio/dragon-colors/tejados.mp3';
const musicLevel = { street: 0.384, dialogue: 0.072 };

type PlayingLine = {
  sources: AudioBufferSourceNode[];
  kind: 'speech' | 'pet' | 'finale';
  waiters: Array<() => void>;
  timer?: number;
  resolve: (completed: boolean) => void;
  reject: (error: unknown) => void;
};

export function createDragonSound() {
  let context: AudioContext | undefined;
  let music: HTMLAudioElement | undefined;
  let musicGain: GainNode | undefined;
  let currentLine: PlayingLine | undefined;
  let interruption = 0;
  let musicEnabled = false;
  let speaking = false;
  let disposed = false;
  const clips = new Map<string, Promise<AudioBuffer>>();
  const requests = new AbortController();

  function getContext() {
    context ??= new AudioContext();
    return context;
  }

  function unlock() {
    if (disposed) return;
    const audio = getContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  }

  function balance() {
    if (!context || !musicGain) return;
    const level = speaking ? musicLevel.dialogue : musicLevel.street;
    musicGain.gain.setTargetAtTime(level, context.currentTime, speaking ? 0.04 : 0.2);
  }

  function finishLine(line: PlayingLine, completed: boolean, error?: unknown) {
    if (line !== currentLine) return;
    currentLine = undefined;
    window.clearTimeout(line.timer);
    for (const source of line.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    speaking = false;
    balance();
    if (error === undefined) line.resolve(completed); else line.reject(error);
    line.waiters.forEach(resume => resume());
  }

  function stopVoice() {
    interruption++;
    if (currentLine) finishLine(currentLine, false);
  }

  function setMusic(enabled: boolean) {
    if (disposed) return;
    musicEnabled = enabled;
    if (!enabled || document.hidden) {
      music?.pause();
      return;
    }
    const audio = getContext();
    if (!music) {
      music = new Audio(soundtrack);
      music.loop = true;
      musicGain = audio.createGain();
      musicGain.gain.value = speaking ? musicLevel.dialogue : musicLevel.street;
      audio.createMediaElementSource(music).connect(musicGain).connect(audio.destination);
    }
    // Start both within the activating gesture. Subsequent gestures can retry
    // after an interruption on iOS, even if the switch was already enabled.
    unlock();
    if (music.paused) void music.play().catch(() => {});
  }

  function loadClip(url: string, audio: AudioContext) {
    let clip = clips.get(url);
    if (!clip) {
      clip = fetch(url, { signal: requests.signal })
        .then(response => {
          if (!response.ok) {
            const transient = response.status === 408 || response.status === 429 || response.status >= 500;
            throw new DOMException('No se pudo cargar el sonido.', transient ? 'NetworkError' : 'NotSupportedError');
          }
          return response.arrayBuffer();
        })
        .then(bytes => audio.decodeAudioData(bytes))
        .catch(error => {
          if (clips.get(url) === clip) clips.delete(url);
          throw error;
        });
      clips.set(url, clip);
    }
    return clip;
  }

  function play(urls: string[], kind: PlayingLine['kind']): Promise<boolean> {
    const audio = getContext();
    return new Promise<boolean>((resolve, reject) => {
      const line: PlayingLine = { kind, sources: [], waiters: [], resolve, reject };
      currentLine = line;
      const fail = () => finishLine(line, false, new Error('No se pudo reproducir el sonido.'));
      line.timer = window.setTimeout(() => {
        // An unresponsive fetch or AudioContext must not hold the next cue indefinitely.
        urls.forEach(url => clips.delete(url));
        fail();
      }, 8000);
      const ready = audio.state === 'running' ? Promise.resolve() : audio.resume();
      void Promise.all([Promise.all(urls.map(url => loadClip(url, audio))), ready])
        .then(([buffers]) => {
          if (currentLine !== line) return;
          speaking = kind !== 'pet';
          balance();
          let when = audio.currentTime;
          for (const [index, buffer] of buffers.entries()) {
            const source = audio.createBufferSource();
            source.buffer = buffer;
            source.connect(audio.destination);
            if (index === buffers.length - 1) source.onended = () => finishLine(line, true);
            source.start(when);
            line.sources.push(source);
            when += buffer.duration + 0.09;
          }
          // WebKit may suspend an output device without delivering the final ended event.
          window.clearTimeout(line.timer);
          line.timer = window.setTimeout(fail, (when - audio.currentTime) * 1000 + 2500);
        })
        .catch(error => finishLine(line, false, error));
    });
  }

  async function speakLine(urls: string[]): Promise<void> {
    stopVoice();
    if (!disposed && !document.hidden && urls.length) await play(urls, 'speech');
  }

  function speak(url: string) { return speakLine([url]); }

  function stopPetSound() {
    if (currentLine?.kind === 'pet') finishLine(currentLine, false);
  }

  function tryPetSound(pet: PetSound) {
    if (disposed || document.hidden || context?.state !== 'running' || currentLine) return false;
    void play([petClips[pet]], 'pet').catch(() => {});
    return true;
  }

  function tryNeighborVoice(url: string) {
    if (disposed || document.hidden || !context || (currentLine && currentLine.kind !== 'pet')) return false;
    void speak(url).catch(() => {});
    return true;
  }

  function prepareFinale(stage: DragonStage) {
    if (disposed) return;
    const audio = getContext();
    for (const url of [DRAGON_GROWL[stage], DRAGON_THANKS]) void loadClip(url, audio).catch(() => {});
  }

  async function speakFinaleCue(url: string): Promise<boolean> {
    const token = interruption;
    stopPetSound();
    const previous = currentLine;
    if (previous) await new Promise<void>(resume => previous.waiters.push(resume));
    for (let attempt = 0; attempt < 2; attempt++) {
      if (disposed || document.hidden || token !== interruption || currentLine) return false;
      try {
        return await play([url], 'finale');
      } catch (error) {
        // Retry a transient network failure once. Unsupported media and missing files
        // cannot be recovered during the game and must not trap the dragon on the ground.
        const retryable = error instanceof TypeError || (error instanceof Error && error.name === 'NetworkError');
        if (!retryable) break;
      }
    }
    return true;
  }

  function onVisibility() {
    if (document.hidden) stopVoice();
    setMusic(musicEnabled);
  }
  document.addEventListener('visibilitychange', onVisibility);

  function dispose() {
    if (disposed) return;
    disposed = true;
    document.removeEventListener('visibilitychange', onVisibility);
    stopVoice();
    requests.abort();
    clips.clear();
    if (music) {
      music.pause();
      music.removeAttribute('src');
      music.load();
    }
    if (context) void context.close().catch(() => {});
  }

  return { unlock, setMusic, speak, speakLine, tryNeighborVoice, tryPetSound, stopPetSound,
    prepareFinale, speakFinaleCue, stopVoice, dispose };
}
