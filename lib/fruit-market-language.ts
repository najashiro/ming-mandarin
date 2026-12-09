import type { ChineseText, MarketFruit } from '@/data/fruit-market';
import { chineseMoney, quantityChinese } from '@/lib/fruit-market';

/** L7 shopping frames with the game's editorial fruit, quantity and price values. */
export function marketQuestion(fruit: MarketFruit): ChineseText {
  return { hanzi: `${fruit.hanzi}多少钱一斤？`, pinyin: `${fruit.pinyin} duōshao qián yì jīn?` };
}

export function marketPrice(fen: number): ChineseText {
  const price = chineseMoney(fen);
  return { hanzi: `${price.hanzi}一斤。`, pinyin: `${price.pinyin} yì jīn.` };
}

/** The customer says this turn; it is not the vendor's response. */
export function marketOrder(fruit: MarketFruit): ChineseText {
  const quantity = quantityChinese(fruit.quantity);
  return { hanzi: `我要${quantity.hanzi}${fruit.hanzi}。`, pinyin: `Wǒ yào ${quantity.pinyin} ${fruit.pinyin}.` };
}

export function marketBargain(fen: number): ChineseText {
  const price = chineseMoney(fen);
  return { hanzi: `便宜点儿吧，${price.hanzi}一斤，好吗？`, pinyin: `Piányi diǎnr ba, ${price.pinyin} yì jīn, hǎo ma?` };
}

export function marketCheckout(fen: number): ChineseText {
  const total = chineseMoney(fen);
  return { hanzi: `一共${total.hanzi}。`, pinyin: `Yígòng ${total.pinyin}.` };
}
