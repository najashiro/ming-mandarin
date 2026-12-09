'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { claimMandarinAudio } from '@/components/SpeakButton';
import { marketTextAudio } from '@/lib/fruit-market-audio';

export type MarketVoiceStatus = 'idle' | 'playing' | 'blocked' | 'unavailable' | 'error';

/** Never let an English/default system voice read the Chinese learning text. */
export function isMandarinVoice(voice: Pick<SpeechSynthesisVoice, 'lang'>): boolean {
  return /^(?:zh|cmn)(?:[-_]Hans)?[-_]CN$/i.test(voice.lang);
}

function createAudioElement(): HTMLAudioElement {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  audio.playbackRate = 0.9;
  return audio;
}

function playAudioElement(audio: HTMLAudioElement, src: string, onEnd: () => void, onError: () => void) {
  audio.src = src;
  audio.onended = onEnd;
  audio.onerror = onError;
  return audio.play();
}

/**
 * Call speak once in the entry click to unlock the reusable audio element on
 * iPhone. Later stage transitions reuse it. No network TTS or credentials are
 * shipped to the browser; a verified Chinese system voice is only a fallback.
 */
export function useMarketVoice(enabled: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const releaseRef = useRef<(() => void) | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const runRef = useRef(0);
  const [status, setStatus] = useState<MarketVoiceStatus>('idle');

  const stopMedia = useCallback(() => {
    runRef.current++;
    const audio = audioRef.current;
    if (audio) { audio.onended = null; audio.onerror = null; audio.pause(); }
    if (utteranceRef.current && typeof window !== 'undefined') {
      utteranceRef.current.onend = null;
      utteranceRef.current.onerror = null;
      window.speechSynthesis?.cancel();
      utteranceRef.current = null;
    }
    releaseRef.current?.();
    releaseRef.current = null;
  }, []);
  const stop = useCallback(() => { stopMedia(); setStatus('idle'); }, [stopMedia]);

  useEffect(() => {
    if (!enabled) {
      stopMedia();
      queueMicrotask(() => setStatus('idle'));
    }
    return stopMedia;
  }, [enabled, stopMedia]);

  const speak = useCallback((text: string, sources?: string | string[]) => {
    stop();
    if (!enabled || !text.trim()) return;
    const run = ++runRef.current;
    releaseRef.current = claimMandarinAudio(stop);
    let fallbackStarted = false;
    const complete = (next: MarketVoiceStatus) => {
      if (run !== runRef.current) return;
      releaseRef.current?.();
      releaseRef.current = null;
      setStatus(next);
    };
    const systemFallback = (failure: MarketVoiceStatus) => {
      if (run !== runRef.current || fallbackStarted) return;
      fallbackStarted = true;
      const synthesis = window.speechSynthesis;
      const voice = synthesis?.getVoices().find(isMandarinVoice);
      if (!synthesis || !voice || typeof SpeechSynthesisUtterance === 'undefined') { complete(failure); return; }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      utterance.voice = voice;
      utterance.rate = 0.85;
      utteranceRef.current = utterance;
      utterance.onend = () => { utteranceRef.current = null; complete('idle'); };
      utterance.onerror = event => {
        utteranceRef.current = null;
        complete(event.error === 'not-allowed' ? 'blocked' : 'error');
      };
      setStatus('playing');
      synthesis.speak(utterance);
    };
    const resolved = sources ?? marketTextAudio(text);
    const clips = typeof resolved === 'string' ? [resolved] : resolved ?? [];
    if (!clips.length) { systemFallback('unavailable'); return; }
    // One element retains the user activation from the first click on iOS.
    const audio = audioRef.current ?? createAudioElement();
    audioRef.current = audio;
    let index = 0;
    function playClip() {
      if (run !== runRef.current) return;
      const ended = () => {
        if (run !== runRef.current) return;
        index++;
        if (index < clips.length) playClip();
        else complete('idle');
      };
      setStatus('playing');
      void playAudioElement(audio, clips[index], ended, () => systemFallback('error')).catch((error: unknown) => {
        if (run !== runRef.current) return;
        if (error instanceof DOMException && error.name === 'NotAllowedError') complete('blocked');
        else systemFallback('error');
      });
    }
    playClip();
  }, [enabled, stop]);

  return { speak, stop, status };
}
