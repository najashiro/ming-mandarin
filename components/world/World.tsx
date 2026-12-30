'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Icon, Letter, Strawberry, type IconName } from './Icons';
import { FamilyPhoto } from './FamilyPhoto';
import { Multiplayer, type SocialScreen } from './Multiplayer';
import type { OnlineConfig } from './social';
import { learningEvent } from './learning';
import { readWallet } from './duel-wallet';
import { films } from './city';
import { Atlas, missions } from './Atlas';
import type { PlayerPosition } from './location';
import { ScreenGuide } from './ScreenGuide';
import type { GameScene, Site } from './scene';
import { lines, type LineId } from './lines';
import { listen, speechEngine, streetAudio, type Voice } from './media';
import {
  turns,
  turnAt,
  clock,
  balance,
  birthday,
  suggest,
  steps,
  playerName,
  rewards,
  isJob,
  unlocked,
  fresh,
  completed,
  loadProgress,
  complete,
  record,
  matchReply,
  storageKey,
  type Chapter,
  type Progress,
  type TurnKey,
} from './mission';

type Message = { id: LineId; role: Voice; index: number };
type Panel = SocialScreen | 'street' | 'map' | 'bag' | 'instructions' | 'dialogue' | 'complete' | 'restart';
const markerLabel: Record<Site, string> = {
  intro: 'Conocer a Ma Dawei',
  plaza: 'Hablar con Xiaoyun',
  visit: 'Hacer planes con Song Hua',
  time: 'Dar la hora',
  directions: 'Orientar a una estudiante',
  market: 'Hablar con la vendedora',
  lane: 'Entrar al callejón',
  door: 'Visitar el número 35',
};
const tasks = birthday.map((id) => ({
  id,
  icon: missions[id].icon,
  hint: missions[id].goal,
  zh: { call: '宋华', market: '两斤草莓', door: '35号' }[id],
}));
type ButtonProps = { name: IconName; label: string; onClick: () => void; active?: boolean; extra?: string };
function Round({ name, label, onClick, active, extra = '' }: ButtonProps) {
  return (
    <button
      type="button"
      className={'mw-round ' + extra + (active ? ' is-active' : '')}
      aria-label={label}
      aria-haspopup={name === 'map' ? 'dialog' : undefined}
      title={label}
      onClick={onClick}
    >
      <Icon name={name} />
    </button>
  );
}
function Translation({ id, level }: { id: LineId; level: number }) {
  if (!level) return null;
  return (
    <span className="mw-help-text">
      <span lang="zh-Latn">{lines[id].py}</span>
      {level === 2 && <span lang="es">{lines[id].es}</span>}
    </span>
  );
}
export default function World({ online }: { online?: OnlineConfig }) {
  const saveKey = online ? storageKey + ':online' : storageKey;
  const canvas = useRef<HTMLCanvasElement>(null),
    marker = useRef<HTMLButtonElement>(null);
  const engine = useRef<GameScene | null>(null),
    audio = useRef<ReturnType<typeof streetAudio> | null>(null);
  const stickId = useRef<number | null>(null);
  const stickElement = useRef<HTMLDivElement>(null);
  const cancelVoice = useRef<(() => void) | null>(null),
    permissionShown = useRef(false);
  const [ready, setReady] = useState(false),
    [lost, setLost] = useState(false);
  const [panel, setPanel] = useState<Panel>(online ? 'join' : 'street'),
    [site, setSite] = useState<Site | null>(null);
  const [mapPosition, setMapPosition] = useState<PlayerPosition | null>(null);
  const [destination, setDestination] = useState<Chapter>('intro');
  const [guided, setGuided] = useState(false);
  const [restartFrom, setRestartFrom] = useState<Panel>('complete');
  const [chapter, setChapter] = useState<Chapter>('call'),
    [turn, setTurn] = useState<TurnKey>('call');
  const [history, setHistory] = useState<Message[]>([]);
  const [selected, setSelected] = useState<LineId | null>(null);
  const answering = useRef(false);
  const [replaying, setReplaying] = useState<number | null>(null);
  const [level, setLevel] = useState(0),
    [playing, setPlaying] = useState<LineId | null>(null);
  const [speech, setSpeech] = useState<'idle' | 'notice' | 'listening' | 'unsupported' | 'retry' | 'denied'>(
    'idle',
  );
  const [progress, setProgress] = useState<Progress>(fresh),
    [canSave, setCanSave] = useState(true);
  const [clubCoins, setClubCoins] = useState(0);
  const [toast, setToast] = useState<{ icon: 'check' | 'lock'; text: string } | null>(null);
  const [item, setItem] = useState<LineId>('gift');
  const [silent, setSilent] = useState(false);
  const [returnTo, setReturnTo] = useState<Panel>('street');
  const ticket = online && panel === 'bag' ? readWallet().ticket : null;
  const step = completed(progress);
  const dialogue = turnAt(turn, step);
  const usedHelp = birthday.filter((id) => progress.helped.includes(id)).length;
  const usedVoice = birthday.filter((id) => progress.spoken.includes(id)).length;
  const active = progress.active;
  const selectedSite = active && active !== 'call' && !progress[active] ? active : null;
  const offTopic =
    selected && isJob(chapter) && dialogue.replies.some(([id, next]) => id === selected && next === turn);
  const outside = panel === 'street';
  const social = panel === 'club' || panel === 'join' || panel === 'company' || panel === 'phrases';
  function save(next: Progress) {
    setProgress(next);
    try {
      localStorage.setItem(saveKey, JSON.stringify(next));
      setCanSave(true);
    } catch {
      setCanSave(false);
    }
  }
  function stopVoice() {
    cancelVoice.current?.();
    cancelVoice.current = null;
    setSpeech('idle');
  }
  function play(key: LineId, voice: Voice = 'npc', index: number | null = null) {
    if (answering.current) return;
    stopVoice();
    setSilent(false);
    setReplaying(index);
    audio.current?.play(key, voice);
  }
  function cancelReply() {
    answering.current = false;
    setSelected(null);
    setReplaying(null);
    audio.current?.stop();
  }
  function open(next: Panel) {
    stopVoice();
    cancelReply();
    setHistory([]);
    setLevel(0);
    setSilent(false);
    setToast(null);
    stickId.current = null;
    if (next === 'map' && engine.current) {
      setMapPosition(engine.current.position());
      setDestination(suggest(progress));
    }
    setPanel(next);
  }
  function travel(key: Chapter | null) {
    if (key && !unlocked(progress, key)) return;
    if (key) engine.current?.travel(key);
    else engine.current?.reset();
    setGuided(key !== null);
    save({ ...progress, active: key });
    open('street');
  }
  function restart() {
    setRestartFrom(panel);
    open('restart');
  }
  function start(key: Chapter) {
    open('dialogue');
    setChapter(key);
    setTurn(key);
    play(turns[key].speaker);
  }
  function close() {
    if (panel === 'instructions') {
      open(returnTo);
      return;
    }
    if (panel === 'restart') {
      open(restartFrom);
      return;
    }
    open('street');
  }
  function help() {
    setLevel((level + 1) % 3);
    if (panel === 'dialogue') save(record(progress, chapter, 'helped'));
  }
  function instructions() {
    setReturnTo(panel);
    open('instructions');
  }
  function interact(place: Site) {
    if (!outside) return;
    if (place === 'lane') {
      engine.current?.enterLane();
      play('lane');
      return;
    }
    if (place === 'market' && progress.market && progress.active !== 'market') {
      openBag();
      return;
    }
    if (place === 'door') {
      if (progress.door && progress.active !== 'door') {
        open('complete');
        return;
      }
      if (!progress.market || !progress.call) {
        setToast({ icon: 'lock', text: (progress.call ? '两斤草莓' : '宋华') + ' → 35号' });
        return;
      }
    }
    start(place);
  }
  function openBag() {
    open('bag');
    const first = progress.market && !progress.door ? 'berries' : 'gift';
    setItem(first);
    play(first);
  }
  function select(reply: LineId, fromVoice = false) {
    const answer = dialogue.replies.find(([id]) => id === reply);
    if (!answer || answering.current || !audio.current) return;
    answering.current = true;
    stopVoice();
    setSilent(false);
    setReplaying(null);
    setSelected(reply);
    const next = answer[1];
    if (online)
      learningEvent(
        fromVoice ? 'voice' : 'talk',
        lines[dialogue.speaker].zh,
        next !== 'exit' && next !== turn,
        level > 0,
      );
    audio.current.play(reply, 'player', () => {
      answering.current = false;
      setSelected(null);
      setLevel(0);
      let p = fromVoice ? record(progress, chapter, 'spoken') : progress;
      if (next === 'success') {
        p = complete(p, chapter);
        if (p.active === chapter) p = { ...p, active: null };
      }
      if (p !== progress) save(p);
      if (next === 'success' || next === 'exit') {
        const won = next === 'success';
        if (won && !progress[chapter] && completed(p) === steps.length) {
          setItem(missions[chapter].clip);
          open('bag');
          return;
        }
        open(won && chapter === 'door' ? 'complete' : 'street');
        if (won && chapter !== 'door') {
          const change = balance(p) - balance(progress);
          const reward = change ? '  ·  ' + (change > 0 ? '+' : '−') + '¥' + Math.abs(change) : '';
          const result =
            chapter === 'call'
              ? '宋华  ·  35号'
              : chapter === 'market'
                ? '两斤草莓'
                : missions[chapter].title;
          setToast({ icon: 'check', text: result + reward });
        }
        return;
      }
      setHistory((previous) => {
        const index = (previous.at(-1)?.index ?? -1) + 1;
        const pair: Message[] = [
          { id: dialogue.speaker, role: 'npc', index },
          { id: reply, role: 'player', index: index + 1 },
        ];
        return [...previous.slice(-3), ...pair];
      });
      setTurn(next);
      play(turns[next].speaker);
    });
  }
  function startVoice() {
    if (speech === 'listening') {
      stopVoice();
      return;
    }
    const Engine = speechEngine();
    audio.current?.stop();
    if (!Engine) {
      setSpeech('unsupported');
      return;
    }
    if (!permissionShown.current && speech !== 'notice') {
      setSpeech('notice');
      return;
    }
    permissionShown.current = true;
    setSpeech('listening');
    try {
      cancelVoice.current = listen(Engine, (heard, error) => {
        cancelVoice.current = null;
        if (error === 'not-allowed' || error === 'service-not-allowed' || error === 'audio-capture') {
          setSpeech('denied');
          return;
        }
        const answer = matchReply(turn, heard, step);
        if (answer) {
          select(answer[0], true);
          return;
        }
        setSpeech('retry');
      });
    } catch {
      setSpeech('unsupported');
    }
  }
  const onVisit = useEffectEvent(interact);
  const onEscape = useEffectEvent(() => {
    if (speech !== 'idle') stopVoice();
    else if (!outside && panel !== 'join' && panel !== 'club') close();
  });
  useEffect(() => {
    let mounted = true;
    const screen = canvas.current!,
      pin = marker.current!;
    audio.current = streetAudio(setPlaying, () => setSilent(true));
    import('./scene')
      .then(({ mountStreet }) => {
        if (!mounted) return;
        let saved = fresh();
        try {
          saved = loadProgress(localStorage.getItem(saveKey));
        } catch {
          setCanSave(false);
        }
        setProgress(saved);
        engine.current = mountStreet(
          screen,
          pin,
          setSite,
          (s) => onVisit(s),
          () => setLost(true),
          () => {
            const id = stickId.current;
            const pad = stickElement.current;
            if (id === null || !pad) return;
            stickId.current = null;
            if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
            pad.removeAttribute('style');
          },
        );
        setReady(true);
      })
      .catch((error) => {
        console.error('Míng World', error);
        if (mounted) setLost(true);
      });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEscape();
    };
    const pause = () => {
      if (document.hidden) {
        stopVoice();
        cancelReply();
      }
    };
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('keydown', onKey);
    return () => {
      mounted = false;
      cancelVoice.current?.();
      audio.current?.dispose();
      engine.current?.dispose();
      document.removeEventListener('visibilitychange', pause);
      window.removeEventListener('keydown', onKey);
    };
  }, [saveKey]);
  useEffect(() => {
    engine.current?.mode(
      outside ? 'outside' : panel === 'dialogue' && chapter !== 'call' ? chapter : 'pause',
    );
  }, [outside, panel, chapter, ready]);
  useEffect(() => {
    engine.current?.afternoon(step / steps.length);
  }, [step, ready]);
  useEffect(() => {
    engine.current?.track(active);
  }, [active, ready]);
  useEffect(() => {
    engine.current?.speaking(playing === dialogue.speaker);
  }, [playing, dialogue.speaker]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);
  function steer(e: PointerEvent<HTMLDivElement>) {
    if (!engine.current || e.pointerId !== stickId.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2),
      dy = e.clientY - (r.top + r.height / 2);
    const divisor = Math.max(Math.hypot(dx, dy), r.width * 0.32);
    const { stick } = engine.current;
    stick.x = dx / divisor;
    stick.y = dy / divisor;
    e.currentTarget.style.setProperty('--x', stick.x * r.width * 0.265 + 'px');
    e.currentTarget.style.setProperty('--y', stick.y * r.width * 0.265 + 'px');
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    if (engine.current) engine.current.stick.x = engine.current.stick.y = 0;
    e.currentTarget.removeAttribute('style');
  }
  const replay = (key: LineId, voice: Voice = 'npc') => (
    <Round
      name={playing === key && replaying === null ? 'wave' : 'replay'}
      active={playing === key && replaying === null}
      label={'Escuchar ' + lines[key].zh}
      onClick={() => play(key, voice)}
    />
  );
  const bulb = (
    <Round
      name="clue"
      label={['Mostrar pinyin', 'Mostrar español', 'Ocultar ayudas'][level]}
      onClick={help}
      active={level > 0}
      extra="mw-bulb"
    />
  );
  const exit = <Round name="close" label="Cerrar" onClick={close} extra="mw-close" />;
  const hint = <Round name="hint" label="Ayuda en español" onClick={instructions} />;
  const phoneStep =
    active ??
    (guided && step < steps.length
      ? suggest(progress)
      : progress.door
        ? 'complete'
        : !progress.call
          ? 'call'
          : !progress.market
            ? 'market'
            : 'door');
  function follow() {
    if (phoneStep === 'call') start('call');
    else if (active && active === site) interact(site);
    else open('map');
  }
  const currentSite = site ?? 'market';
  return (
    <div
      className={'mw ' + (outside ? 'mw-out' : 'mw-in')}
      lang="zh-Hans"
      data-panel={panel}
      data-stage={step}
    >
      <canvas
        ref={canvas}
        aria-label={online ? 'Calle de Pekín' : 'Calle de Pekín en primera persona'}
        className="mw-canvas"
      />
      <button
        ref={marker}
        hidden
        type="button"
        className={'mw-pin' + (site && site === selectedSite ? ' mw-tracked' : '')}
        aria-label={markerLabel[currentSite]}
        data-site={currentSite}
        onClick={() => {
          if (site) interact(site);
        }}
      >
        <Icon
          name={
            currentSite === 'lane' || currentSite === 'door'
              ? currentSite
              : isJob(currentSite)
                ? missions[currentSite].icon
                : 'chat'
          }
        />
      </button>
      {(!ready || lost) && (
        <div className="mw-loading">
          <div className="mw-seal">明</div>
          <strong>MÍNG WORLD · 北京</strong>
          {lost ? (
            <>
              <p lang="es">La escena 3D necesita WebGL 2. Vuelve a abrirla en Safari o Chrome.</p>
              <button onClick={() => location.reload()}>Reintentar</button>
            </>
          ) : (
            <div className="mw-loader" />
          )}
        </div>
      )}
      {online && ready && !lost && (
        <Multiplayer
          progress={progress}
          coins={setClubCoins}
          onAvatar={(index) => audio.current?.setAvatar(index)}
          config={online}
          game={engine}
          screen={social || outside ? panel : 'away'}
          show={open}
        />
      )}
      <ScreenGuide street={ready && !lost && outside} />
      {ready && !lost && outside && (
        <>
          <div className="mw-stats">
            <span>
              <Icon name="clock" />
              {clock[step]}
            </span>
            <span>
              <Icon name="wallet" />¥{online ? clubCoins : balance(progress) + clubCoins}
            </span>
          </div>
          <div className="mw-tools">
            {hint}
            <Round
              name="map"
              label="Mapa y misiones"
              onClick={() => open('map')}
              extra={step < steps.length ? 'mw-notify' : ''}
            />
            <Round
              name="bag"
              label="Mochila"
              onClick={openBag}
              extra={progress.market && !progress.door ? 'mw-notify' : ''}
            />
          </div>
          <div
            ref={stickElement}
            className="mw-stick"
            role="group"
            aria-label="Palanca para caminar"
            onPointerDown={(e) => {
              if (stickId.current !== null) return;
              stickId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              steer(e);
            }}
            onPointerMove={steer}
            onPointerUp={release}
            onLostPointerCapture={release}
            onPointerCancel={release}
          >
            <span />
          </div>
          <div className="mw-bottom">
            {toast ? (
              <span className="mw-toast" role="status">
                <Icon name={toast.icon} />
                {toast.text}
              </span>
            ) : (
              <button
                className={'mw-go is-' + phoneStep}
                aria-label={
                  phoneStep === 'call'
                    ? 'Contestar a Song Hua'
                    : phoneStep === 'complete'
                      ? 'Mapa de misiones'
                      : active && active === site
                        ? 'Iniciar conversación'
                        : 'Consultar misión'
                }
                onClick={follow}
              >
                {phoneStep === 'market' ? (
                  <Strawberry />
                ) : (
                  <Icon name={phoneStep === 'complete' ? 'map' : missions[phoneStep].icon} />
                )}
                {phoneStep === 'complete'
                  ? '北京'
                  : phoneStep === 'call'
                    ? '宋华'
                    : phoneStep === 'market'
                      ? '两斤草莓'
                      : phoneStep === 'door'
                        ? '35号'
                        : missions[phoneStep].title}
                <span className="mw-count">
                  {step}/{steps.length}
                </span>
              </button>
            )}
          </div>
        </>
      )}
      {panel === 'dialogue' && (
        <section className={'mw-dialogue mw-' + chapter} data-turn={turn} aria-label="Conversación">
          {exit}
          <div className="mw-person">
            <Icon name={chapter === 'call' ? 'call' : 'chat'} />
            {missions[chapter].name}
          </div>
          <fieldset className="mw-conversation" disabled={selected !== null} aria-label="Diálogo">
            {history.length > 0 && (
              <div className="mw-history-space" style={{ height: history.length * 46 }}>
                <ol className="mw-history" key={history.at(-1)?.index} aria-label="Historial de conversación">
                  {history.map(({ role, id, index }) => {
                    const speaking = replaying === index && playing === id;
                    const speaker = role === 'player' ? progress.name || '我' : missions[chapter].name;
                    return (
                      <li key={index} data-role={role} data-line={id}>
                        <button
                          type="button"
                          className={speaking ? 'is-active' : ''}
                          onClick={() => play(id, role, index)}
                          aria-label={`Repetir ${speaker} · ${lines[id].zh}`}
                        >
                          <b>{speaker}</b>
                          <span>{lines[id].zh}</span>
                          <Icon name={speaking ? 'wave' : 'replay'} />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
            <div className="mw-utterance" key={history.at(-1)?.index ?? -1}>
              <div className="mw-words" aria-live="polite">
                <strong>{lines[dialogue.speaker].zh}</strong>
                <Translation id={dialogue.speaker} level={level} />
              </div>
              {replay(dialogue.speaker)}
              {bulb}
            </div>
            <div className="mw-responses">
              <div className="mw-choices">
                {dialogue.replies.map(([id]) => (
                  <div
                    key={id}
                    className={
                      'mw-choice' +
                      (selected === id ? (offTopic ? ' is-selected is-retry' : ' is-selected') : '')
                    }
                  >
                    <button data-reply={id} onClick={() => select(id)}>
                      {lines[id].zh}
                      <Translation id={id} level={level} />
                    </button>
                    {replay(id, 'player')}
                  </div>
                ))}
              </div>
              <Round
                name={speech === 'listening' ? 'wave' : 'mic'}
                label={speech === 'listening' ? 'Detener micrófono' : 'Responder por voz'}
                active={speech === 'listening'}
                onClick={startVoice}
                extra="mw-mic"
              />
            </div>
          </fieldset>
          {speech !== 'idle' && (
            <div className={'mw-voice is-' + speech} lang="es" role="status">
              {speech === 'notice' && (
                <>
                  <span>
                    Di una de las respuestas en mandarín. Tu navegador puede enviar el audio a su servicio de
                    voz. El juego no guarda grabaciones ni califica los tonos.
                  </span>
                  <button className="mw-primary" onClick={startVoice}>
                    Usar micrófono
                  </button>
                </>
              )}
              {speech === 'unsupported' &&
                'Este navegador no tiene dictado disponible. Puedes tocar una respuesta.'}
              {speech === 'retry' && 'No reconocí una opción. Inténtalo otra vez o toca una respuesta.'}
              {speech === 'denied' && 'El micrófono no está disponible. Puedes seguir por toque.'}
              {speech === 'listening' && (
                <>
                  <Icon name="wave" />
                  聆听中…
                </>
              )}
              <Round name="close" label="Cancelar voz" onClick={stopVoice} />
            </div>
          )}
          {chapter === 'plaza' && <FamilyPhoto />}
          {chapter === 'time' && (
            <span className="mw-receipt mw-time-clue">
              <Icon name="clock" />
              {clock[step]}
            </span>
          )}
          {chapter === 'directions' && turn !== 'jobThanks' && (
            <div className="mw-campus-clue" aria-label="Plano del campus">
              <span>体育馆</span>
              <span>图书馆</span>
              <span>校门</span>
              <span>食堂</span>
            </div>
          )}
          {turn === 'payment' && <span className="mw-receipt">两斤草莓 · ¥30</span>}
        </section>
      )}
      {ready && !lost && panel === 'map' && mapPosition && (
        <Atlas
          onAvenue={
            online
              ? (place) => {
                  setGuided(false);
                  close();
                  engine.current?.avenue(place);
                }
              : undefined
          }
          extraCoins={clubCoins}
          player={mapPosition}
          progress={progress}
          canSave={canSave}
          selected={destination}
          onSelect={setDestination}
          onName={(value) => save({ ...progress, name: playerName(value) })}
          onTravel={travel}
          onClose={close}
        />
      )}
      {!social && panel !== 'dialogue' && panel !== 'map' && !outside && (
        <div className="mw-backdrop">
          <section className={'mw-panel mw-' + panel} role="dialog" aria-modal="true" aria-label={panel}>
            {exit}
            {panel === 'instructions' ? (
              <div className="mw-guide" lang="es">
                <small>MÍNG WORLD　/　北京</small>
                <h2>{progress.name ? 'Hola, ' + progress.name : 'Tu tarde en Pekín'}</h2>
                <p>
                  Toca el ícono del mapa junto a la mochila. La flecha azul indica dónde estás y hacia dónde
                  miras. Cierra el mapa con la X para seguir en el mismo sitio.
                </p>
                <p>
                  En el mapa puedes escribir tu nombre junto al lápiz, elegir una misión por lección o ayudar
                  a los vecinos. El signo de interrogación muestra los objetivos en español.
                </p>
                <p>
                  Camina con la palanca y desliza para mirar. Toca el símbolo sobre un personaje para hablar.
                  En computadora, usa WASD o las flechas, arrastra para girar y pulsa E para hablar.
                </p>
                <p>
                  {online
                    ? 'Hay ¥30 reservados para las fresas. El saldo de la calle está disponible para gastar.'
                    : 'Empiezas con 30 yuanes (¥).'}{' '}
                  Cada encargo paga una vez. La mochila guarda un sello con audio por misión. El reloj avanza
                  15 minutos por cada misión nueva. Puedes repetir las conversaciones desde el mapa.
                </p>
                {online && (
                  <p>
                    Entra al Club para visitar la avenida, trabajar o invitar a alguien a una misión. En el
                    mapa puedes viajar directamente. Para correr, lleva la palanca al borde o mantén pulsada
                    Mayús al caminar. La carita abre los gestos y la cámara de fotos.
                  </p>
                )}
                {steps.map((k) => (
                  <div className="mw-task" key={k}>
                    <Icon name={progress[k] ? 'check' : missions[k].icon} />
                    <span>
                      <b>
                        L{missions[k].lesson} · {missions[k].area}
                        {isJob(k) ? ' · +¥' + rewards[k] : ''}
                      </b>
                      <br />
                      {missions[k].goal}
                    </span>
                  </div>
                ))}
                <p>
                  Para entrar en el número 35, completa primero la llamada y la compra de fresas. Tu nombre
                  aparece en el historial. En clase interpretas a un personaje del curso.
                </p>
                <ScreenGuide help />
                <p>
                  Toca una frase para responder en voz alta con la voz del protagonista. El altavoz permite
                  escuchar antes de elegir. Toca un mensaje anterior para volver a oírlo. La bombilla muestra
                  primero el pinyin y después el español. Usar el micrófono es opcional.
                </p>
                <p>
                  {canSave
                    ? online
                      ? 'La partida se guarda aquí. En Club puedes hacer una copia cifrada para otro dispositivo.'
                      : 'La partida se guarda solo en este navegador.'
                    : 'El almacenamiento está bloqueado. El avance durará hasta que cierres la página.'}{' '}
                  Los audios de práctica se crearon con IA.
                </p>
                <button className="mw-primary" onClick={close}>
                  Volver
                </button>
                <button
                  className="mw-text"
                  onClick={() => {
                    travel(null);
                  }}
                >
                  Volver a la entrada
                </button>
                <button className="mw-text" onClick={restart}>
                  Reiniciar partida
                </button>
              </div>
            ) : panel === 'restart' ? (
              <div lang="es" className="mw-guide">
                <h2>¿Reiniciar la partida?</h2>
                <p>
                  {online
                    ? 'Se reiniciarán las misiones. Los encargos ya cobrados no se pagarán de nuevo.'
                    : 'Se reiniciarán las misiones y sus premios.'}{' '}
                  Conservarás tu nombre
                  {online ? ' y los logros, las compras y los yuanes del club' : ''}.
                </p>
                <button
                  className="mw-primary"
                  onClick={() => {
                    setGuided(false);
                    save({ ...fresh(), name: progress.name });
                    engine.current?.reset();
                    open('street');
                  }}
                >
                  Reiniciar
                </button>{' '}
                <button className="mw-text" onClick={close}>
                  Cancelar
                </button>
              </div>
            ) : (
              <>
                <div className="mw-panel-heading">
                  <span>{panel === 'bag' ? '背包' : '生日快乐！'}</span>
                  {hint}
                </div>
                {panel === 'bag' ? (
                  <>
                    <div
                      className={'mw-passport' + (step === steps.length ? ' is-full' : '')}
                      aria-label="Pasaporte de Pekín"
                    >
                      <span className="mw-passport-mark">明</span>
                      <div>
                        <small>MÍNG WORLD　/　北京</small>
                        <strong>{progress.name || '我'}</strong>
                      </div>
                      <b>
                        {step}/{steps.length}
                      </b>
                      {step === steps.length && (
                        <span className="mw-passport-done">
                          <Icon name="check" />
                          完成
                        </span>
                      )}
                    </div>
                    {online && (
                      <button className="mw-wardrobe" onClick={() => engine.current?.wardrobe()}>
                        <Icon name="shirt" />
                        Mi armario <strong>¥{clubCoins}</strong>
                        <Icon name="next" />
                      </button>
                    )}
                    {ticket && (
                      <div className="av-ticket">
                        <Icon name="movie" />
                        <span>
                          {films[ticket.title]}
                          <small>
                            {ticket.day} · {ticket.pair ? 'Con compañía' : 'Individual'}
                          </small>
                        </span>
                        <strong>{ticket.seat}</strong>
                      </div>
                    )}
                    <div className="mw-inventory">
                      <button
                        aria-label="Invitación"
                        aria-pressed={item === 'gift'}
                        onClick={() => {
                          setItem('gift');
                          setLevel(0);
                          play('gift');
                        }}
                      >
                        <Letter />
                      </button>
                      {progress.market && !progress.door ? (
                        <button
                          aria-label="Fresas"
                          aria-pressed={item === 'berries'}
                          onClick={() => {
                            setItem('berries');
                            setLevel(0);
                            play('berries');
                          }}
                        >
                          <Strawberry />
                          <Strawberry />
                        </button>
                      ) : (
                        <div className="mw-empty">
                          <Icon name={progress.door ? 'check' : 'bag'} />
                        </div>
                      )}
                    </div>
                    <div className="mw-utterance">
                      <div className="mw-words">
                        {lines[item].zh}
                        {item === 'berries' ? ' · 两斤' : ''}
                        <Translation id={item} level={level} />
                      </div>
                      {replay(item, item === 'buyTwo' ? 'player' : 'npc')}
                      {bulb}
                    </div>
                    <div className="mw-stamps" aria-label="Recuerdos de Pekín">
                      {steps.map((k) => (
                        <button
                          key={k}
                          type="button"
                          disabled={!progress[k]}
                          aria-label={missions[k].es}
                          aria-pressed={item === missions[k].clip}
                          onClick={() => {
                            setItem(missions[k].clip);
                            setLevel(0);
                            play(missions[k].clip);
                          }}
                        >
                          <Icon name={progress[k] ? missions[k].icon : 'lock'} />
                          {missions[k].place}
                        </button>
                      ))}
                    </div>
                    <div className="mw-chips">
                      {(['behind', 'l6t12', 'buyTwo'] as LineId[]).map((id) => (
                        <button
                          key={id}
                          onClick={() => {
                            setItem(id);
                            setLevel(0);
                            play(id, id === 'buyTwo' ? 'player' : 'npc');
                          }}
                          className={item === id ? 'is-active' : ''}
                        >
                          <Icon name={playing === id ? 'wave' : 'replay'} />
                          {id === 'behind' ? '胡同' : id === 'l6t12' ? '35号' : '草莓'}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mw-progress">
                      <span>3 / 3</span>
                      {tasks.map((t) => (
                        <i key={t.id} className="is-done" />
                      ))}
                    </div>
                    {tasks.map((t) => (
                      <div key={t.id} className="mw-task">
                        <Icon name={t.icon} />
                        <b>{t.zh}</b>
                        <Icon name="check" />
                      </div>
                    ))}
                    <div className="mw-scores">
                      <span>
                        <Icon name="clue" />
                        {usedHelp}/3
                      </span>
                      <span>
                        <Icon name="mic" />
                        {usedVoice}/3
                      </span>
                      {replay('cheers', 'player')}
                      {bulb}
                    </div>
                    {level > 0 && (
                      <p className="mw-summary" lang="es">
                        Completaste {3 - usedHelp} de 3 escenas sin pistas de lectura. Usaste la voz en{' '}
                        {usedVoice}. <br />
                        {lines.cheers.py}
                        {level === 2 && ' · ' + lines.cheers.es}
                      </p>
                    )}
                    <div className="mw-actions">
                      <button className="mw-primary" onClick={() => open('map')}>
                        <Icon name="map" /> 北京 · {step}/{steps.length}
                      </button>
                      <button className="mw-text" aria-label="Reiniciar partida" onClick={restart}>
                        <Icon name="reset" />
                        重新开始
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        </div>
      )}
      {silent && (
        <div className="mw-warning" role="alert" lang="es">
          Toca el altavoz para reintentar el audio.
          <Round name="close" label="Cerrar aviso" onClick={() => setSilent(false)} />
        </div>
      )}
    </div>
  );
}
