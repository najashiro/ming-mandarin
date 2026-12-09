/** Míng game adaptation; see docs/fruit-market-content.md for content provenance. */
export type FruitId = 'apple' | 'strawberry' | 'blueberry' | 'banana' | 'watermelon' | 'cherry' | 'mango' | 'orange' | 'grape';
export type VendorId = 'lin' | 'mei' | 'chen' | 'lan';
export type ChineseText = { hanzi: string; pinyin: string };
export type MarketFruit = ChineseText & { id: FruitId; name: string; en: string; quantity: number; source: 'lesson7' | 'worksheet' };

export const MARKET_TITLE = 'El mercado de frutas de Ming';
export const MARKET_BUDGET = 10_000;
export const MARKET_VERSION = 3;
export const MAX_NEGOTIATIONS = 2;
export const MAX_MARKET_TICK = 10_000;

export const FRUITS: readonly MarketFruit[] = [
  { id: 'apple', hanzi: '苹果', pinyin: 'píngguǒ', name: 'Manzanas', en: 'Apples', quantity: 5, source: 'lesson7' },
  { id: 'strawberry', hanzi: '草莓', pinyin: 'cǎoméi', name: 'Fresas', en: 'Strawberries', quantity: 2, source: 'lesson7' },
  { id: 'blueberry', hanzi: '蓝莓', pinyin: 'lánméi', name: 'Arándanos', en: 'Blueberries', quantity: 1, source: 'worksheet' },
  { id: 'banana', hanzi: '香蕉', pinyin: 'xiāngjiāo', name: 'Plátanos', en: 'Bananas', quantity: 1, source: 'lesson7' },
  { id: 'watermelon', hanzi: '西瓜', pinyin: 'xīguā', name: 'Sandía', en: 'Watermelon', quantity: 0.5, source: 'worksheet' },
  { id: 'cherry', hanzi: '樱桃', pinyin: 'yīngtao', name: 'Cerezas', en: 'Cherries', quantity: 0.5, source: 'lesson7' },
  { id: 'mango', hanzi: '芒果', pinyin: 'mángguǒ', name: 'Mangos', en: 'Mangoes', quantity: 2, source: 'worksheet' },
  { id: 'orange', hanzi: '橙子', pinyin: 'chéngzi', name: 'Naranjas', en: 'Oranges', quantity: 1, source: 'lesson7' },
  { id: 'grape', hanzi: '葡萄', pinyin: 'pútao', name: 'Uvas', en: 'Grapes', quantity: 1, source: 'lesson7' },
];

export const VENDORS: readonly { id: VendorId; name: string; hanzi: string; description: string }[] = [
  { id: 'lin', name: 'Lin', hanzi: '林', description: 'Fruta de temporada y precios para conversar.' },
  { id: 'mei', name: 'Mei', hanzi: '梅', description: 'Compara su oferta antes de llenar tu cesta.' },
  { id: 'chen', name: 'Chen', hanzi: '陈', description: 'Las compras del barrio cambian la abundancia del puesto.' },
  { id: 'lan', name: 'Lan', hanzi: '兰', description: 'Las nuevas entregas traen más fruta y mejores precios.' },
];

export type MarketOffer = { price: number; floor: number; stock: number };
export type MarketItem = { fruitId: FruitId; quantity: number; offers: Record<VendorId, MarketOffer> };
export type Market = { seed: number; tick: number; budget: number; items: MarketItem[] };
export type MarketEvent = { vendorId: VendorId; fruitId: FruitId; kind: 'purchase' | 'restock'; quantity: number; beforeStock: number; afterStock: number; beforePrice: number; afterPrice: number };
export type QuoteKey = `${VendorId}:${FruitId}`;
export type MarketQuote = {
  vendorId: VendorId;
  fruitId: FruitId;
  initialPrice: number;
  floor: number;
  quotedTick: number;
  price: number;
  attempts: number;
  bids: number[];
};
export type Purchase = { vendorId: VendorId; fruitId: FruitId; quantity: number; unitPrice: number; total: number };
export type MarketState = {
  version: typeof MARKET_VERSION;
  seed: number;
  tick: number;
  quotes: Partial<Record<QuoteKey, MarketQuote>>;
  purchases: Purchase[];
  spent: number;
  language: { correct: number; attempts: number };
};
