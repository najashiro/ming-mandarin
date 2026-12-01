import Link from 'next/link';
import type { CurriculumScope } from '@/data/types';
import { MingIcon } from '@/components/MingIcon';
import { GameShareButton } from '../GameShareButton';
import { GameCatalogArtwork } from '../GameCatalogArtwork';

export function WorkbookGameLinks({ scope }: { scope: CurriculumScope }) {
  const href = `/study/${scope}/games/workbook`;
  return <article className="triple-game-card" data-game="reto-triple">
    <span className="game-skill-label">Frases · Caracteres · Conversación</span>
    <GameShareButton name="Reto triple" href={href}/>
    <GameCatalogArtwork kind="triple"/>
    <h2>Reto triple</h2><p>Ordena frases, completa caracteres y conecta conversaciones. Elige un reto o juega los tres.</p>
    <Link prefetch={false} className="game-play" href={href} aria-label="Jugar a Reto triple">Jugar <MingIcon name="arrow" width="18" height="18"/></Link>
  </article>;
}
