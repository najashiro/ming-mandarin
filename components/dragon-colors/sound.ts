const soundtrack = '/audio/dragon-colors/tejados.mp3';

export function createDragonSound() {
  let context: AudioContext | undefined;
  let music: HTMLAudioElement | undefined;
  let musicGain: GainNode | undefined;
  let voice: AudioBufferSourceNode | undefined;
  let musicEnabled = false;
  let speaking = false;
  let disposed = false;
  let voiceRequest = 0;
  const clips = new Map<string, Promise<AudioBuffer>>();
  const requests = new AbortController();

  function getContext() {
    context ??= new AudioContext();
    return context;
  }

  function balance() {
    if (!context || !musicGain) return;
    const level = speaking ? 0.09 : 0.48;
    musicGain.gain.setTargetAtTime(level, context.currentTime, speaking ? 0.04 : 0.2);
  }

  function stopVoice() {
    voiceRequest++;
    if (voice) {
      voice.onended = null;
      voice.stop();
      voice.disconnect();
      voice = undefined;
    }
    speaking = false;
    balance();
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
    void audio.resume().catch(() => {});
    if (music.paused) void music.play().catch(() => {});
  }

  async function speak(url: string) {
    if (disposed) return;
    stopVoice();
    const current = voiceRequest;
    const audio = getContext();
    const ready = audio.state === 'running' ? Promise.resolve() : audio.resume();
    let clip = clips.get(url);
    if (!clip) {
      clip = fetch(url, { signal: requests.signal })
        .then(response => {
          if (!response.ok) throw new Error('No se pudo cargar la voz del maestro.');
          return response.arrayBuffer();
        })
        .then(bytes => audio.decodeAudioData(bytes))
        .catch(error => { clips.delete(url); throw error; });
      clips.set(url, clip);
    }
    const [buffer] = await Promise.all([clip, ready]);
    if (disposed || current !== voiceRequest || document.hidden) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    voice = source;
    speaking = true;
    balance();
    source.onended = () => {
      source.disconnect();
      if (source !== voice) return;
      voice = undefined;
      speaking = false;
      balance();
    };
    source.start();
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

  return { setMusic, speak, dispose };
}
