import { notFound, permanentRedirect } from 'next/navigation';
import { isCurriculumScope } from '@/seed/curriculum';

export default async function ExercisesPage({ params }: { params: Promise<{ scope: string }> }) {
  const { scope } = await params;
  if (!isCurriculumScope(scope)) notFound();
  permanentRedirect(`/study/${scope}/games/lianxi`);
}
