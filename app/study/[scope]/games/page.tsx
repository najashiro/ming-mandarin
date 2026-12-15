import { getArcadeGame, getArcadeGamePath } from '@/data/arcade-games';
import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/app/auth';
import { Arcade } from '@/components/Arcade';
import { GamesHeader } from '@/components/games/GamesHeader';
import { SiteShell } from '@/components/SiteShell';
import { getHanziProgressMap } from '@/lib/server/persistence';
import { recommendHanziCharacters } from '@/lib/hanzi/progress';
import { getListeningEntriesForScope } from '@/lib/lesson-content';
import { getCurriculum, isCurriculumScope } from '@/seed/curriculum';
import { isHanziUnitId } from '@/seed/characters';

export default async function ScopeGamesPage({params,searchParams}:{params:Promise<{scope:string}>;searchParams:Promise<{unit?:string;game?:string}>}) {
  const [{scope:rawScope},query] = await Promise.all([params,searchParams]);
  if (!isCurriculumScope(rawScope)) notFound();
  const initialGame = getArcadeGame(rawScope, query.game);
  if (initialGame?.kind === 'lianxi' || initialGame?.kind === 'directions' || initialGame?.kind === 'vocabulary' || initialGame?.kind === 'grammar' || initialGame?.kind === 'fruit-market' || initialGame?.kind === 'dragon-colors') redirect(getArcadeGamePath(rawScope, initialGame));
  const data = getCurriculum(rawScope);
  const activeUnit = query.unit && isHanziUnitId(query.unit) && data.stages.some((unit) => unit.id === query.unit) ? query.unit : undefined;
  const unitCharacters = activeUnit ? data.characters.filter((item) => item.appearsIn.includes(activeUnit)) : data.characters;
  const user = await getCurrentUser();
  const progress = user ? await getHanziProgressMap(user) : {};
  const characters = recommendHanziCharacters(unitCharacters,progress,unitCharacters.length);
  return <SiteShell><main>
    <GamesHeader/>
    <Arcade key={`${rawScope}:${initialGame?.id ?? 'catalog'}`} scope={rawScope} playerName={user?.displayName??'Estudiante'} canCompete={Boolean(user)} initialGame={initialGame?.id} exercises={data.exercises} hanziCharacters={characters} listeningEntries={getListeningEntriesForScope(rawScope)}/>
  </main></SiteShell>;
}
