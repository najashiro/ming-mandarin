import { useState } from 'react';
import type { PlayerPosition } from './location';
import { BeijingMap } from './BeijingMap';
import { Icon, type IconName } from './Icons';
import {
  balance,
  isJob,
  jobs,
  rewards,
  steps,
  story,
  suggest,
  unlocked,
  type Chapter,
  type Progress,
} from './mission';
import type { LineId } from './lines';
import './atlas.css';

export const missions = {
  intro: {
    name: '马大为',
    place: '大学',
    title: '你好！',
    lesson: '1–2',
    icon: 'chat',
    clip: 'askName',
    es: 'Tu primer compañero',
    area: 'Universidad',
    goal: 'Saluda a Ma Dawei. Elige un personaje, preséntate y cuenta qué idioma estudias.',
  },
  plaza: {
    name: '王小云',
    place: '公园',
    title: '全家福',
    lesson: '3',
    icon: 'photo',
    clip: 'familyPhoto',
    es: 'La foto de familia',
    area: 'Jardín del lago',
    goal: 'Cruza el puente y pregunta a Xiaoyun por su hermano o por el trabajo de sus padres.',
  },
  visit: {
    name: '宋华',
    place: '电影院',
    title: '看电影',
    lesson: '4',
    icon: 'movie',
    clip: 'freeTomorrow',
    es: 'Planes para mañana',
    area: 'Cine',
    goal: 'Compara horarios con Song Hua. Pueden ir al cine o practicar juntos la conversación.',
  },
  call: {
    name: '宋华',
    place: '超市',
    title: '打电话',
    lesson: '6',
    icon: 'call',
    clip: 'l6t12',
    es: 'La llamada',
    area: 'Supermercado',
    goal: 'Contesta a Song Hua y localiza la casa de la fiesta. Pídele que repita si lo necesitas.',
  },
  market: {
    name: '老板',
    place: '市场',
    title: '买草莓',
    lesson: '7',
    icon: 'bag',
    clip: 'l7t13',
    es: 'El regalo',
    area: 'Mercado',
    goal: 'Negocia dos jin de fresas, un kilo en total. Tienes 30 yuanes para el regalo.',
  },
  door: {
    name: '林强',
    place: '胡同',
    title: '生日快乐',
    lesson: '5',
    icon: 'gift',
    clip: 'toast',
    es: 'La fiesta del 35',
    area: 'Callejón',
    goal: 'Lleva las fresas al número 35 y felicita a Lin Qiang por su cumpleaños.',
  },
  time: {
    name: '先生',
    place: '饭馆',
    title: '几点了？',
    lesson: '4',
    icon: 'clock',
    clip: 'askHour',
    es: '¿Qué hora es?',
    area: 'Restaurante',
    goal: 'Mira el reloj de la ciudad y dile la hora al vecino que espera junto al restaurante.',
  },
  directions: {
    name: '新同学',
    place: '大学',
    title: '在哪儿？',
    lesson: '6',
    icon: 'map',
    clip: 'askLibrary',
    es: 'Una alumna perdida',
    area: 'Universidad',
    goal: 'Guía a la nueva alumna al comedor y a la biblioteca. Usa el plano del campus.',
  },
} as const satisfies Record<
  Chapter,
  {
    name: string;
    place: string;
    title: string;
    lesson: string;
    icon: IconName;
    clip: LineId;
    es: string;
    area: string;
    goal: string;
  }
>;

export function Atlas({
  extraCoins = 0,
  onAvenue,
  player,
  progress,
  canSave,
  onName,
  onTravel,
  onClose,
  selected,
  onSelect,
}: {
  extraCoins?: number;
  onAvenue?: (place?: import('./avenue-layout').AvenuePlace) => void;
  player: PlayerPosition;
  progress: Progress;
  canSave: boolean;
  onName: (name: string) => void;
  onTravel: (key: Chapter | null) => void;
  onClose: () => void;
  selected: Chapter;
  onSelect: (key: Chapter) => void;
}) {
  const [name, setName] = useState(progress.name);
  const [help, setHelp] = useState(false);
  const done = steps.filter((k) => progress[k]);
  const errands = isJob(selected);
  const route = errands ? jobs : story;
  const mission = missions[selected];
  const locked = !unlocked(progress, selected);
  const needed = progress.call ? 'market' : 'call';
  const next = suggest(progress);
  const go = locked ? needed : selected;
  function tab(side: boolean) {
    const group = side ? jobs : story;
    return (
      <button
        type="button"
        aria-pressed={side === errands}
        aria-label={side ? 'Encargos de vecinos' : 'Misiones'}
        onClick={() => onSelect(isJob(next) === side ? next : (group.find((k) => !progress[k]) ?? group[0]))}
      >
        <Icon name={side ? 'wallet' : 'map'} />
        {help ? (side ? 'Encargos' : 'Misiones') : side ? '帮忙' : '任务'}
        <small>
          {group.filter((k) => progress[k]).length}/{group.length}
        </small>
      </button>
    );
  }
  return (
    <div className="mw-backdrop mw-atlas-shade">
      <section
        data-help={help}
        className="mw-atlas"
        role="dialog"
        aria-modal="true"
        aria-label="Mapa de Pekín"
      >
        <header>
          <div className="mw-atlas-brand">
            <b>明</b>
            <div>
              <small>MÍNG WORLD</small>
              <strong>北京</strong>
            </div>
          </div>
          <label className="mw-traveller">
            <Icon name="profile" />
            <input
              aria-label="Nombre del jugador"
              lang="es"
              autoComplete="off"
              enterKeyHint="done"
              placeholder={help ? 'Tu nombre' : '名字'}
              maxLength={18}
              value={name}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              onChange={(e) => {
                setName(e.target.value);
                onName(e.target.value);
              }}
              onBlur={() => setName(progress.name)}
            />
            <Icon name="pencil" />
          </label>
          <span className="mw-wallet">
            <Icon name="wallet" />¥{onAvenue ? extraCoins : balance(progress) + extraCoins}
          </span>
          <button
            className="mw-atlas-icon"
            aria-pressed={help}
            aria-label={help ? 'Ocultar traducciones' : 'Ayuda en español'}
            onClick={() => setHelp(!help)}
          >
            <Icon name="hint" />
          </button>
          <button className="mw-atlas-icon" aria-label="Cerrar" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <div className="mw-atlas-map">
          <BeijingMap
            onAvenue={onAvenue}
            player={player}
            help={help}
            selected={selected}
            done={done}
            onSelect={onSelect}
          />
        </div>
        <div className="mw-atlas-route" lang={help ? 'es' : 'zh-Hans'}>
          <nav>
            {tab(false)}
            {tab(true)}
          </nav>
          <div className="mw-itinerary" data-jobs={errands}>
            {route.map((id, i) => {
              const m = missions[id];
              return (
                <button
                  key={id}
                  data-mission={id}
                  aria-label={m.es}
                  aria-pressed={selected === id}
                  onClick={() => onSelect(id)}
                >
                  <span className={'mw-sequence' + (progress[id] ? ' is-done' : '')}>
                    {progress[id] ? <Icon name="check" /> : isJob(id) ? <Icon name={m.icon} /> : i + 1}
                  </span>
                  <span className="mw-stop-name">
                    <b>{help ? m.es : m.title}</b>
                    <small>{help ? m.area : m.place}</small>
                  </span>
                  <span className="mw-school-level">L{m.lesson}</span>
                  {!unlocked(progress, id) && <Icon name="lock" />}
                  {isJob(id) && !progress[id] && <span className="mw-prize">+¥{rewards[id]}</span>}
                </button>
              );
            })}
          </div>
          {(help || locked || !canSave || errands) && (
            <div className="mw-route-hint" aria-live="polite">
              {!canSave && <span lang="es">Guardado local desactivado. </span>}
              {locked
                ? help
                  ? 'Primero completa la llamada y la compra de fresas.'
                  : `宋华 ${progress.call ? '✓' : '○'}  ＋  两斤草莓 ${progress.market ? '✓' : '○'}  →  35号`
                : help
                  ? mission.goal
                  : errands
                    ? selected === 'time'
                      ? '现在几点？'
                      : '食堂  →  图书馆'
                    : null}
              {errands && help && <small> El premio se recibe una sola vez.</small>}
            </div>
          )}
        </div>
        <footer lang={help ? 'es' : 'zh-Hans'}>
          <button className="mw-roam" aria-label="Explorar libremente" onClick={() => onTravel(null)}>
            <Icon name="compass" />
            {help ? 'Explorar' : '自由探索'}
          </button>
          {help && (
            <span className="mw-footer-goal" lang="es">
              {locked ? 'Completa la llamada y compra las fresas.' : mission.goal}
            </span>
          )}
          <span className="mw-journey-meter" aria-label={done.length + ' de 8 misiones completadas'}>
            {done.length}/{steps.length}
            <span>
              {steps.map((k) => (
                <i key={k} data-done={progress[k]} />
              ))}
            </span>
          </span>
          <button className="mw-travel" onClick={() => onTravel(go)} aria-label={'Ir a ' + missions[go].area}>
            <Icon name={missions[go].icon} />
            {help
              ? (locked ? 'Primero · ' : '') + missions[go].area
              : (locked ? '先去' : '去') + missions[go].place}
            <Icon name="next" />
          </button>
        </footer>
      </section>
    </div>
  );
}
