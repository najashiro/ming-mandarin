'use client';

import { memo, useEffect, useId, useRef, useState } from 'react';
import { lines, type LineId } from './lines';
import { lineSource } from './media';
import { Icon } from './Icons';
import { Portrait } from './Portrait';
import './club-film.css';

type Scene = 'gate' | 'photo' | 'clock' | 'hutong' | 'party' | 'fruit';
type Cue = [key: LineId, seconds: number, actor: 0 | 1, scene: Scene];
type Props = { title: number; start: number; partner: string; onExit: () => void };

// Cue lengths include breathing room after the corresponding static Míng recordings.
// Slots, including the gaps, stay fixed even if a device loads a clip slowly.
function film(name: string, cast: [number, number], script: Cue[]) {
  let duration = 0;
  const cues = script.map(([key, seconds, actor, scene]) => {
    const from = duration;
    duration += Math.round(seconds * 1000);
    const source =
      scene === 'fruit' || (scene === 'hutong' && ['l6t1', 'l6t2', 'l6t3', 'l6t14'].includes(key))
        ? lines[key].src
        : lineSource(key, actor ? 'player' : 'npc');
    return { key, from, to: duration, actor, scene, source };
  });
  return { name, cast, duration, cues };
}
const films = [
  film(
    'Mi nuevo amigo',
    [1, 2],
    [
      ['introHello', 3.5, 0, 'gate'],
      ['hi', 3.4, 1, 'gate'],
      ['askName', 7, 0, 'gate'],
      ['mary', 3.9, 1, 'gate'],
      ['askCountry', 4, 0, 'gate'],
      ['peru', 4.2, 1, 'gate'],
      ['askStudy', 4.6, 0, 'gate'],
      ['alsoChinese', 4.5, 1, 'gate'],
      ['glad', 4.5, 0, 'gate'],
      ['gladToo', 4.5, 1, 'gate'],
      ['goodbye', 3.8, 1, 'gate'],
    ],
  ),
  film(
    'Un día en Pekín',
    [0, 3],
    [
      ['twoPhotos', 3.7, 0, 'photo'],
      ['whosePhoto', 3.1, 1, 'photo'],
      ['familyPhoto', 8.7, 0, 'photo'],
      ['prettyPhoto', 3.8, 1, 'photo'],
      ['askBrother', 3.1, 1, 'photo'],
      ['olderBrother', 5, 0, 'photo'],
      ['askParents', 4.1, 1, 'photo'],
      ['parentsJobs', 4.7, 0, 'photo'],
      ['askClass', 3.4, 0, 'clock'],
      ['grammarClass', 4.7, 1, 'clock'],
      ['askTired', 3.4, 0, 'clock'],
      ['notTired', 4.9, 1, 'clock'],
      ['inviteMovie', 10.7, 0, 'clock'],
      ['movieTitle', 3.9, 1, 'clock'],
      ['movieYes', 4.3, 0, 'clock'],
      ['greatIdea', 3.4, 1, 'clock'],
    ],
  ),
  film(
    'Feliz cumpleaños',
    [3, 0],
    [
      ['l6t1', 4, 1, 'hutong'],
      ['l6t2', 5.7, 0, 'hutong'],
      ['l6t3', 5.5, 1, 'hutong'],
      ['l6t4', 4.5, 0, 'hutong'],
      ['l6t5', 4.1, 1, 'hutong'],
      ['l6t6', 7, 0, 'hutong'],
      ['l6t11', 3.9, 1, 'hutong'],
      ['l6t12', 6, 0, 'hutong'],
      ['l6t13', 4.8, 1, 'hutong'],
      ['l6t14', 4.5, 0, 'hutong'],
      ['welcome', 4.8, 0, 'party'],
      ['birthday', 5, 1, 'party'],
      ['thanks', 2.3, 0, 'party'],
      ['youreWelcome', 2.6, 1, 'party'],
      ['happy', 4, 0, 'party'],
      ['toast', 3.6, 0, 'party'],
      ['cheers', 4.2, 1, 'party'],
    ],
  ),
  film(
    'En el mercado',
    [2, 1],
    [
      ['l7t1', 3.5, 0, 'fruit'],
      ['l7t2', 4.3, 1, 'fruit'],
      ['l7t3', 4.4, 0, 'fruit'],
      ['l7t4', 6.2, 1, 'fruit'],
      ['l7t5', 3, 0, 'fruit'],
      ['l7t6', 6.1, 1, 'fruit'],
      ['l7t7', 3.4, 0, 'fruit'],
      ['l7t8', 3.6, 1, 'fruit'],
      ['l7t9', 3.8, 0, 'fruit'],
      ['l7t10', 3.6, 1, 'fruit'],
      ['l7t11', 6.9, 0, 'fruit'],
      ['l7t12', 6.1, 1, 'fruit'],
      ['l7t13', 3.8, 0, 'fruit'],
      ['l7t14', 6.6, 1, 'fruit'],
      ['l7t15', 8, 0, 'fruit'],
      ['l7t16', 4.7, 1, 'fruit'],
      ['l7t17', 6.6, 0, 'fruit'],
    ],
  ),
];

function Skyline({ scene }: { scene: Scene }) {
  const night = scene === 'party' || scene === 'clock';
  return (
    <>
      <rect x="-900" y="-900" width="2600" height="1500" fill={night ? '#444580' : '#8acddd'} />
      <circle cx="516" cy="10" r="68" fill={night ? '#ffecc4' : '#ffe399'} />
      {night && <circle cx="545" cy="-13" r="62" fill="#444580" />}
      <g className="cf-cloud">
        <path d="M161 15q15-26 42-23q29-53 80 0q24-3 38 23Z" fill="#fff4e2" opacity={night ? 0.35 : 0.9} />
      </g>
      {Array.from({ length: 20 }, (_, i) => (
        <g key={i} transform={'translate(' + (i * 89 - 440) + ' ' + (26 + ((i * 31) % 75)) + ')'}>
          <rect width="84" height="190" fill={night ? '#333662' : '#65a8b4'} />
          {[0, 1, 2].map((n) => (
            <path
              key={n}
              d={'M12 ' + (11 + n * 17) + 'h59'}
              stroke={night ? '#ffd48a' : '#91c9c8'}
              strokeWidth="6"
              strokeDasharray="8 7"
            />
          ))}
        </g>
      ))}
      <path d="M-700 230H1600V960H-700Z" fill={night ? '#ae7778' : '#e5c49e'} />
      <path
        d="M-700 279H1600M-700 366H1600M-700 525H1600M400 230L-300 680M400 230L1100 680"
        fill="none"
        stroke="#73473b"
        strokeWidth="3"
        opacity=".18"
      />
      {[-1, 1].map((side) => (
        <g key={side} transform={'translate(400 0) scale(' + side + ' 1)'}>
          <path d="M66 110H1300V263H66Z" fill={night ? '#a5574f' : '#f9d8b0'} />
          <path d="M42 74Q78 88 156 54H1300V126H60Z" fill="#29485a" />
          <path d="M51 95H1300M65 114H1300" stroke="#527586" strokeWidth="8" />
          <path d="M63 132H1300" stroke="#98412f" strokeWidth="16" />
          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
            <g key={n} transform={'translate(' + (97 + 155 * n) + ' 157)'}>
              <rect
                width="118"
                height="86"
                fill={night ? '#ffb865' : '#4c6973'}
                stroke="#9f4736"
                strokeWidth="9"
              />
              <path d="M27 0V86M59 0V86M91 0V86M0 25H118" stroke="#a44b37" strokeWidth="6" />
            </g>
          ))}
          <path d="M283 285L274 107L230 47M274 157L351 63" stroke="#75422f" fill="none" strokeWidth="20" />
          <path
            d="M184 51L211 -31L306 -67L398 -5L410 71L326 94L247 84Z"
            fill={night ? '#2d5055' : '#5b9f61'}
          />
          <path d="M184 51L211 -31L306 -67L315 20L254 39Z" fill={night ? '#48636d' : '#8ac25e'} />
        </g>
      ))}
      {scene === 'fruit' ? (
        <g>
          <path d="M43 273V-20H757V273" stroke="#744535" fill="none" strokeWidth="19" />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              transform={'translate(' + (i * 64 + 16) + ' 0)'}
              d="M0-180H64V42Q32 82 0 42Z"
              fill={i % 2 ? '#fff1cb' : '#ec6356'}
            />
          ))}
        </g>
      ) : (
        <>
          <path d="M-200 -210Q400 195 1000 -210" stroke="#442b3e" fill="none" strokeWidth="4" />
          {[0, 1, 2, 3, 4, 5, 6].map((n) => {
            const x = 106 + 98 * n,
              y = -7.5 - (x - 400) ** 2 * 0.0005625;
            return (
              <g key={n} transform={'translate(' + x + ' ' + y + ')'}>
                <g className="cf-lantern" style={{ animationDelay: -n * 0.42 + 's' }}>
                  <path d="M0 0V53" stroke="#be6b38" strokeWidth="5" />
                  <ellipse rx="18" ry="21" cy="24" fill={n % 2 ? '#f45441' : '#f68a40'} />
                  <ellipse rx="10" ry="21" cy="24" fill="none" stroke="#ffd58b" strokeWidth="2" />
                  <path d="M-8 4H8M-8 44H8" stroke="#9f372c" strokeWidth="5" />
                </g>
              </g>
            );
          })}
        </>
      )}
    </>
  );
}

function Actor({
  avatar,
  right,
  speaks,
  gesture,
}: {
  avatar: number;
  right: boolean;
  speaks: boolean;
  gesture: boolean;
}) {
  const color = ['#21866f', '#d45848', '#377cc3', '#df9c2e'][avatar];
  return (
    <g transform={'translate(' + (right ? 584 : 216) + ' 312) scale(' + (right ? -1 : 1) + ' 1)'}>
      <ellipse rx="95" ry="13" cy="6" fill="#4a2b37" opacity=".23" />
      <path d="M-30-116L-33-9M30-116L32-9" stroke="#3c405f" strokeWidth="41" />
      <path d="M-54-14H-8L1-2V6H-54ZM9-14H55L65-2V6H9Z" fill="#3f303a" />
      <g className={speaks ? 'cf-actor cf-saying' : 'cf-actor'}>
        <path d="M-40-167Q-74-151-73-97L-59-85H-39Z" fill={color} />
        <circle cx="-61" cy="-87" r="14" fill="#ffa878" />
        <path d="M-48-167H49L61-86H-58Z" fill={color} />
        <g transform="translate(48 -151)">
          <g className={gesture ? 'cf-wave' : speaks ? 'cf-gesture' : ''}>
            <path d="M0 0L18 39L39 66" stroke="#ffab77" strokeWidth="24" strokeLinecap="round" />
            <path d="M0 0L18 39" stroke={color} strokeWidth="32" strokeLinecap="round" />
            <circle cx="39" cy="67" r="17" fill="#ffc291" />
          </g>
        </g>
        <g className="cf-head" transform="translate(-91 -302) scale(1.91)">
          <svg width="100" height="100">
            <Portrait avatar={avatar} />
          </svg>
        </g>
      </g>
    </g>
  );
}

function Feature({ scene, index }: { scene: Scene; index: number }) {
  if (scene === 'gate' && index < 4)
    return (
      <g>
        <path d="M318 231V97H482V231" stroke="#a94835" strokeWidth="17" fill="none" />
        <path d="M285 72Q318 83 363 49H437Q482 83 515 72L503 97H297Z" fill="#274858" />
        <rect x="347" y="82" rx="6" width="106" height="40" fill="#22544f" stroke="#e9b366" strokeWidth="3" />
        <text x="400" y="110" fontSize="25" textAnchor="middle" fill="#ffe6b6">
          大学
        </text>
      </g>
    );
  if (scene === 'gate')
    return (
      <g className="cf-prop">
        <path
          d="M320 133Q360 121 400 145Q440 121 480 133V232Q442 216 400 239Q358 216 320 232Z"
          fill="#fff2ce"
          stroke="#8b4333"
          strokeWidth="7"
        />
        <path d="M400 145V236" stroke="#dabab1" strokeWidth="5" />
        <text x="361" y="195" fontSize="43" textAnchor="middle" fill="#a44735">
          {index < 6 ? '秘' : '汉'}
        </text>
        <text x="438" y="195" fontSize="43" textAnchor="middle" fill="#a44735">
          {index < 6 ? '鲁' : '语'}
        </text>
      </g>
    );
  if (scene === 'photo')
    return (
      <g className="cf-prop">
        <g transform="rotate(-9 400 190)">
          <rect x="312" y="116" width="176" height="142" fill="#fff7df" />
          <rect x="322" y="126" width="156" height="108" fill="#91c8b5" />
          {[0, 1, 2, 3].map((i) => (
            <g
              key={i}
              transform={'translate(' + (i % 2 ? 399 : 324) + ' ' + (i < 2 ? 121 : 164) + ') scale(.70)'}
              className="cf-head"
            >
              <svg width="100" height="100">
                <Portrait avatar={i} />
              </svg>
            </g>
          ))}
        </g>
      </g>
    );
  if (scene === 'clock')
    return (
      <g className="cf-prop">
        <circle cx="400" cy="170" r="70" fill="#fff4cb" stroke="#b6463d" strokeWidth="10" />
        <path
          d="M400 109V118M400 222V231M339 170H348M452 170H461M400 170L365 183M400 170V217"
          stroke="#405362"
          strokeLinecap="round"
          strokeWidth="8"
        />
        <circle cx="400" cy="170" r="7" fill="#b6463d" />
      </g>
    );
  if (scene === 'hutong')
    return (
      <g className="cf-prop">
        <path
          d="M311 143L399 124L490 155L489 257L396 228L311 257Z"
          stroke="#fff4d3"
          fill="#96c7a7"
          strokeWidth="8"
        />
        <path d="M325 223L370 193L432 205L462 166" stroke="#ffe7aa" strokeWidth="12" fill="none" />
        <path d="M455 192Q415 151 455 139Q495 151 455 192" fill="#cf463a" />
        <circle cx="455" cy="156" r="8" fill="#fff4c2" />
        {index >= 7 && (
          <text x="346" y="188" fontWeight="bold" fill="#214950" fontSize="38">
            35
          </text>
        )}
      </g>
    );
  if (scene === 'party')
    return (
      <g>
        <ellipse cx="400" cy="294" rx="125" ry="21" fill="#663923" opacity=".36" />
        <path d="M307 219H493V282Q400 303 307 282Z" fill="#ed9371" />
        <path d="M307 220V243Q337 261 354 237Q400 266 430 237Q465 259 493 243V220Z" fill="#ffdeb5" />
        <ellipse cx="400" cy="220" rx="93" ry="19" fill="#fff1d6" />
        {[370, 400, 430].map((x) => (
          <g key={x} transform={'translate(' + x + ' 210)'}>
            <path d="M0 0V-43" stroke="#df5b60" strokeWidth="11" />
            <path className="cf-fire" d="M0-47Q-18-51 0-77Q18-51 0-47" fill="#ffbb36" />
          </g>
        ))}
      </g>
    );
  return (
    <g>
      <rect x="88" y="287" width="624" height="215" fill="#a45536" />
      <path d="M60 276H740V309H60Z" fill="#f7bb79" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
        <g key={n} transform={'translate(' + (150 + 61 * n) + ' ' + (253 + (n % 2) * 7) + ')'}>
          <path
            fill={n < 4 ? '#e64a3b' : '#cb304a'}
            d={
              n < 4
                ? 'M-29-5Q-28-33 0-22Q26-33 29-5Q26 28 0 24Q-24 28-29-5Z'
                : 'M-29-7Q-26-34 0-26Q27-33 28-5Q22 15 0 26Q-27 8-29-7Z'
            }
          />
          <path fill="#448359" d="M0-18Q-24-23-21-36Q-5-39 1-25Q8-42 26-32Q18-18 0-18" />
          <ellipse cx="-12" cy="-8" rx="5" ry="8" fill="#ffcb93" />
        </g>
      ))}
      {index >= 4 && (
        <g className="cf-prop">
          <rect
            x="341"
            y="123"
            width="118"
            height="67"
            rx="8"
            fill="#204f48"
            stroke="#f6d399"
            strokeWidth="6"
          />
          <text x="400" y="169" textAnchor="middle" fill="#ffe8a4" fontSize="33" fontWeight="bold">
            ¥{index < 8 ? '5.5' : index < 11 ? 16 : index < 12 ? 14 : index < 14 ? 30 : index < 16 ? 52 : 8}
          </text>
        </g>
      )}
    </g>
  );
}

const Picture = memo(function Picture({
  scene,
  cast,
  index,
  actor,
}: {
  scene: Scene;
  cast: [number, number];
  index: number;
  actor: number;
}) {
  return (
    <svg className="cf-picture" viewBox="35 -18 730 390" aria-hidden="true">
      <Skyline scene={scene} />
      {scene !== 'fruit' && <Feature scene={scene} index={index} />}
      {cast.map((avatar, i) => (
        <Actor
          key={i}
          avatar={avatar}
          right={i === 1}
          speaks={actor === i}
          gesture={actor === i && ((scene === 'gate' && (index <= 1 || index > 9)) || scene === 'party')}
        />
      ))}
      {scene === 'fruit' && <Feature scene={scene} index={index} />}
    </svg>
  );
});

function time(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function ClubFilm({ title, start, partner, onExit }: Props) {
  const movie = films[title] ?? films[0];
  const label = useId();
  const [now, setNow] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState<number | null>(null);
  const [help, setHelp] = useState(false);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const position = Math.min(movie.duration, (paused ?? now) - start - offset);
  const index = movie.cues.findIndex((cue) => cue.to > position);
  const ended = position >= movie.duration;
  const cue = position < 0 || ended ? null : movie.cues[index];
  const line = cue && lines[cue.key];
  const canPlay = paused === null && !muted && cue;
  const from = start + offset + (cue?.from ?? 0);
  useEffect(() => {
    if (paused !== null || ended) return;
    const timer = window.setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(timer);
  }, [paused, ended]);
  useEffect(() => {
    const audio = player.current;
    if (!audio || !canPlay) return;
    let valid = true;
    audio.src = canPlay.source;
    const delta = Date.now() - from;
    if (delta > 380) audio.currentTime = delta / 1000;
    void audio
      .play()
      .then(() => {
        if (valid) setBlocked(false);
      })
      .catch(() => {
        if (valid) setBlocked(true);
      });
    return () => {
      valid = false;
      audio.pause();
    };
  }, [canPlay, from]);
  function sound() {
    const audio = player.current;
    if (blocked || muted) {
      setBlocked(false);
      setMuted(false);
      if (audio && cue && paused === null) {
        if (audio.getAttribute('src') !== cue.source) audio.src = cue.source;
        void audio.play().catch(() => setBlocked(true));
      }
    } else setMuted(true);
  }
  function pause() {
    const t = Date.now();
    if (paused === null) {
      setPaused(t);
      return;
    }
    setOffset(offset + t - paused);
    setPaused(null);
    setNow(t);
  }
  return (
    <section
      className={'cf-film' + (paused !== null ? ' cf-paused' : '')}
      role="dialog"
      aria-modal="true"
      aria-labelledby={label}
    >
      <audio ref={player} preload="auto" />
      <header>
        <Icon name="movie" />
        <div>
          <h2 id={label}>{movie.name}</h2>
          {partner && (
            <small>
              Con <bdi>{partner}</bdi>
            </small>
          )}
        </div>
        {blocked && !ended && (
          <button type="button" className="cf-enable" onClick={sound}>
            Activar audio
          </button>
        )}
        {!partner && !ended && (
          <button
            type="button"
            onClick={pause}
            aria-label={paused ? 'Continuar película' : 'Pausar película'}
          >
            {paused ? '▶' : 'Ⅱ'}
          </button>
        )}
        {!blocked && !ended && (
          <button
            type="button"
            onClick={sound}
            aria-label={muted ? 'Activar sonido' : 'Silenciar película'}
            aria-pressed={!muted}
          >
            <Icon name="replay" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setHelp(!help)}
          aria-label="Ayuda de la película"
          aria-pressed={help}
        >
          <Icon name="hint" />
        </button>
        <button type="button" onClick={onExit} aria-label="Salir del cine">
          <Icon name="close" />
        </button>
      </header>
      <div className="cf-stage">
        <Picture
          scene={cue?.scene ?? (ended ? movie.cues[movie.cues.length - 1].scene : movie.cues[0].scene)}
          index={Math.max(index, 0)}
          cast={movie.cast}
          actor={cue?.actor ?? -1}
        />
        {(!cue || paused !== null) && (
          <div className="cf-title">
            <small>MÍNG · 北京</small>
            <strong>{ended ? 'Fin' : movie.name}</strong>
            {ended ? (
              <button type="button" onClick={onExit}>
                Volver a la ciudad
              </button>
            ) : paused !== null ? (
              <button type="button" onClick={pause}>
                Continuar
              </button>
            ) : (
              <span>{Math.ceil(-position / 1000)}</span>
            )}
          </div>
        )}
      </div>
      <footer>
        <div className="cf-subtitle">
          {line && (
            <>
              <b lang="zh-Hans">{line.zh}</b>
              {help && (
                <>
                  <span lang="zh-Latn">{line.py}</span>
                  <span lang="es">{line.es}</span>
                </>
              )}
            </>
          )}
        </div>
        <div className="cf-length">
          <span>{time(position)}</span>
          <progress max={movie.duration} value={Math.max(0, position)} />
          <span>{time(movie.duration)}</span>
        </div>
      </footer>
    </section>
  );
}
