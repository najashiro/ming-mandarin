'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Icon, Letter, Strawberry, type IconName } from './Icons';
import { ScreenGuide } from './ScreenGuide';
import type { GameScene, Site } from './scene';
import { lines, type LineId } from './lines';
import { listen, speechEngine, streetAudio, type Voice } from './media';
import {
  turns,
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
type Panel = 'street' | 'phone' | 'bag' | 'instructions' | 'dialogue' | 'complete' | 'restart';
const names = { market: '老板', call: '宋华', door: '林强' } as const;
const markerIcon: Record<Site, IconName> = { market: 'chat', lane: 'lane', door: 'door' };
const markerLabel: Record<Site, string> = {
  market: 'Hablar con la vendedora',
  lane: 'Entrar al callejón',
  door: 'Visitar el número 35',
};
const tasks = [
  { id: 'call', icon: 'call', zh: '宋华', hint: 'Escucha la llamada de Song Hua.' },
  { id: 'market', icon: 'bag', zh: '两斤草莓', hint: 'Negocia un kilo de fresas con tus 30 yuanes.' },
  {
    id: 'door',
    icon: 'gift',
    zh: '35号',
    hint: 'Detrás del restaurante, entra en el callejón y lleva el regalo al número 35.',
  },
] as const;
type ButtonProps = { name: IconName; label: string; onClick: () => void; active?: boolean; extra?: string };
function Round({ name, label, onClick, active, extra = '' }: ButtonProps) {
  return (
    <button
      type="button"
      className={'mw-round ' + extra + (active ? ' is-active' : '')}
      aria-label={label}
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
export default function World() {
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
  const [panel, setPanel] = useState<Panel>('street'),
    [site, setSite] = useState<Site | null>(null);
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
  const [toast, setToast] = useState(''),
    [item, setItem] = useState<LineId>('gift');
  const [silent, setSilent] = useState(false);
  const [returnTo, setReturnTo] = useState<Panel>('street');
  const dialogue = turns[turn];
  const step = completed(progress);
  const outside = panel === 'street';
  function save(next: Progress) {
    setProgress(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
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
    setToast('');
    stickId.current = null;
    if (next === 'phone') setItem('gift');
    setPanel(next);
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
      open(progress.door ? 'complete' : 'phone');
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
    if (place === 'market' && progress.market) {
      openBag();
      return;
    }
    if (place === 'door') {
      if (progress.door) {
        open('complete');
        return;
      }
      if (!progress.market || !progress.call) {
        open('phone');
        if (progress.market) play('l6t12');
        else play('buyTwo', 'player');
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
    audio.current.play(reply, 'player', () => {
      answering.current = false;
      setSelected(null);
      setLevel(0);
      let p = fromVoice ? record(progress, chapter, 'spoken') : progress;
      if (next === 'success') p = complete(p, chapter);
      if (p !== progress) save(p);
      if (next === 'success' || next === 'exit') {
        open(p.door ? 'complete' : 'street');
        if (next === 'success' && !p.door) setToast(chapter === 'market' ? '两斤草莓  ·  −¥30' : '宋华  ·  35号');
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
        const answer = matchReply(turn, heard);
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
    else if (!outside) close();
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
          saved = loadProgress(localStorage.getItem(storageKey));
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
  }, []);
  useEffect(() => {
    engine.current?.mode(outside ? 'outside' : panel === 'dialogue' && chapter !== 'call' ? chapter : 'pause');
  }, [outside, panel, chapter, ready]);
  useEffect(() => {
    engine.current?.speaking(playing === dialogue.speaker);
  }, [playing, dialogue.speaker]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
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
  const phoneStep = progress.door ? 'complete' : !progress.call ? 'call' : !progress.market ? 'market' : 'door';
  const currentSite = site ?? 'market';
  return (
    <div className={'mw ' + (outside ? 'mw-out' : 'mw-in')} lang="zh-Hans" data-panel={panel} data-stage={step}>
      <canvas ref={canvas} aria-label="Calle de Pekín en primera persona" className="mw-canvas" />
      <button
        ref={marker}
        hidden
        type="button"
        className="mw-pin"
        aria-label={markerLabel[currentSite]}
        data-site={currentSite}
        onClick={() => {
          if (site) interact(site);
        }}
      >
        <Icon name={markerIcon[currentSite]} />
      </button>
      {(!ready || lost) && (
        <div className="mw-loading">
          <div className="mw-seal">明</div>
          <strong>北京 · 35号</strong>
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
      <ScreenGuide street={ready && !lost && outside} />
      {ready && !lost && outside && (
        <>
          <div className="mw-stats">
            <span>
              <Icon name="clock" />
              {['16:30', '16:35', '16:45', '17:00'][step]}
            </span>
            <span>
              <Icon name="wallet" />¥{progress.market ? 0 : 30}
            </span>
          </div>
          <div className="mw-tools">
            {hint}
            <Round
              name="phone"
              label="Teléfono y progreso"
              onClick={() => open('phone')}
              extra={!progress.call ? 'mw-notify' : ''}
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
                <Icon name="check" />
                {toast}
              </span>
            ) : (
              <button
                className={'mw-go is-' + phoneStep}
                aria-label={
                  phoneStep === 'call'
                    ? 'Contestar a Song Hua'
                    : phoneStep === 'complete'
                      ? 'Ver resultado'
                      : 'Consultar misión'
                }
                onClick={() => (phoneStep === 'call' ? start('call') : open(progress.door ? 'complete' : 'phone'))}
              >
                {phoneStep === 'market' ? (
                  <Strawberry />
                ) : (
                  <Icon name={phoneStep === 'call' ? 'call' : phoneStep === 'door' ? 'gift' : 'check'} />
                )}
                {{ call: '宋华', market: '两斤草莓', door: '35号', complete: '生日快乐！' }[phoneStep]}
                <span className="mw-count">{step}/3</span>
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
            {names[chapter]}
          </div>
          <fieldset className="mw-conversation" disabled={selected !== null} aria-label="Diálogo">
            {history.length > 0 && (
              <div className="mw-history-space" style={{ height: history.length * 46 }}>
                <ol className="mw-history" key={history.at(-1)?.index} aria-label="Historial de conversación">
                  {history.map(({ role, id, index }) => {
                    const speaking = replaying === index && playing === id;
                    const speaker = role === 'player' ? '我' : names[chapter];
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
                  <div key={id} className={'mw-choice' + (selected === id ? ' is-selected' : '')}>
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
                    Di una de las respuestas en mandarín. Tu navegador puede enviar el audio a su servicio de voz.
                    El juego no guarda grabaciones ni califica los tonos.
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
          {turn === 'payment' && <span className="mw-receipt">两斤草莓 · ¥30</span>}
        </section>
      )}
      {panel !== 'dialogue' && !outside && (
        <div className="mw-backdrop">
          <section className={'mw-panel mw-' + panel} role="dialog" aria-modal="true" aria-label={panel}>
            {exit}
            {panel === 'instructions' ? (
              <div className="mw-guide" lang="es">
                <small>MÍNG WORLD　/　01</small>
                <h2>El número 35</h2>
                <p>Es el cumpleaños de Lin Qiang. Llévale un kilo de fresas. Tienes 30 yuanes.</p>
                {tasks.map((t) => (
                  <div className="mw-task" key={t.id}>
                    <Icon name={progress[t.id] ? 'check' : t.icon} />
                    {t.hint}
                  </div>
                ))}
                <p>
                  Mueve la palanca para caminar y desliza para mirar. Toca los símbolos de la calle. Si te pierdes,
                  vuelve al inicio con el botón de abajo. En computadora, usa WASD o las flechas y arrastra para
                  girar.
                </p>
                <ScreenGuide help />
                <p>
                  Toca una frase para responder en voz alta con la voz del protagonista. El altavoz permite
                  escuchar antes de elegir. Toca un mensaje anterior para volver a oírlo. La bombilla muestra
                  primero el pinyin y después el español. Usar el micrófono es opcional.
                </p>
                <p>
                  {canSave
                    ? 'La partida se guarda solo en este navegador.'
                    : 'El almacenamiento está bloqueado. El avance durará hasta que cierres la página.'}{' '}
                  Los audios de práctica se crearon con IA.
                </p>
                <button className="mw-primary" onClick={close}>
                  Volver
                </button>
                <button
                  className="mw-text"
                  onClick={() => {
                    engine.current?.reset();
                    open('street');
                  }}
                >
                  Volver a la entrada
                </button>
              </div>
            ) : panel === 'restart' ? (
              <div lang="es" className="mw-guide">
                <h2>¿Reiniciar la misión?</h2>
                <p>Se borrará solo esta partida de Míng World en este navegador.</p>
                <button
                  className="mw-primary"
                  onClick={() => {
                    save(fresh());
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
                  <span>{panel === 'bag' ? '背包' : panel === 'complete' ? '生日快乐！' : '北京 · 35号'}</span>
                  {hint}
                </div>
                {panel === 'bag' ? (
                  <>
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
                      {replay(item)}
                      {bulb}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mw-progress">
                      <span>{step} / 3</span>
                      {tasks.map((t) => (
                        <i key={t.id} className={progress[t.id] ? 'is-done' : ''} />
                      ))}
                    </div>
                    {tasks.map((t) => (
                      <div key={t.id} className="mw-task">
                        <Icon name={t.icon} />
                        <b>{t.zh}</b>
                        {progress[t.id] && <Icon name="check" />}
                      </div>
                    ))}
                    {panel === 'complete' ? (
                      <>
                        <div className="mw-scores">
                          <span>
                            <Icon name="clue" />
                            {progress.helped.length}/3
                          </span>
                          <span>
                            <Icon name="mic" />
                            {progress.spoken.length}/3
                          </span>
                          {replay('cheers', 'player')}
                          {bulb}
                        </div>
                        {level > 0 && (
                          <p className="mw-summary" lang="es">
                            Completaste {3 - progress.helped.length} de 3 escenas sin pistas de lectura. Usaste la
                            voz en {progress.spoken.length}. <br />
                            {lines.cheers.py}
                            {level === 2 && ' · ' + lines.cheers.es}
                          </p>
                        )}
                      </>
                    ) : (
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
                    )}
                    {panel === 'phone' && ['behind', 'l6t12', 'buyTwo'].includes(item) && (
                      <div className="mw-utterance">
                        <div className="mw-words">
                          {lines[item].zh}
                          <Translation id={item} level={level} />
                        </div>
                        {bulb}
                      </div>
                    )}
                    <div className="mw-actions">
                      {panel === 'phone' && (
                        <button className="mw-primary" onClick={() => start('call')}>
                          <Icon name="call" />
                          宋华
                        </button>
                      )}
                      {panel === 'complete' && (
                        <button className="mw-primary" onClick={close}>
                          <Icon name="check" />
                          北京
                        </button>
                      )}
                      <button className="mw-text" onClick={() => open('restart')}>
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
