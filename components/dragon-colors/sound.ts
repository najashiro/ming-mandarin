const soundtrack = '/audio/dragon-colors/tejados.mp3';

type PlayingLine = {
  sources: AudioBufferSourceNode[];
  resolve: () => void;
  reject: (error: unknown) => void;
};

export function createDragonSound() {
  let context: AudioContext | undefined;
  let music: HTMLAudioElement | undefined;
  let musicGain: GainNode | undefined;
  let currentLine: PlayingLine | undefined;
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
    const level = speaking ? 0.09 : 0.48;
    musicGain.gain.setTargetAtTime(level, context.currentTime, speaking ? 0.04 : 0.2);
  }

  function finishLine(line: PlayingLine, error?: unknown) {
    if (line !== currentLine) return;
    currentLine = undefined;
    for (const source of line.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    speaking = false;
    balance();
    if (error === undefined) line.resolve(); else line.reject(error);
  }

  function stopVoice() {
    if (currentLine) finishLine(currentLine);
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
      musicGain.gain.value = speaking ? 0.09 : 0.48;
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
          if (!response.ok) throw new Error('No se pudo cargar el diálogo.');
          return response.arrayBuffer();
        })
        .then(bytes => audio.decodeAudioData(bytes))
        .catch(error => { clips.delete(url); throw error; });
      clips.set(url, clip);
    }
    return clip;
  }

  // Resolve when the last syllable finishes, or immediately when a newer line
  // supersedes this one, including while its files are still being fetched.
  async function speakLine(urls: string[]): Promise<void> {
    stopVoice();
    if (disposed || document.hidden || !urls.length) return;
    const audio = getContext();
    const ready = audio.state === 'running' ? Promise.resolve() : audio.resume();
    return new Promise<void>((resolve, reject) => {
      const line: PlayingLine = { sources: [], resolve, reject };
      currentLine = line;
      void Promise.all([Promise.all(urls.map(url => loadClip(url, audio))), ready])
        .then(([buffers]) => {
          if (currentLine !== line) return;
          speaking = true;
          balance();
          let when = audio.currentTime;
          buffers.forEach((buffer, i) => {
            const source = audio.createBufferSource();
            source.buffer = buffer;
            source.connect(audio.destination);
            if (i === buffers.length - 1) source.onended = () => finishLine(line);
            source.start(when);
            line.sources.push(source);
            when += buffer.duration + 0.09;
          });
        })
        .catch(error => finishLine(line, error));
    });
  }

  function speak(url: string) { return speakLine([url]); }

  function tryNeighborVoice(url: string) {
    if (disposed || document.hidden || !context || currentLine) return false;
    void speak(url).catch(() => {});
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

  return { unlock, setMusic, speak, speakLine, tryNeighborVoice, stopVoice, dispose };
}
