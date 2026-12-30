import { useState, useEffect, useSyncExternalStore } from 'react';
import type { Club } from './club';
import { Icon } from './Icons';
import { nearestCabinet } from './avenue-layout';
import { venueNames } from './city';
import './avenue-ui.css';
import { gestures } from './gestures';

export function StreetTools({ club }: { club: Club }) {
  const { venue, wallet, riding } = useSyncExternalStore(club.subscribe, club.get, club.get);
  const [cabinet, setCabinet] = useState<0 | 1 | 2 | null>(null);
  useEffect(() => {
    if (venue !== 'arcade') return;
    const check = () => {
      const p = club.position();
      setCabinet(nearestCabinet(p.x, p.z));
    };
    check();
    const interval = setInterval(check, 220);
    return () => clearInterval(interval);
  }, [venue, club]);
  const [wheel, setWheel] = useState(false),
    [pic, setPic] = useState(''),
    [notice, setNotice] = useState(''),
    [ready, setReady] = useState(false);
  useEffect(
    () => () => {
      if (pic) URL.revokeObjectURL(pic);
    },
    [pic],
  );
  useEffect(() => {
    if (!wallet.delivery) return;
    const tick = () => {
      const p = club.position();
      setReady(p.z <= -21 && p.z >= -34);
    };
    tick();
    const timer = window.setInterval(tick, 240);
    return () => clearInterval(timer);
  }, [club, wallet.delivery]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(''), 2600);
      return () => clearTimeout(t);
    }
  }, [notice]);
  async function capture() {
    setWheel(false);
    club.gesture('pose');
    setNotice('📸');
    try {
      await new Promise((r) => setTimeout(r, 530));
      const blob = await club.photo();
      if (!blob) throw Error();
      setPic(URL.createObjectURL(blob));
      setNotice('');
    } catch {
      setNotice('No se pudo capturar la foto.');
    }
  }
  return (
    <>
      <button
        className="av-gestures"
        aria-label="Gestos y foto"
        aria-expanded={wheel}
        onClick={() => setWheel(!wheel)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M8 14q4 5 8 0M9 8v3m6-3v3" />
        </svg>
      </button>
      {wheel && (
        <div className="av-tray" role="group" aria-label="Gestos">
          <div className="av-wheel">
            {gestures.map(([id, glyph, label], i) => (
              <button
                key={id}
                aria-label={label}
                style={{
                  transform:
                    'rotate(' +
                    i * (360 / gestures.length) +
                    'deg) translateY(-87px) rotate(-' +
                    i * (360 / gestures.length) +
                    'deg)',
                }}
                onClick={() => {
                  club.gesture(id);
                  setWheel(false);
                }}
              >
                <span aria-hidden="true">{glyph}</span>
                {label}
              </button>
            ))}
            <button aria-label="Guardar foto de grupo" onClick={capture}>
              <Icon name="camera" />
              Foto
            </button>
          </div>
          <button className="av-dismiss" aria-label="Cerrar gestos" onClick={() => setWheel(false)} />
        </div>
      )}
      {pic && (
        <div className="mw-social-shade cl-shade">
          <div className="mw-social-card">
            {
              // Photo is a local Blob URL, never sent to an image optimizer.
              // eslint-disable-next-line @next/next/no-img-element
              <img className="av-snap" src={pic} alt="Foto de grupo en Pekín" />
            }
            <a href={pic} className="mw-social-primary av-save" download="Ming-World.png">
              Guardar foto
            </a>
            <button className="mw-leave" onClick={() => setPic('')}>
              Volver
            </button>
          </div>
        </div>
      )}
      {notice ? (
        <strong role="status" className="av-place">
          {notice}
        </strong>
      ) : wallet.delivery && ready ? (
        <button
          className="av-place"
          onClick={() => {
            club.delivery();
            setNotice('Pedido entregado · +¥10');
          }}
        >
          <Icon name="gift" />
          Entregar pedido
        </button>
      ) : venue ? (
        <button
          className="av-place"
          onClick={() => club.navigate(venue, venue === 'arcade' && cabinet !== null ? String(cabinet) : '')}
        >
          {venue === 'arcade' && cabinet !== null
            ? ['Reto mixto', '¿Qué hora es?', 'Laberinto'][cabinet]
            : venueNames[venue]}{' '}
          <Icon name="next" />
        </button>
      ) : riding ? (
        <button className="av-place" onClick={() => club.spend('bike')}>
          Bajar de la bicicleta
        </button>
      ) : wallet.delivery ? (
        <button className="av-place" onClick={() => club.travel()}>
          <Icon name="compass" />
          Pedido al estadio
        </button>
      ) : null}
    </>
  );
}
