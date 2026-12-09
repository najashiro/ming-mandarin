import type { ChineseText } from '@/data/fruit-market';
import { chineseMoney } from '@/lib/fruit-market';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import marketAudio from '@/data/fruit-market-audio.json';

const normalizeText = (value: string) => value.normalize('NFC').replace(/[^\u3400-\u9fff]/g, '');
const normalizeReading = (value: string) => value.normalize('NFC').toLocaleLowerCase().replace(/[\s'’.,!?]/g, '');
const extraByText = new Map(marketAudio.clips.map(clip => [normalizeText(clip.input), `/audio/fruit-market/${clip.file}`]));
const extraByReading = new Map(marketAudio.clips.map(clip => [`${normalizeText(clip.input)}:${normalizeReading(clip.expectedPinyin)}`, `/audio/fruit-market/${clip.file}`]));

/** Editorial game recordings are separate from the canonical curriculum index. */
export function marketTextAudio(text: string, pinyin?: string): string[] | undefined {
  const local = pinyin ? extraByReading.get(`${normalizeText(text)}:${normalizeReading(pinyin)}`) : extraByText.get(normalizeText(text));
  const source = local ?? audioForMandarinText(text, pinyin);
  return source ? [source] : undefined;
}

export const marketFruitAudio = marketTextAudio;

const readings: Record<string, string> = {
  零: 'líng', 一: 'yī', 二: 'èr', 两: 'liǎng', 三: 'sān', 四: 'sì', 五: 'wǔ',
  六: 'liù', 七: 'qī', 八: 'bā', 九: 'jiǔ', 十: 'shí', 百: 'bǎi', 块: 'kuài', 毛: 'máo', 分: 'fēn',
};

const unit: ChineseText = { hanzi: '一斤', pinyin: 'yì jīn' };
const inTotal: ChineseText = { hanzi: '一共', pinyin: 'yígòng' };

/**
 * Auditable, exact-text segments for the displayed amount. These are separate
 * practice recordings, not a newly recorded fluent vendor sentence.
 * 一 is never substituted with a recording of another contextual tone.
 */
export function marketMoneySegments(fen: number): ChineseText[] | undefined {
  if (!Number.isSafeInteger(fen) || fen < 0 || fen > 99_999) return undefined;
  const characters = [...chineseMoney(fen).hanzi];
  return characters.map((hanzi, index) => {
    let pinyin = readings[hanzi];
    if (hanzi === '一') {
      const next = characters[index + 1];
      if (next === '百' || next === '毛' || next === '分') pinyin = 'yì';
      // A bare amount of one yuan changes tone before 块. The 一 inside
      // a compound number (十一、二十一…) retains its documented numerical reading.
      else if (index === 0 && next === '块') pinyin = 'yí';
    }
    return { hanzi, pinyin };
  });
}

function resolveSegments(segments: ChineseText[]): string[] | undefined {
  const sources = segments.map(segment => marketTextAudio(segment.hanzi, segment.pinyin)?.[0]);
  return sources.every((source): source is string => Boolean(source)) ? sources : undefined;
}

function moneyAudio(fen: number): string[] | undefined {
  const segments = marketMoneySegments(fen);
  if (!segments) return undefined;
  const phrase = chineseMoney(fen);
  const full = marketTextAudio(phrase.hanzi, phrase.pinyin);
  return full ?? resolveSegments(segments);
}

/**
 * Price per jin, or the money alone when withUnit=false. Prefer a complete exact
 * recording, otherwise join compatible recordings. The editorial market batch
 * includes complete phrases with contextual 一; no isolated yī substitution.
 */
export function marketPriceAudio(fen: number, withUnit = true): string[] | undefined {
  if (!marketMoneySegments(fen)) return undefined;
  const amount = chineseMoney(fen);
  const full = marketTextAudio(
    `${amount.hanzi}${withUnit ? unit.hanzi : ''}`,
    `${amount.pinyin}${withUnit ? ` ${unit.pinyin}` : ''}`,
  );
  if (full) return full;
  const sources = moneyAudio(fen);
  if (!sources) return undefined;
  if (!withUnit) return sources;
  const unitSource = audioForMandarinText(unit.hanzi, unit.pinyin);
  return unitSource ? [...sources, unitSource] : undefined;
}

/** Read 一共 + the exact checkout total, with no unit-price suffix. */
export function marketCheckoutAudio(fen: number): string[] | undefined {
  if (!marketMoneySegments(fen)) return undefined;
  const amount = chineseMoney(fen);
  const full = marketTextAudio(`${inTotal.hanzi}${amount.hanzi}`, `${inTotal.pinyin} ${amount.pinyin}`);
  if (full) return full;
  const sources = moneyAudio(fen);
  const prefix = audioForMandarinText(inTotal.hanzi, inTotal.pinyin);
  return sources && prefix ? [prefix, ...sources] : undefined;
}
