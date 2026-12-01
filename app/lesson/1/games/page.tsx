import { getCurrentUser } from '@/app/auth';
import { SiteShell } from '@/components/SiteShell';
import { GamesHeader } from '@/components/games/GamesHeader';
import { Arcade } from '@/components/Arcade';
import { recommendHanziCharacters } from '@/lib/hanzi/progress';
import { getHanziProgressMap } from '@/lib/server/persistence';
import { hanziUnits, isHanziUnitId, lesson1Characters } from '@/seed/characters';
import { CommunityContextProvider } from '@/components/community/CommunityProvider';
import { getListeningEntriesForLessons } from '@/lib/lesson-content';
import { exercises } from '@/seed/exercises';

export default async function GamesPage({searchParams}:{searchParams:Promise<{unit?:string}>}) {
  const query = await searchParams;
  const units = hanziUnits.filter((unit) => unit.lesson === 1);
  const activeUnit = query.unit && isHanziUnitId(query.unit) && units.some((unit) => unit.id === query.unit) ? query.unit : undefined;
  const pool = activeUnit ? lesson1Characters.filter((item) => item.appearsIn.includes(activeUnit)) : lesson1Characters;
  const user = await getCurrentUser();
  const progress = user ? await getHanziProgressMap(user) : {};
  const hanziCharacters = recommendHanziCharacters(pool,progress,pool.length);
  return <SiteShell><CommunityContextProvider context={{lessonId:1,section:'games',route:'/lesson/1/games'}}><main>
    <GamesHeader/>
    <Arcade scope="l1" playerName={user?.displayName??'Estudiante'} canCompete={Boolean(user)} exercises={exercises} hanziCharacters={hanziCharacters} listeningEntries={getListeningEntriesForLessons([1])}/>
  </main></CommunityContextProvider></SiteShell>;
}
