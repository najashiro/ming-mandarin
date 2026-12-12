'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { LinkedChineseText } from '@/components/LinkedChineseText';
import { PinyinText } from '@/components/PinyinText';
import { SpeakButton, stopMandarinAudio } from '@/components/SpeakButton';
import type { OralTurn } from '@/components/rehearsals/OralRehearsal';
import './place-rehearsal.css';

export function PlaceRehearsal({ turns, returnPath }: {
  turns: OralTurn[];
  returnPath: string;
}) {
  const [showPinyin, setShowPinyin] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [rate, setRate] = useState(0.8);
  const presentationId = useId();
  const fullAudio = useMemo(() => turns.flatMap(turn => turn.audioSrc ? [turn.audioSrc] : []), [turns]);
  const allAudioReady = turns.length > 0 && fullAudio.length === turns.length;

  useEffect(() => () => stopMandarinAudio(), []);

  return <section className="place-rehearsal shell" aria-label="Práctica de la presentación del Puente de los Suspiros">
    <div className="place-rehearsal-tools">
      <div className="place-rehearsal-intro">
        <div>
          <p className="place-rehearsal-eyebrow">{turns.length} frases · Tu presentación</p>
          <h2>Escucha, repite y ensaya</h2>
        </div>
        {allAudioReady
          ? <SpeakButton text="Presentación completa" audioSrc={fullAudio} rate={rate} label="Escuchar todo" ariaLabel="Escuchar toda la presentación en orden" />
          : <button className="audio-button" type="button" disabled>Escuchar todo · En preparación</button>}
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
        <label className="place-rehearsal-speed">Velocidad
          <select value={rate} onChange={event => { stopMandarinAudio(); setRate(Number(event.target.value)); }}>
            <option value={0.8}>Lenta · 0.8×</option>
            <option value={1}>Normal · 1×</option>
          </select>
        </label>
      </div>
      <p className="place-rehearsal-help">Escucha una frase y repítela en voz alta. Después, oculta los apoyos para practicar de memoria.</p>
    </div>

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
      {!allAudioReady && <p role="status">Algunos audios están en preparación. Podrás escuchar toda la presentación cuando estén disponibles.</p>}
    </div>
  </section>;
}
