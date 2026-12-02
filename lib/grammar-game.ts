import type { CurriculumScope, Exercise, LessonNumber, SentenceEntry } from '@/data/types';
import { getCurriculum } from '@/seed/curriculum';
import studyReference from '@/data/lesson4-study-reference.json';
import type { GrammarPoint } from '@/data/types';
import { getGrammarTopics, getGrammarTopicTitle } from '@/lib/grammar-topics';

export type GrammarPracticeReference = {
  lesson: LessonNumber;
  topicId: string;
  title: string;
  href: string;
  explanation: string;
  focusTerms: string[];
  readings?: Record<string, { pinyin: string; spanish: string }>;
};
export type GrammarGameTopic = { id: string; title: string; lesson: LessonNumber; href: string };
export type GrammarGameLesson = {
  lesson: LessonNumber;
  topics: GrammarGameTopic[];
  exercises: Exercise[];
  sentences: SentenceEntry[];
  references: Record<string, GrammarPracticeReference>;
};

// Editorial links to existing taught rules. Stable sentence IDs, not text
// substring matching, distinguish 跟 (company), 给 (recipient) and 给 (give).
const sentenceTopics: Record<string, string> = {
  's-l2-morning': 'g-order',
  's-l2-surname': 'g-l2-interrogatives',
  's-l2-american': 'g-l2-shi',
  's-l2-languages': 'g-l2-hui',
  's-l2-likes': 'g-l2-xihuan',
  's-l3-how-many': 'g-l3-question-words',
  's-l3-photo': 'g-l3-de',
  's-l3-doctor': 'g-l2-shi',
  's-l3-six': 'g-l3-classifiers',
  's-l3-who-else': 'g-l3-hai',
  'PH-09bc3992f0207092': 'GR-L4-BOOK-04-13-02',
  'PH-59e0807490ecd436': 'GR-L4-BOOK-04-08-01',
  'PH-21825c5dbd28ac7b': 'GR-L4-BOOK-04-13-02',
  'PH-1c5a1ee9335d075c': 'GR-L4-BOOK-04-08-01',
  'PH-84168fba9e33dc63': 'g-l3-classifiers',
  'PH-8f1046a135101985': 'GR-L4-BOOK-04-07-01',
  'PH-2b2baa0f790f1dc5': 'GR-L4-BOOK-04-13-02',
  'PH-b973c61b2d2e0547': 'GR-L4-BOOK-04-13-02',
  's-l5-1': 'g-l5-wishes',
  's-l5-2': 'g-l5-yixia',
  's-l5-3': 'g-l5-two-objects',
  's-l5-4': 'g-l5-age',
  's-l5-5': 'g-l5-dates',
  's-l5-6': 'g-l5-jiu',
  's-l5-7': 'g-l5-two-objects',
  's-l5-8': 'g-l5-modifiers',
  's-l5-9': 'g-l5-nominal',
  's-l5-10': 'g-l5-two-objects',
  's-l5-11': 'g-l5-jiu',
  's-l5-12': 'g-l5-rising',
  's-l5-13': 'g-l5-dates',
  's-l5-14': 'g-l5-dates',
  's-l5-15': 'g-ye',
  's-l5-16': 'g-l5-two-objects',
  's-l5-17': 'g-l5-modifiers',
  's-l5-18': 'g-l5-zanmen',
  's-l5-wb-19': 'g-l5-nominal',
  's-l5-wb-20': 'g-l5-two-objects',
  's-l5-wb-21': 'g-l5-modifiers',
  's-l5-wb-22': 'g-l5-two-objects',
  's-l6-1': 'g-l6-zai',
  's-l6-2': 'g-l6-zai',
  's-l6-3': 'g-l6-existence',
  's-l6-4': 'g-l6-existence',
  's-l6-5': 'g-l5-yixia',
  's-l6-6': 'g-l2-interrogatives',
  's-l6-7': 'g-l6-gen-gei',
  's-l6-8': 'g-l6-gei',
  's-l6-9': 'g-l6-confirmation',
  's-l7-1': 'g-l7-xiang',
  's-l7-2': 'g-l7-prices',
  's-l7-3': 'g-l7-zenme',
  's-l7-4': 'g-l7-zenme',
  's-l7-5': 'g-l7-prices',
  's-l7-6': 'g-l7-diar',
  's-l7-7': 'g-l7-double-object',
  's-l7-8': 'g-l7-numbers',
  's-l7-9': 'g-l7-permission',
  's-l7-10': 'g-l5-yixia',
  's-l7-11': 'g-l7-permission',
  's-l7-12': 'g-l3-you',
  's-l7-13': 'g-l7-discount',
  's-l7-14': 'g-l7-prices',
  's-l7-15': 'g-l3-liang',
  's-l7-16': 'g-l7-permission',
};

export function getGrammarGameLessons(): GrammarGameLesson[] {
  const lessons = ([1, 2, 3, 4, 5, 6, 7] as const).map(lesson => {
    const data = getCurriculum(`l${lesson}` as CurriculumScope);
    const points = lesson === 4 ? data.grammar.map(point => studyReference.grammar.find(item => item.id === point.id) as GrammarPoint | undefined ?? point) : data.grammar;
    return { lesson, data, topics: getGrammarTopics(points) };
  });
  const topicIndex = new Map(lessons.flatMap(({ lesson, topics }) => topics.map(topic => [topic.id, { lesson, topic }] as const)));
  return lessons.map(({ lesson, data, topics }) => {
    const exercises = data.exercises.filter(exercise => exercise.dimension === 'grammar');
    const references: Record<string, GrammarPracticeReference> = {};
    for (const exercise of exercises) {
      const topicId = sentenceTopics[exercise.itemId] ?? exercise.itemId;
      const entry = topicIndex.get(topicId);
      if (!entry) throw new Error(`Falta el tema de gramática para ${exercise.id} (${exercise.itemId}).`);
      references[exercise.id] = {
        lesson: entry.lesson,
        topicId: entry.topic.id,
        title: getGrammarTopicTitle(entry.topic),
        href: `/study/l${entry.lesson}/grammar#${entry.topic.id}`,
        explanation: entry.topic.explanation,
        focusTerms: entry.topic.focusTerms,
        readings: entry.topic.readingOverrides,
      };
    }
    const selectable = new Map<string, GrammarGameTopic>(topics.map(topic => [topic.id, {
      id: topic.id, title: getGrammarTopicTitle(topic), lesson, href: `/study/l${lesson}/grammar#${topic.id}`,
    }]));
    for (const reference of Object.values(references)) if (!selectable.has(reference.topicId)) {
      selectable.set(reference.topicId, { id: reference.topicId, title: `Repaso L${reference.lesson} · ${reference.title}`, lesson: reference.lesson, href: reference.href });
    }
    const playableTopics = new Set(Object.values(references).map(reference => reference.topicId));
    return { lesson, topics: [...selectable.values()].filter(topic => playableTopics.has(topic.id)), exercises, sentences: data.sentences, references };
  });
}
