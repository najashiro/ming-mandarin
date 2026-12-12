'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { LinkedChineseText } from '@/components/LinkedChineseText';
import { PinyinText } from '@/components/PinyinText';
import { claimMandarinAudio, SpeakButton, stopMandarinAudio } from '@/components/SpeakButton';
import type { OralTurn } from '@/components/rehearsals/OralRehearsal';
import './place-rehearsal.css';

type PracticeSong = { src: string; title: string; durationSeconds?: number; description?: string };

function SongPractice({ songs }: { songs: PracticeSong[] }) {
  const [selectedSrc, setSelectedSrc] = useState('');
  const song = songs.find(item => item.src === selectedSrc) ?? songs[0];
  const audioRef = useRef<HTMLAudioElement>(null);
  const [loop, setLoop] = useState(false);
  const [hasError, setHasError] = useState(false);
  const titleId = useId();
  const duration = song.durationSeconds && Number.isFinite(song.durationSeconds)
    ? Math.max(0, Math.round(song.durationSeconds)) : undefined;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let releaseFocus: (() => void) | undefined;
    const release = () => { releaseFocus?.(); releaseFocus = undefined; };
    const stop = () => { audio.pause(); release(); };
    const play = () => {
      release();
      audio.playbackRate = 1;
      releaseFocus = claimMandarinAudio(stop);
      setHasError(false);
    };
    const error = () => { release(); setHasError(true); };
    audio.addEventListener('play', play);
    audio.addEventListener('pause', release);
    audio.addEventListener('ended', release);
    audio.addEventListener('error', error);
    return () => {
      audio.removeEventListener('play', play);
      audio.removeEventListener('pause', release);
      audio.removeEventListener('ended', release);
      audio.removeEventListener('error', error);
      stop();
    };
  }, [song.src]);

  return <section id="cancion" className="place-rehearsal-song" aria-labelledby={titleId}>
    <div className="place-rehearsal-song-heading">
      <div>
        <p className="place-rehearsal-eyebrow">La presentación en canción</p>
        <h2 id={titleId}>Canta y practica</h2>
      </div>
      {duration !== undefined && <span className="place-rehearsal-song-duration" aria-label={`Duración: ${duration} segundos`}>{Math.floor(duration / 60)}:{String(duration % 60).padStart(2, '0')}</span>}
    </div>
    {songs.length > 1 ? (
      <label className="place-rehearsal-version">
        <span>Versión</span>
        <select value={song.src} onChange={event => {
          audioRef.current?.pause();
          setHasError(false);
          setSelectedSrc(event.target.value);
        }}>
          {songs.map(item => <option key={item.src} value={item.src}>{item.title}</option>)}
        </select>
      </label>
    ) : <p className="place-rehearsal-song-title">{song.title}</p>}
    {song.description && <p className="place-rehearsal-song-title">{song.description}</p>}
    <audio key={song.src} ref={audioRef} src={song.src} controls preload="none" loop={loop} aria-label={`Escuchar canción: ${song.title}`}>
      Tu navegador no puede reproducir este audio. Puedes descargar la canción.
    </audio>
    <div className="place-rehearsal-song-actions">
      <label className="place-rehearsal-toggle">
        <input type="checkbox" checked={loop} onChange={event => setLoop(event.target.checked)} />
        <span>Repetir canción</span>
      </label>
      <a className="place-rehearsal-download" href={song.src} download={`${song.title}.mp3`}>Descargar canción</a>
    </div>
    {hasError && <p className="place-rehearsal-song-error" role="status">No se pudo cargar la canción. Vuelve a intentarlo o usa la descarga.</p>}
    <p className="place-rehearsal-help">Sigue las frases de abajo para cantar. La melodía te ayuda a memorizar. Usa la versión hablada para practicar los tonos.</p>
  </section>;
}

export function PlaceRehearsal({ turns, returnPath, fullAudioSrc, songs = [] }: {
  turns: OralTurn[];
  returnPath: string;
  fullAudioSrc?: string;
  songs?: PracticeSong[];
}) {
  const [showPinyin, setShowPinyin] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [rate, setRate] = useState(0.8);
  const presentationId = useId();
  const fullAudio = useMemo(() => turns.flatMap(turn => turn.audioSrc ? [turn.audioSrc] : []), [turns]);
  const allPhraseAudioReady = turns.length > 0 && fullAudio.length === turns.length;
  const allAudioReady = Boolean(fullAudioSrc) || allPhraseAudioReady;
  const fullAudioLabel = `Escuchar las ${turns.length} frases de corrido`;

  useEffect(() => () => stopMandarinAudio(), []);

  return <section className="place-rehearsal shell" aria-label="Práctica de la presentación del Puente de los Suspiros">
    <div className="place-rehearsal-tools">
      <div className="place-rehearsal-intro">
        <div>
          <p className="place-rehearsal-eyebrow">{turns.length} frases · Tu presentación</p>
          <h2>Escucha, repite y ensaya</h2>
        </div>
      </div>
      <div className="place-rehearsal-continuous">
        {allAudioReady
          ? <SpeakButton text="Presentación completa" audioSrc={fullAudioSrc || fullAudio} rate={rate} label={fullAudioLabel} ariaLabel={fullAudioLabel} />
          : <button className="audio-button" type="button" disabled>{fullAudioLabel} · En preparación</button>}
        <p className="place-rehearsal-playback-order">
          <span>En orden</span>
          {turns.map((turn, index) => <span key={turn.id}>{index > 0 && <span className="place-rehearsal-order-arrow" aria-hidden="true">→</span>}{String(index + 1).padStart(2, '0')}</span>)}
        </p>
      </div>
      <div className="place-rehearsal-controls" role="group" aria-label="Apoyos para practicar">
        <label className="place-rehearsal-toggle">
          <input type="checkbox" checked={showPinyin} onChange={event => setShowPinyin(event.target.checked)} aria-controls={presentationId} />
          <span>Mostrar pinyin</span>
        </label>
        <label className="place-rehearsal-toggle">
          <input type="checkbox" checked={showTranslation} onChange={event => setShowTranslation(event.target.checked)} aria-controls={presentationId} />
          <span>Mostrar traducción</span>
        </label>
        <label className="place-rehearsal-speed">Velocidad de voz
          <select value={rate} onChange={event => { stopMandarinAudio(); setRate(Number(event.target.value)); }}>
            <option value={0.8}>Lenta · 0.8×</option>
            <option value={1}>Normal · 1×</option>
          </select>
        </label>
      </div>
      <p className="place-rehearsal-help">Escucha una frase y repítela en voz alta. Después, oculta los apoyos para practicar de memoria.</p>
    </div>

    {songs.length > 0 && <SongPractice songs={songs} />}

    <p className="place-rehearsal-names">Pronuncia <strong>Barranco</strong> y <strong>Miraflores</strong> en español.</p>

    <ol className="place-rehearsal-list" id={presentationId} role="list" aria-label="Frases de la presentación en orden">
      {turns.map((turn, index) => <li className="place-rehearsal-card" id={turn.id} key={turn.id}>
        <div className="place-rehearsal-card-heading">
          <span className="place-rehearsal-number" aria-label={`Frase ${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
          {turn.audioSrc
            ? <SpeakButton text={turn.hanzi} audioSrc={turn.audioSrc} rate={rate} label="Escuchar" ariaLabel={`Escuchar frase ${index + 1}`} />
            : <button className="audio-button" type="button" disabled aria-label={`Audio de la frase ${index + 1} en preparación`}>Audio en preparación</button>}
        </div>
        <p className="place-rehearsal-hanzi" lang="zh-CN"><LinkedChineseText text={turn.hanzi} returnTo={`${returnPath}#${turn.id}`} newTab /></p>
        {showPinyin && <p className="place-rehearsal-pinyin"><PinyinText>{turn.pinyin}</PinyinText></p>}
        {showTranslation && <p className="place-rehearsal-translation" lang="es">{turn.spanish}</p>}
      </li>)}
    </ol>

    <div className="place-rehearsal-notes">
      <p>Los caracteres con ficha abren su explicación en otra pestaña para que puedas volver a tu presentación.</p>
      <p>Audio de práctica generado con IA.</p>
      {!allPhraseAudioReady && <p role="status">Algunos audios individuales están en preparación.</p>}
    </div>
  </section>;
}
