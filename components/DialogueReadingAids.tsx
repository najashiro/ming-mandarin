'use client';

import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { DialoguePinyinTooltip } from './DialoguePinyinTooltip';
import { dialogueReturnStorageKey } from '@/lib/dialogue-return';
import '@/app/dialogue-reading-aids.css';

type DialoguePosition = {
  rowId: string;
  top: number;
  pinyin: boolean;
  spanish: boolean;
};
type ReadingAids = Pick<DialoguePosition, 'pinyin' | 'spanish'>;
const defaultAids: ReadingAids = { pinyin: true, spanish: false };
type ReadingPosition = { row: HTMLElement; top: number };

function restoreReadingPosition(position: ReadingPosition, space: HTMLDivElement | null) {
  if (!position.row.isConnected || !space) return;
  space.style.height = '0px';
  const delta = position.row.getBoundingClientRect().top - position.top;
  const scrollTop = window.scrollY + delta;
  // Near the end, retain only enough space to avoid clamping when text collapses.
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  space.style.height = `${Math.max(0, Math.ceil(scrollTop - maxScroll))}px`;
  if (Math.abs(delta) > 0.5) window.scrollTo({ top: scrollTop, behavior: 'instant' });
}

export function DialogueReadingAids({ children }: { children: ReactNode }) {
  const reader = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const readingSpace = useRef<HTMLDivElement>(null);
  const pendingReadingPosition = useRef<ReadingPosition | null>(null);
  const [aids, setAids] = useState(defaultAids);
  const currentAids = useRef(defaultAids);
  const forgetSavedPosition = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    let saved: DialoguePosition | undefined = window.history.state?.dialoguePosition;
    if (!saved) {
      try {
        const returned = JSON.parse(sessionStorage.getItem(dialogueReturnStorageKey) ?? 'null');
        if (returned?.path === window.location.pathname && window.location.hash === `#${returned.rowId}` &&
            typeof returned.top === 'number' && typeof returned.pinyin === 'boolean' && typeof returned.spanish === 'boolean') saved = returned;
      } catch { /* Browser history still restores the position when storage is unavailable. */ }
    }
    if (!saved) return;
    const row = document.getElementById(saved.rowId);
    if (!row) return;
    const position = saved;

    // Restore before paint: the aids change the height of every preceding turn.
    const restoredAids = { pinyin: position.pinyin, spanish: position.spanish };
    currentAids.current = restoredAids;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- History restoration must precede scroll measurement and paint.
    setAids(restoredAids);
    const listeners = new AbortController();
    const forgetPosition = () => {
      // Keep the entry for Forward → Back until the reader moves on.
      if (Math.abs(row.getBoundingClientRect().top - position.top) <= 1 &&
          currentAids.current.pinyin === position.pinyin && currentAids.current.spanish === position.spanish) return;
      listeners.abort();
      const state = { ...window.history.state };
      delete state.dialoguePosition;
      window.history.replaceState(state, '');
      try {
        const returned = JSON.parse(sessionStorage.getItem(dialogueReturnStorageKey) ?? 'null');
        if (returned?.path === window.location.pathname && returned.rowId === position.rowId) sessionStorage.removeItem(dialogueReturnStorageKey);
      } catch { /* Session storage is optional. */ }
    };
    forgetSavedPosition.current = forgetPosition;
    const frame = requestAnimationFrame(() => {
      restoreReadingPosition({ row, top: position.top }, readingSpace.current);
      window.addEventListener('scroll', forgetPosition, { passive: true, signal: listeners.signal });
    });
    return () => {
      cancelAnimationFrame(frame);
      listeners.abort();
      forgetSavedPosition.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const position = pendingReadingPosition.current;
    pendingReadingPosition.current = null;
    // Earlier cards change height too. Keep the card being read in place before paint.
    if (position) restoreReadingPosition(position, readingSpace.current);
  }, [aids]);

  function updateAids(next: ReadingAids) {
    pendingReadingPosition.current = null;
    if (reader.current && controls.current) {
      const readingTop = controls.current.getBoundingClientRect().bottom;
      const rows = reader.current.querySelectorAll<HTMLElement>('.dialogue-turn[id], .dialogue-text article[id]');
      for (const row of rows) {
        const bounds = row.getBoundingClientRect();
        if (bounds.bottom > readingTop && bounds.top < window.innerHeight) {
          pendingReadingPosition.current ??= { row, top: bounds.top };
          const chinese = row.querySelector<HTMLElement>('.dialogue-turn-text, h2, h3');
          // Prefer readable Chinese over the trailing edge of the previous card.
          if (chinese && chinese.getBoundingClientRect().bottom > readingTop) {
            pendingReadingPosition.current = { row, top: bounds.top };
            break;
          }
        }
      }
    }
    currentAids.current = next;
    setAids(next);
    forgetSavedPosition.current?.();
  }

  function rememberPosition(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a.linked-hanzi, a.dialogue-vocabulary-link');
    if (!link || (link.target && link.target !== '_self')) return;
    const row = link.closest<HTMLElement>('li[id], article[id]');
    if (!row) return;
    const dialoguePosition: DialoguePosition = {
      rowId: row.id,
      top: row.getBoundingClientRect().top,
      pinyin: currentAids.current.pinyin,
      spanish: currentAids.current.spanish,
    };
    window.history.replaceState({ ...window.history.state, dialoguePosition }, '');
    if (link.classList.contains('dialogue-vocabulary-link')) {
      try { sessionStorage.setItem(dialogueReturnStorageKey, JSON.stringify({ ...dialoguePosition, path: window.location.pathname })); }
      catch { /* The browser Back action does not require session storage. */ }
    }
  }

  const allAids = aids.pinyin && aids.spanish;
  return <div className="dialogue-reading-aids" data-pinyin={aids.pinyin} data-spanish={aids.spanish} ref={reader} onClickCapture={rememberPosition}>
    <div className="dialogue-reading-controls shell" ref={controls} role="region" aria-label="Ayudas para todos los diálogos">
      <button type="button" className="dialogue-aids-all" aria-label={allAids ? 'Ocultar pinyin y español' : 'Mostrar pinyin y español'} aria-pressed={allAids} onClick={() => updateAids({ pinyin: !allAids, spanish: !allAids })}>
        <span className="dialogue-aids-label-full">{allAids ? 'Ocultar pinyin y español' : 'Mostrar pinyin y español'}</span>
        <span className="dialogue-aids-label-short" aria-hidden="true">{allAids ? 'Ocultar' : 'Mostrar'}</span>
      </button>
      <div className="dialogue-aids-individual" role="group" aria-label="Ayudas de lectura">
        <button type="button" aria-pressed={aids.pinyin} onClick={() => updateAids({ ...aids, pinyin: !aids.pinyin })}>Pinyin <span aria-hidden="true">{aids.pinyin ? '✓' : '＋'}</span></button>
        <button type="button" aria-pressed={aids.spanish} onClick={() => updateAids({ ...aids, spanish: !aids.spanish })}>Español <span aria-hidden="true">{aids.spanish ? '✓' : '＋'}</span></button>
      </div>
    </div>
    <details className="dialogue-reading-help shell">
      <summary>Cómo consultar palabras</summary>
      <p className="dialogue-pinyin-hint">Toca una palabra del pinyin para abrir su tarjeta de vocabulario. Pasa el cursor sobre un carácter o mantenlo pulsado para ver su pinyin.</p>
    </details>
    {children}
    <DialoguePinyinTooltip reader={reader}/>
    <div ref={readingSpace} aria-hidden="true" style={{ overflowAnchor: 'none' }}/>
  </div>;
}
