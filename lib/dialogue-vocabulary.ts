import type { CurriculumScope } from '@/data/types';
import { normalizePinyin, normalizePinyinForComparison } from '@/lib/pinyin';
import { getVocabularySet, vocabularyCatalog, type ActiveWord } from '@/lib/vocabulary';
import { vocabularyContextCards } from '@/lib/vocabulary-context-cards';

export type DialogueVocabularyWord = Pick<ActiveWord, 'id' | 'hanzi' | 'pinyin'> & { scope: CurriculumScope };
export type DialogueVocabularySegment = { text: string; word?: DialogueVocabularyWord };
type Entry = { word: DialogueVocabularyWord; properName: boolean; form: string };
type Syllable = { text: string; start: number; end: number; token: number };
type Unit = Syllable & { hanzi: string; phrase: number; contextualAlias?: boolean };

// Keep ü distinct from u when comparing readings. The spelling displayed to the
// reader always comes from the dialogue, including tone sandhi and punctuation.
function plain(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}
const syllablePattern = /(?:[zcs]h|[bpmfdtnlgkhjqxrzcswy])?[aeiouv]+(?:ng(?![aeiouv])|n(?![aeiouv]))?(?:r(?![aeiouv]))?/gy;
const numeralGlyphs: Record<string, string> = { ling: '零', yi: '一', er: '二', liang: '两', san: '三', si: '四', wu: '五', liu: '六', qi: '七', ba: '八', jiu: '九', shi: '十', bai: '百', qian: '千', wan: '万' };
const numeralValues: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 百: 100, 千: 1000, 万: 10000 };

function numeralValue(glyphs: string) {
  if (![...glyphs].some(glyph => numeralValues[glyph] >= 10)) return Number([...glyphs].map(glyph => numeralValues[glyph]).join(''));
  let total = 0;
  let section = 0;
  let digit = 0;
  for (const glyph of glyphs) {
    const value = numeralValues[glyph];
    if (value < 10) digit = value;
    else if (value === 10000) { total += (section + digit || 1) * value; section = 0; digit = 0; }
    else { section += (digit || 1) * value; digit = 0; }
  }
  return total + section + digit;
}

function syllablesFor(pinyin: string): Syllable[] | undefined {
  const result: Syllable[] = [];
  let token = 0;
  for (const word of pinyin.matchAll(/\p{Script=Latin}+(?:['’ʼ]\p{Script=Latin}+)*|\d+/gu)) {
    if (/^\d+$/u.test(word[0])) { result.push({ text: word[0], start: word.index, end: word.index + word[0].length, token: token++ }); continue; }
    for (const part of word[0].matchAll(/\p{Script=Latin}+/gu)) {
      const spelling = part[0];
      const pieces = [...plain(spelling).matchAll(syllablePattern)];
      if (pieces.map(piece => piece[0]).join('') !== plain(spelling)) return undefined;
      for (const piece of pieces) {
        const start = word.index + part.index + piece.index;
        result.push({ text: pinyin.slice(start, start + piece[0].length), start, end: start + piece[0].length, token });
      }
    }
    token++;
  }
  return result;
}

function align(hanzi: string, pinyin: string): Unit[] | undefined {
  const syllables = syllablesFor(pinyin);
  if (!syllables) return undefined;
  const units: Unit[] = [];
  const glyphs = [...hanzi.normalize('NFC')];
  let next = 0;
  let phrase = 0;
  for (let index = 0; index < glyphs.length; index++) {
    const glyph = glyphs[index];
    const syllable = syllables[next];
    if (/\p{Script=Han}/u.test(glyph)) {
      if (!syllable || /^\d/u.test(syllable.text)) return undefined;
      let text = glyph;
      const reading = plain(syllable.text);
      if (reading.endsWith('r') && reading !== 'er') {
        if (glyphs[index + 1] !== '儿') return undefined;
        text += glyphs[++index];
      }
      units.push({ ...syllable, hanzi: text, phrase });
      next++;
    } else if (/^\d$/u.test(glyph)) {
      let digits = glyph;
      while (/^\d$/u.test(glyphs[index + 1] ?? '')) digits += glyphs[++index];
      if (!syllable) return undefined;
      const spoken = syllables.slice(next).filter(part => part.token === syllable.token);
      if (spoken.length === 1 && spoken[0].text === digits) {
        units.push({ ...spoken[0], hanzi: digits, phrase });
      } else {
        const number = spoken.map(part => numeralGlyphs[plain(part.text)]);
        if (number.some(part => !part) || numeralValue(number.join('')) !== Number(digits)) return undefined;
        units.push(...spoken.map((part, offset) => ({ ...part, hanzi: number[offset], phrase })));
      }
      next += spoken.length;
    } else if (/\p{Script=Latin}/u.test(glyph)) {
      // Unlisted rehearsal names can appear in Latin script in both lines.
      let spelling = glyph;
      while (/[\p{Script=Latin}'’ʼ]/u.test(glyphs[index + 1] ?? '')) spelling += glyphs[++index];
      if (!syllable) return undefined;
      const copied = syllables.slice(next).filter(part => part.token === syllable.token);
      if (pinyin.slice(copied[0].start, copied.at(-1)!.end).toLowerCase() !== spelling.toLowerCase()) return undefined;
      units.push({ ...syllable, end: copied.at(-1)!.end, hanzi: spelling, phrase });
      next += copied.length;
    } else if (!/\s/u.test(glyph)) phrase++;
  }
  return next === syllables.length ? units : undefined;
}

const entries = new Map<string, Entry[]>();
function add(form: string, entry: Omit<Entry, 'form'>) {
  const list = entries.get(form) ?? [];
  list.push({ ...entry, form });
  entries.set(form, list);
}
for (const lesson of [1, 2, 3, 4, 5, 6, 7] as const) {
  const scope = `l${lesson}` as CurriculumScope;
  for (const word of getVocabularySet(scope)) {
    const entry = { word: { id: word.id, hanzi: word.hanzi, pinyin: word.pinyin, scope }, properName: word.roles.includes('proper_name') };
    add(word.hanzi, entry);
    // The catalog explicitly represents 点 and 点钟 as 点（钟）.
    if (/[（(]/u.test(word.hanzi)) {
      add(word.hanzi.replace(/[（(][^）)]*[）)]/gu, ''), entry);
      add(word.hanzi.replace(/[（）()]/gu, ''), entry);
    }
    // In 买点儿苹果 / 便宜点儿, 一 is omitted from the amount expression
    // 一点儿. This is a navigation alias, never the clock-time entry 点（钟）.
    if (word.hanzi === '一点儿') add('点儿', entry);
    // 〇 is the alternate written zero used when reading a year digit by digit.
    if (word.hanzi === '零') add('〇', entry);
  }
}
// 二 has an existing documentary vocabulary card (L1 numeral support), although
// it is outside the catalog/game selection. A direct card may still open it.
const two = vocabularyCatalog.find(word => word.id === 'v-二');
if (two) add(two.hanzi, { word: { id: two.id, hanzi: two.hanzi, pinyin: two.pinyin, scope: 'l1' }, properName: false });
for (const word of vocabularyContextCards) add(word.hanzi, {
  word: { id: word.id, hanzi: word.hanzi, pinyin: word.pinyin, scope: `l${word.lessons[0]}` as CurriculumScope },
  properName: false,
});

function resolve(form: string, reading: string, lesson?: number, contextualAlias = false): Entry | undefined {
  const normalized = normalizePinyinForComparison(reading);
  const options = entries.get(form)?.filter(entry => contextualAlias || entry.form !== entry.word.hanzi || plain(normalizePinyinForComparison(entry.word.pinyin)) === plain(normalized));
  if (!options?.length) return undefined;
  const score = (entry: Entry) => {
    const candidate = normalizePinyinForComparison(entry.word.pinyin);
    return (candidate === normalized ? 100 : plain(candidate) === plain(normalized) ? 40 : 0)
      + (entry.word.scope === `l${lesson}` ? 10 : 0);
  };
  return options.reduce((best, entry) => score(entry) > score(best) ? entry : best);
}

/** Match the Hanzi in context, then put exact catalog destinations on its pinyin.
 * Spaces are word boundaries; only proper names and lexical entries needed to
 * cover an otherwise missing token may span them. No curriculum data is added.
 */
export function dialogueVocabularySegments(hanzi: string, pinyin: string, lesson?: number): DialogueVocabularySegment[] {
  const text = normalizePinyin(pinyin);
  const units = align(hanzi, text);
  if (!units?.length) return [{ text }];
  // In the published translation-major sentence, 汉西英 abbreviates the three
  // languages; 西 here is Spanish, not the compass direction. Limit these
  // navigation aliases to this explicit context, rather than every 汉/西/英.
  if (hanzi.includes('汉西英翻译专业')) {
    for (let index = 0; index < units.length - 2; index++) {
      if (units.slice(index, index + 3).map(unit => unit.hanzi).join('') !== '汉西英') continue;
      units[index].hanzi = '汉语';
      units[index + 1].hanzi = '西班牙语';
      units[index + 2].hanzi = '英语';
      for (const unit of units.slice(index, index + 3)) unit.contextualAlias = true;
    }
  }
  const tokenHasEntry = new Map<number, boolean>();
  for (const unit of units) {
    if (tokenHasEntry.has(unit.token)) continue;
    const tokenUnits = units.filter(candidate => candidate.token === unit.token);
    tokenHasEntry.set(unit.token, Boolean(resolve(tokenUnits.map(candidate => candidate.hanzi).join(''), text.slice(tokenUnits[0].start, tokenUnits.at(-1)!.end), lesson, tokenUnits.length === 1 && unit.contextualAlias)));
  }
  const result: DialogueVocabularySegment[] = [];
  let cursor = 0;
  for (let index = 0; index < units.length;) {
    const first = units[index];
    let selected: { entry: Entry; end: number } | undefined;
    let form = '';
    for (let end = index; end < units.length && end < index + 12; end++) {
      const current = units[end];
      if (current.phrase !== first.phrase) break;
      form += current.hanzi;
      const entry = resolve(form, text.slice(first.start, current.end), lesson, end === index && first.contextualAlias);
      if (!entry) continue;
      if (first.token !== current.token && !entry.properName) {
        if (index > 0 && units[index - 1].token === first.token) continue;
        if (units[end + 1]?.token === current.token) continue;
        if (units.slice(index, end + 1).every(unit => tokenHasEntry.get(unit.token))) continue;
      }
      selected = { entry, end };
    }
    if (first.start > cursor) result.push({ text: text.slice(cursor, first.start) });
    const last = units[selected?.end ?? index];
    result.push({ text: text.slice(first.start, last.end), ...(selected ? { word: selected.entry.word } : {}) });
    cursor = last.end;
    index = (selected?.end ?? index) + 1;
  }
  if (cursor < text.length) result.push({ text: text.slice(cursor) });
  // A partly unknown word must not turn a coincidentally known character into
  // the wrong vocabulary link (e.g. 行 in the unlisted profession 行政).
  const incompleteTokens = new Set<number>();
  let offset = 0;
  for (const segment of result) {
    if (!segment.word && /\p{Script=Latin}/u.test(segment.text)) {
      for (const unit of units) if (unit.start < offset + segment.text.length && unit.end > offset) incompleteTokens.add(unit.token);
    }
    offset += segment.text.length;
  }
  offset = 0;
  const safe: DialogueVocabularySegment[] = [];
  for (const segment of result) {
    const incomplete = units.some(unit => incompleteTokens.has(unit.token) && unit.start < offset + segment.text.length && unit.end > offset);
    const current = incomplete ? { text: segment.text } : segment;
    if (!current.word && safe.length && !safe.at(-1)!.word) safe.at(-1)!.text += current.text;
    else safe.push({ ...current });
    offset += segment.text.length;
  }
  return safe;
}
