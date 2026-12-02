import lesson5 from '@/data/lesson5-public.json';
import lesson6 from '@/data/lesson6-public.json';
import lesson7 from '@/data/lesson7-public.json';

export type HanziLessonGroup = {
  id: 'text1' | 'text2' | 'supplementary' | 'other';
  label: string;
  characterIds: string[];
};

type GroupableCharacter = {
  id: string;
  hanzi: string;
  appearsIn: readonly string[];
  referenceLessons?: readonly number[];
};

// Presentation only: these lists never change writing targets or character IDs.
export function buildHanziLessonGroups(characters: readonly GroupableCharacter[]): Record<string, HanziLessonGroup[]> {
  const byGlyph = new Map(characters.map(character => [character.hanzi, character.id]));
  const groupsByLesson: Record<string, HanziLessonGroup[]> = {};

  for (const [lesson, data] of [[5, lesson5], [6, lesson6], [7, lesson7]] as const) {
    function listedCharacters(listType: string, text?: number) {
      const glyphs = data.vocabulary
        .filter(word => word.curriculumLinks.some(link => link.lesson === lesson
          && link.list_type === listType && (text === undefined || link.text === text)))
        .flatMap(word => [...word.hanzi].filter(glyph => /\p{Script=Han}/u.test(glyph)));

      // Preserve book order, deduplicating within each list. A character may
      // legitimately occur in more than one of the textbook's lists.
      return [...new Set(glyphs)].flatMap(glyph => {
        const id = byGlyph.get(glyph);
        return id ? [id] : [];
      });
    }

    const groups: HanziLessonGroup[] = [
      { id: 'text1', label: 'Caracteres texto 1', characterIds: listedCharacters('new_vocabulary', 1) },
      { id: 'text2', label: 'Caracteres texto 2', characterIds: listedCharacters('new_vocabulary', 2) },
      { id: 'supplementary', label: 'Caracteres suplementarios', characterIds: listedCharacters('supplementary_vocabulary') },
    ];
    const listedIds = new Set(groups.flatMap(group => group.characterIds));
    groups.push({
      id: 'other',
      label: 'Otros caracteres',
      characterIds: characters.filter(character => !listedIds.has(character.id)
        && (character.appearsIn.some(unit => Number(unit.split('.')[0]) === lesson)
          || character.referenceLessons?.includes(lesson))).map(character => character.id),
    });
    groupsByLesson[`l${lesson}`] = groups;
  }

  return groupsByLesson;
}
