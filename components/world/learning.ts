import type { Question } from './duel-types';
export const domains = {
  listen: 'Comprensión auditiva',
  read: 'Lectura de caracteres',
  talk: 'Conversación',
  voice: 'Expresión oral',
  route: 'Indicaciones',
};
type Domain = keyof typeof domains;
type Log = { skills: Partial<Record<Domain, number[]>>; weak: Record<string, number>; words: string[] };
const key = 'ming-world:online:study';
export function progressLog(): Log {
  try {
    const l = JSON.parse(localStorage.getItem(key) || 'null');
    if (l?.skills && l.weak && Array.isArray(l.words)) return l;
  } catch {}
  return { skills: {}, weak: {}, words: [] };
}
export function learningEvent(kind: Domain, word: string, right: boolean, help = false) {
  const log = progressLog();
  const a = log.skills[kind] || [];
  log.skills[kind] = [...a.slice(-29), right ? (help ? 0.5 : 1) : 0];
  if (right && !help) {
    if (!log.words.includes(word)) log.words = [...log.words.slice(-169), word];
    if (log.weak[word] > 1) log.weak[word]--;
    else delete log.weak[word];
  } else log.weak[word] = Math.min(6, (log.weak[word] || 0) + 1);
  try {
    localStorage.setItem(key, JSON.stringify(log));
  } catch {}
}
// Only solo activities adapt. Opponents always get an identical shared deck.
export function reviewDeck(cards: Question[], weak: Record<string, number>) {
  const sorted = [...cards].sort((a, b) => (weak[b.zh] || 0) - (weak[a.zh] || 0));
  const review = sorted.filter((q) => weak[q.zh]).slice(0, 2);
  const next = cards.filter((q) => !review.includes(q));
  if (review[0]) next.splice(0, 0, review[0]);
  if (review[1]) next.splice(3, 0, review[1]);
  return next.slice(0, 5);
}
