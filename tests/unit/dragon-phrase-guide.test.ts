import { expect, it } from 'vitest';
import { COLORS } from '@/components/dragon-colors/colors';
import { dragonLine, MARKET_THOUGHT } from '@/components/dragon-colors/dialogue';
import { PHRASE_GUIDE } from '@/components/dragon-colors/phrase-guide';

it('incluye cada intervención y su propia voz, los pigmentos y el pensamiento sin voz', () => {
  const actual = PHRASE_GUIDE.flatMap(group => group.entries);
  const expected = [
    ...COLORS.flatMap(color => [dragonLine('order', color), dragonLine('wrong', color), { hanzi: color.hanzi, clips: [color.audio] }]),
    dragonLine('shop'), dragonLine('right'), dragonLine('eye'), dragonLine('won'),
    { hanzi: '谢谢！', clips: ['/audio/mandarin/l1-s-thanks.mp3'] },
    { hanzi: MARKET_THOUGHT, clips: [] },
  ];
  expect(actual).toHaveLength(expected.length);
  for (const line of expected) {
    const entry = actual.find(row => row.hanzi === line.hanzi);
    expect(entry?.clips).toEqual(line.clips);
    expect(entry?.pinyin).toMatch(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/u);
    expect(entry?.spanish.trim()).toBeTruthy();
  }
});
