import { GrammarStudy } from '@/components/GrammarStudy';
import { GrammarHeader } from '@/components/GrammarHeader';
import studyReference from '@/data/lesson4-study-reference.json';
import type { GrammarPoint } from '@/data/types';
import { notFound } from 'next/navigation';
import { CurriculumNav } from '@/components/CurriculumNav';
import { SiteShell } from '@/components/SiteShell';
import { getCurriculum, isCurriculumScope } from '@/seed/curriculum';

export default async function ScopeGrammarPage({ params }: { params: Promise<{ scope: string }> }) {
  const { scope } = await params;
  if (!isCurriculumScope(scope)) notFound();
  const data = getCurriculum(scope);
  const hasLesson4 = data.definition.lessonIds.includes(4);
  const grammar = data.grammar.map(point => hasLesson4
    ? studyReference.grammar.find(reviewed => reviewed.id === point.id) as GrammarPoint | undefined ?? point
    : point);
  return <SiteShell><main>
    <GrammarHeader/>
    <CurriculumNav scope={scope} section="grammar" compact/>
    <GrammarStudy key={scope} points={grammar}
      returnTo={`/study/${scope}/grammar`} bookReference={hasLesson4 ? studyReference.bookReference : undefined}/>
  </main></SiteShell>;
}
