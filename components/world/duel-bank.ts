import type { DuelMode, DuelOption, DuelOptions, Question } from './duel-types';
import { topics, wordRows, type DuelTopic } from './duel-vocab';
import { lines, type LineId } from './lines';
import { hours } from './mission';

type Card = DuelOption & { lesson: number; topic: DuelTopic | 'phrases'; audio: string };
const words: Card[] = wordRows.map(([lesson, topic, zh, py, es, image, audio]) => ({
  lesson,
  topic,
  zh,
  py,
  es,
  image,
  audio,
}));

// Share the nine recorded times and the vetted dialogue turns with the missions.
// Solving an arena challenge never calls a study session or writes course progress.
for (const id of hours) {
  const { zh, py, es, src } = lines[id];
  const image = id.slice(2, -2) + ':' + id.slice(-2);
  words.push({ lesson: 4, topic: 'time', zh, py, es, image, audio: src });
}

const dialogue: LineId[][] = [
  ['introHello', 'politeHello', 'mary', 'glad', 'gladToo', 'thanks'],
  ['askCountry', 'peru', 'mexico', 'spain', 'alsoChinese', 'studyEnglish'],
  ['twoPhotos', 'whosePhoto', 'prettyPhoto', 'askBrother', 'askParents', 'pretty'],
  ['askClass', 'askTired', 'tiredToday', 'goToMovie', 'noTime', 'greatIdea'],
  ['wish', 'shortWish', 'birthdayGift', 'youreWelcome', 'toast', 'happy'],
  ['askLibrary', 'canteen', 'library', 'gym', 'office', 'where'],
  ['l7t1', 'l7t2', 'l7t8', 'l7t9', 'price', 'order'],
];
const phrases: Card[] = dialogue.flatMap((ids, index) =>
  ids.map((id) => {
    const { zh, py, es, src } = lines[id];
    return { lesson: index + 1, topic: 'phrases' as const, zh, py, es, image: '', audio: src };
  }),
);

export function topicsFor(lessons: number[], mode?: DuelMode): { id: string; label: string }[] {
  const counts = new Map<string, number>();
  for (const { lesson, topic } of words) {
    if (lessons.includes(lesson)) counts.set(topic, (counts.get(topic) ?? 0) + 1);
  }
  if (counts.size === 0) return [];
  const list = [{ id: 'all', label: 'Todos los temas' }];
  for (const [id, label] of Object.entries(topics)) {
    if ((counts.get(id) ?? 0) >= 4) list.push({ id, label });
  }
  if (mode === 'dragon') list.push({ id: 'phrases', label: 'Frases' });
  return list;
}

export function canPlay(options: DuelOptions): boolean {
  if (!options || typeof options.help !== 'boolean' || !['race', 'hanzi', 'dragon'].includes(options.mode))
    return false;
  const { lessons, topic, mode } = options;
  return (
    Array.isArray(lessons) &&
    lessons.length >= 1 &&
    lessons.length <= 7 &&
    lessons.every((n) => Number.isInteger(n) && n >= 1 && n <= 7) &&
    new Set(lessons).size === lessons.length &&
    topicsFor(lessons, mode).some(({ id }) => id === topic)
  );
}

// The match ID fixes the same shuffle for both players and for anyone joining
// mid-round. Use integer arithmetic and source order, never locale-sensitive sort.
function shuffle<T>(values: T[], seed: string): T[] {
  const out = [...values];
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  for (let i = out.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((state / 4294967296) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function asChoice({ zh, py, es, image }: Card): DuelOption {
  return { zh, py, es, image };
}

export function makeQuestion(options: DuelOptions, seed: string, round: number): Question {
  if (!canPlay(options) || !Number.isSafeInteger(round) || round < 1) {
    throw new RangeError('Selección de duelo o ronda no válida');
  }
  const { mode, lessons, topic } = options;
  const mixed = mode === 'dragon' && topic === 'all';
  const spoken = topic === 'phrases' || (mixed && round % 3 === 0);
  const format = spoken
    ? 'phrase'
    : mode === 'hanzi' || (mode === 'dragon' && round % 2 === 0)
      ? 'read'
      : 'listen';
  const source = spoken ? phrases : words;
  const pool = source.filter(
    (word) => lessons.includes(word.lesson) && (topic === 'all' || word.topic === topic),
  );
  // Advance each deck separately. Each answer is seen once before cycling.
  const turn = !mixed ? round : spoken ? round / 3 : round - Math.floor(round / 3);
  const target = shuffle(pool, seed + (spoken ? '/phrases' : '/words'))[(turn - 1) % pool.length];
  const key = seed + '/' + round;
  const others = shuffle(
    pool.filter((card) => card !== target),
    key + '/others',
  );
  // Use comparable alternatives where possible, e.g. four clocks for a time.
  const similar = others.filter((card) => card.topic === target.topic);
  const rest = others.filter((card) => card.topic !== target.topic);
  const choices = shuffle([target, ...[...similar, ...rest].slice(0, 3)], key + '/order');
  return {
    zh: target.zh,
    py: target.py,
    es: target.es,
    audio: target.audio,
    choices: choices.map(asChoice),
    correct: choices.indexOf(target),
    format,
  };
}
