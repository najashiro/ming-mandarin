'use client';
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import type { Club } from './club';
import { Icon } from './Icons';
import { Portrait } from './Portrait';
import { ranks, rankOf } from './duel-wallet';
import type { DuelMode, DuelOptions, Fighter } from './duel-types';
import { topicsFor } from './duel-bank';
import { Checkout } from './Checkout';
import { Atelier } from './Atelier';
import { films as filmNames } from './city';
import { GlobalBoard, CityMenu } from './CityMenu';
import { cinemaSeats } from './avenue-layout';
import { featured } from './duel-wallet';

const Arena = lazy(() => import('./DuelArena').then((m) => ({ default: m.DuelArena })));
const Arcade = lazy(() => import('./ArcadeHall').then((m) => ({ default: m.ArcadeHall })));
const Film = lazy(() => import('./ClubFilm').then((m) => ({ default: m.ClubFilm })));

type State = ReturnType<Club['get']>;
type Props = { club: Club; state: State };
const modes = [
  {
    id: 'race',
    name: 'Carrera del mandarín',
    rule: 'Escucha y elige la imagen. Avanza con cada acierto y llega a cinco con ventaja.',
    short: 'Carrera',
  },
  {
    id: 'hanzi',
    name: 'Duelo de caracteres',
    rule: 'Reconoce diez palabras. Si aciertan la misma cantidad, gana el menor tiempo total.',
    short: 'Caracteres',
  },
  {
    id: 'dragon',
    name: 'Batalla de dragones',
    rule: 'Reconoce palabras y frases para cargar tu dragón. Gana con cinco aciertos y ventaja.',
    short: 'Dragones',
  },
] as const;

const modesById = (id: DuelMode) => modes.find((m) => m.id === id)!;
const levels = ['Principiante', 'Básico', 'Intermedio', 'Experto', 'Personalizado'];
const presets = [
  [1, 2],
  [1, 2, 3, 4],
  [1, 2, 3, 4, 5, 6],
  [1, 2, 3, 4, 5, 6, 7],
];
function Face({ p }: { p: Fighter }) {
  return (
    <span className="mw-face" data-avatar={p.avatar}>
      <Portrait avatar={p.avatar} />
    </span>
  );
}
function ModeArt({ mode }: { mode: DuelMode }) {
  return (
    <svg className="cl-art" viewBox="0 0 96 67" fill="none" aria-hidden="true">
      {mode === 'race' ? (
        <>
          <path fill="#65bcc1" d="M0 0h96v67H0z" />
          <path fill="#FFE28C" d="M0 36 18 20 35 30 70 15 96 37v30H0" />
          <path fill="#22826a" d="M0 36 32 24 56 37 88 25 96 30v37H0z" />
          <path fill="#cc4832" d="m34 32 35 1L98 67H-6z" />
          <path stroke="#fff1c7" strokeWidth="2.4" d="M35 32 2 67m65-34 24 34M51 32 49 67M22 48h56" />
          <path stroke="#52372a" strokeWidth="3" d="M32 39V9M70 40V10" />
          <path fill="#ffefc9" d="m31 8 41 1v10l-41-1z" />
          <path stroke="#22372c" strokeWidth="5" strokeDasharray="5 5" d="M31 10.5 72 11.5M36 15.5 72 16.5" />
        </>
      ) : mode === 'hanzi' ? (
        <>
          <path fill="#f6c06b" d="M0 0h96v67H0z" />
          <g transform="rotate(-16 35 30)">
            <rect
              x="14"
              y="7"
              width="41"
              height="48"
              rx="6"
              fill="#c64035"
              stroke="#ffedcd"
              strokeWidth="2"
            />
          </g>
          <g transform="rotate(11 56 33)">
            <rect x="32" y="8" width="45" height="52" rx="6" fill="#9f6239" />
            <rect x="32" y="5" width="45" height="52" rx="6" fill="#fff5d8" />
            <path stroke="#d7ac76" strokeDasharray="4 3" d="M54 8v46M34 30h40" />
            <text x="54" y="43" fontSize="34" textAnchor="middle" fill="#b23f25" fontWeight="800">
              明
            </text>
          </g>
        </>
      ) : (
        <>
          <path fill="#476094" d="M0 0h96v67H0z" />
          <circle cx="46" cy="34" r="27" fill="#ffc86c" />
          {[0, 1].map((i) => (
            <g key={i} transform={i ? 'translate(96 0) scale(-1 1)' : ''}>
              <path fill="#ffde80" d="m13 25-7-18 17 10 1-10 7 11z" />
              <path
                fill={i ? '#337ed1' : '#d44e3a'}
                d="M0 67Q0 45 16 39L6 25l7-6-3-7 22 8 4 10 10 4-6 9-15-5q-12 3 0 10l11 19z"
              />
              <path fill="#fce7a1" d="M19 25 32 29l-6 4zM19 47l10 4 8 16H26z" />
              <circle cx="27" cy="29" r="2" fill="#3c3032" />
              <path stroke="#fff0b1" strokeWidth="2" d="M33 38q14 12 11 18" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

export function ClubButton({ club }: { club: Club }) {
  const state = useSyncExternalStore(club.subscribe, club.get, club.get);
  const watching = state.duel.live.length;
  return (
    <button
      className="mw-club-btn"
      data-live={watching > 0}
      aria-label="Duelos y juegos"
      onClick={() => club.navigate('hall')}
    >
      <Icon name="trophy" />
      {watching ? 'En vivo' : 'Club'}
    </button>
  );
}
function Count({ until }: { until: number }) {
  const [seconds, setSeconds] = useState(25);
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 300);
    return () => clearInterval(t);
  }, [until]);
  return <span>{seconds} s</span>;
}
function Hall({ state, club, selectMode }: Props & { selectMode: (m: DuelMode) => void }) {
  const w = state.wallet,
    rank = rankOf(w.xp);
  return (
    <>
      <div className="cl-me">
        <Face p={club.me} />
        <div>
          <b>{club.me.name}</b>
          <small style={{ color: rank.color }}>
            {rank.name} · {w.xp} pts
          </small>
        </div>
        <button onClick={() => club.navigate('board')}>
          <Icon name="trophy" />
          Clasificación
        </button>
      </div>
      {state.duel.live.map((m) => (
        <button className="cl-live" key={m.id} onClick={() => club.engine.watch(m.id)}>
          <i />{' '}
          <span>
            <small>EN VIVO · {modesById(m.options.mode).short}</small>
            {m.players[0].name} {m.scores.join(' – ')} {m.players[1].name}
          </span>
          <b>Ver</b>
          <Icon name="next" />
        </button>
      ))}
      <button className="av-banner" onClick={() => club.navigate('city')}>
        <span>
          <b>Avenida de Pekín</b>
          <small>Tiendas · Trabajos · Casa</small>
        </span>
        <Icon name="next" />
      </button>
      <div className="cl-modes">
        {modes.map((m) => (
          <button
            key={m.id}
            onClick={() => {
              selectMode(m.id);
              club.navigate('challenge', state.people.find((p) => !p.busy)?.id || '');
            }}
            data-mode={m.id}
          >
            <ModeArt mode={m.id} />
            <strong>{m.short}</strong>
          </button>
        ))}
      </div>
      <div className="cl-info">
        <span>
          {state.people.length
            ? state.people.length + (state.people.length === 1 ? ' compañero' : ' compañeros')
            : 'Comparte el enlace para competir'}
        </span>
        <span>{3 - w.paid} de 3 duelos con premio</span>
      </div>
      <div className="cl-shortcuts">
        {(
          [
            ['arcade', 'arcade', 'Salón de juegos'],
            ['shop', 'shirt', 'Tienda y armario'],
            ['film', 'movie', 'Cine'],
            ['work', 'gift', 'Trabajos y retos'],
            ['passport', 'clue', 'Mi aprendizaje'],
            ['backup', 'bag', 'Guardar o recuperar partida'],
          ] as const
        ).map(([v, icon, name]) => (
          <button key={v} onClick={() => club.navigate(v)}>
            <Icon name={icon} />
            {name}
            <Icon name="next" />
          </button>
        ))}
      </div>
      <button className="mw-social-primary" onClick={() => club.companions.open()}>
        <Icon name="chat" />
        Chat, voz y misiones en pareja
      </button>
      <button className="cl-visit" onClick={club.travel}>
        <Icon name="compass" />
        Ir al estadio de la universidad
      </button>
    </>
  );
}
function Configure({ club, state, initialMode }: { club: Club; state: State; initialMode: DuelMode }) {
  const [mode, setMode] = useState(initialMode);
  const [level, setLevel] = useState(0);
  const [custom, setCustom] = useState([1, 2]);
  const [topic, setTopic] = useState('all');
  const [help, setHelp] = useState(false);
  const [peer, setPeer] = useState(state.selected);
  const lessons = presets[level] ?? custom;
  const topics = topicsFor(lessons, mode);
  const choose = state.people.find((p) => p.id === peer);
  return (
    <>
      <div className="cl-choice" data-choice={mode}>
        {modes.map((m) => (
          <button
            key={m.id}
            data-choose={m.id}
            aria-pressed={mode === m.id}
            onClick={() => {
              setMode(m.id);
              setTopic('all');
            }}
          >
            {m.short}
          </button>
        ))}
      </div>
      <div className="cl-tip">
        <ModeArt mode={mode} />
        <div>
          <strong>{modesById(mode).name}</strong>
          <small>{modesById(mode).rule}</small>
        </div>
      </div>
      <div className="cl-fields">
        <label>
          Rival
          <select aria-label="Rival" value={peer} onChange={(e) => setPeer(e.target.value)}>
            <option value="">Rival de práctica</option>
            {peer && !choose && (
              <option value={peer} disabled>
                Se desconectó
              </option>
            )}
            {state.people.map((p) => (
              <option key={p.id} value={p.id} disabled={p.busy}>
                {p.name}
                {p.busy ? ' · Ocupado' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nivel
          <select
            aria-label="Nivel"
            value={level}
            onChange={(e) => {
              setLevel(+e.target.value);
              setTopic('all');
            }}
          >
            {levels.map((l, i) => (
              <option key={l} value={i}>
                {l}
                {i < 4 ? ' · L1–' + presets[i].length : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      {level === 4 && (
        <div className="cl-lessons">
          {presets[3].map((n) => (
            <button
              key={n}
              aria-pressed={custom.includes(n)}
              onClick={() => {
                if (custom.includes(n) && custom.length === 1) return;
                setCustom(custom.includes(n) ? custom.filter((x) => x !== n) : [...custom, n].sort());
                setTopic('all');
              }}
            >
              L{n}
            </button>
          ))}
        </div>
      )}
      <div className="cl-fields">
        <label>
          Tema
          <select aria-label="Tema" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {topics.map((t) => (
              <option value={t.id} key={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="cl-help">
          <input type="checkbox" checked={help} onChange={(e) => setHelp(e.target.checked)} />
          Ayuda para ambos
        </label>
      </div>
      <small>
        {!peer
          ? 'Entrenamiento sin premios contra un rival automático.'
          : state.wallet.paid < 3
            ? 'Victoria ¥10 · Empate ¥7 · Participación ¥5'
            : 'Hoy ya cobraste los tres premios. Puedes seguir sumando puntos.'}
      </small>
      <button
        className="mw-social-primary"
        disabled={!!peer && (!choose || choose.busy || !state.online)}
        onClick={() => club.challenge({ mode, lessons, topic, help }, peer)}
      >
        <Icon name="duel" />
        {peer ? 'Enviar desafío' : 'Empezar práctica'}
      </button>
    </>
  );
}
function Board({ state, club }: Props) {
  const w = state.wallet;
  const list = [{ ...club.me, ...w }, ...w.board.filter((p) => p.key !== w.key)].sort(
    (a, b) => b.points - a.points || b.wins - a.wins,
  );
  return (
    <>
      <div className="cl-info">
        <b>Semana del {w.week.split('-').reverse().join('/')}</b>
        <span>Victorias · Pts</span>
      </div>
      <GlobalBoard club={club} />
      <strong>Compañeros conocidos</strong>
      <ol className="cl-board">
        {list.map((row, i) => (
          <li key={row.key} data-mine={row.key === w.key}>
            <strong>{i + 1}</strong>
            <Face p={{ ...row, id: row.key }} />
            <div>
              <b>{row.name}</b>
              <small style={{ color: rankOf(row.xp).color }}>{rankOf(row.xp).name}</small>
            </div>
            <span>{row.wins}</span>
            <strong>{row.points}</strong>
          </li>
        ))}
      </ol>
      <div className="cl-ranks">
        {ranks.map((r) => (
          <div key={r.name} style={{ color: r.color }}>
            <Icon name="trophy" />
            {r.name}
            <b>{r.threshold}</b>
          </div>
        ))}
      </div>
      <small>
        Victorias +10 pts · Empates +6 · Participar +3. El rango se conserva. La tabla reúne a quienes has
        visto en esta sala y se reinicia cada lunes, hora de Lima.
      </small>
      <small>
        Tus tres primeros duelos al día pagan yuanes. La primera victoria con premio suma ¥5 extra.
      </small>
    </>
  );
}
function Member({ club, state, sayHi, talk }: Props & { sayHi: () => void; talk: () => void }) {
  const p = club.opponent();
  if (!p) return <p>Tu compañero salió de la sala.</p>;
  const live = state.duel.live.find((m) => m.players.some((x) => x.id === p.id));
  return (
    <>
      <div className="cl-me">
        <Face p={p} />
        <div>
          <b>{p.name}</b>
          <small>
            {p.badge || 'Bronce'} · {p.busy ? 'Ocupado' : 'En línea'}
          </small>
        </div>
        <button onClick={() => club.toggleFriend()} aria-pressed={p.friend}>
          <Icon name="star" />
          {p.friend ? 'Amigo' : 'Agregar amigo'}
        </button>
      </div>
      <div className="cl-shortcuts">
        {live ? (
          <button onClick={() => club.engine.watch(live.id)}>
            <Icon name="trophy" />
            Ver su duelo
            <Icon name="next" />
          </button>
        ) : (
          <button className="cl-feature" disabled={p.busy} onClick={() => club.navigate('challenge', p.id)}>
            <Icon name="duel" />
            Desafiar
            <Icon name="next" />
          </button>
        )}
        <button
          disabled={p.busy}
          onClick={() => {
            if (!club.greet(p.id)) return;
            sayHi();
          }}
        >
          <Icon name="wave" />
          Saludar
          <Icon name="next" />
        </button>
        <button onClick={() => club.companions.open(p)}>
          <Icon name="mic" />
          Chat, voz y misiones
          <Icon name="next" />
        </button>
        <button disabled={p.busy} onClick={talk}>
          <Icon name="chat" />
          Conversar
          <Icon name="next" />
        </button>
        <button disabled={p.busy} onClick={() => club.navigate('film', p.id)}>
          <Icon name="movie" />
          Invitar al cine
          <Icon name="next" />
        </button>
      </div>
    </>
  );
}
function Details({ opts }: { opts: DuelOptions }) {
  const topic = topicsFor(opts.lessons, opts.mode).find((t) => t.id === opts.topic)?.label;
  return (
    <div className="cl-tip">
      <ModeArt mode={opts.mode} />
      <div>
        <strong>{modesById(opts.mode).name}</strong>
        <small>{opts.lessons.map((n) => 'L' + n).join(' · ')}</small>
        <small>
          {topic} · {opts.help ? 'Con ayuda' : 'Sin ayuda'}
        </small>
      </div>
    </div>
  );
}
function BoxOffice({ club, state }: Props) {
  const p = club.opponent();
  const day = Math.floor(Date.parse(state.wallet.day) / 86400000);
  const [title, setTitle] = useState(day % 4);
  const [seat, setSeat] = useState(() => club.seat()),
    [checkout, setCheckout] = useState(false);
  if (checkout)
    return (
      <Checkout
        kind="film"
        avatar={club.me.avatar}
        price={p ? 10 : 5}
        onClose={() => setCheckout(false)}
        onAccept={() => {
          setCheckout(false);
          club.book(title, seat);
        }}
      />
    );
  return (
    <>
      <div className="cl-choice">
        <button aria-pressed={!state.selected} onClick={() => club.navigate('film')}>
          Una entrada · ¥5
        </button>
        <select
          aria-label="Invitar al cine"
          value={state.selected}
          onChange={(e) => club.navigate('film', e.target.value)}
        >
          <option value="">Invitar a alguien</option>
          {state.people.map((player) => (
            <option key={player.id} value={player.id} disabled={player.busy}>
              {player.name}
            </option>
          ))}
        </select>
      </div>
      <div className="cl-shortcuts">
        {Array.from({ length: 4 }, (_, i) => (day + i) % 4).map((i) => (
          <button key={i} aria-pressed={title === i} onClick={() => setTitle(i)}>
            <Icon name="movie" />
            {filmNames[i]}
            {i === day % 4 ? ' ★' : ''}
            <small>{['L1–2', 'L3–4', 'L5–6', 'L7'][i]}</small>
          </button>
        ))}
      </div>
      <small>
        {p
          ? 'Invitas a ' + p.name + '. Solo pagas cuando acepte.'
          : 'Una historia breve en mandarín con subtítulos y ayuda opcional.'}
      </small>
      <div className="av-seats">
        <small>★ Película del día · Pantalla</small>
        <div>
          {cinemaSeats.map(({ label }) => (
            <button
              key={label}
              aria-pressed={label === seat}
              data-neighbour={
                !!p &&
                label[0] === seat[0] &&
                Math.ceil(Number(label[1]) / 2) === Math.ceil(Number(seat[1]) / 2)
              }
              onClick={() => setSeat(label)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <button className="mw-social-primary" onClick={() => setCheckout(true)}>
        {p ? 'Invitar y pagar dos · ¥10' : 'Comprar entrada · ¥5'}
      </button>
    </>
  );
}
export function ClubPanel({ club, sayHi, talk }: { club: Club; sayHi: () => void; talk: () => void }) {
  const state = useSyncExternalStore(club.subscribe, club.get, club.get);
  const { duel, film, view } = state;
  const [mode, setMode] = useState<DuelMode>('race');
  const ask = duel.incoming || duel.outgoing;
  const match = duel.active;
  const seat = match?.players[0].id === club.me.id ? 0 : match?.players[1].id === club.me.id ? 1 : null;
  const back = () => {
    if (ask || film || view === 'hall' || match) club.done();
    else club.navigate('hall');
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (club.companions.active()) return;
      if (
        !club.get().duel.active &&
        e.key === 'Escape' &&
        e.target instanceof HTMLElement &&
        e.target.tagName !== 'SELECT'
      )
        club.done();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [club]);
  const loading = (
    <div className="mw-social-shade">
      <button className="mw-social-close" onClick={club.done}>
        <Icon name="close" />
      </button>
    </div>
  );
  if (!ask && match)
    return (
      <Suspense fallback={loading}>
        <Arena
          key={match.id}
          match={match}
          costumes={
            match.players.map((p) =>
              p.id === club.me.id
                ? state.wallet.outfit
                : state.people.find((x) => x.id === p.id)?.outfit || '',
            ) as [string, string]
          }
          seat={seat}
          prize={state.prize}
          onAnswer={(n) => club.engine.answer(n)}
          onExit={club.done}
          onCheer={() => club.engine.cheer()}
          onRematch={() => {
            const rival = match.players.find((p) => p.id !== club.me.id);
            club.engine.leave();
            if (rival) club.challenge(match.options, rival.id === 'bot' ? '' : rival.id);
          }}
        />
      </Suspense>
    );
  if (film?.stage === 'screen')
    return (
      <Suspense fallback={loading}>
        <Film
          title={film.title}
          start={film.start}
          partner={state.people.find((p) => p.id === film.peer)?.name || ''}
          onExit={club.done}
        />
      </Suspense>
    );
  if (!film && !ask && view === 'arcade')
    return (
      <Suspense fallback={loading}>
        <Arcade
          cabinet={
            ['0', '1', '2'].includes(state.selected) ? (Number(state.selected) as 0 | 1 | 2) : undefined
          }
          featured={featured(state.wallet.day)}
          onChallenge={() => {
            setMode('race');
            club.navigate('challenge', state.people.find((p) => !p.busy)?.id);
          }}
          onBoard={() => club.navigate('board')}
          bests={state.wallet.arcade}
          onFinish={club.arcade}
          onExit={() => club.navigate('hall')}
        />
      </Suspense>
    );
  const titles = {
    hall: 'Club de Pekín',
    member: 'Compañero',
    challenge: 'Preparar duelo',
    board: 'Clasificación',
    shop: 'Tienda y armario',
    arcade: 'Salón de juegos',
    film: 'Cine de Pekín',
    cafe: 'Cafetería',
    bike: 'Bicicletas',
    home: 'Mi apartamento',
    city: 'Avenida de Pekín',
    work: 'Trabajos y retos',
    passport: 'Mi aprendizaje',
    backup: 'Mi partida',
  };
  return (
    <div className="mw-social-shade cl-shade" lang="es">
      <section
        className="mw-social-card cl-card"
        data-view={view}
        data-match={ask?.id}
        role="dialog"
        aria-modal="true"
        aria-label={titles[view]}
      >
        <header>
          {view !== 'hall' && !ask && !film && (
            <button className="cl-back" aria-label="Volver al club" onClick={back}>
              <Icon name="back" />
            </button>
          )}
          <h2>{ask ? (duel.incoming ? 'Te desafían' : 'Desafío enviado') : titles[view]}</h2>
          <span className="cl-money" title="Yuanes para gastar en el club">
            <Icon name="wallet" />¥{state.wallet.coins}
          </span>
          <button className="mw-social-close" onClick={club.done} aria-label="Cerrar">
            <Icon name="close" />
          </button>
        </header>
        {ask ? (
          <>
            <div className="cl-me">
              <Face p={ask.players[duel.incoming ? 0 : 1]} />
              <div>
                <b>{ask.players[duel.incoming ? 0 : 1].name}</b>
                <small>{duel.incoming ? 'Te invita a competir' : 'Esperando respuesta…'}</small>
              </div>
              <Count until={ask.until} />
            </div>
            <Details opts={ask.options} />
            {duel.incoming ? (
              <>
                <button className="mw-social-primary" onClick={() => club.engine.accept()}>
                  Aceptar
                </button>
                <button className="mw-leave" onClick={club.done}>
                  Rechazar
                </button>
              </>
            ) : (
              <button className="mw-leave" onClick={club.done}>
                Cancelar desafío
              </button>
            )}
          </>
        ) : film ? (
          <>
            <h3>{filmNames[film.title]}</h3>
            <p>
              {state.people.find((p) => p.id === film.peer)?.name}
              {film.stage === 'request'
                ? ' te invita al cine. Tu entrada está pagada.'
                : ' · Esperando confirmación…'}
            </p>
            {film.stage === 'request' && (
              <button className="mw-social-primary" onClick={club.acceptMovie}>
                Aceptar invitación
              </button>
            )}
            <button className="mw-leave" onClick={() => club.stopMovie()}>
              {film.stage === 'request' ? 'Rechazar' : 'Cancelar invitación'}
            </button>
          </>
        ) : view === 'hall' ? (
          <Hall club={club} state={state} selectMode={setMode} />
        ) : view === 'challenge' ? (
          <Configure club={club} state={state} initialMode={mode} />
        ) : view === 'member' ? (
          <Member club={club} state={state} sayHi={sayHi} talk={talk} />
        ) : view === 'board' ? (
          <Board club={club} state={state} />
        ) : view === 'shop' ? (
          <Atelier club={club} />
        ) : view === 'film' ? (
          <BoxOffice club={club} state={state} />
        ) : (
          <CityMenu club={club} view={view} />
        )}
        {state.message && (
          <p className="cl-notice" role="status">
            {state.message}
          </p>
        )}
      </section>
    </div>
  );
}
