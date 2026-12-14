import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MingIcon } from '@/components/MingIcon';
import { DRAGONS, PARTS, applyBrush, type Pigment, type Round } from './game';
import { saveDragon } from './Gallery';
import { MuralCanvas } from './MuralCanvas';
import { Walk, type Village } from './Walk';
import { createVillage } from './world';

type Panel = 'market' | 'paint' | 'menu' | null;
type Zone = 'market' | 'mural' | null;

function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => { el?.close(); };
  }, []);
  return <dialog className="dc-sheet" ref={dialog} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="dc-sheet-head"><h2>{title}</h2><button aria-label="Cerrar" onClick={onClose}>×</button></div>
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

type Props = { initial: Round; onReplay: () => void; onMenu: () => void; speak: (url: string) => Promise<void> };
export function Adventure({ initial, onReplay, onMenu, speak }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<Village | null>(null);
  const [round, setRound] = useState(initial);
  const [zone, setZone] = useState<Zone>('mural');
  const [panel, setPanel] = useState<Panel>(null);
  const [ready, setReady] = useState(false);
  const [worldError, setWorldError] = useState(false);
  const [result, setResult] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [voiceFailed, setVoiceFailed] = useState(false);
  const { mural, carried, lives } = round;
  const eye = mural.active === 6;
  const prompt = round.orders[mural.active];
  const lost = lives === 0;
  const over = mural.awakened || lost;

  useEffect(() => {
    if (!host.current) return;
    const el = host.current;
    const frame = window.requestAnimationFrame(() => {
      try { world.current = createVillage(el, setZone); setReady(true); }
      catch { setWorldError(true); }
    });
    return () => { window.cancelAnimationFrame(frame); world.current?.dispose(); world.current = null; };
  }, []);
  useEffect(() => { world.current?.setMural(mural); }, [mural, ready]);
  useEffect(() => { world.current?.setCarried(carried?.hex ?? null); }, [carried, ready]);
  useEffect(() => { world.current?.setLives(lives); }, [lives, ready]);
  useEffect(() => {
    if (!mural.awakened) return;
    const timeout = window.setTimeout(() => setResult(true), 4700);
    return () => window.clearTimeout(timeout);
  }, [mural.awakened]);

  function say(pigment: Pigment) {
    setVoiceFailed(false);
    void speak(pigment.audio).catch(() => setVoiceFailed(true));
  }
  function pick(color: Pigment) {
    setRound(r => ({...r, carried: color}));
    setFeedback('Llevas un cuenco. Vuelve al mural por la calle de la izquierda.');
    setPanel(null);
  }
  function paint() {
    if (over || (!eye && !carried)) return;
    const next = applyBrush(round);
    setRound(next);
    if (next.mural.awakened) {
      saveDragon(next.mural);
      setFeedback('El dragón abre el ojo.');
      setPanel(null);
      return;
    }
    if (next.lives < lives) {
      setFeedback(next.lives ? 'Se apagó una llama. Trae otro pigmento para cubrir esa pincelada.' : 'Se apagó la última llama.');
      say(prompt);
      return;
    }
    const nextPrompt = next.orders[next.mural.active];
    setFeedback(nextPrompt ? 'El maestro te pide el siguiente color.' : 'El maestro te entrega el pincel de tinta. Marca la pupila.');
    if (nextPrompt) say(nextPrompt);
  }
  function closePanel() { setPanel(null); if (lost) setResult(true); }
  function openPaint() { setFeedback(''); setPanel('paint'); }
  function act() {
    if (panel || over || worldError || !ready) return;
    if (zone === 'market') setPanel('market');
    if (zone === 'mural') openPaint();
  }
  useEffect(() => {
    function interact(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== 'e' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || panel || over || !ready) return;
      if (zone) { e.preventDefault(); setFeedback(''); setPanel(zone === 'market' ? 'market' : 'paint'); }
    }
    window.addEventListener('keydown', interact);
    return () => window.removeEventListener('keydown', interact);
  }, [zone, panel, over, ready]);

  const destination = eye || carried ? 'mural' : 'market';
  const direction = destination === 'market' ? 'Mercado →' : '← Mural';
  const objective = eye ? 'Marca la pupila del dragón' : carried ? 'Lleva el cuenco al mural' : 'Busca el pigmento en el mercado';
  const levelName = round.level[0].toUpperCase() + round.level.slice(1);
  return <section className="dc-adventure" aria-label="Aldea del dragón">
    <div className="dc-world" ref={host} aria-label="Aldea en tres dimensiones"/>
    {worldError ? <div className="dc-failure"><h2>La aldea necesita gráficos 3D</h2><p>Activa la aceleración gráfica del navegador y vuelve a entrar.</p><button className="dc-primary" onClick={onMenu}>Volver al inicio</button></div> : <>
      <div className="dc-playtop">
        <div className="dc-session"><span className="dc-small">{levelName} · Mural</span><strong>{DRAGONS[mural.variant]}</strong></div>
        <div className="dc-life"><LifeLamps lives={lives}/><button className="dc-circle" onClick={() => setPanel('menu')} aria-label="Menú de partida">Ⅱ</button></div>
      </div>
      {!ready && <p className="dc-loading" role="status">Abriendo la aldea…</p>}
      {!over && <aside className="dc-mission">
        <div><span className="dc-small">Maestro</span>{prompt ? <b className="dc-hanzi" lang="zh-CN">{prompt.hanzi}</b> : <strong>La pupila</strong>}</div>
        {prompt && <button className="dc-circle" onClick={() => say(prompt)} aria-label="Escuchar al maestro"><MingIcon name="sound"/></button>}
        <small>{mural.active} / 6 zonas</small>
      </aside>}
      {voiceFailed && <div className="dc-audio-failure" role="status">No se pudo reproducir la voz. Toca el altavoz para reintentar.</div>}
      {!over && <div className="dc-playbottom">
        <Walk world={world} enabled={ready && !panel}/>
        <div className="dc-action">
          <span className="dc-small">{direction}{carried && <i className="dc-carried" style={{background: carried.hex}} aria-label="Cuenco que llevas"/>}</span>
          <strong>{objective}</strong>
          {zone && zone !== destination && <button className="dc-primary" disabled={!ready} onClick={() => world.current?.walkTo(destination)}>{destination === 'market' ? 'Caminar al mercado' : 'Caminar al mural'} <MingIcon name="arrow" width={16}/></button>}
          {zone && <button className={zone === destination ? 'dc-primary' : 'dc-alternate'} disabled={!ready} onClick={act}>{zone === 'market' ? 'Elegir pigmento' : (carried || eye ? 'Acercarse a pintar' : 'Ver el mural')} <span aria-hidden="true">↗</span></button>}
        </div>
      </div>}
      <div className="dc-caption">{!over ? 'Muévete con las flechas, WASD o tocando la calle.' : mural.awakened ? 'El dragón ha despertado' : 'El dragón sigue dormido'}</div>
      {!panel && feedback && !over && <p className="dc-toast" role="status">{feedback}</p>}
      {panel === 'market' && <Sheet title="Puesto de pigmentos" onClose={closePanel}>
        <p>Elige el cuenco que llevarás al mural.</p>
        <div className="dc-bowls">{round.palette.map((p,i) => <button key={p.id} className="dc-bowl-button" onClick={() => pick(p)}
          aria-label={'Tomar cuenco ' + (i+1)} data-pigment={p.id}><span className="dc-bowl" style={{'--pigment':p.hex} as React.CSSProperties}/><small>{i+1}</small></button>)}</div>
        {prompt && <button className="dc-repeat" onClick={() => say(prompt)}><MingIcon name="sound"/><span lang="zh-CN">{prompt.hanzi}</span></button>}
      </Sheet>}
      {panel === 'paint' && <Sheet title={DRAGONS[mural.variant]} onClose={closePanel}>
        <div className="dc-paint-info"><span>{eye ? 'Última pincelada' : 'Zona ' + (mural.active+1) + ' de 6'} · {PARTS[mural.active]}</span><LifeLamps lives={lives}/></div>
        <MuralCanvas mural={mural} onPaint={!over && (carried || eye) ? paint : undefined}/>
        <p role="status">{feedback || (carried ? 'Pasa el pincel por la zona marcada.' : 'Busca el pigmento que pide el maestro.')}</p>
        <div className="dc-sheet-actions">
          {prompt && !lost && <button className="dc-repeat" onClick={() => say(prompt)} aria-label="Repetir encargo"><MingIcon name="sound"/><span lang="zh-CN">{prompt.hanzi}</span></button>}
          <button className="dc-secondary" onClick={closePanel}>{lost ? 'Ver resultado' : 'Volver a la calle'}</button>
        </div>
      </Sheet>}
      {panel === 'menu' && <Sheet title="Partida en pausa" onClose={closePanel}>
        <p>{DRAGONS[mural.variant]} · {levelName} · {mural.active} de 6 zonas completas.</p>
        <p><a href="/audio/dragon-colors/creditos.txt" target="_blank" rel="noreferrer">Créditos de música y voces</a></p>
        <div className="dc-sheet-actions"><button className="dc-secondary" onClick={onMenu}>Salir de la partida</button><button className="dc-primary" onClick={closePanel}>Seguir jugando</button></div>
      </Sheet>}
      {result && <Sheet title={lost ? 'El dragón sigue dormido' : 'El dragón ha despertado'} onClose={onMenu}>
        <MuralCanvas mural={mural}/><p>{lost ? 'Así quedó tu mural cuando se apagó la última llama.' : DRAGONS[mural.variant] + ' · Completaste las seis zonas y pintaste la pupila.'}</p>
        <div className="dc-sheet-actions"><button className="dc-secondary" onClick={onMenu}>Elegir nivel</button><button className="dc-primary" onClick={onReplay}>Nueva partida</button></div>
      </Sheet>}
    </>}
  </section>;
}
