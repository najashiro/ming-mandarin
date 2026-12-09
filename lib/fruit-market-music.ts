'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type MarketMusicStatus = 'idle' | 'starting' | 'playing' | 'paused' | 'blocked' | 'unavailable';
export type MarketMusicNote = {
  time: number; duration: number; midi: number; velocity: number; pan: number;
  instrument: 'string' | 'flute' | 'bell';
};
export const MARKET_MUSIC_SECONDS = 64 * 60 / 76;
const beat = 60 / 76;
const backgroundGain = 0.34;
const duckRatio = 0.12;

/** Original sixteen-bar D-pentatonic miniature, with three arranged responses. */
export function createMarketMusicScore(variation = 0): MarketMusicNote[] {
  const answer = ((Math.trunc(variation) % 3) + 3) % 3;
  const chords = [
    [50, 57, 62, 66, 69], [47, 54, 59, 62, 66],
    [54, 59, 62, 66, 69], [45, 52, 57, 59, 64],
  ];
  const harmony = [0, 0, 1, 1, 2, 2, 3, 3, 0, 0, 1, 1, 3, 2, 0, 0];
  const melody: Array<Array<[number, number, number]>> = [
    [[1, 74, 1.7]], [[0, 76, .8], [1, 78, 1.5], [3, 76, .8]],
    [[1, 74, 2.1]], [[.5, 71, 1.6]], [],
    [[0, 78, 1.6], [2, 81, 1.4]], [[1, 78, 1], [2.5, 76, 1.1]], [[.5, 74, 2.7]],
    [], [[.5, 69, 1], [2, 74, 1.6]], [[1, 76, 1.6]], [[.5, 74, 2.1]],
    [[1, 71, 1.1], [2.5, 69, 1]], [[0, 74, 1.5], [2, 76, 1.4]],
    [[.5, 74, 2.6]], [],
  ];
  const notes: MarketMusicNote[] = [];
  harmony.forEach((chordIndex, bar) => {
    const chord = chords[chordIndex];
    const order = answer === 1 && bar % 2 ? [0, 2, 1, 4, 3] : [0, 1, 3, 2, 4];
    [0, .75, 1.5, 2.5, 3.25].forEach((offset, index) => {
      // The last bar breathes before returning to the opening bass note.
      if (bar === 15 && index > 2) return;
      notes.push({ time: (bar * 4 + offset) * beat, duration: index === 0 ? 3.4 : 2.7,
        midi: chord[order[index]], velocity: (index === 0 ? .52 : .34) * (bar % 2 ? .94 : 1),
        pan: index === 0 ? -.12 : index % 2 ? -.38 : .34, instrument: 'string' });
    });
    melody[bar].forEach(([offset, note, length], index) => {
      if (answer === 2 && bar === 11) return;
      const midi = answer === 1 && bar === 5 && index === 1 ? 78 : note;
      notes.push({ time: (bar * 4 + offset) * beat, duration: length * beat,
        midi, velocity: .13, pan: .16, instrument: 'flute' });
    });
    if ([0, 4, 8, 12].includes(bar)) notes.push({ time: (bar * 4 + .12) * beat,
      duration: 2.2, midi: bar === 4 ? 78 : bar === 12 ? 76 : 74,
      velocity: .055, pan: -.24, instrument: 'bell' });
  });
  return notes.sort((a, b) => a.time - b.time);
}

type MusicGraph = ReturnType<typeof createMusicGraph>;
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** A local resonant string; no sample downloads or microphone input. */
function stringBuffer(context: BaseAudioContext, midi: number, duration: number) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
  const samples = buffer.getChannelData(0);
  const period = Math.max(2, Math.round(context.sampleRate / frequency(midi)));
  let random = midi * 1709 + 53;
  for (let index = 0; index < period; index++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    samples[index] = (random / 4294967296 * 2 - 1) * .8;
  }
  let mean = 0;
  for (let index = 0; index < period; index++) mean += samples[index] / period;
  for (let index = 0; index < period; index++) samples[index] -= mean;
  const damping = Math.pow(.008, 1 / (frequency(midi) * duration));
  for (let index = period; index < samples.length; index++) {
    samples[index] = damping * .5 * (samples[index - period] + samples[index - period + 1]);
  }
  return buffer;
}

/** Exported for offline signal verification using a real OfflineAudioContext. */
export function createMusicGraph(context: BaseAudioContext) {
  const bus = context.createGain();
  const tone = context.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3800; tone.Q.value = .45;
  const master = context.createGain(); master.gain.value = 0;
  const delay = context.createDelay(1); delay.delayTime.value = beat * .75;
  const echoTone = context.createBiquadFilter(); echoTone.type = 'lowpass'; echoTone.frequency.value = 1700;
  const feedback = context.createGain(); feedback.gain.value = .17;
  const wet = context.createGain(); wet.gain.value = .16;
  bus.connect(tone); tone.connect(master); master.connect(context.destination);
  bus.connect(delay); delay.connect(echoTone); echoTone.connect(feedback); feedback.connect(delay);
  echoTone.connect(wet); wet.connect(master);
  const cache = new Map<string, AudioBuffer>();
  const sources = new Set<AudioScheduledSourceNode>();
  const voiceNodes = new Set<AudioNode>();
  const remember = (source: AudioScheduledSourceNode, nodes: AudioNode[]) => {
    sources.add(source); nodes.forEach(node => voiceNodes.add(node));
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      nodes.forEach(node => { node.disconnect(); voiceNodes.delete(node); });
    };
  };
  // A barely audible, band-limited breeze underneath the acoustic textures.
  const breezeBuffer = context.createBuffer(1, context.sampleRate * 8, context.sampleRate);
  const breezeSamples = breezeBuffer.getChannelData(0);
  let noiseSeed = 9217;
  for (let index = 0; index < breezeSamples.length; index++) {
    noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0;
    breezeSamples[index] = noiseSeed / 2147483648 - 1;
  }
  const breeze = context.createBufferSource(); breeze.buffer = breezeBuffer; breeze.loop = true;
  const breezeFilter = context.createBiquadFilter(); breezeFilter.type = 'bandpass'; breezeFilter.frequency.value = 520; breezeFilter.Q.value = .3;
  const breezeLevel = context.createGain(); breezeLevel.gain.value = .006;
  const breezeMotion = context.createOscillator(); breezeMotion.frequency.value = .055;
  const breezeDepth = context.createGain(); breezeDepth.gain.value = .002;
  breeze.connect(breezeFilter); breezeFilter.connect(breezeLevel); breezeLevel.connect(bus);
  breezeMotion.connect(breezeDepth); breezeDepth.connect(breezeLevel.gain);
  remember(breeze, [breezeFilter, breezeLevel]); remember(breezeMotion, [breezeDepth]);
  breeze.start(); breezeMotion.start();
  function note(note: MarketMusicNote, time: number) {
    const envelope = context.createGain(); const pan = context.createStereoPanner(); pan.pan.value = note.pan;
    envelope.connect(pan); pan.connect(bus);
    const end = time + note.duration;
    envelope.gain.setValueAtTime(0, time);
    if (note.instrument === 'string') {
      const source = context.createBufferSource();
      const key = `${note.midi}:${note.duration}`;
      let buffer = cache.get(key);
      if (!buffer) { buffer = stringBuffer(context, note.midi, note.duration); cache.set(key, buffer); }
      source.buffer = buffer; source.connect(envelope);
      envelope.gain.linearRampToValueAtTime(note.velocity, time + .009);
      envelope.gain.setTargetAtTime(.0001, time + .04, note.duration * .36);
      envelope.gain.linearRampToValueAtTime(0, end);
      remember(source, [envelope, pan]); source.start(time); source.stop(end);
    } else {
      // A rounded fundamental with a quiet second partial, and breath-shaped attack.
      const fundamental = context.createOscillator(); fundamental.type = 'sine';
      fundamental.frequency.setValueAtTime(frequency(note.midi), time);
      const overtone = context.createOscillator(); overtone.type = 'sine';
      overtone.frequency.value = frequency(note.midi) * (note.instrument === 'bell' ? 2.01 : 2);
      const partial = context.createGain(); partial.gain.value = note.instrument === 'bell' ? .22 : .07;
      fundamental.connect(envelope); overtone.connect(partial); partial.connect(envelope);
      if (note.instrument === 'flute') {
        const vibrato = context.createOscillator(); vibrato.frequency.value = 4.6;
        const depth = context.createGain(); depth.gain.setValueAtTime(0, time);
        depth.gain.linearRampToValueAtTime(1.7, time + Math.min(.7, note.duration / 2));
        vibrato.connect(depth); depth.connect(fundamental.frequency);
        remember(vibrato, [depth]); vibrato.start(time); vibrato.stop(end + .1);
        envelope.gain.linearRampToValueAtTime(note.velocity, time + .14);
        envelope.gain.linearRampToValueAtTime(note.velocity * .82, time + note.duration * .58);
        envelope.gain.linearRampToValueAtTime(0, end);
      } else {
        envelope.gain.linearRampToValueAtTime(note.velocity, time + .008);
        envelope.gain.exponentialRampToValueAtTime(.0001, end);
      }
      // The main oscillator owns the shared envelope; all nodes disconnect on end.
      remember(fundamental, [envelope, pan]); remember(overtone, [partial]);
      fundamental.start(time); overtone.start(time); fundamental.stop(end + .1); overtone.stop(end);
    }
  }
  function setDucked(ducked: boolean, fadeIn = false) {
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(backgroundGain * (ducked ? duckRatio : 1), now, ducked ? .055 : fadeIn ? .65 : .8);
  }
  function dispose() {
    sources.forEach(source => { source.onended = null; try { source.stop(); } catch { /* Already ended. */ } source.disconnect(); });
    sources.clear(); voiceNodes.forEach(node => node.disconnect()); voiceNodes.clear(); cache.clear();
    [bus, tone, master, delay, echoTone, feedback, wet].forEach(node => node.disconnect());
  }
  return { note, setDucked, dispose };
}

type Runtime = { context: AudioContext; graph: MusicGraph; timer: ReturnType<typeof setTimeout> | null; nextLoop: number; index: number; score: MarketMusicNote[]; variation: number };

/** Start from the entry click. Hidden pages suspend both Web Audio and scheduling. */
export function useMarketMusic(enabled: boolean, ducked: boolean) {
  const [status, setStatus] = useState<MarketMusicStatus>('idle');
  const runtime = useRef<Runtime | null>(null);
  const requested = useRef(false);
  const mounted = useRef(true);
  const preferences = useRef({ enabled, ducked });
  const operation = useRef(0);

  const pause = useCallback((next: MarketMusicStatus = 'paused') => {
    operation.current++;
    const live = runtime.current;
    if (live?.timer) { clearTimeout(live.timer); live.timer = null; }
    if (live && live.context.state !== 'closed') void live.context.suspend().catch(() => {});
    if (mounted.current) setStatus(next);
  }, []);

  const resume = useCallback((unlock = false) => {
    if (!requested.current || (!preferences.current.enabled && !unlock) || document.hidden) return;
    const playing = runtime.current;
    if (playing?.context.state === 'running' && playing.timer && preferences.current.enabled) return;
    const run = ++operation.current;
    let live = runtime.current;
    if (!live) {
      const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) { setStatus('unavailable'); return; }
      try {
        const context = new AudioContextClass({ latencyHint: 'playback' });
        live = { context, graph: createMusicGraph(context), timer: null, nextLoop: .12, index: 0, score: createMarketMusicScore(), variation: 0 };
        runtime.current = live;
      } catch { setStatus('unavailable'); return; }
    }
    const current = live;
    setStatus('starting');
    // Calling resume synchronously inside start retains the iOS user activation.
    void current.context.resume().then(() => {
      if (!mounted.current || run !== operation.current || runtime.current !== current) return;
      if (current.context.state !== 'running') { setStatus('blocked'); return; }
      if (!preferences.current.enabled) {
        void current.context.suspend().catch(() => {}); setStatus('paused'); return;
      }
      current.graph.setDucked(preferences.current.ducked, true);
      setStatus('playing');
      if (current.timer) clearTimeout(current.timer);
      const schedule = () => {
        current.timer = null;
        if (run !== operation.current || document.hidden || !preferences.current.enabled) return;
        const now = current.context.currentTime;
        while (current.nextLoop + current.score[current.index].time < now + .8) {
          const next = current.score[current.index];
          const time = current.nextLoop + next.time;
          // A delayed browser timer must not burst all missed notes at once.
          if (time >= now - .06) current.graph.note(next, Math.max(now + .01, time));
          current.index++;
          if (current.index === current.score.length) {
            current.index = 0; current.nextLoop += MARKET_MUSIC_SECONDS;
            current.score = createMarketMusicScore(++current.variation);
          }
        }
        current.timer = setTimeout(schedule, 180);
      };
      schedule();
    }).catch(() => { if (mounted.current && run === operation.current) setStatus('blocked'); });
  }, []);

  const start = useCallback(() => { requested.current = true; resume(true); }, [resume]);
  const stop = useCallback(() => { requested.current = false; pause('idle'); }, [pause]);

  useEffect(() => {
    preferences.current = { enabled, ducked };
    runtime.current?.graph.setDucked(ducked);
  }, [enabled, ducked]);
  useEffect(() => {
    if (!enabled) pause();
    else if (requested.current) resume();
  }, [enabled, pause, resume]);
  useEffect(() => {
    mounted.current = true;
    const visibility = () => { if (document.hidden) pause(); else resume(); };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', visibility);
      const live = runtime.current; runtime.current = null;
      if (live?.timer) clearTimeout(live.timer);
      live?.graph.dispose();
      if (live && live.context.state !== 'closed') void live.context.close().catch(() => {});
    };
  }, [pause, resume]);
  return { start, stop, status };
}
