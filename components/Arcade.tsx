'use client';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { CharacterEntry, CurriculumScope, Exercise, ListeningEntry } from '@/data/types';
import { arcadeGames as games, getArcadeGame, getArcadeGamePath, hasArcadeGamePage, isArcadeGameAvailable, type ArcadeGame, type ArcadeGameId } from '@/data/arcade-games';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { RetoMixto } from './RetoMixto';
import { MingIcon, type MingIconName } from './MingIcon';
import { getStudyScopeLabel } from '@/lib/study-options';
import { TimeGame } from './games/time/TimeGame';
import { WorkbookGameLinks } from './games/workbook/WorkbookGameLinks';
import { GameShareButton } from './games/GameShareButton';
import { GameCatalogArtwork } from './games/GameCatalogArtwork';
import './games/games.css';
import './games/catalog.css';
// These games randomize their first round; initialize it once in the browser,
// including when a shared URL opens the game without visiting the catalog first.
const BirthdayGame = dynamic(() => import('./games/birthday/BirthdayGame').then(module => module.BirthdayGame), { ssr: false, loading: GameLoading });
const ConversationGame = dynamic(() => import('./games/conversation/ConversationGame').then(module => module.ConversationGame), { ssr: false, loading: GameLoading });
const HanziLabGame = dynamic(() => import('./games/hanzi-lab/HanziLabGame').then(module => module.HanziLabGame), { ssr: false, loading: GameLoading });
const HideAndSeekGame = dynamic(() => import('./games/hide-and-seek/HideAndSeekGame').then(module => module.HideAndSeekGame));
const betaGames = new Set<ArcadeGameId>(['gramatica', 'mercado-frutas', 'conversacion', 'hanzi-lab', 'cumpleanos', 'direcciones', 'lianxi']);
const gameIcons: Record<string, MingIconName> = { conversation: 'chat', hanzi: 'write', grammar: 'write', lianxi: 'check' };

function GameLoading() {
  return <p role="status">Cargando juego…</p>;
}

type Props = { exercises: Exercise[]; hanziCharacters: CharacterEntry[]; listeningEntries: ListeningEntry[]; scope: CurriculumScope; playerName:string; canCompete:boolean };
export function Arcade({ hanziCharacters, scope, playerName, canCompete }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const catalogReturn = useRef<{ id: ArcadeGameId; scrollY?: number } | null>(null);
  const searchParams = useSearchParams();
  const requestedGame = getArcadeGame(scope, searchParams.get('game') ?? undefined);
  const game = requestedGame && !hasArcadeGamePage(requestedGame) ? requestedGame : null;

  useEffect(() => {
    rootRef.current?.setAttribute('data-hydrated', 'true');
    if (!game) {
      const previous = catalogReturn.current;
      if (!previous) return;
      catalogReturn.current = null;
      if (typeof previous.scrollY === 'number') {
        const launcher = rootRef.current?.querySelector<HTMLElement>(`[data-game="${previous.id}"] .game-play`);
        launcher?.focus({ preventScroll: true });
        window.scrollTo({ top: previous.scrollY, behavior: 'instant' });
      } else {
        rootRef.current?.querySelector<HTMLElement>('.ming-games-grid')?.focus();
      }
      return;
    }
    catalogReturn.current = { id: game.id, scrollY: window.history.state?.arcadeScrollY };
    const frame = window.requestAnimationFrame(() => {
      const arena = rootRef.current?.querySelector<HTMLElement>('#arena');
      arena?.focus({ preventScroll: true });
      // A smooth scroll can keep moving the catalog after a quick Back.
      arena?.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [game, scope]);

  function play(item: ArcadeGame) {
    const url = new URL(window.location.href);
    url.searchParams.set('game', item.id);
    window.history.pushState({ arcadeScrollY: window.scrollY }, '', url);
    if (item.kind !== 'mixed' && item.kind !== 'time') trackAnalyticsEvent('game_started', { contentId: item.id + ':' + scope });
  }
  function close() {
    if (typeof window.history.state?.arcadeScrollY === 'number') {
      window.history.back();
      return;
    }
    // A shared link has no preceding catalog entry to go back to.
    const url = new URL(window.location.href);
    url.searchParams.delete('game');
    window.history.replaceState(null, '', url);
  }
  return <div className="arcade-root" ref={rootRef}>
    <div className="arcade-catalog" hidden={Boolean(game)}>
    <section className="game-grid ming-games-grid shell" tabIndex={-1} aria-label="Juegos disponibles"><WorkbookGameLinks scope={scope}/>{games.filter(item => isArcadeGameAvailable(item, scope)).map((item, index) => <article key={item.id} data-game={item.id}>
      <span className="game-skill-label">{item.skill}</span>
      <GameShareButton name={item.name} href={getArcadeGamePath(scope, item)}/>
      <div className="game-cover-frame">
      {item.kind === 'mixed' || item.kind === 'vocabulary' ? <GameCatalogArtwork kind={item.kind}/> : item.cover ? <div className="game-thumbnail game-cover" aria-hidden="true"><Image src={item.cover} alt="" fill loading={index === 0 ? 'eager' : 'lazy'} sizes="(max-width: 440px) 100vw, (max-width: 700px) 50vw, 33vw"/></div> : <div className={`game-thumbnail game-symbol thumbnail-${item.kind}`} aria-hidden="true"><MingIcon name={gameIcons[item.kind] ?? 'games'}/><span>{item.skill}</span></div>}
      {betaGames.has(item.id) && <span className="game-beta-badge">Beta</span>}
      </div>
      <h2>{item.name}</h2><p>{item.description}</p>
      {scope === 'l1-l2-l3-l4' && ['scene','conversation','story'].includes(item.kind) && <small className="game-coverage">Con contenido de las lecciones 1–3</small>}
      {hasArcadeGamePage(item) ? <Link prefetch={false} className="game-play" href={getArcadeGamePath(scope, item)}>Jugar <MingIcon name="arrow" width="18" height="18"/></Link> : <button className="game-play" type="button" onClick={() => play(item)}>Jugar <MingIcon name="arrow" width="18" height="18"/></button>}
    </article>)}</section></div>
    <section id="arena" className="arcade-arena shell" tabIndex={-1} hidden={!game} aria-label={game ? "Juego: " + game.name : undefined}>{game && game.kind !== 'mixed' && <div className="game-session-context"><span>{getStudyScopeLabel(scope)}</span><span>{game.skill}</span></div>}{!game ? null : game.kind === 'mixed' ? <RetoMixto key={scope} scope={scope} sessionSkill={game.skill} onClose={close}/> : <div className="new-game-shell" key={`${scope}-${game.id}`}><header><div><h2>{game.name}</h2><p className="game-objective">{game.description}</p></div><button type="button" onClick={close}>Cerrar</button></header>
      {game.kind === 'conversation' && <ConversationGame scope={scope} characters={hanziCharacters}/>}
      {game.kind === 'hanzi' && <HanziLabGame scope={scope} characters={hanziCharacters}/>}
      {game.kind === 'hide-and-seek' && <HideAndSeekGame/>}
      {game.kind === 'birthday' && <BirthdayGame scope={scope}/>}
      {game.kind === 'time' && <TimeGame scope={scope} playerName={playerName} canCompete={canCompete}/>}
    </div>}</section>
  </div>;
}
