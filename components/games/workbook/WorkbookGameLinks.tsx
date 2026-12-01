import Link from 'next/link';
import type { CurriculumScope } from '@/data/types';
import { MingIcon } from '@/components/MingIcon';
import { Hanzi } from '@/components/Hanzi';
import { GameShareButton } from '../GameShareButton';
import './workbook-links.css';

export function WorkbookGameLinks({ scope }: { scope: CurriculumScope }) {
  const href = `/study/${scope}/games/workbook`;
  return <article className="triple-game-card" data-game="reto-triple">
    <span className="game-skill-label">Frases · Caracteres · Conversación</span>
    <GameShareButton name="Reto triple" href={href}/>
    <div className="game-thumbnail triple-game-art" aria-hidden="true">
      <span><Hanzi>句</Hanzi><small>Ordena</small></span>
      <span><Hanzi>字</Hanzi><small>Completa</small></span>
      <span><Hanzi>话</Hanzi><small>Conversa</small></span>
    </div>
    <h2>Reto triple</h2><p>Ordena frases, completa caracteres y conecta conversaciones. Elige un reto o juega los tres.</p>
    <Link prefetch={false} className="game-play" href={href} aria-label="Jugar a Reto triple">Jugar <MingIcon name="arrow" width="18" height="18"/></Link>
  </article>;
}
