import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { SiteShell } from '@/components/SiteShell';
import { WorkbookGames } from '@/components/games/workbook/WorkbookGames';
import { getWorkbookQuestions, type WorkbookMode } from '@/lib/workbook-games';
import { getStudyScopeLabel } from '@/lib/study-options';
import { isCurriculumScope } from '@/seed/curriculum';

export const metadata: Metadata = {
  title: 'Reto triple · Míng',
  description: 'Ordena frases, completa ideas y une conversaciones. Juegos de mandarín basados en los libros de ejercicios, con pistas y repaso de errores.',
};

export default async function WorkbookGamesPage({ params, searchParams }: {
  params: Promise<{ scope: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const [{ scope }, query] = await Promise.all([params, searchParams]);
  if (!isCurriculumScope(scope)) notFound();
  const mode: WorkbookMode | undefined = query.mode === 'order' || query.mode === 'complete' || query.mode === 'dialogue' ? query.mode : undefined;
  return <SiteShell><main>
    <header className="shell triple-page-heading"><Link prefetch={false} href={`/study/${scope}/games`}>← Juegos</Link><p className="eyebrow">{getStudyScopeLabel(scope)} · A TU RITMO</p><h1>Reto triple</h1><p>Ordena, completa y conversa. Un reto o los tres: tú eliges.</p></header>
    <WorkbookGames key={`${scope}:${mode ?? 'all'}`} scope={scope} questions={getWorkbookQuestions(scope)} initialMode={mode}/>
  </main></SiteShell>;
}
