import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { FRUITS } from '@/data/fruit-market';
import marketAudio from '@/data/fruit-market-audio.json';
import { createMarket } from '@/lib/fruit-market';
import { marketCheckoutAudio, marketFruitAudio, marketMoneySegments, marketPriceAudio, marketTextAudio } from '@/lib/fruit-market-audio';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import { isMandarinVoice } from '@/lib/fruit-market-voice';

describe('fruit market: complete Mandarin audio', () => {
  it('retains contextual 一, 两 and 二 rather than substituting incompatible recorded tones', () => {
    expect(marketMoneySegments(100)).toEqual([{ hanzi: '一', pinyin: 'yí' }, { hanzi: '块', pinyin: 'kuài' }]);
    expect(marketMoneySegments(110)?.find(segment => segment.hanzi === '毛')).toEqual({ hanzi: '毛', pinyin: 'máo' });
    expect(marketMoneySegments(110)?.filter(segment => segment.hanzi === '一').map(segment => segment.pinyin)).toEqual(['yí', 'yì']);
    expect(marketMoneySegments(225)).toEqual([
      { hanzi: '两', pinyin: 'liǎng' }, { hanzi: '块', pinyin: 'kuài' },
      { hanzi: '二', pinyin: 'èr' }, { hanzi: '毛', pinyin: 'máo' },
      { hanzi: '五', pinyin: 'wǔ' }, { hanzi: '分', pinyin: 'fēn' },
    ]);
    expect(marketMoneySegments(1100)?.find(segment => segment.hanzi === '一')?.pinyin).toBe('yī');
    expect(marketMoneySegments(10000)?.[0]).toEqual({ hanzi: '一', pinyin: 'yì' });
    expect(audioForMandarinText('一', 'yí')).toBeUndefined();
    expect(audioForMandarinText('一', 'yì')).toBeUndefined();
    // Whole editorial phrases close the previous gap without changing isolated 一.
    expect(marketTextAudio('一', 'yí')).toBeUndefined();
    expect(marketTextAudio('一', 'yì')).toBeUndefined();
    for (const amount of [100, 125, 150, 175]) {
      expect(marketPriceAudio(amount, false)).toHaveLength(1);
      expect(marketCheckoutAudio(amount)).toHaveLength(1);
    }
  });

  it('prefers complete recordings and retains compatible curriculum audio outside the game price range', () => {
    expect(marketPriceAudio(1600)).toEqual([audioForMandarinText('十六块一斤', 'shíliù kuài yì jīn')]);
    expect(marketPriceAudio(550)).toEqual(marketTextAudio('五块五毛一斤', 'wǔ kuài wǔ máo yì jīn'));
    expect(marketPriceAudio(550)).toHaveLength(1);
    expect(marketCheckoutAudio(225)).toEqual(marketTextAudio('一共两块二毛五分', 'yígòng liǎng kuài èr máo wǔ fēn'));
    expect(marketCheckoutAudio(225)).toHaveLength(1);
    expect(marketTextAudio('一斤', 'yì jīn')).toEqual([audioForMandarinText('一斤', 'yì jīn')]);
  });

  it('has static audio for all nine fruits and the introductory and core phrases', () => {
    expect(FRUITS).toHaveLength(9);
    for (const fruit of FRUITS) {
      const clips = marketFruitAudio(fruit.hanzi, fruit.pinyin);
      expect(clips, fruit.hanzi).toHaveLength(1);
      expect(statSync(`public${clips![0]}`).size).toBeGreaterThan(1024);
      expect(marketTextAudio(`${fruit.hanzi}多少钱一斤？`), fruit.hanzi).toHaveLength(1);
    }
    for (const text of ['欢迎来到明的水果市场。', '您好，您要什么？', '便宜点儿吧。', '谢谢！', '我要', '多少钱', '一斤', '半斤']) {
      expect(marketTextAudio(text), text).toHaveLength(1);
    }
  });

  it('only accepts an available Mainland Mandarin system voice for the fallback', () => {
    for (const lang of ['zh-CN', 'zh_CN', 'zh-Hans-CN', 'cmn-CN']) expect(isMandarinVoice({ lang })).toBe(true);
    for (const lang of ['en-US', 'es-ES', 'zh-HK', 'yue-CN', 'zh-TW', '']) {
      expect(isMandarinVoice({ lang })).toBe(false);
    }
  });

  it('ships the generated files with current signal verification hashes', () => {
    const evidence = JSON.parse(readFileSync('docs/fruit-market-audio-verification.json', 'utf8')) as { results: Array<{id:string;sha256:string;audible:boolean;exactTranscript:boolean;input:string;expectedPinyin:string}> };
    for (const clip of marketAudio.clips) {
      const bytes = readFileSync(`public/audio/fruit-market/${clip.file}`);
      const row = evidence.results.find(item => item.id === clip.id);
      expect(row, clip.id).toMatchObject({ audible: true, exactTranscript: true, input: clip.input, expectedPinyin: clip.expectedPinyin, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
  });

  it('audits all 9999 challenge codes and every reachable 50-fen price, including 25-fen checkout totals', () => {
    const advertised = new Set<number>(), negotiated = new Set<number>(), totals = new Set<number>();
    for (let seed = 1; seed <= 9999; seed++) {
      for (const item of createMarket(seed).items) for (const offer of Object.values(item.offers)) {
        advertised.add(offer.price);
        for (let price = offer.floor; price <= offer.price; price += 50) {
          negotiated.add(price);
          totals.add(price * item.quantity);
        }
      }
    }
    const unavailableAdvertised = [...advertised].filter(fen => !marketPriceAudio(fen)).sort((a, b) => a - b);
    const unavailableNegotiated = [...negotiated].filter(fen => !marketPriceAudio(fen)).sort((a, b) => a - b);
    const unavailableTotals = [...totals].filter(fen => !marketCheckoutAudio(fen)).sort((a, b) => a - b);
    expect(unavailableAdvertised).toEqual([]);
    expect(unavailableNegotiated).toEqual([]);
    expect(unavailableTotals).toEqual([]);
    for (const amount of negotiated) expect(marketPriceAudio(amount), String(amount)).toHaveLength(1);
    for (const amount of totals) expect(marketCheckoutAudio(amount), String(amount)).toHaveLength(1);
    expect(totals.has(225)).toBe(true);
    const files = new Set([
      ...[...advertised, ...negotiated].flatMap(fen => marketPriceAudio(fen) ?? []),
      ...[...totals].flatMap(fen => marketCheckoutAudio(fen) ?? []),
    ]);
    for (const file of files) {
      expect(file).toMatch(/^\/audio\/.+\.mp3$/);
      expect(statSync(`public${file}`).size, file).toBeGreaterThan(1024);
    }
    console.info(JSON.stringify({
      advertised: { covered: advertised.size - unavailableAdvertised.length, total: advertised.size },
      negotiated: { covered: negotiated.size - unavailableNegotiated.length, total: negotiated.size, unavailableFen: unavailableNegotiated },
      checkout: { covered: totals.size - unavailableTotals.length, total: totals.size, unavailableFen: unavailableTotals },
      verifiedFiles: files.size,
    }));
  });

  it('rejects invalid amounts without guessing or returning partial audio', () => {
    for (const amount of [-1, NaN, Infinity, 5.5, 100000]) {
      expect(marketMoneySegments(amount)).toBeUndefined();
      expect(marketPriceAudio(amount)).toBeUndefined();
      expect(marketCheckoutAudio(amount)).toBeUndefined();
    }
  });
});
