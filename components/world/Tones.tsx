import { useEffect, useRef, useState } from 'react';
import { wordRows } from './duel-vocab';
import { Icon } from './Icons';
import { learningEvent } from './learning';
import { compareContour, contour, type PitchCurve } from './tone-contour';
import { captureTone } from './tone-capture';
import './tones.css';

// Each word uses its actual Míng recording, including the speaker's inflections.
const groups = [
  { name: 'Alto y estable', words: '书三七八', hint: 'Mantén la voz alta y pareja hasta el final.' },
  { name: 'Ascendente', words: '茶龙十忙', hint: 'Empieza en la zona media y sube con claridad al final.' },
  { name: 'Baja y sube', words: '狗渴五水', hint: 'En esta sílaba aislada, baja despacio y vuelve a subir.' },
  { name: 'Descendente', words: '坐兔四困', hint: 'Comienza alto y deja caer la voz con decisión.' },
].map((group) => ({ ...group, words: [...group.words].map((zh) => wordRows.find((row) => row[2] === zh)!) }));
type Stage = 'loading' | 'ready' | 'consent' | 'recording' | 'analyzing' | 'unavailable';

function PitchGraph({ guide, attempt }: { guide: PitchCurve; attempt: PitchCurve | null }) {
  const amplitude = Math.max(4, ...guide.map(Math.abs), ...(attempt || []).map(Math.abs));
  const line = (values: number[]) =>
    values
      .map(
        (y, i) =>
          (i ? 'L' : 'M') +
          (7 + (286 * i) / (values.length - 1)).toFixed(1) +
          ' ' +
          (41 - (32 * y) / amplitude).toFixed(1),
      )
      .join(' ');
  return (
    <div className="mt-graph">
      <svg viewBox="0 0 300 82" role="img" aria-label="Altura relativa de la voz en el tiempo">
        <path
          d="M7 9H293 M7 41H293 M7 73H293 M78 9V73 M150 9V73 M222 9V73"
          fill="none"
          stroke="#c4dacc40"
          strokeDasharray="3 5"
        />
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d={line(guide)} stroke="#fdd47d" strokeWidth="4" />
          {attempt && <path d={line(attempt)} stroke="#65eedc" strokeWidth="3.5" strokeDasharray="4 6" />}
        </g>
      </svg>
      <small>
        <span>Modelo</span>
        {attempt && <span>Tu tono</span>}
      </small>
    </div>
  );
}

function ToneWord({ word, tip, next }: { word: (typeof wordRows)[number]; tip: string; next: () => void }) {
  const [, , zh, py, es, , src] = word;
  const audio = useRef<HTMLAudioElement>(null);
  const session = useRef<AbortController | null>(null);
  const [guide, setGuide] = useState<PitchCurve | null>(null);
  const [attempt, setAttempt] = useState<PitchCurve | null>(null);
  const [stage, setStage] = useState<Stage>('loading');
  const [note, setNote] = useState('');
  const [help, setHelp] = useState(false);
  const busy = stage === 'consent' || stage === 'recording' || stage === 'analyzing';

  useEffect(() => {
    const controller = new AbortController();
    const player = audio.current;
    const decode = async () => {
      try {
        const request = await fetch(src, { signal: controller.signal });
        if (!request.ok) throw new Error();
        const buffer = await request.arrayBuffer();
        const offline = new OfflineAudioContext(1, 1, 24000);
        const sample = await offline.decodeAudioData(buffer);
        const value = contour(sample.getChannelData(0), sample.sampleRate);
        if (!value) throw new Error();
        if (!controller.signal.aborted) {
          setGuide(value);
          setStage('ready');
        }
      } catch {
        if (!controller.signal.aborted) {
          setStage('unavailable');
          setNote('Prueba con otra palabra o vuelve a abrir la práctica.');
        }
      }
    };
    void decode();
    const hide = () => {
      if (document.hidden) {
        player?.pause();
        if (session.current) {
          session.current.abort();
          session.current = null;
          setStage('ready');
          setNote('Se detuvo el micrófono al salir.');
        }
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      controller.abort();
      session.current?.abort();
      session.current = null;
      player?.pause();
      document.removeEventListener('visibilitychange', hide);
    };
  }, [src]);

  function listen() {
    const player = audio.current;
    if (!player || busy) return;
    player.currentTime = 0;
    void player.play().catch(() => setNote('No se pudo reproducir el modelo.'));
  }
  async function record() {
    if (session.current) {
      session.current.abort();
      session.current = null;
      setStage('ready');
      setNote('Se canceló la práctica.');
      return;
    }
    if (!guide) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
      setNote('Este navegador no admite la comparación de voz. Puedes seguir escuchando el modelo.');
      return;
    }
    const controller = new AbortController();
    session.current = controller;
    const signal = controller.signal;
    audio.current?.pause();
    setAttempt(null);
    setStage('consent');
    setNote('Permite usar el micrófono para este intento.');
    let mic: MediaStream | undefined;
    let context: AudioContext | undefined;
    const release = () => {
      mic?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    };
    signal.addEventListener('abort', release, { once: true });
    try {
      const ctx = (context = new AudioContext());
      void ctx.resume().catch(() => {});
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, noiseSuppression: true },
        video: false,
      });
      if (signal.aborted) {
        release();
        return;
      }
      // WebKit may record in an audio container it cannot decode again.
      // Read the live mono signal directly. No recording leaves this page.
      const rate = ctx.sampleRate;
      const sample = await captureTone(ctx, mic, signal, () => {
        setStage('recording');
        setNote('Di la palabra una vez.');
      });
      release();
      if (signal.aborted) return;
      setStage('analyzing');
      setNote('Comparando los tonos…');
      const value = contour(sample, rate);
      sample.fill(0);

      if (!value) {
        setNote('No distinguí una sílaba clara. Acércate al micrófono y repítela con menos ruido.');
        return;
      }
      const result = compareContour(guide, value);
      setAttempt(value);
      setNote(
        result.close
          ? 'Tu curva se parece al modelo.'
          : result.change - result.goal > 2.5
            ? 'Tu voz termina más arriba que en el modelo.'
            : result.change - result.goal < -2.5
              ? 'Tu voz termina más abajo que en el modelo.'
              : 'Vuelve a escuchar e imita la curva dorada.',
      );
      learningEvent('voice', zh, result.close, help);
    } catch (error) {
      if (!signal.aborted)
        setNote(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'No se permitió el micrófono. Puedes habilitarlo en el navegador.'
            : 'No se pudo analizar la voz. Prueba otra vez o escucha el modelo.',
        );
    } finally {
      release();
      if (session.current === controller) {
        session.current = null;
        setStage('ready');
      }
    }
  }
  return (
    <>
      <audio ref={audio} src={src} preload="none" />
      <div className="mt-word">
        <button onClick={listen} disabled={busy} aria-label={'Escuchar ' + zh}>
          <Icon name="replay" />
          <b lang="zh-Hans">{zh}</b>
        </button>
        <button aria-pressed={help} aria-label="Ayuda con la palabra" onClick={() => setHelp(!help)}>
          <Icon name="hint" />
        </button>
        <button disabled={busy} onClick={next}>
          Otra palabra
          <Icon name="next" />
        </button>
      </div>
      {help && (
        <small>
          {py} · {es}
        </small>
      )}
      {guide && <PitchGraph guide={guide} attempt={attempt} />}
      <small>{tip}</small>
      <button
        className="mt-mic"
        disabled={!guide || stage === 'analyzing'}
        data-active={stage === 'recording'}
        onClick={record}
      >
        <Icon name="mic" />
        {busy
          ? stage === 'recording'
            ? 'Escuchando · Cancelar'
            : 'Cancelar'
          : stage === 'loading'
            ? 'Preparando modelo…'
            : 'Comparar mi voz'}
      </button>
      {note && (
        <small className="mt-note" role="status">
          {note}
        </small>
      )}
      <small>
        La voz se analiza aquí y se descarta. La comparación estima la melodía de la sílaba. No evalúa la
        pronunciación completa.
      </small>
    </>
  );
}
export function Tones() {
  const [open, setOpen] = useState(false);
  const [tone, setTone] = useState(0);
  const [index, setIndex] = useState(0);
  const current = groups[tone];
  return (
    <div className="mw-tones">
      <button className="mt-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="mic" />
        Practicar tonos
        <Icon name="next" />
      </button>
      {open && (
        <>
          <div className="mt-choices" role="group" aria-label="Elegir tono">
            {groups.map((item, i) => (
              <button
                key={item.name}
                aria-label={'Tono ' + (i + 1) + ' · ' + item.name}
                aria-pressed={tone === i}
                onClick={() => {
                  setTone(i);
                  setIndex(0);
                }}
              >
                {i + 1} {['―', '↗', '∨', '↘'][i]}
              </button>
            ))}
          </div>
          <strong>{current.name}</strong>
          <ToneWord
            key={current.words[index][2]}
            word={current.words[index]}
            tip={current.hint}
            next={() => setIndex((index + 1) % current.words.length)}
          />
        </>
      )}
    </div>
  );
}
