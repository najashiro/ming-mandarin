import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/SiteShell';
import { GrammarGame } from '@/components/games/grammar/GrammarGame';
import { getGrammarGameLessons } from '@/lib/grammar-game';
import { isCurriculumScope } from '@/seed/curriculum';

export const metadata: Metadata = { title: 'Práctica gramatical', description: 'Construye frases con ayuda de la lección y el tema que estás practicando.' };

export default async function GrammarGamePage({ params, searchParams }: {
  params: Promise<{ scope: string }>;
  searchParams: Promise<{ lesson?: string; topic?: string }>;
}) {
  const [{ scope }, query] = await Promise.all([params, searchParams]);
  if (!isCurriculumScope(scope)) notFound();
  const lessons = getGrammarGameLessons();
  const requestedLesson = query.lesson ?? (/^l[1-7]$/.test(scope) ? scope.slice(1) : 'all');
  const lesson = requestedLesson === 'all' || lessons.some(item => String(item.lesson) === requestedLesson) ? requestedLesson : 'all';
  const topics = lessons.filter(item => lesson === 'all' || String(item.lesson) === lesson).flatMap(item => item.topics);
  const topic = topics.some(item => item.id === query.topic) ? query.topic! : '';
  return <SiteShell><main><GrammarGame key={`${scope}:${lesson}:${topic}`} scope={scope} lessons={lessons} initialLesson={lesson} initialTopic={topic}/></main></SiteShell>;
}
