import { describe, expect, it } from 'vitest';
import canonical from '../../MING_KNOWLEDGE/v2/lesson7/content.json';
import { FRUITS, VENDORS } from '@/data/fruit-market';
import { VENDOR_PROFILES } from '@/data/fruit-market-vendors';
import { marketCopy } from '@/components/games/fruit-market/market-copy';
import { chineseMoney, quantityChinese } from '@/lib/fruit-market';
import { marketBargain, marketCheckout, marketOrder, marketPrice, marketQuestion } from '@/lib/fruit-market-language';

function byId<T extends { id: string }>(rows: readonly T[], id: string): T {
  const result = rows.find(row => row.id === id);
  expect(result, `Missing canonical L7 witness: ${id}`).toBeDefined();
  return result!;
}
const dialogue = byId(canonical.dialogues, 'DLG-L7-1');
const turn = (number: number) => {
  const result = dialogue.turns.find(row => row.turn === number);
  expect(result, `Missing DLG-L7-1 turn ${number}`).toBeDefined();
  return result!;
};
// Ignore typography/case only; every pinyin tone mark remains significant.
const reading = (text: string) => text.normalize('NFC').toLowerCase().replace(/[\s.,?!'’]/g, '');
const apple = FRUITS.find(fruit => fruit.id === 'apple')!;
const strawberry = FRUITS.find(fruit => fruit.id === 'strawberry')!;

describe('fruit market: independent canonical L7 alignment', () => {
  it('keeps the documented article → 多少钱 → 一斤 question order in the game and its hint', () => {
    const witness = byId(canonical.sentences, 's-l7-2');
    const theory = byId(canonical.grammar, 'g-l7-prices');
    const practice = byId(canonical.workbookGames, 'wb-l7-dialogue-1');
    expect(witness.source).toMatchObject({ type: 'textbook', printedPage: 192 });
    expect(theory.examples).toContain(witness.hanzi);
    expect(turn(4).hanzi).toContain(witness.hanzi);
    expect(practice.context).toBe(witness.hanzi);
    expect(practice.sourceExerciseId).toBe('l7-wb-dialogues');
    expect(marketQuestion(apple).hanzi).toBe(witness.hanzi);
    expect(reading(marketQuestion(apple).pinyin)).toBe(reading(witness.pinyin_ming));
    expect(marketCopy('priceHint')).toBe(witness.hanzi.replace(apple.hanzi, ''));
    for (const fruit of FRUITS) {
      expect(marketQuestion(fruit).hanzi).toBe(witness.hanzi.replace(apple.hanzi, fruit.hanzi));
    }
  });

  it('uses the literal shopkeeper greeting while keeping four distinct character personalities', () => {
    const greeting = turn(1);
    expect(greeting.source).toMatchObject({ type: 'textbook', printedPage: 185 });
    expect(greeting.speaker).toBe('老板');
    expect(marketCopy('greeting')).toBe(greeting.hanzi);
    for (const vendor of VENDORS) {
      const profile = VENDOR_PROFILES[vendor.id];
      expect(profile.greeting.hanzi, vendor.id).toBe(greeting.hanzi);
      expect(reading(profile.greeting.pinyin), vendor.id).toBe(reading(greeting.pinyin_source));
    }
    expect(new Set(VENDORS.map(vendor => VENDOR_PROFILES[vendor.id].trait.zh)).size).toBe(4);
  });

  it('retains the documented money units and natural readings when expanding abbreviated book prices', () => {
    const theory = byId(canonical.grammar, 'g-l7-money');
    expect(theory.source).toMatchObject({ type: 'textbook', printedPage: 188 });
    expect(theory.pattern).toContain('块');
    expect(theory.pattern).toContain('毛');
    expect(theory.pattern).toContain('分');
    // L7 explicitly allows the final 毛 / 分 to be omitted. The game writes
    // them out so a 25-fen half-jin total cannot be confused with whole yuan.
    expect(marketPrice(550).hanzi.replace('毛一斤', '一斤')).toBe(turn(5).hanzi);
    expect(marketPrice(1600).hanzi).toBe(turn(9).hanzi);
    expect(reading(marketPrice(1600).pinyin)).toBe(reading(turn(9).pinyin_source));
    expect(theory.examples).toContain(chineseMoney(220).hanzi.replace(/毛$/, ''));
    expect(theory.examples).toContain(chineseMoney(175).hanzi.replace(/分$/, ''));
    const oneYuan = theory.studyBlocks!.flatMap(block => block.examples ?? []).find(example => example.hanzi === '一块七毛五')!;
    expect(reading(chineseMoney(175).pinyin.replace(/ fēn$/, ''))).toBe(reading(oneYuan.pinyin));
    const unit = canonical.grammarLanguageSupport.find(row => row.hanzi === '一斤')!;
    expect(quantityChinese(1)).toMatchObject({ hanzi: unit.hanzi, pinyin: unit.pinyin });
  });

  it('anchors bargaining to the textbook proposal and its practical bargaining exercises', () => {
    const proposal = byId(canonical.sentences, 's-l7-6');
    const theory = byId(canonical.grammar, 'g-l7-diar');
    const practice = byId(canonical.documentaryExercises, 'l7-bargain');
    const workbook = byId(canonical.documentaryExercises, 'l7-wb-order');
    expect(marketBargain(1400).hanzi).toBe(proposal.hanzi);
    expect(marketBargain(1400).hanzi).toBe(turn(12).hanzi);
    expect(reading(marketBargain(1400).pinyin)).toBe(reading(proposal.pinyin_ming));
    expect(theory.examples).toContain(marketCopy('bargainPhrase'));
    expect(proposal.hanzi.startsWith(marketCopy('bargain') + '，')).toBe(true);
    expect(practice.source).toMatchObject({ type: 'textbook', printedPage: 200 });
    expect(workbook.source).toMatchObject({ type: 'workbook', printedPage: 66 });
    expect(workbook.texts.join(' ')).toContain('便宜／吗／一点儿／可以');
    const permission = byId(canonical.grammar, 'g-l7-permission');
    expect(permission.explanation).toContain('Se puede responder solo 可以');
    expect(marketCopy('accepted')).toBe('可以。');
  });

  it('keeps the customer order frame and separates the documented 半斤 from its editorial fruit substitution', () => {
    const order = byId(canonical.sentences, 's-l7-15');
    const textbook = byId(canonical.documentaryExercises, 'l7-listen-repeat');
    const workbook = byId(canonical.documentaryExercises, 'l7-wb-questions');
    const firstClause = order.hanzi.split('和')[0] + '。';
    expect(marketOrder(strawberry).hanzi).toBe(firstClause);
    expect(reading(marketOrder(strawberry).pinyin)).toBe(reading(order.pinyin_ming.split(' hé ')[0]));
    expect(turn(14).speaker).not.toBe(turn(1).speaker);
    expect(turn(14).hanzi).toContain(order.hanzi);
    expect(marketCopy('orderHint')).toBe('我要……');
    expect(workbook.source).toMatchObject({ type: 'workbook', printedPage: 65 });
    expect(workbook.texts.join(' ')).toContain('我想买两斤草莓。');
    expect(textbook.source).toMatchObject({ type: 'textbook', printedPage: 201 });
    expect(textbook.texts.join(' ')).toContain('我要半斤饺子，四个包子。');
    const repeated = textbook.listeningPractice!.tracks.find(track => track.id === 'l7-listen-repeat-1')!;
    expect(repeated.pinyin).toContain('bàn jīn');
    expect(quantityChinese(0.5)).toEqual({ hanzi: '半斤', pinyin: 'bàn jīn' });
    for (const fruit of FRUITS) {
      const expected = firstClause.replace('两斤', quantityChinese(fruit.quantity).hanzi).replace(strawberry.hanzi, fruit.hanzi);
      expect(marketOrder(fruit).hanzi).toBe(expected);
    }
  });

  it('uses the total question from reading practice and a vendor total from the documented workbook', () => {
    const readingTask = byId(canonical.documentaryExercises, 'l7-read-fruit');
    const workbook = byId(canonical.documentaryExercises, 'l7-wb-dialogues');
    const practice = byId(canonical.workbookGames, 'wb-l7-dialogue-5');
    expect(readingTask.source).toMatchObject({ type: 'textbook', printedPage: 202 });
    expect(readingTask.texts.join(' ')).toContain(marketCopy('checkout'));
    expect(marketCheckout(6600).hanzi).toBe(practice.answer);
    expect(reading(marketCheckout(6600).pinyin)).toBe(reading(practice.pinyin));
    expect(workbook.texts.join(' ')).toContain(marketCheckout(6600).hanzi);
    expect(turn(15).speaker).toBe('老板');
    expect(turn(15).hanzi).toContain(marketCheckout(5200).hanzi.replace('块。', '块钱。'));
    expect(practice.sourceExerciseId).toBe(workbook.id);
    expect(practice.answerOrigin).toBe('ming_adaptation');
    expect(workbook.officialAnswerKey).toBeNull();
    expect(workbook.source).toMatchObject({ type: 'workbook', printedPage: 67 });
  });

  it('keeps six canonical L7 fruits and the three explicitly supplied worksheet additions', () => {
    expect(FRUITS).toHaveLength(9);
    const canonicalFruits = FRUITS.filter(fruit => fruit.source === 'lesson7');
    expect(canonicalFruits).toHaveLength(6);
    for (const fruit of canonicalFruits) {
      const word = canonical.vocabulary.find(row => row.hanzi === fruit.hanzi);
      expect(word, fruit.hanzi).toBeDefined();
      expect(reading(fruit.pinyin)).toBe(reading(word!.pinyin_source ?? ''));
    }
    const worksheet = FRUITS.filter(fruit => fruit.source === 'worksheet');
    expect(worksheet.map(fruit => fruit.id)).toEqual(['blueberry', 'watermelon', 'mango']);
    for (const fruit of worksheet) expect(canonical.vocabulary.some(row => row.hanzi === fruit.hanzi)).toBe(false);
  });
});
