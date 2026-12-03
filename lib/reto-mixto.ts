import type { LessonNumber } from '@/data/types';
import type { RetoMixtoConversation, RetoMixtoEntry, RetoMixtoMode } from '@/data/reto-mixto';
import hanziManifest from '@/public/hanzi-data/manifest.json';
import { normalizePinyinForComparison } from '@/lib/pinyin';

export type RetoMixtoQuestion = {
  id: string;
  entryId: string;
  mode: RetoMixtoMode;
  optionIds: string[];
  lessonIds: LessonNumber[];
  conversationId?: string;
  retryOf?: string;
  interactionType?: 'hanzi-handwriting';
  writingPrompt?: 'audio' | 'meaning';
};

const normalizeChinese = (value: string) => value.normalize('NFC').replace(/[\s，。！？、；：“”‘’.,!?;:'"()]/g, '');
const punctuationOnly = /^[\s，。！？、；：“”‘’…—,.!?;:'"()（）]+$/u;

export function isSilentRetoMixtoToken(token: string) {
  return !token.trim() || punctuationOnly.test(token);
}

export function primaryRetoMixtoHanziTarget(entry: Pick<RetoMixtoEntry, 'hanzi' | 'hanziTargets'>) {
  if (entry.hanziTargets.includes(entry.hanzi)) return entry.hanzi;
  return entry.hanziTargets[0];
}

function shuffle<T>(values: T[], random: () => number) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function sample<T>(values: T[], random: () => number) {
  return values[Math.floor(random() * values.length)];
}

function optionsForEntry(entry: RetoMixtoEntry, pool: RetoMixtoEntry[], mode: RetoMixtoMode, random: () => number) {
  const needsImages = mode === 'hanzi-image' || mode === 'audio-image';
  const needsAudio = mode === 'audio-hanzi' || mode === 'audio-image';
  const visual = needsImages || mode === 'image-hanzi';
  const confusable = [['猫', '小猫'], ['狗', '小狗'], ['面条', '面条儿'], ['汉堡', '汉堡包'], ['果汁', '橙汁'], ['饭', '米饭'], ['运动', '跑步', '打球']];
  const eligible = pool.filter((candidate) => candidate.id !== entry.id
    && candidate.category !== 'phrase'
    && normalizeChinese(candidate.hanzi) !== normalizeChinese(entry.hanzi)
    && (!needsAudio || normalizePinyinForComparison(candidate.pinyin) !== normalizePinyinForComparison(entry.pinyin))
    && (!needsImages || candidate.imageable)
    && (!visual || (!confusable.some(group => group.includes(entry.hanzi) && group.includes(candidate.hanzi))
      && (!entry.imageSrc || candidate.imageSrc !== entry.imageSrc || candidate.familyTarget !== entry.familyTarget))));
  const sameGroup = shuffle(eligible.filter((candidate) => candidate.distractorGroup === entry.distractorGroup), random);
  const sameCategory = shuffle(eligible.filter((candidate) => candidate.category === entry.category && !sameGroup.includes(candidate)), random);
  const sameLesson = shuffle(eligible.filter((candidate) => candidate.lessons.some((lesson) => entry.lessons.includes(lesson)) && !sameGroup.includes(candidate) && !sameCategory.includes(candidate)), random);
  const rest = shuffle(eligible.filter((candidate) => !sameGroup.includes(candidate) && !sameCategory.includes(candidate) && !sameLesson.includes(candidate)), random);
  const distinct = [entry];
  for (const candidate of [...sameGroup, ...sameCategory, ...sameLesson, ...rest]) {
    if (distinct.some(other => normalizeChinese(other.hanzi) === normalizeChinese(candidate.hanzi)
      || (needsImages && other.imageSrc === candidate.imageSrc && other.familyTarget === candidate.familyTarget))) continue;
    distinct.push(candidate);
    if (distinct.length === 4) break;
  }
  return shuffle(distinct, random).map((candidate) => candidate.id);
}

function optionsForConversation(conversation: RetoMixtoConversation, conversations: RetoMixtoConversation[], entries: RetoMixtoEntry[], random: () => number) {
  const answer = entries.find((entry) => normalizeChinese(entry.hanzi) === normalizeChinese(conversation.answerHanzi));
  if (!answer) return [];
  const answerIds = conversations
    .filter((candidate) => candidate.id !== conversation.id)
    .map((candidate) => entries.find((entry) => normalizeChinese(entry.hanzi) === normalizeChinese(candidate.answerHanzi)))
    .filter((entry): entry is RetoMixtoEntry => Boolean(entry));
  const accepted = new Set([conversation.answerHanzi, ...conversation.acceptedResponses].map(normalizeChinese));
  const distinct = [answer];
  for (const candidate of [...shuffle(answerIds, random), ...shuffle(entries.filter(entry => entry.category === 'phrase'), random)]) {
    const hanzi = normalizeChinese(candidate.hanzi);
    if (accepted.has(hanzi) || distinct.some(entry => normalizeChinese(entry.hanzi) === hanzi)) continue;
    distinct.push(candidate);
    if (distinct.length === 4) break;
  }
  return shuffle(distinct, random).map((entry) => entry.id);
}

export function buildRetoMixtoDeck(
  entries: RetoMixtoEntry[],
  conversations: RetoMixtoConversation[],
  lessons: LessonNumber[],
  total: number,
  random: () => number = Math.random,
): RetoMixtoQuestion[] {
  const selectedEntries = entries.filter((entry) => entry.playableModes.length > 0 && entry.lessons.some((lesson) => lessons.includes(lesson)));
  const selectedConversations = conversations.filter((conversation) => lessons.includes(conversation.lesson)
    && selectedEntries.some(entry => normalizeChinese(entry.hanzi) === normalizeChinese(conversation.answerHanzi)));
  const constructionEntries = selectedEntries.filter(entry => entry.playableModes.includes('construct-response') && (entry.tokens?.length ?? 0) > 1);
  const constructionConversations = selectedConversations.filter((conversation) => {
    const answer = selectedEntries.find((entry) => normalizeChinese(entry.hanzi) === normalizeChinese(conversation.answerHanzi));
    return (answer?.tokens?.length ?? 0) > 1;
  });
  const conversationLessons = new Set(constructionConversations.map(conversation => conversation.lesson));
  const standaloneConstructionEntries = constructionEntries.filter(entry =>
    entry.lessons.some(lesson => !conversationLessons.has(lesson)));
  const constructionPool = [...new Map([
    ...standaloneConstructionEntries,
    ...constructionConversations.flatMap(conversation => {
      const answer = selectedEntries.find(entry => normalizeChinese(entry.hanzi) === normalizeChinese(conversation.answerHanzi));
      return answer ? [answer] : [];
    }),
  ].map(entry => [entry.id, entry])).values()];
  const choiceConversations = selectedConversations.filter(conversation =>
    optionsForConversation(conversation, selectedConversations, selectedEntries, () => 0.5).length === 4);
  const recognitionEntries = selectedEntries.filter(entry => entry.category !== 'phrase');
  const candidates = new Map<RetoMixtoMode, RetoMixtoEntry[]>([
    ['image-hanzi', recognitionEntries.filter((entry) => entry.imageable && entry.playableModes.includes('image-hanzi'))],
    ['hanzi-image', recognitionEntries.filter((entry) => entry.imageable && entry.playableModes.includes('hanzi-image'))],
    ['audio-hanzi', recognitionEntries.filter((entry) => Boolean(entry.audioSrc) && entry.playableModes.includes('audio-hanzi'))],
    ['audio-image', recognitionEntries.filter((entry) => entry.imageable && Boolean(entry.audioSrc) && entry.playableModes.includes('audio-image'))],
  ]);
  for (const [mode, pool] of candidates) {
    candidates.set(mode, pool.filter(entry => optionsForEntry(entry, selectedEntries, mode, () => 0.5).length === 4));
  }
  const modes = (['image-hanzi', 'hanzi-image', 'audio-hanzi', 'audio-image', 'conversation-response', 'construct-response'] as RetoMixtoMode[])
    .filter((mode) => mode === 'conversation-response'
      ? choiceConversations.length > 0
      : mode === 'construct-response'
        ? constructionConversations.length > 0 || constructionEntries.length > 0
        : (candidates.get(mode)?.length ?? 0) > 0);
  if (!modes.length || total <= 0) return [];
  const modeSequence: RetoMixtoMode[] = [];
  while (modeSequence.length < total) {
    const batch = shuffle(modes, random);
    if (modeSequence.length && batch.length > 1 && batch[0] === modeSequence.at(-1)) batch.push(batch.shift()!);
    modeSequence.push(...batch);
  }
  const deck: RetoMixtoQuestion[] = [];
  let previousEntryId = '';
  const entryUses = new Map<string, number>();
  const questionUses = new Map<string, number>();
  const entriesForConversation = (items: RetoMixtoConversation[]) => items.flatMap(conversation => {
    const answer = selectedEntries.find(entry => normalizeChinese(entry.hanzi) === normalizeChinese(conversation.answerHanzi));
    return answer ? [answer] : [];
  });
  const modeEntries = new Map<RetoMixtoMode, RetoMixtoEntry[]>([
    ...candidates,
    ['conversation-response', entriesForConversation(choiceConversations)],
    ['construct-response', standaloneConstructionEntries.length ? constructionPool : entriesForConversation(constructionConversations)],
  ]);
  function recordEntry(entry: RetoMixtoEntry, mode: RetoMixtoMode) {
    entryUses.set(entry.id, (entryUses.get(entry.id) ?? 0) + 1);
    const key = `${mode}:${entry.id}`;
    questionUses.set(key, (questionUses.get(key) ?? 0) + 1);
    previousEntryId = entry.id;
  }

  function availableChoices() {
    // A small visual pool must not repeat while unused listening or sentence
    // targets remain. Once all targets were seen, rotate their least-used modes.
    const hasUnseen = [...modeEntries.values()].some(pool => pool.some(entry => !entryUses.has(entry.id)));
    const available = new Map<RetoMixtoMode, RetoMixtoEntry[]>();
    for (const mode of modes) {
      const pool = modeEntries.get(mode) ?? [];
      const leastQuestionUses = Math.min(...pool.map(entry => questionUses.get(`${mode}:${entry.id}`) ?? 0));
      available.set(mode, pool.filter(entry => hasUnseen
        ? !entryUses.has(entry.id)
        : (questionUses.get(`${mode}:${entry.id}`) ?? 0) === leastQuestionUses));
    }
    if (!hasUnseen) {
      const leastEntryUses = Math.min(...[...available.values()].flatMap(pool => pool.map(entry => entryUses.get(entry.id) ?? 0)));
      for (const [mode, pool] of available) available.set(mode, pool.filter(entry => (entryUses.get(entry.id) ?? 0) === leastEntryUses));
    }
    if ([...available.values()].some(pool => pool.some(entry => entry.id !== previousEntryId))) {
      for (const [mode, pool] of available) available.set(mode, pool.filter(entry => entry.id !== previousEntryId));
    }
    return available;
  }

  for (let index = 0; index < total; index += 1) {
    const choices = availableChoices();
    const preferred = modeSequence[index];
    const mode = (choices.get(preferred)?.length ? preferred : modes.find(candidate => choices.get(candidate)?.length))!;
    const eligibleEntries = choices.get(mode) ?? [];
    if (mode === 'construct-response' && standaloneConstructionEntries.length) {
      const entry = sample(eligibleEntries, random);
      const conversation = constructionConversations.find(candidate => normalizeChinese(candidate.answerHanzi) === normalizeChinese(entry.hanzi));
      deck.push({ id: conversation ? `${conversation.id}-${index}` : `rm-construct-${index}-${entry.id}`, entryId: entry.id, mode, conversationId: conversation?.id, optionIds: [], lessonIds: [...lessons] });
      recordEntry(entry, mode);
      continue;
    }
    if (mode === 'conversation-response' || mode === 'construct-response') {
      const sourceConversations = mode === 'construct-response' ? constructionConversations : choiceConversations;
      const conversationPool = sourceConversations.filter((candidate) => {
        const entry = selectedEntries.find((item) => normalizeChinese(item.hanzi) === normalizeChinese(candidate.answerHanzi));
        return entry && eligibleEntries.some(candidate => candidate.id === entry.id);
      });
      const conversation = sample(conversationPool, random);
      const entry = selectedEntries.find((candidate) => normalizeChinese(candidate.hanzi) === normalizeChinese(conversation.answerHanzi));
      if (!entry) continue;
      const optionIds = mode === 'construct-response' ? [] : optionsForConversation(conversation, selectedConversations, selectedEntries, random);
      deck.push({ id: `${conversation.id}-${index}`, entryId: entry.id, mode, conversationId: conversation.id, optionIds, lessonIds: [...lessons] });
      recordEntry(entry, mode);
      continue;
    }

    const entry = sample(eligibleEntries, random);
    if (!entry) continue;
    const optionIds = optionsForEntry(entry, selectedEntries, mode, random);
    deck.push({ id: `rm-question-${index}-${entry.id}-${mode}`, entryId: entry.id, mode, optionIds, lessonIds: [...lessons] });
    recordEntry(entry, mode);
  }

  return deck;
}

export function buildRetoMixtoWritingDeck(entries: RetoMixtoEntry[], lessons: LessonNumber[], total: number, random: () => number = Math.random): RetoMixtoQuestion[] {
  const pool = entries.filter((entry) => entry.playableModes.includes('audio-hanzi')
    && entry.category !== 'phrase'
    && entry.lessons.some((lesson) => lessons.includes(lesson))
    && /^[\p{Script=Han}]{1,8}$/u.test(normalizeChinese(entry.hanzi))
    && [...normalizeChinese(entry.hanzi)].every((character) => hanziManifest[character as keyof typeof hanziManifest]?.available)
    && Boolean(entry.audioSrc && entry.meaningEs));
  if (!pool.length) return [];
  const homophones = new Map<string, Set<string>>();
  for (const entry of pool) {
    const reading = normalizePinyinForComparison(entry.pinyin);
    const spellings = homophones.get(reading) ?? new Set<string>();
    spellings.add(normalizeChinese(entry.hanzi));
    homophones.set(reading, spellings);
  }
  const questions: RetoMixtoQuestion[] = [];
  let available = shuffle(pool, random);
  for (let index = 0; index < total; index += 1) {
    if (!available.length) {
      available = shuffle(pool, random);
      if (available.length > 1 && available.at(-1)?.id === questions.at(-1)?.entryId) available.unshift(available.pop()!);
    }
    const entry = available.pop()!;
    questions.push({
      id: `rm-writing-${index}-${entry.id}`,
      entryId: entry.id,
      mode: 'audio-hanzi',
      optionIds: [],
      lessonIds: [...lessons],
      interactionType: 'hanzi-handwriting',
      writingPrompt: index % 2 === 0 && homophones.get(normalizePinyinForComparison(entry.pinyin))?.size === 1 ? 'audio' : 'meaning',
    });
  }
  return questions;
}

export function retryQuestion(
  question: RetoMixtoQuestion,
  entries: RetoMixtoEntry[],
  conversations: RetoMixtoConversation[],
  random: () => number = Math.random,
): RetoMixtoQuestion {
  if (question.interactionType === 'hanzi-handwriting') {
    return { ...question, id: `${question.id}-retry`, optionIds: [], retryOf: question.retryOf ?? question.id };
  }
  const entry = entries.find((candidate) => candidate.id === question.entryId);
  if (!entry) return { ...question, id: `${question.id}-retry`, retryOf: question.id };
  const conversation = conversations.find((candidate) => candidate.id === question.conversationId);
  const scopedEntries = entries.filter((candidate) => candidate.lessons.some((lesson) => question.lessonIds.includes(lesson)));
  const scopedConversations = conversations.filter((candidate) => question.lessonIds.includes(candidate.lesson));
  const modes = entry.playableModes.filter(mode => mode === 'construct-response'
    ? (entry.tokens?.length ?? 0) > 1
    : entry.category !== 'phrase' && mode !== 'conversation-response' && optionsForEntry(entry, scopedEntries, mode, () => 0.5).length === 4);
  if (conversation && optionsForConversation(conversation, scopedConversations, scopedEntries, () => 0.5).length === 4) modes.push('conversation-response');
  const alternatives = modes.filter((mode) => mode !== question.mode);
  const mode = sample(alternatives.length ? alternatives : modes, random) ?? question.mode;
  const optionIds = mode === 'conversation-response' && conversation
    ? optionsForConversation(conversation, scopedConversations, scopedEntries, random)
    : mode === 'construct-response'
      ? []
      : optionsForEntry(entry, scopedEntries, mode, random);
  return { ...question, id: `${question.id}-retry`, mode, optionIds, retryOf: question.retryOf ?? question.id };
}

export function insertRetry(queue: RetoMixtoQuestion[], currentIndex: number, question: RetoMixtoQuestion, random: () => number = Math.random) {
  const offset = 3 + Math.floor(random() * 4);
  const position = Math.min(queue.length, currentIndex + offset + 1);
  const result = [...queue];
  result.splice(position, 0, question);
  return result;
}

export function isAcceptedConversationResponse(value: string, conversation: RetoMixtoConversation) {
  const normalized = normalizeChinese(value);
  return conversation.acceptedResponses.some((answer) => normalizeChinese(answer) === normalized);
}
