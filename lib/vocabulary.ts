import corpus, { lesson4, lesson5, lesson6, lesson7 } from '@/lib/active-corpus';
import type { CurriculumScope } from '@/data/types';
import { scopeDefinitions } from '@/seed/curriculum';
import { publicExamplesForVocabulary } from '@/lib/vocabulary-examples';
import { vocabularyExampleSentences } from '@/lib/vocabulary-sentences';
import { vocabularyContextCards } from '@/lib/vocabulary-context-cards';

export type ActiveWord = (typeof corpus.vocabulary)[number];
export type VocabularyExample = { id: string; phraseId: string; hanzi: string; pinyin: string; spanish: string; lessons: number[] };
export type Selection = 'new' | 'supplementary' | 'context' | 'review' | 'pending';
export type ContentLevel = 'basic' | 'hard';
export const vocabularyMixScopes: readonly CurriculumScope[] = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l1-l2-l3-l4-l5-l6-l7', 'l1-l2-l3-l4-l5-l6', 'l1-l2-l3-l4-l5', 'l1-l2', 'l1-l2-l3', 'l1-l2-l3-l4'];
export const vocabularyMixScopeLabels: Record<CurriculumScope, string> = {
  l7: 'Lección 7', 'l1-l2-l3-l4-l5-l6-l7': 'Acumulado hasta lección 7',
  l1: 'Lección 1',
  l2: 'Lección 2',
  l3: 'Lección 3',
  l4: 'Lección 4',
  l5: 'Lección 5', l6: 'Lección 6', 'l1-l2-l3-l4-l5-l6': 'Acumulado hasta lección 6',
  'l1-l2-l3-l4-l5': 'Acumulado hasta lección 5',
  'l1-l2-l3-l4': 'Acumulado hasta lección 4',
  'l1-l2': 'Acumulado hasta lección 2',
  'l1-l2-l3': 'Acumulado hasta lección 3',
};
export const vocabularyCatalog: ActiveWord[] = corpus.vocabulary;
const contextRoles = new Set(['workbook_context', 'phrase_context', 'worksheet_sequence', 'numeral_in_context', 'context_only']);
const extensionRoles = new Set(['classroom_extension', 'classroom_expression', 'colloquial_classroom', 'proper_name', 'visual_label', 'supplementary_review']);
// Core review and workbook practice remain essential for existing Mix sessions.
// List membership is always evaluated on the same link as the selected lesson.
function essential(link: ActiveWord['curriculumLinks'][number]) {
  return link.list_type === 'new_vocabulary' || link.role === 'core_review' || link.role === 'workbook_context';
}
function included(link: ActiveWord['curriculumLinks'][number]) {
  return essential(link) || link.list_type === 'supplementary_vocabulary' || contextRoles.has(link.role) || extensionRoles.has(link.role);
}
export function selectVocabulary(scope: CurriculumScope, selection: Selection = 'review', level: ContentLevel = 'hard') {
  const lessons: readonly number[] = scopeDefinitions[scope].lessonIds;
  return (scope === 'l7' ? lesson7.vocabulary as ActiveWord[] : scope === 'l6' ? lesson6.vocabulary as ActiveWord[] : scope === 'l5' ? lesson5.vocabulary as ActiveWord[] : scope === 'l4' ? lesson4.vocabulary as ActiveWord[] : vocabularyCatalog).filter(word => {
    const links = word.curriculumLinks.filter(link => lessons.includes(link.lesson));
    if (selection === 'pending') return links.length > 0 && !links.some(included);
    return links.some(link => {
      if (level === 'basic' && !essential(link)) return false;
      if (selection === 'new') return link.list_type === 'new_vocabulary';
      if (selection === 'supplementary') return link.list_type === 'supplementary_vocabulary';
      if (selection === 'context') return contextRoles.has(link.role);
      return included(link);
    });
  });
}

// Presentation partition, built once from the unchanged documentary eligibility.
export type VocabularyLesson = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const vocabularyLessonById = new Map<string, VocabularyLesson>();
const exclusiveLessons: Record<VocabularyLesson, ActiveWord[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
for (const lesson of [1, 2, 3, 4, 5, 6, 7] as const) {
  for (const word of selectVocabulary(`l${lesson}`)) {
    if (vocabularyLessonById.has(word.id)) continue;
    vocabularyLessonById.set(word.id, lesson);
    exclusiveLessons[lesson].push(word);
  }
}
export const accumulatedVocabulary = [...exclusiveLessons[1], ...exclusiveLessons[2], ...exclusiveLessons[3]];
export const accumulatedVocabularyL4 = [...accumulatedVocabulary, ...exclusiveLessons[4]];
export const accumulatedVocabularyL5 = [...accumulatedVocabularyL4, ...exclusiveLessons[5]];
export const accumulatedVocabularyL6 = [...accumulatedVocabularyL5, ...exclusiveLessons[6]];
export const accumulatedVocabularyL7 = [...accumulatedVocabularyL6, ...exclusiveLessons[7]];
export function getVocabularyLesson(word: Pick<ActiveWord, 'id'>): VocabularyLesson | undefined {
  return vocabularyLessonById.get(word.id);
}
const vocabularySets: Record<CurriculumScope, ActiveWord[]> = {
  l7: lesson7.vocabulary as ActiveWord[], 'l1-l2-l3-l4-l5-l6-l7': accumulatedVocabularyL7,
  l6: lesson6.vocabulary as ActiveWord[], 'l1-l2-l3-l4-l5-l6': accumulatedVocabularyL6,
  l1: exclusiveLessons[1], l2: exclusiveLessons[2], l3: exclusiveLessons[3],
  'l1-l2': [...exclusiveLessons[1], ...exclusiveLessons[2]], 'l1-l2-l3': [...exclusiveLessons[1], ...exclusiveLessons[2], ...exclusiveLessons[3]],
  l5: lesson5.vocabulary as ActiveWord[], 'l1-l2-l3-l4-l5': accumulatedVocabularyL5,
  l4: lesson4.vocabulary as ActiveWord[], 'l1-l2-l3-l4': accumulatedVocabularyL4,
};
const essentialSets = Object.fromEntries(Object.entries(vocabularySets).map(([scope, words]) => {
  const ids = new Set(selectVocabulary(scope as CurriculumScope, 'review', 'basic').map(word => word.id));
  return [scope, words.filter(word => ids.has(word.id))];
})) as Record<CurriculumScope, ActiveWord[]>;
export function getVocabularySet(scope: CurriculumScope, level: ContentLevel = 'hard'): ActiveWord[] {
  return (level === 'basic' ? essentialSets : vocabularySets)[scope];
}

/** A direct word link can also open documented context entries outside the practice lists. */
export function getVocabularyCard(scope: CurriculumScope, id: string): ActiveWord | undefined {
  const listed = getVocabularySet(scope).find(word => word.id === id);
  if (listed) return listed;
  const lessons: readonly number[] = scopeDefinitions[scope].lessonIds;
  return [...vocabularyCatalog, ...vocabularyContextCards].find(word => word.id === id && word.curriculumLinks.some(link => lessons.includes(link.lesson)));
}

// Editorial layer for the recognition game only. These IDs are people,
// character names, surnames used only as names, or individual pet names in the
// audited corpus. Places, countries, languages and nationalities remain valid.
// The catalog and the underlying corpus are intentionally unchanged.
export const vocabularyMixExcludedIds = new Set([
  'v-马大为', 'v-宋华', 'v-丁力波', 'v-林娜', 'v-王小云', 'v-陆雨平',
  'v-马丽', 'v-宋', 'v-力波', 'v-大为', 'v-小云', 'v-王', 'v-陆', 'v-陈',
  'v-贝贝', 'v-约翰', 'v-张华', 'v-大卫', 'v-李', 'v-张王冉', 'v-梅西',
  'v-林强', 'v-成龙', 'v-巩俐', 'v-姚明', 'v-马云', 'v-林', 'v-玛丽',
]);

export function getVocabularyMixSet(scope: CurriculumScope): ActiveWord[] {
  const seen = new Set<string>();
  return getVocabularySet(scope).filter(word => {
    if (vocabularyMixExcludedIds.has(word.id) || seen.has(word.id)) return false;
    seen.add(word.id);
    return true;
  });
}
export function searchGlobalVocabulary(query: string) {
  return searchVocabulary(accumulatedVocabularyL7, query);
}

// The public projection owns eligibility, pedagogical links and ordering.
// Do not rebuild these examples from the original lexical phrase.vocabIds.
export function examplesForWord(word: ActiveWord): VocabularyExample[] {
  return publicExamplesForVocabulary(word.id, word.examplePhraseIds).map(phrase => ({
    id: phrase.id, phraseId: phrase.id, hanzi: phrase.hanzi,
    pinyin: phrase.pinyin, spanish: phrase.spanish, lessons: phrase.lessons,
  }));
}
// The cards show one relevant sentence while the source examples remain intact.
export function examplesForVocabularyCard(word: ActiveWord): VocabularyExample[] {
  return vocabularyExampleSentences(word.hanzi, examplesForWord(word));
}
// Documentary reporting only; the learner UI uses examplesForVocabularyCard.
export function examplesForScope(word: ActiveWord, scope: CurriculumScope) {
  const lessons: readonly number[] = scopeDefinitions[scope].lessonIds;
  return examplesForWord(word).filter(example => example.lessons.some(lesson => lessons.includes(lesson)));
}

/** Keep ü distinct from u; v/u: are search aliases only. Never change display pinyin. */
export function searchKey(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/u\u0308/g, 'v')
    .replace(/u:/g, 'v').replace(/[\u0300-\u036f]/g, '')
    .replace(/[1-5\s'’ʼ‘·-]/g, '').normalize('NFC');
}
export function searchVocabulary(words: ActiveWord[], query: string) {
  const key = searchKey(query);
  if (!key) return words;
  return words.map(word => {
    const keys = [word.hanzi, word.pinyin, word.spanish].map(searchKey);
    const rank = keys.some(k => k === key) ? 0 : keys.some(k => k.startsWith(key)) ? 1 : keys.some(k => k.includes(key)) ? 2 : 3;
    return { word, rank };
  }).filter(r => r.rank < 3).sort((a, b) => a.rank - b.rank).map(r => r.word);
}
