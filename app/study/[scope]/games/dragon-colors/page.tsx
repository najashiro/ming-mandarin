import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DragonGame } from '@/components/dragon-colors/DragonGame';
import { getArcadeGame } from '@/data/arcade-games';
import { isCurriculumScope } from '@/seed/curriculum';

export const metadata: Metadata = {
  title: 'El ojo del dragón',
  description: 'Una aventura 3D para reconocer colores en mandarín y dar vida a un mural.',
};

export default async function DragonColorsPage({ params }: { params: Promise<{ scope: string }> }) {
  const { scope } = await params;
  if (!isCurriculumScope(scope) || !getArcadeGame(scope, 'ojo-del-dragon')) notFound();
  return <DragonGame scope={scope}/>;
}
