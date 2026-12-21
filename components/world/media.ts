import { lines, type LineId } from './lines';

// Keep one media element across the entire walk so a tap unlocks that element on iOS.
export function streetAudio(onChange: (key: LineId | null) => void, onError: () => void) {
  const player = new Audio();
  player.preload = 'none';
  let sequence = 0;
  function stop() {
    sequence++;
    player.pause();
    player.onended = player.onerror = null;
    onChange(null);
  }
  function play(key: LineId) {
    stop();
    const token = sequence;
    const fail = () => {
      if (token === sequence) {
        stop();
        onError();
      }
    };
    player.onended = () => {
      if (token === sequence) stop();
    };
    player.onerror = fail;
    player.src = lines[key].src;
    onChange(key);
    player.play().catch(fail);
  }
  return {
    play,
    stop,
    dispose() {
      sequence++;
      player.onended = player.onerror = null;
      player.pause();
      player.removeAttribute('src');
    },
  };
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type Engine = new () => Recognition;
export function speechEngine() {
  const w = window as Window & { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
export function listen(Engine: Engine, done: (heard: string, error?: string) => void) {
  const input = new Engine();
  let finished = false;
  const end = () => {
    finished = true;
    clearTimeout(timeout);
    input.onend = input.onerror = input.onresult = null;
    try {
      input.abort();
    } catch {
      /* Already stopped by Safari. */
    }
  };
  const finish = (heard: string, error?: string) => {
    if (!finished) {
      end();
      done(heard, error);
    }
  };
  const timeout = window.setTimeout(() => finish('', 'timeout'), 12500);
  input.lang = 'zh-CN';
  input.continuous = false;
  input.interimResults = false;
  input.maxAlternatives = 1;
  input.onresult = (e) => finish(e.results[0]?.[0]?.transcript ?? '');
  input.onerror = (e) => finish('', e.error);
  input.onend = () => finish('');
  try {
    input.start();
  } catch {
    clearTimeout(timeout);
    end();
    throw new Error('speech unavailable');
  }
  return end;
}
