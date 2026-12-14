'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MingIcon } from '@/components/MingIcon';
import { LEVEL_COUNTS } from './colors';
import { STAGE_BY_LEVEL, STAGE_NAMES, startRound, type Level, type Round, type Variant } from './game';
import { DragonGallery } from './Gallery';
import { HelpButton } from './HelpButton';
import { PhraseHelp } from './PhraseHelp';
import { CharacterMotionSelect, useCharacterMotion } from './CharacterMotion';
import { createDragonSound } from './sound';
import './dragon.css';

const Adventure = dynamic(() => import('./Adventure').then(m => m.Adventure), {
  ssr: false, loading: () => <p className="dc-loading" role="status">Abriendo la aldea…</p>,
});
const LEVEL_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const subscribeToHydration = () => () => {};

export function DragonGame({ scope }: { scope: string }) {
  const interactive = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [level, setLevel] = useState<Level>('easy');
  const [round, setRound] = useState<Round | null>(null);
  const [music, setMusic] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [guideScene, setGuideScene] = useState('order');
  const [serial, setSerial] = useState(0);
  const characterMotion = useCharacterMotion();
  const sound = useRef<ReturnType<typeof createDragonSound> | null>(null);
  const last = useRef<Variant | undefined>(undefined);
  useEffect(() => () => { sound.current?.dispose(); sound.current = null; }, []);

  function audio() { return sound.current ??= createDragonSound(); }
  function start() {
    const next = startRound(level, last.current);
    last.current = next.mural.variant;
    audio().unlock();
    audio().setMusic(music);
    setRound(next);
    setSerial(s => s + 1);
  }
  function toggleMusic() {
    audio().setMusic(!music);
    setMusic(!music);
  }
  function showHelp() {
    setHelpOpen(true);
    sound.current?.stopVoice();
  }
  function closeHelp() {
    sound.current?.stopVoice();
    setHelpOpen(false);
  }
  function menu() {
    sound.current?.dispose();
    sound.current = null;
    setRound(null);
    setGuideScene('order');
  }

  return <main className={'dc-game ' + (round ? 'dc-is-playing' : 'dc-intro')}>
    <header className="dc-header">
      <Link href={`/study/${scope}/games`} className="dc-brand" aria-label="Míng · Volver a juegos"><span lang="zh-CN">明</span><b>Míng</b><i/>Juegos</Link>
      <div className="dc-header-tools">
        <HelpButton disabled={!interactive} onOpen={showHelp}/>
        <button className="dc-sound" disabled={!interactive} onClick={toggleMusic} aria-pressed={music} aria-label={music ? 'Silenciar música' : 'Activar música'}>
          <span className="dc-note" aria-hidden="true">♫</span><span className="dc-music-label">Música <span className="dc-music-state">{music ? 'activada' : 'apagada'}</span></span>
        </button>
      </div>
    </header>
    {round ? <Adventure key={serial} initial={round} characterMotion={characterMotion} onReplay={start} onMenu={menu} helpOpen={helpOpen} onHelp={showHelp} onGuideScene={setGuideScene}
      speak={clips => audio().speakLine(clips)} tryNeighborVoice={clip => sound.current?.tryNeighborVoice(clip) ?? false}
      stopVoice={() => sound.current?.stopVoice()}/> :
      <div className="dc-landing">
        <div className="dc-illustration" role="img" aria-label="Un dragón de jade se alza sobre las casas y montañas de una antigua aldea china"/>
        <section className="dc-paper">
          <div className="dc-kicker"><span/> Aventura en 3D</div>
          <h1>El ojo del <em>dragón</em></h1>
          <p className="dc-story">Un dragón duerme en el muro del templo. Escucha al maestro, busca los pigmentos en la aldea y despiértalo con la última pincelada.</p>
          <fieldset className="dc-levels"><legend>Elige la dificultad</legend>
            <div>{(Object.keys(LEVEL_COUNTS) as Level[]).map(key => <button type="button" key={key} disabled={!interactive} aria-pressed={level === key} onClick={() => setLevel(key)}>
              <strong>{LEVEL_LABELS[key]}</strong><span>{STAGE_NAMES[STAGE_BY_LEVEL[key]]}</span><small>{LEVEL_COUNTS[key]} colores</small>
            </button>)}</div>
          </fieldset>
          <CharacterMotionSelect motion={characterMotion} disabled={!interactive}/>
          <button className="dc-primary dc-enter" disabled={!interactive} onClick={start}>Entrar en la aldea <MingIcon name="arrow"/></button>
          <DragonGallery/>
        </section>
      </div>}
    <PhraseHelp open={helpOpen} initialScene={guideScene} onClose={closeHelp}
      play={clips => audio().speakLine(clips)} stop={() => sound.current?.stopVoice()}/>
  </main>;
}
