'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ArenaProps, Match } from './duel-types';
import { ROUND_MS } from './duel-engine';
import { Icon } from './Icons';
import { Portrait } from './Portrait';
import { DragonDuel, HanziBoard } from './DuelArt';
import type { createTrack } from './duel-track';
import './duel-arena.css';

type View = Pick<ArenaProps, 'match' | 'seat'>;
const titles = { race: 'Carrera del mandarín', dragon: 'Batalla de dragones', hanzi: 'Duelo de caracteres' };
const goals = {
  race: 'Avanza con cada acierto. ¡Llega a cinco!',
  dragon: 'Carga tu dragón con cinco aciertos.',
  hanzi: 'Diez rondas. Si empatan, decide el tiempo.',
};

function Track({ match, costumes }: Pick<ArenaProps, 'match' | 'costumes'>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [track, setTrack] = useState<ReturnType<typeof createTrack>>();
  const [fallback, setFallback] = useState(false);
  const avatarA = match.players[0].avatar,
    avatarB = match.players[1].avatar;
  const first = costumes?.[0] ?? '',
    second = costumes?.[1] ?? '';
  const podium = match.phase === 'finished',
    winner = match.winner;
  useEffect(() => {
    let alive = true;
    let stage: ReturnType<typeof createTrack> | undefined;
    import('./duel-track')
      .then(({ createTrack }) => {
        if (!alive || !canvas.current) return;
        stage = createTrack(canvas.current, {
          avatars: [avatarA, avatarB],
          costumes: [first, second],
          podium,
          winner,
        });
        setTrack(stage);
      })
      .catch(() => {
        if (alive) setFallback(true);
      });
    return () => {
      alive = false;
      stage?.release();
    };
  }, [avatarA, avatarB, first, second, podium, winner]);
  const [a, b] = match.scores;
  const cheers = match.cheers;
  const lastCheers = useRef(cheers);
  useEffect(() => {
    track?.reflect(a, b, cheers > lastCheers.current);
    lastCheers.current = cheers;
  }, [track, a, b, cheers]);
  if (fallback) {
    return (
      <div className="da-fallback">
        {match.players.map((player, i) => (
          <div key={player.id}>
            <span style={{ left: podium ? '44%' : Math.min(83, match.scores[i] * 16) + '%' }}>
              <Portrait avatar={player.avatar} />
            </span>
          </div>
        ))}
      </div>
    );
  }
  return <canvas ref={canvas} className="da-track" aria-hidden="true" />;
}

function Clock({ match, countdown = false }: { match: Match; countdown?: boolean }) {
  const { until, phase } = match;
  const [ms, setMs] = useState(() => Math.max(0, until - Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => setMs(Math.max(0, until - Date.now())), 100);
    return () => clearInterval(id);
  }, [until]);
  const seconds = Math.ceil(ms / 1000);
  if (countdown)
    return (
      <span className="da-count" key={seconds}>
        {seconds || '¡Ya!'}
      </span>
    );
  if (phase !== 'playing') return <span className="da-clock da-vs">VS</span>;
  return (
    <span className="da-clock" data-urgent={seconds <= 3} aria-label={seconds + ' segundos'}>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle
          cx="22"
          cy="22"
          r="20"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - Math.min(1, ms / ROUND_MS) * 100}
        />
      </svg>
      {seconds}
    </span>
  );
}

function Scoreboard({ match, seat }: View) {
  return (
    <div className="da-scores">
      {match.players.map((player, side) => (
        <div className="da-side" key={player.id} data-team={side}>
          <span className="da-avatar">
            <Portrait avatar={player.avatar} />
          </span>
          <span className="da-person">
            <small>
              {seat === side
                ? 'Tú'
                : player.id === 'bot'
                  ? 'Práctica'
                  : seat === null
                    ? 'Jugador ' + (side + 1)
                    : 'Rival'}
            </small>
            <bdi>{player.name}</bdi>
          </span>
          <strong data-score={side} key={match.scores[side]}>
            {match.scores[side]}
          </strong>
        </div>
      ))}
      <Clock match={match} key={match.phase} />
    </div>
  );
}

function Celebration({ match, seat, costumes, prize, onExit, onRematch }: ArenaProps) {
  const winner = match.winner;
  const practice = match.players.some((p) => p.id === 'bot');
  const title =
    winner === null ? '¡Empate!' : seat === winner ? '¡Victoria!' : 'Ganó ' + match.players[winner].name;
  const timed = match.options.mode === 'hanzi' && match.scores[0] === match.scores[1] && winner !== null;
  return (
    <div
      className="da-end"
      data-result={winner === null ? 'draw' : winner === seat ? 'win' : seat === null ? 'spectator' : 'loss'}
    >
      <div className="da-winners">
        <h2 role="status">{title}</h2>
        <div className="da-podium">
          <Track match={match} costumes={costumes} />
          <div className="da-confetti" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} style={{ left: ((i * 43) % 99) + '%', animationDelay: (i % 9) * 0.16 + 's' }} />
            ))}
          </div>
        </div>
        <div className="da-total">
          {match.players.map((player, i) => (
            <div key={player.id} data-top={winner === null || i === winner}>
              <bdi>{player.name}</bdi>
              <b>
                {match.scores[i]} {match.scores[i] === 1 ? 'acierto' : 'aciertos'}
              </b>
              {match.options.mode === 'hanzi' && (
                <small>{(match.times[i] / 1000).toFixed(timed ? 3 : 1)} s</small>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="da-award">
        <div className="da-winnings">
          {timed && <span>Desempate por tiempo</span>}
          {seat === null ? (
            <strong>Duelo terminado</strong>
          ) : practice ? (
            <>
              <strong>Práctica completada</strong>
              <span>Desafía a otro jugador para ganar yuanes.</span>
            </>
          ) : prize ? (
            <>
              <strong>{prize.limited ? 'Límite diario alcanzado' : '+¥' + prize.coins}</strong>
              {prize.limited ? (
                <span>Ya cobraste tres duelos hoy. Puedes seguir jugando.</span>
              ) : (
                prize.bonus > 0 && <span>Incluye ¥{prize.bonus} por tu primera victoria del día</span>
              )}
              <small>{prize.rank}</small>
            </>
          ) : (
            <strong>Duelo terminado</strong>
          )}
        </div>
        {seat !== null && (
          <button className="da-gold" data-rematch onClick={onRematch}>
            <Icon name="reset" />
            {practice ? 'Volver a practicar' : 'Revancha'}
          </button>
        )}
        <button className="da-light" onClick={onExit}>
          Volver a la ciudad
        </button>
      </div>
    </div>
  );
}

function playFromStart(player: HTMLAudioElement) {
  player.currentTime = 0;
  return player.play();
}

function Round({
  match,
  seat,
  onAnswer,
  onCheer,
  audio,
}: ArenaProps & { audio: RefObject<HTMLAudioElement | null> }) {
  const { question: q, phase, picks, options } = match;
  const [help, setHelp] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const reveal = phase === 'reveal';
  const pick = seat === null ? null : picks[seat];
  const locked = seat === null || pick !== null || phase !== 'playing';
  const listen = q.format !== 'read';
  const phrase = q.format === 'phrase';
  const compose = phrase && options.topic === 'phrases' && seat !== null && !reveal;
  const [order, assemble] = useState<number[]>([]);
  const words = Array.from(q.zh.replace(/[\p{P}\s]/gu, ''));
  const size = Math.max(1, Math.ceil(words.length / 5));
  const tokens = Array.from({ length: Math.ceil(words.length / size) }, (_, i) =>
    words.slice(i * size, (i + 1) * size).join(''),
  ).reverse();
  const attempt = order.map((i) => tokens[i]).join('');
  const prompt = compose
    ? 'Ordena la frase'
    : phrase
      ? '¿Qué frase oyes?'
      : listen
        ? '¿Qué oyes?'
        : 'Elige la imagen';
  const word = reveal || (q.format === 'read' && options.mode !== 'hanzi');
  const showTranslation = help && options.help;
  const status = seat === null ? 'Respuesta' : pick === q.correct ? '¡Bien!' : pick === -1 ? 'Tiempo' : 'Era';
  useEffect(() => {
    const player = audio.current;
    if (!player || !q.audio || !(reveal || listen)) return;
    let active = true;
    playFromStart(player).catch((error) => {
      if (active && error?.name !== 'AbortError') setBlocked(true);
    });
    return () => {
      active = false;
      player.pause();
    };
  }, [q.audio, listen, reveal, audio]);
  function replay() {
    const player = audio.current;
    if (!player) return;
    playFromStart(player)
      .then(() => setBlocked(false))
      .catch((error) => {
        if (error?.name !== 'AbortError') setBlocked(true);
      });
  }
  return (
    <div className="da-round" data-format={q.format} data-help={showTranslation}>
      <div className="da-ask">
        {q.audio && (
          <button className="da-sound" data-blocked={blocked} aria-label="Repetir audio" onClick={replay}>
            <Icon name="replay" />
          </button>
        )}
        <div className="da-prompt" role="status">
          {reveal ? <small>{status}</small> : pick !== null ? <small>Respuesta enviada</small> : null}
          {word ? (
            <b lang="zh-Hans" data-long={q.zh.length > 6}>
              {q.zh}
            </b>
          ) : (
            <b>{blocked && listen ? 'Toca el altavoz' : prompt}</b>
          )}
          {showTranslation && (
            <span>
              <i>{q.py}</i> · {q.es}
            </span>
          )}
        </div>
        {options.help && (
          <button
            className="da-help"
            aria-label="Pinyin y español"
            aria-pressed={help}
            onClick={() => setHelp((value) => !value)}
          >
            <Icon name="hint" />
          </button>
        )}
      </div>
      {compose ? (
        <div className="av-assemble">
          <b lang="zh-Hans">{attempt || '…'}</b>
          <div>
            {tokens.map((t, i) => (
              <button key={i} disabled={locked || order.includes(i)} onClick={() => assemble([...order, i])}>
                {t}
              </button>
            ))}
          </div>
          <div>
            <button disabled={locked || !order.length} onClick={() => assemble(order.slice(0, -1))}>
              Deshacer
            </button>
            <button
              disabled={locked || order.length < tokens.length}
              onClick={() => onAnswer(attempt === words.join('') ? q.correct : (q.correct + 1) % 4)}
            >
              Enviar
            </button>
          </div>
        </div>
      ) : (
        <div className="da-answers">
          {q.choices.map((option, i) => {
            const correct = reveal && q.correct === i;
            const wrong = reveal && pick === i && !correct;
            const photo = option.image.startsWith('/');
            const state = correct ? 'correct' : wrong ? 'wrong' : pick === i ? 'selected' : 'open';
            return (
              <button
                key={i}
                data-answer={i}
                data-state={state}
                data-photo={photo}
                disabled={locked}
                aria-pressed={pick === i}
                aria-label={i + 1 + '. ' + (phrase ? option.zh : option.es)}
                onClick={() => onAnswer(i)}
              >
                {phrase ? (
                  <strong lang="zh-Hans" data-long={option.zh.length > 9}>
                    {option.zh}
                  </strong>
                ) : photo ? (
                  // This view also runs as a static bundle, without Next's image service.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" src={option.image} draggable={false} />
                ) : (
                  <span
                    className="da-glyph"
                    data-wide={option.image.length > 3 && /[0-9]/.test(option.image)}
                  >
                    {option.image}
                  </span>
                )}
                {showTranslation && <span className="da-gloss">{option.es}</span>}
                <span className="da-letter">
                  {correct || wrong ? <Icon name={correct ? 'check' : 'close'} /> : 'ABCD'[i]}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {seat === null && (
        <button className="da-cheer da-gold" data-cheer onClick={onCheer}>
          <span lang="zh-Hans">加油！</span> Animar
        </button>
      )}
    </div>
  );
}

export function DuelArena(props: ArenaProps) {
  const { match, seat, costumes, onExit, onAnswer } = props;
  const { options, phase, round, cheers } = match;
  const [leaving, setLeaving] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const finished = phase === 'finished';
  const countdown = phase === 'countdown';
  const mode = options.mode;
  const tie = mode !== 'hanzi' && Math.min(...match.scores) >= 5;
  function exit() {
    if (finished || seat === null || match.players.some((p) => p.id === 'bot')) onExit();
    else setLeaving(true);
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (finished || seat === null || match.players.some((p) => p.id === 'bot')) onExit();
        else setLeaving((value) => !value);
      } else if (
        seat !== null &&
        !leaving &&
        phase === 'playing' &&
        match.picks[seat] === null &&
        match.options.topic !== 'phrases' &&
        /^[1-4a-d]$/i.test(e.key)
      ) {
        const key = e.key.toLowerCase();
        const selection = 'abcd'.includes(key) ? 'abcd'.indexOf(key) : Number(key) - 1;
        if (selection < match.question.choices.length) onAnswer(selection);
      }
    }
    window.addEventListener('keydown', keyboard, true);
    return () => window.removeEventListener('keydown', keyboard, true);
  }, [finished, leaving, match, onAnswer, onExit, phase, seat]);
  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={titles[mode]}
      className="da-app"
      data-arena={mode}
      data-phase={phase}
      data-seat={seat ?? 'spectator'}
    >
      {!finished && <audio hidden ref={audio} src={match.question.audio || undefined} preload="auto" />}
      <div className="da-shell" inert={leaving && !finished}>
        <div className="da-heading">
          <button
            aria-label={finished ? 'Cerrar resultados' : seat === null ? 'Dejar de mirar' : 'Salir del duelo'}
            onClick={exit}
          >
            <Icon name="close" />
          </button>
          <h1>{titles[mode]}</h1>
          {!finished && (
            <span>
              {seat === null && <i>En vivo</i>}
              {tie ? 'Desempate' : 'Ronda ' + round + (mode === 'hanzi' ? '/10' : '')}
            </span>
          )}
        </div>
        {finished ? (
          <Celebration {...props} />
        ) : (
          <div className="da-board">
            <div className="da-play">
              <Scoreboard match={match} seat={seat} />
              <div className="da-stage">
                {mode === 'race' ? (
                  <Track match={match} costumes={costumes} />
                ) : mode === 'dragon' ? (
                  <DragonDuel match={match} />
                ) : (
                  <HanziBoard word={countdown ? '明' : match.question.zh} />
                )}
                {cheers > 0 && (
                  <span key={cheers} className="da-shout" lang="zh-Hans">
                    加油！
                  </span>
                )}
              </div>
            </div>
            {countdown ? (
              <div className="da-start" role="status">
                <Clock match={match} countdown />
                <p>{goals[mode]}</p>
              </div>
            ) : (
              <Round key={round} audio={audio} {...props} />
            )}
          </div>
        )}
      </div>
      {leaving && !finished && (
        <div className="da-overlay" role="alertdialog" aria-label="Confirmar salida">
          <div>
            <b>¿Salir del duelo?</b>
            <p>Se cancelará para los dos sin repartir premios.</p>
            <button className="da-gold" onClick={() => setLeaving(false)}>
              Seguir jugando
            </button>
            <button className="da-light" onClick={onExit}>
              Salir
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
