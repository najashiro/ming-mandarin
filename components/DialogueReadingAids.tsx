'use client';

import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { DialoguePinyinTooltip } from './DialoguePinyinTooltip';
import { dialogueReturnStorageKey } from '@/lib/dialogue-return';
import '@/app/dialogue-reading-aids.css';

type DialoguePosition = {
  rowId: string;
  top: number;
  pinyin: boolean;
  spanish: boolean;
};

export function DialogueReadingAids({ children }: { children: ReactNode }) {
  const reader = useRef<HTMLDivElement>(null);
  const pinyin = useRef<HTMLInputElement>(null);
  const spanish = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    let saved: DialoguePosition | undefined = window.history.state?.dialoguePosition;
    if (!saved) {
      try {
        const returned = JSON.parse(sessionStorage.getItem(dialogueReturnStorageKey) ?? 'null');
        if (returned?.path === window.location.pathname && window.location.hash === `#${returned.rowId}` &&
            typeof returned.top === 'number' && typeof returned.pinyin === 'boolean' && typeof returned.spanish === 'boolean') saved = returned;
      } catch { /* Browser history still restores the position when storage is unavailable. */ }
    }
    if (!saved || !pinyin.current || !spanish.current) return;
    const row = document.getElementById(saved.rowId);
    if (!row) return;
    const position = saved;

    // The reading aids change the height of every preceding turn.
    pinyin.current.checked = position.pinyin;
    spanish.current.checked = position.spanish;
    const listeners = new AbortController();
    const forgetPosition = () => {
      // Keep the entry for Forward → Back until the reader moves on.
      if (Math.abs(row.getBoundingClientRect().top - position.top) <= 1 &&
          pinyin.current?.checked === position.pinyin && spanish.current?.checked === position.spanish) return;
      listeners.abort();
      const state = { ...window.history.state };
      delete state.dialoguePosition;
      window.history.replaceState(state, '');
      try {
        const returned = JSON.parse(sessionStorage.getItem(dialogueReturnStorageKey) ?? 'null');
        if (returned?.path === window.location.pathname && returned.rowId === position.rowId) sessionStorage.removeItem(dialogueReturnStorageKey);
      } catch { /* Session storage is optional. */ }
    };
    const frame = requestAnimationFrame(() => {
      window.scrollBy({ top: row.getBoundingClientRect().top - position.top, behavior: 'instant' });
      window.addEventListener('scroll', forgetPosition, { passive: true, signal: listeners.signal });
      pinyin.current?.addEventListener('change', forgetPosition, { signal: listeners.signal });
      spanish.current?.addEventListener('change', forgetPosition, { signal: listeners.signal });
    });
    return () => {
      cancelAnimationFrame(frame);
      listeners.abort();
    };
  }, []);

  function rememberPosition(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a.linked-hanzi, a.dialogue-vocabulary-link');
    if (!link || (link.target && link.target !== '_self')) return;
    const row = link.closest<HTMLElement>('li[id], article[id]');
    if (!row || !pinyin.current || !spanish.current) return;
    const dialoguePosition: DialoguePosition = {
      rowId: row.id,
      top: row.getBoundingClientRect().top,
      pinyin: pinyin.current.checked,
      spanish: spanish.current.checked,
    };
    window.history.replaceState({ ...window.history.state, dialoguePosition }, '');
    if (link.classList.contains('dialogue-vocabulary-link')) {
      try { sessionStorage.setItem(dialogueReturnStorageKey, JSON.stringify({ ...dialoguePosition, path: window.location.pathname })); }
      catch { /* The browser Back action does not require session storage. */ }
    }
  }

  return <div className="dialogue-reading-aids" ref={reader} onClickCapture={rememberPosition}>
    <div className="dialogue-reading-controls shell" role="group" aria-label="Ayudas de lectura">
      <label><input ref={pinyin} name="pinyin" type="checkbox" defaultChecked /> Mostrar pinyin</label>
      <label><input ref={spanish} name="spanish" type="checkbox" /> Mostrar traducción al español</label>
    </div>
    <p className="dialogue-pinyin-hint shell">Toca una palabra del pinyin para abrir su tarjeta de vocabulario. Pasa el cursor sobre un carácter o mantenlo pulsado para ver su pinyin.</p>
    {children}
    <DialoguePinyinTooltip reader={reader}/>
  </div>;
}
