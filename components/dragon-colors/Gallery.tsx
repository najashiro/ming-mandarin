'use client';

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { DRAGONS, STAGE_NAMES, dragonName } from './game';
import type { DragonVariant, MuralState } from './mural-art';
import './gallery.css';

const storageKey = 'ming.dragon-colors.gallery.v1';
const changedEvent = 'ming:dragon-gallery-changed';
const limit = 12;

type Artwork = { variant: DragonVariant; stage?: keyof typeof STAGE_NAMES; paints: string[] };

function validArtwork(value: unknown): value is Artwork {
  if (typeof value !== 'object' || value === null) return false;
  const { variant, stage, paints } = value as Partial<Artwork>;
  return typeof variant === 'string' && Object.hasOwn(DRAGONS, variant) &&
    (stage === undefined || (typeof stage === 'string' && Object.hasOwn(STAGE_NAMES, stage))) &&
    Array.isArray(paints) && paints.length === 6 &&
    paints.every(paint => typeof paint === 'string' && /^#[a-f0-9]{6}$/i.test(paint));
}

function snapshot(): string {
  try { return window.localStorage.getItem(storageKey) ?? ''; } catch { return ''; }
}

function decode(raw: string): Artwork[] {
  if (!raw) return [];
  try {
    const items: unknown = JSON.parse(raw);
    return Array.isArray(items) ? items.filter(validArtwork).slice(0, limit) : [];
  } catch { return []; }
}

function artworkId(art: Artwork) {
  return art.variant + (art.stage ?? '') + art.paints.join('').toLowerCase();
}

export function saveDragon(mural: MuralState): void {
  const artwork = { variant: mural.variant, stage: mural.stage, paints: mural.paints };
  if (!mural.awakened || !validArtwork(artwork)) return;
  const saved = decode(snapshot());
  const key = artworkId(artwork);
  if (saved.some(item => artworkId(item) === key)) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify([artwork, ...saved].slice(0, limit)));
    window.dispatchEvent(new Event(changedEvent));
  } catch { /* The game can still finish when storage is unavailable. */ }
}

function subscribe(notify: () => void) {
  const storageChanged = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) notify();
  };
  window.addEventListener('storage', storageChanged);
  window.addEventListener(changedEvent, notify);
  return () => {
    window.removeEventListener('storage', storageChanged);
    window.removeEventListener(changedEvent, notify);
  };
}

function ArtworkPreview({ art }: { art: Artwork }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    let mounted = true;
    void import('./mural-art').then(({ drawMural }) => {
      if (mounted && target) drawMural(target, { ...art, active: -1, awakened: true });
    });
    return () => { mounted = false; };
  }, [art]);
  return <figure>
    <canvas ref={canvas} width={600} height={320} role="img" aria-label={dragonName(art) + ' con los colores de tu partida'}/>
    <figcaption>{dragonName(art)}</figcaption>
  </figure>;
}

function emptySnapshot() { return ''; }

export function DragonGallery() {
  const raw = useSyncExternalStore(subscribe, snapshot, emptySnapshot);
  const artworks = useMemo(() => decode(raw), [raw]);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  if (!artworks.length) return null;

  return <>
    <button type="button" className="dc-gallery-link" aria-haspopup="dialog" onClick={() => {
      dialog.current?.showModal();
      setOpen(true);
    }}>Mis dragones ({artworks.length})</button>
    <dialog ref={dialog} className="dc-sheet dc-gallery" aria-labelledby={titleId} onClose={() => setOpen(false)}>
      <div className="dc-sheet-head">
        <h2 id={titleId}>Mis dragones</h2>
        <button type="button" aria-label="Cerrar galería" onClick={() => dialog.current?.close()}>×</button>
      </div>
      {open && <div className="dc-gallery-grid">
        {artworks.map(art => <ArtworkPreview key={artworkId(art)} art={art}/>)}
      </div>}
    </dialog>
  </>;
}
