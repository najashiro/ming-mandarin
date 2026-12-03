import { lesson7Vocabulary, lesson7Sentences } from '@/seed/lesson7';
import { lesson6Vocabulary, lesson6Sentences } from '@/seed/lesson6';
import { lesson5Vocabulary, lesson5Sentences } from '@/seed/lesson5';
import { lesson4Vocabulary, lesson4Sentences } from '@/seed/lesson4';
import { retoMixtoCorpus, type RetoMixtoEntry } from '@/data/reto-mixto';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import { canonicalCharacters } from '@/seed/characters';
import type { CurriculumScope, LessonNumber } from '@/data/types';
import { examplesForVocabularyCard } from '@/lib/vocabulary';
import { getRetoMixtoVocabulary } from '@/lib/reto-mixto-vocabulary';
import { scopeDefinitions } from '@/seed/curriculum';
import { imageForVocabularyWord, type VocabularyMediaEntry } from '@/lib/vocabulary-media';

const known = new Set(canonicalCharacters.map(character => character.hanzi));
export const retoMixtoLesson4: RetoMixtoEntry[] = lesson4Vocabulary.map(word => ({
  id: `rm-l4-${word.id}`, hanzi: word.hanzi, pinyin: word.pinyin, meaningEs: word.translation,
  vocabularyId: word.id,
  lesson: 4, lessons: [4], sources: [word.source], sourceTypes: [word.source.type],
  category: word.isCore ? 'core' : 'supplementary', imageable: false,
  audioSrc: audioForMandarinText(word.hanzi, word.pinyin) ?? '',
  hanziTargets: [...word.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l4-vocabulary', playableModes: ['audio-hanzi'],
}));
const sentenceEntries: RetoMixtoEntry[] = lesson4Sentences.map(sentence => ({
  id: `rm-l4-${sentence.id}`, hanzi: sentence.hanzi, pinyin: sentence.pinyin, meaningEs: sentence.translation,
  lesson: 4, lessons: [4], sources: [sentence.source], sourceTypes: [sentence.source.type], category: 'phrase',
  imageable: false, audioSrc: audioForMandarinText(sentence.hanzi, sentence.pinyin) ?? '',
  hanziTargets: [...sentence.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l4-phrase', playableModes: ['construct-response'], tokens: sentence.tokens,
}));

export const retoMixtoLesson5: RetoMixtoEntry[] = lesson5Vocabulary.map(word => ({
  id: `rm-l5-${word.id}`, hanzi: word.hanzi, pinyin: word.pinyin, meaningEs: word.translation,
  vocabularyId: word.id,
  lesson: 5, lessons: [5], sources: [word.source], sourceTypes: [word.source.type],
  category: word.isCore ? 'core' : 'supplementary', imageable: false,
  audioSrc: audioForMandarinText(word.hanzi, word.pinyin) ?? '',
  hanziTargets: [...word.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l5-vocabulary', playableModes: ['audio-hanzi'],
}));
const sentenceEntries5: RetoMixtoEntry[] = lesson5Sentences.map(sentence => ({
  id: `rm-l5-${sentence.id}`, hanzi: sentence.hanzi, pinyin: sentence.pinyin, meaningEs: sentence.translation,
  lesson: 5, lessons: [5], sources: [sentence.source], sourceTypes: [sentence.source.type], category: 'phrase',
  imageable: false, audioSrc: audioForMandarinText(sentence.hanzi, sentence.pinyin) ?? '',
  hanziTargets: [...sentence.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l5-phrase', playableModes: ['construct-response'], tokens: sentence.tokens,
}));

export const retoMixtoLesson6: RetoMixtoEntry[] = lesson6Vocabulary.map(word => ({
  id: `rm-l6-${word.id}`, hanzi: word.hanzi, pinyin: word.pinyin, meaningEs: word.translation,
  vocabularyId: word.id,
  lesson: 6, lessons: [6], sources: [word.source], sourceTypes: [word.source.type],
  category: word.isCore ? 'core' : 'supplementary', imageable: false,
  audioSrc: audioForMandarinText(word.hanzi, word.pinyin) ?? '',
  hanziTargets: [...word.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l6-vocabulary', playableModes: ['audio-hanzi'],
}));
const sentenceEntries6: RetoMixtoEntry[] = lesson6Sentences.map(sentence => ({
  id: `rm-l6-${sentence.id}`, hanzi: sentence.hanzi, pinyin: sentence.pinyin, meaningEs: sentence.translation,
  lesson: 6, lessons: [6], sources: [sentence.source], sourceTypes: [sentence.source.type], category: 'phrase',
  imageable: false, audioSrc: audioForMandarinText(sentence.hanzi, sentence.pinyin) ?? '',
  hanziTargets: [...sentence.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l6-phrase', playableModes: ['construct-response'], tokens: sentence.tokens,
}));

export const retoMixtoLesson7: RetoMixtoEntry[] = lesson7Vocabulary.map(word => ({
  id: `rm-l7-${word.id}`, hanzi: word.hanzi, pinyin: word.pinyin, meaningEs: word.translation,
  vocabularyId: word.id,
  lesson: 7, lessons: [7], sources: [word.source], sourceTypes: [word.source.type],
  category: word.isCore ? 'core' : 'supplementary', imageable: false,
  audioSrc: audioForMandarinText(word.hanzi, word.pinyin) ?? '',
  hanziTargets: [...word.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l7-vocabulary', playableModes: ['audio-hanzi'],
}));
const sentenceEntries7: RetoMixtoEntry[] = lesson7Sentences.map(sentence => ({
  id: `rm-l7-${sentence.id}`, hanzi: sentence.hanzi, pinyin: sentence.pinyin, meaningEs: sentence.translation,
  lesson: 7, lessons: [7], sources: [sentence.source], sourceTypes: [sentence.source.type], category: 'phrase',
  imageable: false, audioSrc: audioForMandarinText(sentence.hanzi, sentence.pinyin) ?? '',
  hanziTargets: [...sentence.hanzi].filter(character => known.has(character)),
  distractorGroup: 'l7-phrase', playableModes: ['construct-response'], tokens: sentence.tokens,
}));

// Only consume current server-resolved approvals. Empty media hides legacy art too.
export function retoMixtoForScope(scope: CurriculumScope, media: readonly VocabularyMediaEntry[] = []): RetoMixtoEntry[] {
  const words = getRetoMixtoVocabulary(scope);
  const selectedLessons = scopeDefinitions[scope].lessonIds;
  const source = scope === 'l7' ? [...retoMixtoLesson7, ...sentenceEntries7]
    : scope === 'l1-l2-l3-l4-l5-l6-l7' ? [...retoMixtoCorpus, ...retoMixtoLesson4, ...sentenceEntries, ...retoMixtoLesson5, ...sentenceEntries5, ...retoMixtoLesson6, ...sentenceEntries6, ...retoMixtoLesson7, ...sentenceEntries7]
    : scope === 'l6' ? [...retoMixtoLesson6, ...sentenceEntries6]
    : scope === 'l1-l2-l3-l4-l5-l6' ? [...retoMixtoCorpus, ...retoMixtoLesson4, ...sentenceEntries, ...retoMixtoLesson5, ...sentenceEntries5, ...retoMixtoLesson6, ...sentenceEntries6]
    : scope === 'l5' ? [...retoMixtoLesson5, ...sentenceEntries5]
    : scope === 'l1-l2-l3-l4-l5' ? [...retoMixtoCorpus, ...retoMixtoLesson4, ...sentenceEntries, ...retoMixtoLesson5, ...sentenceEntries5]
    : scope === 'l4' ? [...retoMixtoLesson4, ...sentenceEntries]
    : scope === 'l1-l2-l3-l4' ? [...retoMixtoCorpus, ...retoMixtoLesson4, ...sentenceEntries] : retoMixtoCorpus;
  // Cards own the word, reading, meaning and linked examples. The legacy game
  // supplies stable IDs and provenance only; its character inventory is not a deck.
  const wordsAsEntries: RetoMixtoEntry[] = words.map(word => {
    const previous = source.find(entry => entry.category !== 'phrase'
      && entry.hanzi === word.hanzi && entry.pinyin === word.pinyin);
    const lessons = [...new Set(word.curriculumLinks
      .filter(link => selectedLessons.includes(link.lesson as LessonNumber))
      .map(link => link.lesson as LessonNumber))];
    const image = imageForVocabularyWord(word, media);
    const imageable = Boolean(image?.imageQuizEligible);
    const audioSrc = audioForMandarinText(word.hanzi, word.pinyin) ?? '';
    const example = examplesForVocabularyCard(word)[0];
    const playableModes: RetoMixtoEntry['playableModes'] = [];
    if (audioSrc) playableModes.push('audio-hanzi');
    if (imageable) {
      playableModes.push('image-hanzi', 'hanzi-image');
      if (audioSrc) playableModes.push('audio-image');
    }
    return {
      id: previous?.id ?? `rm-vocab-${word.id}`,
      vocabularyId: word.id,
      hanzi: word.hanzi, pinyin: word.pinyin, meaningEs: word.spanish,
      lesson: lessons[0], lessons,
      sources: previous?.sources ?? [], sourceTypes: previous?.sourceTypes ?? [],
      category: word.curriculumLinks.some(link => selectedLessons.includes(link.lesson as LessonNumber)
        && link.list_type === 'new_vocabulary') ? 'core' : 'supplementary',
      audioSrc, imageable, imageSrc: imageable ? image?.src : undefined,
      supportImageSrc: image?.src,
      hanziTargets: [...new Set([...word.hanzi].filter(character => known.has(character)))],
      distractorGroup: previous?.distractorGroup ?? image?.visualMode ?? 'vocabulary',
      playableModes,
      usageExample: example ? {
        hanzi: example.hanzi, pinyin: example.pinyin, meaningEs: example.spanish,
        audioSrc: audioForMandarinText(example.hanzi, example.pinyin),
      } : undefined,
    };
  });
  // Source sentences remain available for construction and conversation, never
  // as isolated-word listening or picture targets.
  const phrases = new Map<string, RetoMixtoEntry>();
  for (const entry of source) {
    if (entry.category !== 'phrase' || !entry.lessons.some(lesson => selectedLessons.includes(lesson))) continue;
    const key = `${entry.hanzi}:${entry.pinyin}:${entry.meaningEs}`;
    const previous = phrases.get(key);
    phrases.set(key, {
      ...entry, id: previous?.id ?? entry.id,
      lessons: [...new Set([...(previous?.lessons ?? []), ...entry.lessons])]
        .filter(lesson => selectedLessons.includes(lesson)),
      vocabularyId: undefined, imageable: false, imageSrc: undefined,
      supportImageSrc: undefined, familyTarget: undefined,
      playableModes: entry.playableModes.filter(mode => mode === 'construct-response' || mode === 'conversation-response'),
    });
  }
  return [...wordsAsEntries, ...phrases.values()];
}
