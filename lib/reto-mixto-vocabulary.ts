import type { CurriculumScope } from '@/data/types';
import { scopeDefinitions } from '@/seed/curriculum';
import { getVocabularySet, type ActiveWord } from '@/lib/vocabulary';

/** Exclude entries documented solely as components, without dropping real one-character words. */
export function isRetoMixtoVocabularyWord(word: ActiveWord, scope: CurriculumScope): boolean {
  const lessons: readonly number[] = scopeDefinitions[scope].lessonIds;
  const links = word.curriculumLinks.filter(link => lessons.includes(link.lesson));
  // Some real words (吃, for example) are also nested under textbook entries.
  // Preserve their independently documented card uses instead of filtering by
  // character count or by the presence of any subentry in another lesson.
  return links.some(link => link.entry_kind !== 'subentry');
}

/** Use the same lesson-local senses and stable vocabulary IDs as the cards. */
export function getRetoMixtoVocabulary(scope: CurriculumScope): ActiveWord[] {
  return getVocabularySet(scope).filter(word => isRetoMixtoVocabularyWord(word, scope));
}
