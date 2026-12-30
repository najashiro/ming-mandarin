'use client';

import { useEffect, useRef, useState } from 'react';
import { learningEvent, reviewDeck, progressLog } from './learning';
import { makeQuestion } from './duel-bank';
import { wordRows } from './duel-vocab';
import type { Question } from './duel-types';
import { Icon } from './Icons';
import './arcade-hall.css';

type Mode = 0 | 1 | 2;
type Props = {
  bests: number[];
  cabinet?: Mode;
  featured: Mode;
  onChallenge: () => void;
  onBoard: () => void;
  onFinish: (mode: Mode, score: number) => number;
  onExit: () => void;
};
const cabinets = [
  { id: 0, title: 'Reto mixto', clue: 'Escucha y busca la imagen', color: '#ff9677' },
  { id: 1, title: '¿Qué hora es?', clue: 'Escucha y elige el reloj', color: '#ffd16d' },
  { id: 2, title: 'Laberinto', clue: 'Sigue las indicaciones', color: '#7fdfc9' },
] as const;
const steps = 5;
const signs = ['上边', '左边', '右边', '下边'];
const moves = [-7, -1, 1, 7];
const directions = signs.map((target) => {
  const [, , zh, py, es, image, audio] = wordRows.find((row) => row[2] === target)!;
  return { zh, py, es, image, audio };
});

type Game = {
  mode: Mode;
  questions: Question[];
  route: number[];
  round: number;
  score: number;
  pick: number | null;
  coins: number;
  missed?: boolean;
};
function startGame(mode: Mode): Game {
  const seed = crypto.randomUUID();
  const route = [24];
  const questions: Question[] = [];
  for (let round = 1; round <= steps; round++) {
    if (mode !== 2) {
      const options = {
        mode: 'race' as const,
        lessons: mode === 1 ? [4] : [1, 2, 3, 4, 5, 6, 7],
        topic: mode === 1 ? 'time' : 'all',
        help: true,
      };
      questions.push(makeQuestion(options, seed, round));
      continue;
    }
    // A simple path with no revisits, including at the four edges of the board.
    const from = route[round - 1];
    const open = moves.flatMap((step, i) => {
      const next = from + step;
      if (next < 0 || next >= 49 || Math.abs((next % 7) - (from % 7)) > 1 || route.includes(next)) return [];
      return [i];
    });
    const correct = open[Math.floor(Math.random() * open.length)];
    route.push(from + moves[correct]);
    const { zh, py, es, audio } = directions[correct];
    questions.push({ zh, py, es, audio, correct, format: 'listen', choices: directions });
  }
  if (mode === 0) {
    const weak = progressLog().weak;
    if (Object.keys(weak).length) {
      const pool = Array.from({ length: 90 }, (_, k) =>
        makeQuestion({ mode: 'race', lessons: [1, 2, 3, 4, 5, 6, 7], topic: 'all', help: true }, seed, k + 1),
      );
      return { mode, questions: reviewDeck(pool, weak), route, round: 0, score: 0, pick: null, coins: 0 };
    }
  }
  return { mode, questions, route, round: 0, score: 0, pick: null, coins: 0 };
}

function Cabinet({ mode }: { mode: Mode }) {
  const accent = cabinets[mode].color;
  return (
    <svg aria-hidden="true" className="mah-cab" viewBox="0 0 116 118" fill="none">
      <ellipse cx="58" cy="110" rx="48" ry="6" fill="#0e251f" opacity=".5" />
      <path
        d="M17 5h82l6 20-7 8v33l9 12-6 30H15L9 78l9-12V33l-7-8Z"
        fill="#18322f"
        stroke="#0a2523"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M18 25h80v45H18z" fill={accent} />
      <rect x="24" y="24" width="68" height="47" rx="6" fill="#192e31" />
      <rect x="27" y="27" width="62" height="41" rx="5" fill="#0f2325" stroke="#ffffff38" />
      <path d="M18 6h80l5 17H13Z" fill={accent} />
      <path d="M29 12h58m-56 5h54" stroke="#102a29" strokeWidth="2.6" opacity=".65" />
      {[22, 94].map((cx) => (
        <circle key={cx} cx={cx} cy="14" r="2.5" fill="#fff7d1" />
      ))}
      {mode === 0 && (
        <>
          <path d="M58 42c12-9 23 3 13 17-4 6-9 2-13 2s-9 4-13-2c-10-14 1-26 13-17" fill="#ff735e" />
          <path d="M58 41q-4-10-14-4 8 7 14 4m1 0q0-10 11-10-2 9-11 10" fill="#8ade7a" />
          <path d="M48 47q2-4 5-3" stroke="#fff3e3" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {mode === 1 && <Dial time="4:30" />}
      {mode === 2 && (
        <>
          <path
            d="M36 36h21v11h13V36h10v23H58v-6H46v6H36V42h9"
            stroke={accent}
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx="52" cy="43" r="3" fill="#ffbd68" />
          <circle cx="74" cy="54" r="3" fill="#fff7dd" />
        </>
      )}
      <path d="M17 68h82l7 12H10Z" fill="#fff1cb" />
      <path d="M10 80h96l-3 6H13Z" fill={accent} />
      <path d="M33 77v-9" stroke="#163931" strokeWidth="3" />
      <circle cx="33" cy="66" r="5" fill="#ef6251" stroke="#0c302a" strokeWidth="1.4" />
      <ellipse cx="75" cy="75" rx="5" ry="3" fill="#ee614c" />
      <ellipse cx="87" cy="73" rx="5" ry="3" fill="#208a73" />
      <rect x="48" y="89" width="20" height="15" rx="3" fill="#070f12" />
      <path d="M56 93v7" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M22 91h15m-14 5h14m41-5h15m-15 5h14" stroke="#55706e" strokeWidth="2.5" />
    </svg>
  );
}

function Dial({ time }: { time: string }) {
  const [hour, minute] = time.split(':').map(Number);
  return (
    <g transform="translate(58 47)">
      <circle r="18" fill="#ffc968" />
      <circle r="15.5" fill="#fff9e7" />
      {[0, 90, 180, 270].map((angle) => (
        <path key={angle} d="M0-14v2.7" stroke="#486c60" strokeWidth="1.6" transform={`rotate(${angle})`} />
      ))}
      <path
        d="M0 0V-8"
        stroke="#1a4038"
        strokeWidth="2.9"
        strokeLinecap="round"
        transform={`rotate(${30 * hour + minute / 2})`}
      />
      <path
        d="M0 0V-11"
        stroke="#de5e46"
        strokeWidth="2"
        strokeLinecap="round"
        transform={`rotate(${minute * 6})`}
      />
      <circle r="1.7" fill="#124837" />
    </g>
  );
}

function Maze({ game }: { game: Game }) {
  const progress = game.round + Number(game.pick !== null);
  const route = game.route;
  const pos = (n: number) => [(n % 7) * 12 + 6, Math.floor(n / 7) * 12 + 6];
  const [x, y] = pos(route[progress]);
  const [endX, endY] = pos(route[5]);
  const blocked = [0, 1, 4, 9, 12, 14, 18, 22, 26, 31, 34, 35, 37, 40, 44, 47, 48];
  return (
    <svg className="mah-board" viewBox="0 0 84 84" role="img" aria-label={`Laberinto. Paso ${progress} de 5`}>
      <rect width="84" height="84" rx="4" fill="#f4db9e" />
      {Array.from({ length: 49 }, (_, n) => {
        const [cx, cy] = pos(n);
        const wall = !route.includes(n) && blocked.includes(n);
        return wall ? (
          <g key={n}>
            <rect x={cx - 5.6} y={cy - 5.5} width="11" height="11" rx="2" fill="#226a55" />
            <rect x={cx - 5.6} y={cy - 6} width="11" height="9" rx="2" fill="#56a674" />
          </g>
        ) : (
          <circle key={n} cx={cx} cy={cy} r="1" fill="#bb8b57" />
        );
      })}
      <polyline
        points={route
          .slice(0, progress + 1)
          .map((n) => pos(n).join(','))
          .join(' ')}
        stroke="#e77939"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <g transform={'translate(' + endX + ' ' + endY + ')'}>
        <path d="M-3 5V-5L5-2L-3 1" stroke="#923929" strokeWidth="1.2" fill="#e44b34" />
      </g>
      <g className="mah-pawn" style={{ transform: `translate(${x}px,${y}px)` }}>
        <circle r="5.4" fill="#e15536" stroke="white" strokeWidth="1.2" />
        <path d="M-3 0Q0 4 3 0M-2-2v1m4-1v1" fill="none" stroke="#fff" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function ClockBuilder({
  question: q,
  done,
  select,
}: {
  question: Question;
  done: boolean;
  select: (i: number) => void;
}) {
  const time = q.choices[q.correct].image;
  const [hour, set] = useState(''),
    [minute, pick] = useState('');
  const minutes = ['', '一刻', '半', '四十五分'];
  return (
    <div className="av-clock">
      <svg aria-label={time} viewBox="38 27 40 40">
        <Dial time={time} />
      </svg>
      <b>
        现在{hour || '__'}点{minute === '整点' ? '' : minute || '__'}
      </b>
      <div>
        {['四', '五', '六'].map((t) => (
          <button disabled={done} key={t} aria-pressed={hour === t} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      <div>
        {minutes.map((t) => (
          <button
            disabled={done}
            key={t}
            aria-pressed={minute === (t || '整点')}
            onClick={() => pick(t || '整点')}
          >
            {t || '00'}
          </button>
        ))}
      </div>
      {!done && (
        <button
          className="mah-next"
          disabled={!hour || !minute}
          onClick={() =>
            select('现在' + hour + '点' + (minute === '整点' ? '' : minute) === q.zh ? q.correct : -1)
          }
        >
          Comprobar
        </button>
      )}
    </div>
  );
}
export function ArcadeHall({ bests, onFinish, onExit, cabinet, featured, onChallenge, onBoard }: Props) {
  const player = useRef<HTMLAudioElement | null>(null);
  const [game, setGame] = useState<Game | null>(() => (cabinet === undefined ? null : startGame(cabinet)));
  const firstCard = useRef(game?.questions[0]);
  const [translated, setTranslated] = useState(false);
  const [silent, setSilent] = useState(false);
  const [summary, setSummary] = useState(false);
  const settled = useRef(false);
  useEffect(
    () => () => {
      player.current?.pause();
    },
    [],
  );
  const all = bests.every((score) => score > 0);
  const total = bests[featured] + bests.reduce((a, b) => a + b, 0) + (all ? 3 : 0);
  const q = game?.questions[game.round];
  const build = game?.mode === 1 && game.round >= 2;
  const reveal = game?.pick != null;
  function play(question: Question) {
    const audio = (player.current ??= new Audio());
    audio.src = question.audio;
    setSilent(false);
    audio.play().catch((error) => {
      if (error.name !== 'AbortError' && audio.src.endsWith(question.audio)) setSilent(true);
    });
  }
  useEffect(() => {
    if (firstCard.current) play(firstCard.current);
  }, []);
  function begin(mode: Mode) {
    const next = startGame(mode);
    settled.current = false;
    setSummary(false);
    setTranslated(false);
    setGame(next);
    play(next.questions[0]);
  }
  function back() {
    player.current?.pause();
    if (!game) return onExit();
    setGame(null);
    setSummary(false);
  }
  function pick(i: number) {
    if (!game || !q || reveal || settled.current) return;
    learningEvent(game.mode === 2 ? 'route' : build ? 'read' : 'listen', q.zh, i === q.correct, translated);
    if (game.mode === 2 && i !== q.correct) {
      setGame({ ...game, missed: true });
      play(q);
      return;
    }
    const score = game.score + Number(i === q.correct && !game.missed);
    settled.current = true;
    const coins = game.round + 1 === steps ? onFinish(game.mode, score) : 0;
    setGame({ ...game, pick: i, score, coins });
  }
  function next() {
    if (!game || !reveal) return;
    if (game.round + 1 === steps) {
      player.current?.pause();
      setSummary(true);
      return;
    }
    const round = game.round + 1;
    settled.current = false;
    setTranslated(false);
    setGame({ ...game, round, pick: null, missed: false });
    if (game.mode !== 1 || round < 2) play(game.questions[round]);
    else player.current?.pause();
  }

  return (
    <div className="mah" role="dialog" aria-modal="true" aria-label="Salón de juegos">
      <section className="mah-panel">
        <header className="mah-top">
          <button aria-label={game ? 'Volver a las máquinas' : 'Salir del salón'} onClick={back}>
            <Icon name="back" />
          </button>
          <h2>{game ? cabinets[game.mode].title : 'Salón de juegos'}</h2>
          <span>
            {game ? (
              <>
                <Icon name="check" />
                {game.score}/5
              </>
            ) : (
              <>Hoy · ¥{total}/23</>
            )}
          </span>
        </header>
        {!game && (
          <>
            <div className="mah-machines">
              {cabinets.map(({ id, title, color, clue }) => (
                <button
                  key={id}
                  className="mah-machine"
                  data-machine={id}
                  onClick={() => begin(id)}
                  aria-label={title}
                >
                  <Cabinet mode={id} />
                  <span>
                    <b style={{ color }}>
                      {title}
                      {featured === id ? ' · ×2' : ''}
                    </b>
                    <small>{clue}</small>
                    <span className="mah-lights" aria-label={`Mejor marca de hoy, ${bests[id]} de 5`}>
                      {Array.from({ length: steps }, (_, i) => (
                        <i key={i} style={{ background: i < bests[id] ? color : undefined }} />
                      ))}
                      <strong>{bests[id]}/5</strong>
                    </span>
                  </span>
                  <Icon name="next" />
                </button>
              ))}
            </div>
            <div className="mah-note">
              <Icon name={all ? 'check' : 'gift'} />
              <span>
                Mejora tu récord. La máquina del día paga el doble.{' '}
                <b>{all ? '¡Bono de ¥3 ganado!' : '+¥3 al acertar en las tres máquinas.'}</b>
              </span>
            </div>
            <div className="av-row">
              <button onClick={onChallenge}>Desafiar a un compañero</button>
              <button onClick={onBoard}>Clasificación</button>
            </div>
          </>
        )}
        {game && summary && (
          <div className="mah-summary">
            <Icon name="trophy" />
            <h3>{game.score === 5 ? '¡Ronda perfecta!' : `${game.score} de 5 aciertos`}</h3>
            <strong>+¥{game.coins}</strong>
            <span>Mejor marca de hoy · {bests[game.mode]}/5</span>
            <div>
              <button onClick={back}>Ver máquinas</button>
              <button className="mah-next" onClick={() => begin(game.mode)}>
                Repetir <Icon name="reset" />
              </button>
            </div>
          </div>
        )}
        {game && q && !summary && (
          <div className="mah-play" data-cabinet={game.mode}>
            <div className="mah-prompt">
              <div className="mah-number">Ronda {game.round + 1} de 5</div>
              {game.mode === 2 && <Maze game={game} />}
              <div className="mah-actions">
                <button className="mah-speaker" aria-label="Repetir audio" onClick={() => play(q)}>
                  <Icon name="replay" />
                </button>
                <button
                  aria-label="Ayuda en español"
                  aria-pressed={translated}
                  onClick={() => setTranslated((v) => !v)}
                >
                  <Icon name="hint" />
                </button>
              </div>
              <div className="mah-word" aria-live="polite">
                {reveal || translated || silent || game.mode === 2 ? (
                  <b lang="zh-Hans">{q.zh}</b>
                ) : build ? (
                  'Forma la hora en chino'
                ) : (
                  cabinets[game.mode].clue
                )}
                {game.missed && !reveal && <small>Inténtalo otra vez. Tu personaje sigue aquí.</small>}
                {translated && (
                  <small>
                    {q.py} · {q.es}
                  </small>
                )}
              </div>
            </div>
            <div className="mah-options">
              {build ? (
                <ClockBuilder key={game.round} question={q} done={reveal} select={pick} />
              ) : (
                <div className="mah-answers">
                  {q.choices.map((option, i) => (
                    <button
                      key={i}
                      onClick={() => pick(i)}
                      data-option={i}
                      disabled={reveal}
                      aria-label={option.es}
                      data-state={
                        reveal
                          ? i === q.correct
                            ? 'right'
                            : i === game.pick
                              ? 'wrong'
                              : undefined
                          : undefined
                      }
                    >
                      {game.mode === 2 ? (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 32 32"
                          style={{ transform: `rotate(${[0, -90, 90, 180][i]}deg)` }}
                        >
                          <path
                            d="M16 27V5m-9 9 9-9 9 9"
                            fill="none"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="4"
                          />
                        </svg>
                      ) : game.mode === 1 ? (
                        <>
                          <svg aria-hidden="true" viewBox="38 27 40 40">
                            <Dial time={option.image} />
                          </svg>
                          {option.image}
                        </>
                      ) : option.image.startsWith('/') ? (
                        <span
                          role="img"
                          aria-label={option.es}
                          className="mah-art"
                          style={{ backgroundImage: `url("${option.image}")` }}
                        />
                      ) : (
                        <b>{option.image}</b>
                      )}
                      {reveal && (i === q.correct || i === game.pick) && (
                        <em>
                          <Icon name={i === q.correct ? 'check' : 'close'} />
                        </em>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {reveal && (
                <button className="mah-next" onClick={next}>
                  {game.round + 1 === steps ? 'Ver resultado' : 'Siguiente'} <Icon name="next" />
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
