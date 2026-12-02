import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/app/auth';
import { HanziLab } from '@/components/hanzi/HanziLab';
import { SiteShell } from '@/components/SiteShell';
import { Hanzi } from '@/components/Hanzi';
import { getHanziProgressMap } from '@/lib/server/persistence';
import type { HanziManifestEntry } from '@/lib/hanzi/types';
import manifest from '@/public/hanzi-data/manifest.json';
import { getCurriculum, isCurriculumScope } from '@/seed/curriculum';
import { hanziUnits } from '@/seed/characters';
import { hanziCatalog, hanziCatalogByGlyph, hanziLessonGroups } from '@/lib/hanzi/catalog';

export const dynamic = 'force-dynamic';

export default async function ScopeHanziPage({
  params,
  searchParams,
}: {
  params: Promise<{ scope: string }>;
  searchParams: Promise<{ character?: string; tab?: string; mode?: string; focus?: string;content?:string }>;
}) {
  const [{ scope: rawScope }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!isCurriculumScope(rawScope)) notFound();

  const data = getCurriculum(rawScope);
  const selected = query.character ? hanziCatalogByGlyph.get(query.character) : undefined;
  const explicitlyUnavailable = Boolean(query.character && !selected);
  const progress = user ? await getHanziProgressMap(user) : {};
  // Preserve direct character links while allowing explicit tabs to control the view.
  const focusGlyph = query.focus === 'glyph'
    || Boolean(query.character && !query.tab && !query.mode);

  return (
    <SiteShell>
      <main>
        <header className="hanzi-page-header">
          <h1>
            <Hanzi>汉字</Hanzi>
            <span aria-hidden="true" className="hanzi-title-separator">·</span>
            <span>Hanzi</span>
            <span aria-hidden="true" className="hanzi-title-separator">·</span>
            <span className="hanzi-title-translation">Caracteres chinos</span>
          </h1>
        </header>
        {explicitlyUnavailable?<section className="panel hanzi-unavailable" role="status"><h2>Carácter aún no disponible</h2><p>El carácter solicitado es <strong className="font-hanzi">{query.character}</strong>.</p><p>No se seleccionó otro carácter como sustitución.</p></section>:<HanziLab
          key={`${rawScope}:${query.character??''}:${query.focus??''}:${query.tab??''}:${query.mode??''}`}
          characters={hanziCatalog}
          lessonGroups={hanziLessonGroups}
          stages={hanziUnits}
          manifest={manifest as Record<string, HanziManifestEntry>}
          initialProgress={progress}
          defaultCharacter={data.characters[0]?.hanzi}
          focusGlyph={focusGlyph}
          route={`/study/${rawScope}/hanzi`}
          scope={rawScope}
        />}
      </main>
    </SiteShell>
  );
}
