'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { MingIcon } from '../MingIcon';
import { PHRASE_GUIDE, type PhraseGuideEntry } from './phrase-guide';
import './phrase-help.css';

type Props = {
  open: boolean;
  initialScene?: string;
  onClose: () => void;
  play: (clips: string[]) => Promise<void>;
  stop: () => void;
};

function GuideDialog({ onClose, play, stop, initialScene = 'order' }: Omit<Props, 'open'>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLElement>(null);
  const titleId = useId();
  const sceneTitleId = useId();
  const request = useRef({ sequence: 0 });
  const [scene, setScene] = useState(() => Math.max(0, PHRASE_GUIDE.findIndex(group => group.id === initialScene)));
  const [playing, setPlaying] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const group = PHRASE_GUIDE[scene];

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const opener = document.activeElement;
    const playback = request.current;
    node.showModal();
    return () => {
      playback.sequence++;
      if (node.open) node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  function showScene(index: number) {
    if (index === scene) return;
    request.current.sequence++;
    stop();
    setPlaying(null);
    setAudioError(null);
    setScene(index);
    if (page.current) page.current.scrollTop = 0;
  }

  async function listen(key: string, entry: PhraseGuideEntry) {
    const current = ++request.current.sequence;
    setAudioError(null);
    setPlaying(key);
    try {
      await play(entry.clips);
    } catch {
      if (request.current.sequence === current) setAudioError(key);
    } finally {
      if (request.current.sequence === current) setPlaying(null);
    }
  }

  return <dialog ref={dialog} className="dc-guide" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="dc-guide__panel">
      <header className="dc-guide__header">
        <h2 id={titleId}>Ayuda de frases</h2>
        <button type="button" className="dc-guide__close" aria-label="Cerrar ayuda" onClick={onClose}>
          Cerrar <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3 3 10 10M13 3 3 13" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
        </button>
      </header>
      <div className="dc-guide__layout">
        <nav className="dc-guide__index" aria-label="Escenas de la guía">
          {PHRASE_GUIDE.map((item, index) => <button type="button" key={item.id} onClick={() => showScene(index)}
            aria-current={scene === index ? 'true' : undefined}>{item.title}</button>)}
        </nav>
        <label className="dc-guide__picker"><span>Escena</span>
          <select value={group.id} onChange={event => {
            const index = PHRASE_GUIDE.findIndex(item => item.id === event.target.value);
            if (index !== -1) showScene(index);
          }}>{PHRASE_GUIDE.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
        </label>
        <section className="dc-guide__page" aria-labelledby={sceneTitleId} ref={page} tabIndex={0}>
          <h3 className="dc-guide__scene-title" id={sceneTitleId}>{group.title}</h3>
          {group.note && <p className="dc-guide__note">{group.note}</p>}
          <ul className="dc-guide__entries">
            {group.entries.map((entry, index) => {
              const key = group.id + '-' + index;
              return <li key={key} className="dc-guide__entry">
                <div className="dc-guide__copy">
                  {entry.speaker && <small className="dc-guide__speaker">{entry.speaker}</small>}
                  <div className="dc-guide__written">
                    {entry.swatch && <i aria-hidden="true" style={{ backgroundColor: entry.swatch }}/>}
                    <strong lang="zh-CN">{entry.hanzi}</strong>
                  </div>
                  <span className="dc-guide__pinyin" lang="zh-Latn">{entry.pinyin}</span>
                  <span className="dc-guide__meaning">{entry.spanish}</span>
                </div>
                {entry.clips.length > 0 && <button type="button" className="dc-guide__listen" data-playing={playing === key}
                  title="Escuchar" aria-label={'Escuchar ' + entry.hanzi} onClick={() => void listen(key, entry)}>
                  <MingIcon name="sound" width={21} height={21}/>
                </button>}
                {audioError === key && <span className="dc-guide__error" role="status">No se pudo reproducir. Toca el altavoz para reintentar.</span>}
              </li>;
            })}
          </ul>
        </section>
      </div>
    </div>
  </dialog>;
}

export function PhraseHelp({ open, initialScene, onClose, play, stop }: Props) {
  return open ? <GuideDialog initialScene={initialScene} onClose={onClose} play={play} stop={stop}/> : null;
}
