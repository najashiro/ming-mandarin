import { avatarLineSource } from './avatar-voice';
import { lines, type LineId } from './lines';
import { npcVoices } from './voices';

export type Voice = 'player' | 'npc';

export function lineSource(key: LineId, voice: Voice) {
  if (voice === 'player' || npcVoices.has(key)) return `/audio/world/${voice}/${key}.mp3`;
  return lines[key].src;
}

// Keep one media element across the entire walk so a tap unlocks that element on iOS.
export function streetAudio(onChange: (key: LineId | null) => void, onError: () => void) {
  const player = new Audio();
  player.preload = 'none';
  let avatar: number | undefined;
  let sequence = 0;
  let watchdog: number | undefined;

  function cancel() {
    sequence++;
    clearTimeout(watchdog);
    player.onended = player.onerror = null;
    player.pause();
  }
  function stop() {
    cancel();
    onChange(null);
  }
  function play(key: LineId, voice: Voice = 'npc', after?: () => void) {
    cancel();
    const token = sequence;
    // Only natural completion or a load failure advances a reply. Closing the
    // scene or stopping playback invalidates any outstanding callbacks.
    const finish = (failed: boolean) => {
      if (token !== sequence) return;
      stop();
      after?.();
      if (failed) onError();
    };
    const fail = () => finish(true);
    player.onended = () => finish(false);
    player.onerror = fail;
    player.src =
      voice === 'player' && avatar !== undefined ? avatarLineSource(key, avatar) : lineSource(key, voice);
    onChange(key);
    // Leave room for the longest reply (under 7 seconds) and network lag if
    // iOS stalls while loading an MP3 and never fires an error.
    if (after) watchdog = window.setTimeout(fail, 14000);
    player.play().catch(fail);
  }
  return {
    play,
    stop,
    setAvatar(index: number) {
      avatar = index;
    },
    dispose() {
      cancel();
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
