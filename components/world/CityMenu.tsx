import { lazy, Suspense, useState, useSyncExternalStore, useRef, useEffect } from 'react';
import type { Club, View } from './club';
import { Icon, type IconName } from './Icons';
import { Checkout } from './Checkout';
import { venueNames } from './city';
import { avenuePlaces } from './avenue-layout';
import { upload, restore, backupCode, ranking, ranked, removeSave } from './club-cloud';
import { wordRows } from './duel-vocab';
import { makeQuestion } from './duel-bank';
import { domains, progressLog, learningEvent } from './learning';
import { featured } from './duel-wallet';
const ToneStudio = lazy(() => import('./Tones').then((m) => ({ default: m.Tones })));
const icons: IconName[] = ['shirt', 'gift', 'arcade', 'movie', 'compass', 'door'];
const drinks = wordRows.filter((w) => w[2] === '咖啡' || w[2] === '茶');

export function Backup({ onlyRestore = false }: { onlyRestore?: boolean }) {
  const [secret, code] = useState(''),
    [input, type] = useState(''),
    [notice, message] = useState(''),
    [pending, busy] = useState(false),
    [confirm, ask] = useState(false);
  const [copy, preview] = useState<Awaited<ReturnType<typeof restore>> | null>(null);
  async function act(mode: string) {
    if (pending) return;
    busy(true);
    message('');
    preview(null);
    try {
      if (mode === 'save') {
        const key = await upload();
        code(key);
        message('Copia guardada. Conserva este código en un lugar privado.');
      }
      if (mode === 'load') preview(await restore(input.trim()));
      if (mode === 'delete') {
        await removeSave();
        code('');
        ask(false);
        message('Se borró la copia en línea. Tu partida sigue aquí.');
      }
      if (mode === 'copy') {
        await navigator.clipboard.writeText(secret);
        message('Código copiado.');
      }
    } catch (e) {
      message(e instanceof Error ? e.message : 'No se pudo completar la operación.');
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <p>
        Guarda una copia cifrada de tu personaje, ropa, yuanes, logros y misiones. Hazlo antes de cambiar de
        dispositivo. Los mensajes y las grabaciones quedan fuera.
      </p>
      {!onlyRestore && (
        <button className="mw-social-primary" disabled={pending} onClick={() => act('save')}>
          <Icon name="lock" />
          {backupCode() ? 'Actualizar copia' : 'Guardar copia y crear código'}
        </button>
      )}
      {secret && (
        <>
          <output className="av-code">{secret}</output>
          <button className="cl-visit" onClick={() => act('copy')}>
            Copiar código
          </button>
        </>
      )}
      <small>Quien tenga el código puede recuperar tu partida. No lo envíes por el chat del juego.</small>
      <input
        className="av-input"
        aria-label="Código de recuperación"
        type="password"
        autoComplete="off"
        placeholder="Pega tu código de recuperación"
        maxLength={36}
        value={input}
        onChange={(e) => {
          type(e.target.value);
          preview(null);
        }}
      />
      <button className="cl-visit" disabled={pending || !input.trim()} onClick={() => act('load')}>
        Consultar copia
      </button>
      {copy && (
        <>
          <p>
            {copy.name} · ¥{copy.coins}. Reemplazará la partida de este navegador.
          </p>
          <button className="mw-social-primary" onClick={copy.apply}>
            Recuperar y volver a entrar
          </button>
        </>
      )}
      {!onlyRestore && backupCode() && (
        <button className="mw-leave" disabled={pending} onClick={() => (confirm ? act('delete') : ask(true))}>
          {confirm ? 'Confirmar eliminación de la copia' : 'Eliminar copia en línea'}
        </button>
      )}
      <small role="status">{pending ? 'Un momento…' : notice}</small>
    </>
  );
}

export function GlobalBoard({ club }: { club: Club }) {
  const [result, set] = useState<Awaited<ReturnType<typeof ranking>> | null>(null),
    [pending, busy] = useState(false),
    [notice, message] = useState('');
  async function run(op: 'join' | 'leave' | 'board') {
    if (pending) return;
    busy(true);
    message('');
    try {
      set(await ranking(op, club.me, club.get().wallet));
    } catch {
      message('Sin conexión con la tabla global. Sigues viendo tu clasificación local.');
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <div className="av-row">
        <button disabled={pending} onClick={() => run('board')}>
          Ver tabla global
        </button>
        <button disabled={pending} onClick={() => run(ranked() ? 'leave' : 'join')}>
          {ranked() ? 'Salir de la tabla' : 'Participar'}
        </button>
      </div>
      <small>
        Participar comparte tu alias, avatar y puntuación con los jugadores de la semana. Hasta 200 puestos.
      </small>
      {notice && <small role="status">{notice}</small>}
      {result && (
        <>
          <b>Clasificación global</b>
          <ol className="cl-board">
            {result.rows.map((r, i) => (
              <li key={r.key} data-mine={r.key === result.key}>
                <strong>{i + 1}</strong>
                <Icon name="trophy" />
                <b>{r.name}</b>
                <span>{r.wins}</span>
                <strong>{r.points}</strong>
              </li>
            ))}
          </ol>
          {!result.rows.length && <p>Todavía no hay jugadores inscritos.</p>}
        </>
      )}
    </>
  );
}

const fruit = wordRows.filter((w) => ['草莓', '葡萄', '苹果', '香蕉', '橙子', '樱桃'].includes(w[2]));
function Work({ club }: { club: Club }) {
  const { wallet: w } = club.get();
  const [task, start] = useState<'fruit' | 'week' | null>(null),
    [index, next] = useState(0),
    [error, retry] = useState(false),
    [award, show] = useState('');
  const [seed] = useState(() => crypto.randomUUID());
  const audio = useRef<HTMLAudioElement>(null);
  const weekly = task === 'week';
  const q = makeQuestion(
    { mode: 'race', lessons: [1, 2, 3, 4, 5, 6, 7], topic: 'all', help: false },
    w.week,
    index + 1,
  );
  const shift = parseInt(seed[0], 16) % 6,
    item = fruit[(index + shift) % 6];
  const target = weekly ? q.zh : item[2],
    source = weekly ? q.audio : item[6];
  const choices = weekly ? q.choices.map((c) => c.zh) : fruit.map((row) => row[2]);
  const n = weekly ? 10 : 5;
  function play() {
    if (audio.current) void audio.current.play().catch(() => {});
  }
  useEffect(() => {
    if (task) void audio.current?.play().catch(() => {});
  }, [task, source]);
  function pick(word: string) {
    const ok = word === target;
    learningEvent('listen', target, ok);
    if (!ok) {
      retry(true);
      return;
    }
    if (index < n - 1) {
      next(index + 1);
      retry(false);
      return;
    }
    const paid = weekly ? club.weekly() : club.earn('fruit', 15);
    show('¡Completado! +¥' + paid);
    start(null);
  }
  const paid = (job: string) => w.paidToday?.includes(job);
  function begin(value: 'week' | 'fruit') {
    start(value);
    retry(false);
    next(0);
    show('');
  }
  if (task)
    return (
      <>
        <h3>
          {weekly ? 'Desafío semanal' : 'Prepara el pedido'} · {index + 1}/{n}
        </h3>
        <audio ref={audio} src={source} />
        <button className="mw-social-primary" onClick={play}>
          <Icon name="replay" />
          Escuchar de nuevo
        </button>
        <div className="av-goods">
          {choices.map((word, i) => (
            <button key={word} onClick={() => pick(word)}>
              {!weekly && <span style={{ backgroundImage: 'url(' + fruit[i][5] + ')' }} />}
              {word}
            </button>
          ))}
        </div>
        {error && <p role="status">Escucha otra vez y vuelve a elegir.</p>}
        <button className="mw-leave" onClick={() => start(null)}>
          Dejar el reto
        </button>
      </>
    );
  return (
    <>
      {award && (
        <strong className="av-prize" role="status">
          {award}
        </strong>
      )}
      <div className="cl-shortcuts">
        <button disabled={paid('fruit')} onClick={() => begin('fruit')}>
          <Icon name="bag" />
          Trabajar en la frutería <b>{paid('fruit') ? '✓' : '¥15'}</b>
        </button>
        <button disabled={paid('delivery')} onClick={() => (w.delivery ? club.travel() : club.delivery())}>
          <Icon name="compass" />
          {w.delivery ? 'Llevar pedido al estadio' : 'Repartir un pedido'}{' '}
          <b>{paid('delivery') ? '✓' : '¥10'}</b>
        </button>
        <button disabled={w.weekly} onClick={() => begin('week')}>
          <Icon name="trophy" />
          Diez palabras de la semana <b>{w.weekly ? '✓' : '¥50'}</b>
        </button>
        <button onClick={() => club.companions.open()}>
          <Icon name="chat" />
          Misiones en pareja <b>¥15–20</b>
        </button>
        <button onClick={() => club.navigate('arcade')}>
          <Icon name="arcade" />
          {['Reto mixto', '¿Qué hora es?', 'Laberinto'][featured(w.day)]} <b>×2</b>
        </button>
      </div>
      <small>Los encargos se renuevan cada día. El reto semanal vuelve el lunes, hora de Lima.</small>
    </>
  );
}

function Passport() {
  const log = progressLog();
  return (
    <>
      <div className="cl-info">
        <b>Autonomía en Pekín</b>
        <span>{log.words.length} expresiones</span>
      </div>
      {Object.entries(domains).map(([k, title]) => {
        const values = log.skills[k as keyof typeof domains] || [];
        const score = Math.round((values.reduce((a, b) => a + b, 0) * 100) / (values.length || 1));
        return (
          <div className="av-meter" key={k}>
            <span>{title}</span>
            <b>{values.length ? score + '%' : '—'}</b>
            <progress max={100} value={score} />
          </div>
        );
      })}
      <small>
        Últimos 30 intentos por habilidad. Un acierto con ayuda suma la mitad. El dictado reconoce la frase,
        sin calificar los tonos.
      </small>
      {Object.keys(log.weak).length > 0 && (
        <p>Para repasar · {Object.keys(log.weak).slice(-5).join(' · ')}</p>
      )}
      <Suspense fallback={<small>Preparando audio…</small>}>
        <ToneStudio />
      </Suspense>
    </>
  );
}
export function CityMenu({ club, view }: { club: Club; view: View }) {
  const state = useSyncExternalStore(club.subscribe, club.get, club.get);
  const [order, setOrder] = useState(false);
  const w = state.wallet;
  if (view === 'backup') return <Backup />;
  if (view === 'work') return <Work club={club} />;
  if (view === 'passport') return <Passport />;
  if (view === 'cafe')
    return order ? (
      <Checkout
        kind="cafe"
        avatar={club.me.avatar}
        price={3}
        onAccept={() => {
          setOrder(false);
          club.spend('cafe');
        }}
        onClose={() => setOrder(false)}
      />
    ) : (
      <>
        <div className="av-goods">
          {drinks.map((d) => (
            <button key={d[2]} onClick={() => void new Audio(d[6]).play().catch(() => {})}>
              <span style={{ backgroundImage: 'url(' + d[5] + ')' }} />
              {d[2]} · ¥3
            </button>
          ))}
        </div>
        <button className="mw-social-primary" disabled={w.coins < 3} onClick={() => setOrder(true)}>
          Pedir en mandarín · ¥3
        </button>
        <small>Bebidas servidas · {w.drinks || 0}</small>
      </>
    );
  if (view === 'bike')
    return (
      <>
        <p>Recorre la avenida en bicicleta. Puedes volver a montarla desde este menú.</p>
        <button
          className="mw-social-primary"
          disabled={!w.bike && w.coins < 150}
          onClick={() => club.spend('bike')}
        >
          {w.bike
            ? state.riding
              ? 'Bajar de la bicicleta'
              : 'Montar en bicicleta'
            : 'Comprar bicicleta · ¥150'}
        </button>
      </>
    );
  if (view === 'home')
    return (
      <>
        <p>
          {w.home
            ? 'Elige la decoración de tu apartamento.'
            : 'Visita el apartamento y compra tu propia decoración por ¥500.'}
        </p>
        <div className="av-themes">
          {['Jade', 'Flor de cerezo', 'Azul noche'].map((theme, i) => (
            <button
              key={theme}
              disabled={w.coins < 500 && !w.home}
              onClick={() => club.spend('home', i)}
              aria-pressed={!!w.home && w.decor === i}
            >
              <span style={{ background: ['#5cbb8d', '#e28193', '#708ac7'][i] }} />
              {theme}
              <small>{w.home ? 'Decorar' : 'Comprar · ¥500'}</small>
            </button>
          ))}
        </div>
        <button className="cl-visit" onClick={() => club.avenue('home')}>
          Visitar apartamento
        </button>
      </>
    );
  return (
    <>
      <button className="av-banner" onClick={() => club.avenue()}>
        <span>
          <b>Pasear por la avenida</b>
          <small>Seis destinos al sur de la ciudad</small>
        </span>
        <Icon name="compass" />
      </button>
      <div className="cl-shortcuts">
        {avenuePlaces.map((p, i) => (
          <button key={p} onClick={() => club.avenue(p)}>
            <Icon name={icons[i]} />
            {venueNames[p]}
            <Icon name="next" />
          </button>
        ))}
      </div>
      <button className="mw-social-primary" onClick={() => club.navigate('work')}>
        Trabajos y retos
      </button>
      <small>Entra caminando y toca el nombre del lugar para interactuar.</small>
    </>
  );
}
