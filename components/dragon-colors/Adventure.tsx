import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { MingIcon } from '@/components/MingIcon';
import { dragonName, PARTS, applyBrush, type Pigment, type Round } from './game';
import { saveDragon } from './Gallery';
import { dragonLine, DRAGON_GRATITUDE } from './dialogue';
import { NEIGHBOR_AUDIO } from './neighbor-audio';
import { ComicSpeech } from './ComicSpeech';
import { MarketThought } from './MarketThought';
import { HelpButton } from './HelpButton';
import { MuralCanvas } from './MuralCanvas';
import { Walk, type Village } from './Walk';
import { createVillage, type VillageResident } from './world';
import { type FinaleMoment, type FinaleSound } from './finale';
import { DRAGON_GROWL, DRAGON_THANKS, type PetSound } from './sound';

type Panel = 'market' | 'paint' | 'menu' | null;
type Zone = 'market' | 'mural' | null;

function Sheet({ title, children, onClose, onHelp }: { title: string; children: ReactNode; onClose: () => void; onHelp: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => { el?.close(); };
  }, []);
  return <dialog className="dc-sheet" ref={dialog} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="dc-sheet-head"><h2>{title}</h2><div className="dc-sheet-tools">
      <HelpButton compact onOpen={onHelp}/><button className="dc-close-sheet" aria-label="Cerrar" onClick={onClose}>×</button>
    </div></div>
    {children}
  </dialog>;
}

function LifeLamps({ lives }: { lives: number }) {
  return <span className="dc-life-lamps" role="img" aria-label={lives === 1 ? '1 vida' : `${lives} vidas`}>
    {[0, 1, 2].map(index => <svg key={index} data-lit={index < lives} viewBox="0 0 24 34" aria-hidden="true" focusable="false">
      <path className="dc-lamp-wick" d="M12 24c1.2-2 1.3-4.1.5-6.1" fill="none" strokeWidth="1.7" strokeLinecap="round"/>
      <g className="dc-lamp-fire">
        <path fill="#ec883c" d="M12.3 22.4C6.3 22.1 5.2 18.1 6.1 14.5c.5-2 1.9-3.8 2-6.1 1 1 1.7 2.2 1.8 4.1C12.9 8.6 15.7 4.9 14.4.9c4.5 3.4 4.3 8.5 2.9 12.3 1.1-.7 2-1.8 2.5-3.2 1.4 5.7-.4 11.4-7.5 12.4Z"/>
        <path fill="#ffce69" d="M12.2 22.5c-3.5-.8-4.1-3.1-3.1-5.6.4.8.9 1.1 1.2 1.2.3-3.3 3.7-5.2 4.3-9 .9 3-.6 5.3.4 7.5.7-.4 1.1-1 1.6-1.8.7 3.4-1 6.6-4.4 7.7Z"/>
        <path fill="#fff0b6" d="M12.2 22.4c-1.5-1.3-1.6-2.5-.6-3.8.7-1 1.4-1.7 1.5-2.8 1.4 2.4 1.2 4.8-.9 6.6Z"/>
      </g>
      <path className="dc-lamp-bronze" d="M2 23h20c-1.1 3-4.6 4.8-8.3 5.2v1.9l3.6 1.4v1.2H6.7v-1.2l3.6-1.4v-1.9C6.6 27.7 3.1 26 2 23Z"/>
      <path className="dc-lamp-rim" d="M2 23h20M8 32h8" fill="none" strokeWidth="1.15" strokeLinecap="round"/>
    </svg>)}
  </span>;
}

type LineKind = Parameters<typeof dragonLine>[0];
type TeacherKind = Exclude<LineKind, 'shop'>;
type Speaker = 'master' | 'vendor' | 'dragon';
type Props = { initial: Round; onReplay: () => void; onMenu: () => void; helpOpen: boolean; onHelp: () => void;
  onGuideScene: (scene: string) => void; speak: (clips: string[]) => Promise<void>;
  tryNeighborVoice: (clip: string) => boolean; stopVoice: () => void; tryPetSound: (pet: PetSound) => boolean;
  stopPetSound: () => void; speakFinaleCue: (clip: string) => Promise<boolean> };

function StreetSpeech({ speaker, world, children }: { speaker: Speaker; world: RefObject<Village | null>; children: ReactNode }) {
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = anchor.current;
    const stage = el?.parentElement;
    if (!el || !stage) return;
    function position() {
      if (!el || !stage) return;
      const point = world.current?.speakerPoint(speaker);
      // The line appears on arrival even while the camera is catching up.
      const maxX = stage.clientWidth - el.offsetWidth - 10;
      const x = point ? Math.max(10, Math.min(point.x * stage.clientWidth - 30, maxX)) : 10;
      const y = point ? Math.max(70, point.y * stage.clientHeight - el.offsetHeight - 12) : 85;
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      el.style.visibility = 'visible';
    }
    position();
    const timer = window.setInterval(position, 75);
    return () => window.clearInterval(timer);
  }, [speaker, world]);
  return <div className="dc-street-speech" ref={anchor}>{children}</div>;
}

export function Adventure({ initial, onReplay, onMenu, helpOpen, onHelp, onGuideScene, speak, tryNeighborVoice, stopVoice, tryPetSound, stopPetSound, speakFinaleCue }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<Village | null>(null);
  const [round, setRound] = useState(initial);
  const [zone, setZone] = useState<Zone>('mural');
  const [panel, setPanel] = useState<Panel>(null);
  const [ready, setReady] = useState(false);
  const [worldError, setWorldError] = useState(false);
  const [result, setResult] = useState(false);
  const [voiceFailed, setVoiceFailed] = useState(false);
  const [sequence, setSequence] = useState(0);
  const [teacher, setTeacher] = useState<{ kind: TeacherKind; color?: Pigment }>({kind:'order', color:initial.orders[0]});
  const [shopReminder, setShopReminder] = useState(false);
  const voiceRequest = useRef(0);
  const lastLineFinished = useRef<Promise<void> | null>(null);
  const pendingGreeting = useRef<symbol | null>(null);
  const firstOrderPending = useRef(true);
  const [dragonSpeaking, setDragonSpeaking] = useState(false);
  const { mural, carried, lives } = round;
  const eye = mural.active === 6;
  const prompt = round.orders[mural.active];
  const lost = lives === 0;
  const over = mural.awakened || lost;
  const paused = helpOpen || panel === 'menu';
  const teacherMood = teacher.kind === 'wrong' ? 'annoyed' : teacher.kind === 'order' ? 'stern' : 'pleased';
  const teacherSpeech = dragonLine(teacher.kind, teacher.color);
  const shopSpeech = dragonLine('shop');
  const returningWithPaint = carried !== null;
  const atStall = zone === 'market' && !(panel === 'market' && shopReminder);
  const guideScene = atStall ? 'market' : teacher.kind === 'wrong' ? 'correction' : teacher.kind === 'order' ? 'order' : 'finish';
  useEffect(() => { onGuideScene(guideScene); }, [guideScene, onGuideScene]);

  function playLine(line: ReturnType<typeof dragonLine>) {
    const request = ++voiceRequest.current;
    setSequence(s => s+1);
    setVoiceFailed(false);
    lastLineFinished.current = speak(line.clips).catch(() => {
      if (voiceRequest.current === request) setVoiceFailed(true);
    });
  }
  function tell(kind: TeacherKind, color?: Pigment) {
    setTeacher({kind, color});
    playLine(dragonLine(kind, color));
  }
  const greetAtMarket = useEffectEvent((visit: symbol, request: number) => {
    if (pendingGreeting.current !== visit || voiceRequest.current !== request || over || panel === 'menu' || helpOpen) return;
    pendingGreeting.current = null;
    playLine(shopSpeech);
  });
  const arrive = useEffectEvent((place: Zone) => {
    pendingGreeting.current = null;
    setZone(place);
    if (over || panel || helpOpen) return;
    if (place === 'market' && !eye) {
      setShopReminder(false);
      const visit = Symbol();
      pendingGreeting.current = visit;
      const request = voiceRequest.current;
      // On a quick trip, let the player hear the end of the teacher's line.
      void Promise.resolve(lastLineFinished.current).then(() => greetAtMarket(visit, request));
    }
  });
  const giveFirstOrder = useEffectEvent(() => {
    if (!firstOrderPending.current) return;
    firstOrderPending.current = false;
    playLine(teacherSpeech);
  });
  const hearResident = useEffectEvent((id: VillageResident) => {
    if (over || panel || helpOpen || pendingGreeting.current || firstOrderPending.current) return false;
    if (id === 'cat' || id === 'dog') return tryPetSound(id);
    return tryNeighborVoice(NEIGHBOR_AUDIO[id]);
  });
  const leavePet = useEffectEvent(() => stopPetSound());
  const hearDragon = useEffectEvent((cue: FinaleSound) => {
    if (paused || document.hidden) return Promise.resolve(false);
    return speakFinaleCue(cue === 'thanks' ? DRAGON_THANKS : DRAGON_GROWL[mural.stage ?? 'master']);
  });
  const finaleMoment = useEffectEvent((moment: FinaleMoment) => {
    setDragonSpeaking(moment === 'bow');
    if (moment === 'finished') {
      setResult(true);
      tell('won');
    }
  });
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const frame = window.requestAnimationFrame(() => {
      try {
        world.current = createVillage(el, {
          onNear: place => arrive(place), onGreeting: id => hearResident(id), onLeavePet: () => leavePet(),
          playFinale: cue => hearDragon(cue), onFinaleMoment: moment => finaleMoment(moment),
        });
        setReady(true);
      }
      catch { setWorldError(true); }
    });
    return () => { pendingGreeting.current = null; window.cancelAnimationFrame(frame); world.current?.dispose(); world.current = null; };
  }, []);
  useLayoutEffect(() => { world.current?.setPaused(paused || result); }, [paused, result, ready]);
  useEffect(() => { if (panel) leavePet(); }, [panel]);
  useEffect(() => { if (ready && !paused) giveFirstOrder(); }, [ready, paused]);
  useEffect(() => { world.current?.setMural(mural); }, [mural, ready]);
  useEffect(() => { world.current?.setCarried(carried?.hex ?? null); }, [carried, ready]);
  useEffect(() => { world.current?.setLives(lives); }, [lives, ready]);
  useEffect(() => { world.current?.setTeacherMood(returningWithPaint ? 'stern' : teacherMood); },
    [teacher, teacherMood, returningWithPaint, ready]);

  function pauseGame() {
    pendingGreeting.current = null;
    stopVoice();
    setPanel('menu');
  }

  function pick(color: Pigment) {
    pendingGreeting.current = null;
    setRound(r => ({...r, carried:color}));
    setShopReminder(false);
    setPanel(null);
  }
  function paint() {
    if (over || teacher.kind === 'right' || (!eye && !carried)) return;
    const next = applyBrush(round);
    setRound(next);
    if (next.mural.awakened) {
      saveDragon(next.mural);
      stopVoice();
      setTeacher({kind:'won'});
      setPanel(null);
    } else if (next.lives < lives) {
      tell('wrong', prompt);
    } else {
      tell('right');
    }
  }
  function nextOrder() {
    if (eye) { tell('eye'); setPanel('paint'); }
    else { tell('order', prompt); setPanel(null); }
  }
  function closePanel() {
    if (panel === 'paint' && teacher.kind === 'right') { nextOrder(); return; }
    if (panel === 'market' && shopReminder) leaveMemory();
    setPanel(null);
    if (lost) setResult(true);
  }
  function act() {
    if (panel || over || helpOpen || !ready) return;
    if (!zone || (zone === 'market' && eye)) return;
    world.current?.stopWalking();
    if (zone === 'market') { setShopReminder(false); setPanel('market'); }
    else setPanel('paint');
  }
  const interact = useEffectEvent(act);
  useEffect(() => {
    if (helpOpen || panel) return;
    function onKey(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== 'e' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); interact();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, panel]);

  function teacherBubble(compact = false) {
    const feedback = teacher.kind === 'right' || teacher.kind === 'wrong' || teacher.kind === 'won';
    return <ComicSpeech speaker="master" mood={teacherMood} feedback={feedback} hanzi={teacherSpeech.hanzi} sequence={sequence}
      onReplay={() => playLine(teacherSpeech)} compact={compact}/>;
  }
  function vendorBubble(compact = false) {
    return <ComicSpeech speaker="vendor" mood="welcoming" hanzi={shopSpeech.hanzi} sequence={sequence}
      onReplay={() => playLine(shopSpeech)} compact={compact}/>;
  }
  function recallOrder() {
    setShopReminder(true);
    playLine(teacherSpeech);
  }
  function leaveMemory() {
    ++voiceRequest.current;
    stopVoice();
    setVoiceFailed(false);
    setShopReminder(false);
  }

  const title = dragonName(mural);
  const destination = eye || carried ? 'mural' : 'market';
  const direction = destination === 'market' ? 'Mercado →' : '← Mural';
  const objective = eye ? 'Marca la pupila del dragón' : carried ? 'Lleva el cuenco al mural'
    : zone === 'mural' ? 'El encargo del maestro' : zone === 'market' ? 'Compra el pigmento' : 'Busca el puesto de pigmentos';
  const levelName = round.level[0].toUpperCase() + round.level.slice(1);
  return <section className="dc-adventure" aria-label="Aldea del dragón">
    <div className="dc-world" ref={host} aria-label="Aldea en tres dimensiones"/>
    {worldError ? <div className="dc-failure"><h2>La aldea necesita gráficos 3D</h2><p>Activa la aceleración gráfica del navegador y vuelve a entrar.</p><button className="dc-primary" onClick={onMenu}>Volver al inicio</button></div> : <>
      <div className={'dc-playtop' + (mural.awakened ? ' dc-finale-hud' : '')}>
        <div className="dc-session"><span className="dc-small">{levelName} · {mural.active}/6</span><strong>{title}</strong></div>
        <div className="dc-life"><LifeLamps lives={lives}/><button className="dc-circle" onClick={pauseGame} aria-label="Menú de partida">Ⅱ</button></div>
      </div>
      {!ready && <p className="dc-loading" role="status">Abriendo la aldea…</p>}
      {ready && zone && !panel && !over && (zone === 'market' ? !eye : !returningWithPaint) &&
        <StreetSpeech speaker={zone === 'market' ? 'vendor' : 'master'} world={world}>
          {zone === 'market' ? vendorBubble(true) : teacherBubble(true)}
        </StreetSpeech>}
      {dragonSpeaking && !paused && !result && <StreetSpeech speaker="dragon" world={world}>
        <span className="dc-dragon-thanks" lang="zh-CN">{DRAGON_GRATITUDE.hanzi}</span>
      </StreetSpeech>}
      {voiceFailed && !panel && <p className="dc-audio-failure" role="status">Toca el altavoz para volver a escuchar.</p>}
      {!over && <div className="dc-playbottom">
        <Walk world={world} enabled={ready && !panel && !helpOpen}/>
        <div className="dc-action">
          <span className="dc-small">{direction}{carried && <i className="dc-carried" style={{background: carried.hex}} aria-label="Cuenco que llevas"/>}</span>
          <strong>{objective}</strong>
          {zone !== destination && <button className="dc-primary" disabled={!ready} onClick={() => world.current?.walkTo(destination)}>{destination === 'market' ? 'Voy al mercado' : 'Caminar al mural'} <MingIcon name="arrow" width={16}/></button>}
          {!zone && !carried && !eye && <button className="dc-alternate" onClick={() => playLine(teacherSpeech)}><MingIcon name="sound" width={15} height={15}/> Recordar encargo</button>}
          {zone && (zone !== 'market' || !eye) && <button className={zone === destination ? 'dc-primary' : 'dc-alternate'} disabled={!ready} onClick={act}>{zone === 'market' ? 'Elegir pigmento' : (carried || eye ? 'Acercarse a pintar' : 'Ver el mural')} <span aria-hidden="true">↗</span></button>}
        </div>
      </div>}
      <div className="dc-caption">{!over ? 'Camina con el joystick, las flechas o WASD. También puedes tocar la calle.' : mural.awakened ? 'El dragón ha despertado' : 'El dragón sigue dormido'}</div>
      {panel === 'market' && <Sheet onHelp={onHelp} title={shopReminder ? 'Recuerdo del maestro' : 'Puesto de pigmentos'} onClose={closePanel}>
        {shopReminder ? <div className="dc-market-memory">{teacherBubble()}</div> : <>
          <MarketThought/>
          <div className="dc-bowls">{round.palette.map((p,i) => <button key={p.id} className="dc-bowl-button" onClick={() => pick(p)}
            aria-label={'Tomar cuenco ' + (i+1)} data-pigment={p.id}><span className="dc-bowl" style={{'--pigment':p.hex} as React.CSSProperties}/><small>{i+1}</small></button>)}</div>
        </>}
        <button className={shopReminder ? 'dc-secondary' : 'dc-alternate dc-recall'} onClick={shopReminder ? leaveMemory : recallOrder}>
          {shopReminder ? 'Volver a los pigmentos' : 'Recordar al maestro'}
        </button>
        {voiceFailed && (shopReminder ? <p role="status">Toca el altavoz para reintentar.</p> :
          <button className="dc-alternate" onClick={() => playLine(shopSpeech)}>Escuchar a la vendedora</button>)}
      </Sheet>}
      {panel === 'paint' && <Sheet onHelp={onHelp} title={title} onClose={closePanel}>
        <div className="dc-paint-info"><span>{teacher.kind === 'right' ? 'Zona ' + mural.active + ' de 6 completada' : (eye ? 'Última pincelada' : 'Zona ' + (mural.active+1) + ' de 6') + ' · ' + PARTS[mural.active]}</span><LifeLamps lives={lives}/></div>
        <MuralCanvas mural={mural} onPaint={!over && teacher.kind !== 'right' && (carried || eye) ? paint : undefined}/>
        {!returningWithPaint && teacherBubble()}
        {teacher.kind === 'wrong' && !returningWithPaint && <p className="dc-paint-note" role="status">{lost ? 'Se apagó la última llama.' : 'Se apagó una llama. Trae otro pigmento para cubrir la pincelada.'}</p>}
        {voiceFailed && <p role="status">Toca el altavoz para reintentar.</p>}
        <div className="dc-sheet-actions">
          {teacher.kind === 'right' ? <button className="dc-primary" onClick={nextOrder}>{eye ? 'Preparar la última pincelada' : 'Siguiente encargo'} <MingIcon name="arrow" width={16}/></button>
           : <button className="dc-secondary" onClick={closePanel}>{lost ? 'Ver resultado' : 'Volver a la calle'}</button>}
        </div>
      </Sheet>}
      {panel === 'menu' && <Sheet onHelp={onHelp} title="Partida en pausa" onClose={closePanel}>
        <p>{title} · {levelName} · {mural.active} de 6 zonas completas.</p>
        <p><a href="/audio/dragon-colors/creditos.txt" target="_blank" rel="noreferrer">Créditos de música y voces</a></p>
        <div className="dc-sheet-actions"><button className="dc-secondary" onClick={onMenu}>Salir de la partida</button><button className="dc-primary" onClick={closePanel}>Seguir jugando</button></div>
      </Sheet>}
      {result && <Sheet onHelp={onHelp} title={lost ? 'El dragón sigue dormido' : 'El dragón ha despertado'} onClose={onMenu}>
        <MuralCanvas mural={mural}/>{!lost && teacherBubble()}
        <p>{lost ? 'Así quedó tu mural cuando se apagó la última llama.' : title + ' · Obra guardada en tu galería.'}</p>
        <div className="dc-sheet-actions"><button className="dc-secondary" onClick={onMenu}>Elegir nivel</button><button className="dc-primary" onClick={onReplay}>Nueva partida</button></div>
      </Sheet>}
    </>}
  </section>;
}
