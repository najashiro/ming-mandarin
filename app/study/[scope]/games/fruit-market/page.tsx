import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FruitMarketGame } from '@/components/games/fruit-market/FruitMarketGame';
import { getCurriculum, isCurriculumScope } from '@/seed/curriculum';

export const metadata: Metadata = {
  title: 'El mercado de frutas de Ming',
  description: 'Recorre un mercado chino vivo, compara cuatro puestos y regatea en chino. Explora un mercado 3D y completa tu lista de nueve frutas con 100 yuanes y consigue el menor gasto total.',
};

export default async function FruitMarketPage({ params }: { params: Promise<{ scope: string }> }) {
  const { scope } = await params;
  if (!isCurriculumScope(scope) || !getCurriculum(scope).definition.lessonIds.includes(7)) notFound();
  return <FruitMarketGame scope={scope}/>;
}
