'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { Icon } from './Icons';
import { Portrait } from './Portrait';
import { lines } from './lines';
import { lineSource } from './media';
import { aliasOf, distance, earshot, phrases, type OnlineConfig, type Peer, type Phrase } from './social';
import type { Room, Connection } from './room';
import type { GameScene } from './scene';
import './peers.css';
import './multiplayer.css';

export type SocialScreen = 'join' | 'company' | 'phrases';
type Props = {
  config: OnlineConfig;
  game: RefObject<GameScene | null>;
  screen: SocialScreen | 'street' | 'away';
  show: (next: SocialScreen | 'street') => void;
};
type Heard = { name: string; phrase: Phrase; own: boolean };
type Neighbour = Peer & { metres: number };

function People() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2 20v-1a7 5 0 0 1 14 0v1M16 5a3.4 3.4 0 0 1 0 6.6M18 15q4 1 4 5" />
    </svg>
  );
}

function Face({ index }: { index: number }) {
  return (
    <span className="mw-face" data-avatar={index}>
      <Portrait avatar={index} />
    </span>
  );
}

function replay(audio: HTMLAudioElement, phrase: Phrase, own: boolean) {
  audio.pause();
  audio.src = lineSource(phrase, own && phrase !== 'glad' ? 'player' : 'npc');
  void audio.play().catch(() => {}); // A tap on the line retries if autoplay is restricted.
}

export function Multiplayer({ config, game, screen, show }: Props) {
  const [alias, setAlias] = useState('');
  const [avatar, setAvatar] = useState(0);
  const [status, setStatus] = useState<Connection | 'idle'>('idle');
  const [count, setCount] = useState(0);
  const [people, setPeople] = useState<Neighbour[]>([]);
  const [heard, setHeard] = useState<Heard | null>(null);
  const [help, setHelp] = useState(false);
  const [muted, setMuted] = useState(false);
  const [message, setMessage] = useState('');
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const attempt = useRef(0);
  const silence = useRef(false);
  const busy = screen === 'away';
  const connected = status === 'connected';
  const close = () => show('street');

  useEffect(
    () => () => {
      attempt.current++;
      room.current?.close();
      audio.current?.pause();
    },
    [],
  );

  useEffect(() => {
    room.current?.setBusy(busy);
    if (busy) audio.current?.pause();
  }, [busy]);

  useEffect(() => {
    if (!heard) return;
    const timer = setTimeout(() => setHeard(null), 4300);
    return () => clearTimeout(timer);
  }, [heard]);

  // Update distances only while one of the two sheets is open.
  useEffect(() => {
    if (screen !== 'company' && screen !== 'phrases') return;
    function refresh() {
      const pos = game.current?.position();
      if (pos)
        setPeople(
          (room.current?.players() ?? [])
            .map((peer) => ({
              ...peer,
              metres: distance(peer, pos),
            }))
            .sort((a, b) => a.metres - b.metres),
        );
    }
    refresh();
    const timer = setInterval(refresh, 250);
    return () => clearInterval(timer);
  }, [game, screen, count]);

  async function enter() {
    if (!game.current || status === 'joining') return;
    const token = ++attempt.current;
    room.current?.close();
    setStatus('joining');
    const name =
      aliasOf(alias) ||
      'Míng ' + String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, '0');
    setAlias(name);
    audio.current ??= new Audio();
    if (!silence.current) replay(audio.current, 'hi', false);
    try {
      const { joinRoom } = await import('./room');
      if (token !== attempt.current || !game.current) return;
      let entered = false;
      room.current = joinRoom(config, { name, avatar }, game.current, {
        status(value) {
          if (token !== attempt.current) return;
          setStatus(value);
          if (value === 'connected' && !entered) {
            entered = true;
            show('street');
          } else if (value === 'full' || value === 'unavailable') {
            show('join');
          }
        },
        people(players) {
          if (token === attempt.current) setCount(players.length + 1);
        },
        hear(peer, phrase) {
          if (token !== attempt.current || silence.current) return;
          setHeard({ name: peer.name, phrase, own: false });
          if (audio.current) replay(audio.current, phrase, false);
        },
      });
    } catch {
      if (token === attempt.current) setStatus('unavailable');
    }
  }
  function leave() {
    attempt.current++;
    room.current?.close();
    room.current = null;
    audio.current?.pause();
    setStatus('idle');
    setPeople([]);
    setCount(0);
    setHeard(null);
    game.current?.reset();
    show('join');
  }
  function speak(phrase: Phrase) {
    if (!room.current?.speak(phrase)) {
      setMessage('Espera un momento o acércate a un compañero.');
      return;
    }
    setHeard({ name: '我', phrase, own: true });
    if (audio.current) replay(audio.current, phrase, true);
    close();
  }
  const nearby = people.filter((p) => p.metres <= earshot && !p.busy);
  const joining = status === 'joining';
  const closeButton = (
    <button className="mw-social-close" aria-label="Cerrar" onClick={close}>
      <Icon name="close" />
    </button>
  );

  if (screen === 'join') {
    return (
      <div className="mw-social-shade mw-arrival" lang="es">
        <form
          className="mw-social-card mw-join"
          onSubmit={(event) => {
            event.preventDefault();
            void enter();
          }}
        >
          <div className="mw-room-brand">
            <span className="mw-seal">明</span>
            <b>
              MÍNG WORLD<small>北京</small>
            </b>
            <span>
              <People /> Multijugador
            </span>
          </div>
          <h2>Elige tu personaje</h2>
          <div className="mw-portraits" role="group" aria-label="Personaje">
            {[0, 1, 2, 3].map((index) => (
              <button
                type="button"
                key={index}
                aria-label={'Avatar ' + (index + 1)}
                aria-pressed={avatar === index}
                disabled={joining}
                onClick={() => setAvatar(index)}
              >
                <Face index={index} />
                {avatar === index && (
                  <i>
                    <Icon name="check" />
                  </i>
                )}
              </button>
            ))}
          </div>
          <label className="mw-alias">
            <span>Alias</span>
            <input
              type="text"
              aria-label="Alias"
              autoComplete="off"
              maxLength={12}
              value={alias}
              disabled={joining}
              placeholder="Elige un apodo"
              onChange={(e) => setAlias(e.target.value)}
            />
            <Icon name="pencil" />
          </label>
          <p role="status">
            {status === 'full'
              ? 'La sala está llena. Inténtalo de nuevo en unos minutos.'
              : status === 'unavailable'
                ? 'No se pudo conectar. Revisa tu conexión y vuelve a intentarlo.'
                : 'Comparte este enlace para jugar juntos. Los demás verán tu alias y tu personaje en la ciudad.'}
          </p>
          <button type="submit" className="mw-social-primary" disabled={joining}>
            {joining ? 'Conectando…' : 'Entrar a Pekín'}
            <Icon name="next" />
          </button>
          {joining && (
            <button type="button" className="mw-leave" onClick={leave}>
              Cancelar
            </button>
          )}
        </form>
      </div>
    );
  }
  if (screen === 'company') {
    return (
      <div className="mw-social-shade" lang="es">
        <section
          className="mw-social-card mw-company"
          role="dialog"
          aria-modal="true"
          aria-label="Compañeros"
        >
          <header>
            <People />
            <h2>En Pekín</h2>
            {closeButton}
          </header>
          <div className="mw-roster">
            <div className="mw-member">
              <Face index={avatar} />
              <div>
                <b>{alias}</b>
                <small>{connected ? 'Tú' : 'Reconectando…'}</small>
              </div>
              <button
                className="mw-sound"
                aria-pressed={muted}
                onClick={() => {
                  silence.current = !muted;
                  if (!muted) audio.current?.pause();
                  setMuted(!muted);
                }}
              >
                <Icon name="replay" />
                {muted ? 'Activar audio' : 'Silenciar'}
              </button>
            </div>
            {people.map((p) => (
              <div className="mw-member" key={p.id} data-member={p.id}>
                <Face index={p.avatar} />
                <div>
                  <bdi>{p.name}</bdi>
                  <small>
                    {p.metres.toFixed(1)} m ·{' '}
                    {p.busy ? 'Ocupado' : p.metres <= earshot ? 'Cerca' : 'En la ciudad'}
                  </small>
                </div>
                <button
                  disabled={p.busy}
                  aria-label={'Encontrar a ' + p.name}
                  onClick={() => {
                    if (room.current?.meet(p.id)) close();
                    else setMessage('No hay espacio cerca. Prueba otra vez en unos segundos.');
                  }}
                >
                  <Icon name="compass" />
                  Encontrar
                </button>
              </div>
            ))}
          </div>
          <p role="status">
            {message ||
              (!people.length
                ? 'Estás solo por ahora. Pide a un compañero que abra el mismo enlace.'
                : 'Usa Encontrar para reunirte con alguien. Las frases se escuchan a menos de 9 metros.')}
          </p>
          <button className="mw-social-primary" onClick={close}>
            Volver a la calle
          </button>
          <button className="mw-leave" onClick={leave}>
            Salir de la sala
          </button>
        </section>
      </div>
    );
  }
  if (screen === 'phrases') {
    return (
      <div className="mw-social-shade">
        <section
          className="mw-social-card mw-phrases"
          role="dialog"
          aria-modal="true"
          aria-label="Frases en chino"
        >
          <header>
            <Icon name="chat" />
            <h2>{help ? 'Conversar' : '你好！'}</h2>
            <button
              className="mw-social-close"
              aria-pressed={help}
              aria-label="Ayuda en español"
              onClick={() => setHelp(!help)}
            >
              <Icon name="hint" />
            </button>
            {closeButton}
          </header>
          <div className="mw-lines">
            {phrases.map((key) => (
              <button
                key={key}
                data-phrase={key}
                onClick={() => {
                  if (nearby.length) speak(key);
                  else if (audio.current) replay(audio.current, key, true);
                }}
              >
                <b>{lines[key].zh}</b>
                {help && (
                  <>
                    <small lang="zh-Latn">{lines[key].py}</small>
                    <small lang="es">{lines[key].es}</small>
                  </>
                )}
              </button>
            ))}
          </div>
          <p role="status" lang="es">
            {message ||
              (nearby.length
                ? 'Te escuchan cerca · ' + nearby.map((p) => p.name).join(', ')
                : 'Solo práctica. Acércate a alguien para que oiga la frase.')}
          </p>
        </section>
      </div>
    );
  }
  if (screen !== 'street') return null;
  return (
    <>
      <div className="mw-social-tools">
        <button
          aria-label="Compañeros en línea"
          data-count={connected ? count : 0}
          aria-haspopup="dialog"
          onClick={() => {
            setMessage('');
            show('company');
          }}
        >
          <i className={connected ? 'is-online' : ''} />
          <People />
          {connected ? count : '…'}
        </button>
        <button
          aria-label="Hablar con compañeros"
          aria-haspopup="dialog"
          onClick={() => {
            setHelp(false);
            setMessage('');
            show('phrases');
          }}
        >
          <Icon name="chat" />
        </button>
      </div>
      {heard && (
        <button
          className="mw-heard"
          onClick={() => {
            if (audio.current) replay(audio.current, heard.phrase, heard.own);
          }}
        >
          <bdi>{heard.name}</bdi>
          <span>{lines[heard.phrase].zh}</span>
          <Icon name="replay" />
        </button>
      )}
    </>
  );
}
