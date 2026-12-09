import {
  FRUITS, MARKET_BUDGET, MARKET_VERSION, MAX_MARKET_TICK, MAX_NEGOTIATIONS, VENDORS,
  type ChineseText, type FruitId, type Market, type MarketEvent, type MarketOffer, type MarketQuote, type MarketState,
  type Purchase, type QuoteKey, type VendorId,
} from '@/data/fruit-market';

export type NegotiationResult = {
  state: MarketState;
  outcome: 'accepted' | 'counter' | 'rejected' | 'exhausted';
  price: number;
  message: string;
};
export type PurchaseResult = { state: MarketState; ok: boolean; error?: string };

// Even the maximum base + ¥2 price for every fruit costs only ¥99.75.
const basePrices: Record<FruitId, number> = {
  apple: 300, strawberry: 800, blueberry: 1000, banana: 250, watermelon: 350,
  cherry: 1200, mango: 500, orange: 350, grape: 700,
};
const validFruit = (value: unknown): value is FruitId => FRUITS.some(fruit => fruit.id === value);
const validVendor = (value: unknown): value is VendorId => VENDORS.some(vendor => vendor.id === value);
const nonnegativeInteger = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const validBid = (value: unknown): value is number => nonnegativeInteger(value) && value >= 50 && value <= MARKET_BUDGET && value % 50 === 0;
const validTick = (value: unknown): value is number => nonnegativeInteger(value) && value <= MAX_MARKET_TICK;
const modulo = (value: number, divisor: number) => ((value % divisor) + divisor) % divisor;
const pairCount = FRUITS.length * VENDORS.length;

export function normalizeMarketSeed(value: unknown): number {
  const number = typeof value === 'string' && /^\d{1,4}$/.test(value) ? Number(value) : value;
  return typeof number === 'number' && Number.isInteger(number) && number >= 1 && number <= 9999 ? number : 7;
}

// 5 has inverse 29 modulo 36. Each pair receives two visits per 36 ticks;
// counting visits directly makes tick 10000 as cheap as tick 0.
function visitCount(seed: number, slot: number, tick: number): number {
  return [0, 17].reduce((total, offset) => {
    const first = modulo((slot - seed - offset) * 29, pairCount) || pairCount;
    return total + (tick < first ? 0 : Math.floor((tick - first) / pairCount) + 1);
  }, 0);
}
function initialLevel(seed: number, fruitIndex: number, vendorIndex: number): number {
  return 1 + modulo(seed * (fruitIndex * 17 + 31) + fruitIndex * 113 + fruitIndex * fruitIndex * 7 + vendorIndex * 2, 5);
}
function stockLevel(seed: number, fruitIndex: number, vendorIndex: number, tick: number): number {
  const initial = initialLevel(seed, fruitIndex, vendorIndex);
  const visits = visitCount(seed, vendorIndex * FRUITS.length + fruitIndex, tick);
  return visits ? 1 + modulo(initial - 1 - visits, 4) : initial;
}
function offerForStock(fruit: typeof FRUITS[number], stock: number): MarketOffer {
  const level = Math.max(1, Math.min(5, Math.floor((stock - fruit.quantity) / 2)));
  const price = basePrices[fruit.id] + 200 - (level - 1) * 50;
  return { stock, price, floor: Math.max(100, price - 150) };
}

/** Same seed and economic tick always produce identical NPC inventory and prices. */
export function createMarket(seed: number, tick = 0): Market {
  const normalized = normalizeMarketSeed(seed);
  const safeTick = validTick(tick) ? tick : 0;
  return {
    seed: normalized, tick: safeTick, budget: MARKET_BUDGET,
    items: FRUITS.map((fruit, fruitIndex) => ({
      fruitId: fruit.id, quantity: fruit.quantity,
      offers: Object.fromEntries(VENDORS.map((vendor, vendorIndex) => [vendor.id,
        offerForStock(fruit, fruit.quantity + stockLevel(normalized, fruitIndex, vendorIndex, safeTick) * 2),
      ])) as Record<VendorId, MarketOffer>,
    })),
  };
}

/** Player stock is removed once. Agreed quotes remain separate from live offers. */
export function getLiveMarket(state: MarketState): Market {
  const market = createMarket(state.seed, state.tick);
  for (const purchase of state.purchases) {
    const item = market.items.find(candidate => candidate.fruitId === purchase.fruitId)!;
    const fruit = getFruit(purchase.fruitId);
    item.offers[purchase.vendorId] = offerForStock(fruit, item.offers[purchase.vendorId].stock - purchase.quantity);
  }
  return market;
}

export function advanceMarket(state: MarketState): MarketState {
  return validTick(state.tick) && state.tick < MAX_MARKET_TICK ? { ...state, tick: state.tick + 1 } : state;
}

/** Two NPC purchases per tick. Restock happens first if only the reserve remains. */
export function marketEvents(state: MarketState): MarketEvent[] {
  if (!validTick(state.tick) || state.tick === 0) return [];
  const events: MarketEvent[] = [];
  for (const offset of [0, 17]) {
    const slot = modulo(state.seed + state.tick * 5 + offset, pairCount);
    const fruitIndex = slot % FRUITS.length, vendorIndex = Math.floor(slot / FRUITS.length);
    const fruit = FRUITS[fruitIndex], vendorId = VENDORS[vendorIndex].id;
    const previousLevel = stockLevel(state.seed, fruitIndex, vendorIndex, state.tick - 1);
    const purchased = state.purchases.find(p => p.vendorId === vendorId && p.fruitId === fruit.id)?.quantity ?? 0;
    let stock = fruit.quantity + previousLevel * 2 - purchased;
    const addEvent = (kind: MarketEvent['kind'], quantity: number, afterStock: number) => {
      events.push({ vendorId, fruitId: fruit.id, kind, quantity, beforeStock: stock, afterStock,
        beforePrice: offerForStock(fruit, stock).price, afterPrice: offerForStock(fruit, afterStock).price });
      stock = afterStock;
    };
    if (previousLevel === 1) addEvent('restock', 8, stock + 8);
    addEvent('purchase', 2, stock - 2);
  }
  return events;
}

export function initialMarketState(seed: number): MarketState {
  return { version: MARKET_VERSION, seed: normalizeMarketSeed(seed), tick: 0, quotes: {}, purchases: [], spent: 0, language: { correct: 0, attempts: 0 } };
}

export function quoteKey(vendor: VendorId, fruit: FruitId): QuoteKey { return `${vendor}:${fruit}`; }
export function getFruit(id: FruitId) { return FRUITS.find(fruit => fruit.id === id)!; }
export function getMarketQuote(state: MarketState, vendor: VendorId, fruit: FruitId) { return state.quotes[quoteKey(vendor, fruit)]; }

export function discoverQuote(state: MarketState, vendor: VendorId, fruit: FruitId, quotedTick = state.tick): MarketState {
  if (!validFruit(fruit) || !validVendor(vendor) || !validTick(quotedTick) || quotedTick > state.tick || state.purchases.some(p => p.fruitId === fruit)) return state;
  const key = quoteKey(vendor, fruit);
  if (state.quotes[key]) return state;
  const offer = createMarket(state.seed, quotedTick).items.find(item => item.fruitId === fruit)!.offers[vendor];
  const quote: MarketQuote = { vendorId: vendor, fruitId: fruit, quotedTick, initialPrice: offer.price, floor: offer.floor, price: offer.price, attempts: 0, bids: [] };
  return { ...state, quotes: { ...state.quotes, [key]: quote } };
}

export function negotiate(state: MarketState, vendor: VendorId, fruit: FruitId, offer: number): NegotiationResult {
  const quote = getMarketQuote(state, vendor, fruit);
  const reject = (message: string, outcome: NegotiationResult['outcome'] = 'rejected'): NegotiationResult => ({ state, outcome, price: quote?.price ?? 0, message });
  if (!quote || !validFruit(fruit) || !validVendor(vendor)) return reject('Pregunta primero el precio.');
  if (state.purchases.some(purchase => purchase.fruitId === fruit)) return reject('Esta fruta ya está en tu cesta.');
  if (quote.attempts >= MAX_NEGOTIATIONS) return reject('Ya usaste tus dos propuestas en este puesto.', 'exhausted');
  if (!validBid(offer)) return reject('Propón un precio positivo en pasos de medio yuan.');
  const floor = createMarket(state.seed, quote.quotedTick).items.find(item => item.fruitId === fruit)!.offers[vendor].floor;
  let outcome: NegotiationResult['outcome'] = 'rejected';
  let price = quote.price;
  let message = 'Ese precio no mejora la oferta que ya tienes.';
  if (offer < quote.price && offer >= floor) {
    outcome = 'accepted'; price = offer; message = '¡Trato hecho! Este es tu nuevo precio por 斤.';
  } else if (offer < floor && quote.attempts === 0) {
    price = Math.max(floor, Math.ceil((quote.price + floor) / 100) * 50);
    outcome = price < quote.price ? 'counter' : 'rejected';
    message = outcome === 'counter' ? 'No acepta tu propuesta, pero te ofrece este precio por 斤.' : 'No puede bajar más el precio.';
  } else if (offer < floor) {
    message = 'No acepta esta propuesta. Conservas el último precio ofrecido.';
  }
  const nextQuote = { ...quote, price, attempts: quote.attempts + 1, bids: [...quote.bids, offer] };
  return { state: { ...state, quotes: { ...state.quotes, [quoteKey(vendor, fruit)]: nextQuote } }, outcome, price, message };
}

export function purchaseFruit(state: MarketState, vendor: VendorId, fruit: FruitId): PurchaseResult {
  const fail = (error: string): PurchaseResult => ({ state, ok: false, error });
  if (!validFruit(fruit) || !validVendor(vendor)) return fail('Selecciona una fruta y un puesto válidos.');
  if (state.purchases.some(purchase => purchase.fruitId === fruit)) return fail('Esta fruta ya está en tu cesta.');
  const quote = getMarketQuote(state, vendor, fruit);
  if (!quote) return fail('Pregunta y comprende el precio antes de comprar.');
  if (!validTick(quote.quotedTick) || quote.quotedTick > state.tick) return fail('La cotización no es válida.');
  const item = createMarket(state.seed, quote.quotedTick).items.find(candidate => candidate.fruitId === fruit)!;
  if (!Number.isSafeInteger(quote.price) || quote.price < item.offers[vendor].floor || quote.price > item.offers[vendor].price || quote.initialPrice !== item.offers[vendor].price || quote.floor !== item.offers[vendor].floor) return fail('El precio no es válido. Vuelve a abrir la partida.');
  const total = quote.price * item.quantity;
  const spent = state.purchases.reduce((sum, purchase) => sum + purchase.total, 0);
  if (!Number.isSafeInteger(total) || total <= 0 || !nonnegativeInteger(spent) || spent !== state.spent || spent + total > MARKET_BUDGET) return fail('No tienes suficiente presupuesto para esta compra.');
  const purchase: Purchase = { vendorId: vendor, fruitId: fruit, quantity: item.quantity, unitPrice: quote.price, total };
  return { ok: true, state: { ...state, purchases: [...state.purchases, purchase], spent: spent + total } };
}

export function recordLanguageAttempt(state: MarketState, correct: boolean): MarketState {
  return { ...state, language: { correct: state.language.correct + (correct ? 1 : 0), attempts: state.language.attempts + 1 } };
}

export function summarizeMarket(state: MarketState) {
  const initial = createMarket(state.seed);
  const baseline = initial.items.reduce((sum, item) => sum + Math.min(...Object.values(item.offers).map(offer => offer.price)) * item.quantity, 0);
  const maximum = FRUITS.reduce((sum, fruit) => sum + (basePrices[fruit.id] + 200) * fruit.quantity, 0);
  // A theoretical abundance benchmark, not an attainable historical optimum.
  const optimal = FRUITS.reduce((sum, fruit) => sum + Math.max(100, basePrices[fruit.id] - 150) * fruit.quantity, 0);
  let negotiationSavings = 0, comparisonSavings = 0;
  for (const purchase of state.purchases) {
    const quote = getMarketQuote(state, purchase.vendorId, purchase.fruitId)!;
    negotiationSavings += (quote.initialPrice - purchase.unitPrice) * purchase.quantity;
    const atQuote = createMarket(state.seed, quote.quotedTick).items.find(item => item.fruitId === purchase.fruitId)!;
    comparisonSavings += (Math.max(...Object.values(atQuote.offers).map(offer => offer.price)) - quote.initialPrice) * purchase.quantity;
  }
  const completedCount = new Set(state.purchases.map(purchase => purchase.fruitId)).size;
  return {
    complete: completedCount === FRUITS.length,
    spent: state.spent, remaining: MARKET_BUDGET - state.spent,
    optimal, baseline, maximum, savings: baseline - state.spent,
    negotiationSavings, comparisonSavings, completedCount, totalCount: FRUITS.length,
    accuracy: state.language.attempts ? Math.round(state.language.correct / state.language.attempts * 100) : 0,
  };
}

export function formatMoney(fen: number): string {
  return `¥ ${new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(fen / 100)}`;
}

const digits: ChineseText[] = [
  { hanzi: '零', pinyin: 'líng' }, { hanzi: '一', pinyin: 'yī' }, { hanzi: '二', pinyin: 'èr' },
  { hanzi: '三', pinyin: 'sān' }, { hanzi: '四', pinyin: 'sì' }, { hanzi: '五', pinyin: 'wǔ' },
  { hanzi: '六', pinyin: 'liù' }, { hanzi: '七', pinyin: 'qī' }, { hanzi: '八', pinyin: 'bā' }, { hanzi: '九', pinyin: 'jiǔ' },
];

function chineseNumber(value: number): ChineseText {
  if (value < 10) return digits[value];
  const suffixPinyin = value % 10 ? `${value % 10 === 2 ? "'" : ''}${digits[value % 10].pinyin}` : '';
  if (value < 20) return { hanzi: `十${value % 10 ? digits[value % 10].hanzi : ''}`, pinyin: `shí${suffixPinyin}` };
  if (value < 100) return { hanzi: `${digits[Math.floor(value / 10)].hanzi}十${value % 10 ? digits[value % 10].hanzi : ''}`, pinyin: `${digits[Math.floor(value / 10)].pinyin}shí${suffixPinyin}` };
  const hundreds = Math.floor(value / 100), rest = value % 100;
  const prefix = hundreds === 1 ? { hanzi: '一百', pinyin: 'yì bǎi' } : { hanzi: `${digits[hundreds].hanzi}百`, pinyin: `${digits[hundreds].pinyin} bǎi` };
  if (!rest) return prefix;
  const tail = rest >= 10 && rest < 20 ? { hanzi: `一${chineseNumber(rest).hanzi}`, pinyin: `yī${chineseNumber(rest).pinyin}` } : chineseNumber(rest);
  return { hanzi: `${prefix.hanzi}${rest < 10 ? '零' : ''}${tail.hanzi}`, pinyin: `${prefix.pinyin} ${rest < 10 ? 'líng ' : ''}${tail.pinyin}` };
}

/** Explicit 毛/分 keep the monetary value unambiguous in learning activities. */
export function chineseMoney(fen: number): ChineseText {
  if (!nonnegativeInteger(fen) || fen > 99_999) throw new RangeError('Money must be integer fen between 0 and 99999.');
  const yuan = Math.floor(fen / 100), mao = Math.floor(fen % 100 / 10), remainder = fen % 10;
  const yuanText = yuan === 2 ? { hanzi: '两', pinyin: 'liǎng' } : yuan === 1 ? { hanzi: '一', pinyin: 'yí' } : chineseNumber(yuan);
  if (fen === 0) return { hanzi: '零块', pinyin: 'líng kuài' };
  let hanzi = yuan ? `${yuanText.hanzi}块` : '';
  let pinyin = yuan ? `${yuanText.pinyin} kuài` : '';
  if (mao) {
    const maoText = !yuan && mao === 2 ? { hanzi: '两', pinyin: 'liǎng' } : mao === 1 ? { hanzi: '一', pinyin: 'yì' } : digits[mao];
    hanzi += `${maoText.hanzi}毛`; pinyin += `${pinyin ? ' ' : ''}${maoText.pinyin} máo`;
  } else if (yuan && remainder) { hanzi += '零'; pinyin += ' líng'; }
  if (remainder) { hanzi += `${digits[remainder].hanzi}分`; pinyin += `${pinyin ? ' ' : ''}${remainder === 1 ? 'yì' : digits[remainder].pinyin} fēn`; }
  return { hanzi, pinyin };
}

export function quantityChinese(jin: number): ChineseText {
  if (jin === 0.5) return { hanzi: '半斤', pinyin: 'bàn jīn' };
  if (!Number.isInteger(jin) || jin < 1 || jin > 99) throw new RangeError('Quantity must be half a jin or an integer from 1 to 99.');
  if (jin === 1) return { hanzi: '一斤', pinyin: 'yì jīn' };
  if (jin === 2) return { hanzi: '两斤', pinyin: 'liǎng jīn' };
  const number = chineseNumber(jin);
  return { hanzi: `${number.hanzi}斤`, pinyin: `${number.pinyin} jīn` };
}

/** A repeatable, non-sorted set, so the correct position is not always the same. */
export function priceChoices(price: number, seed: number): number[] {
  if (!nonnegativeInteger(price)) return [];
  const values = [...new Set([price, Math.max(50, price - 100), price + 100, price + 50])];
  while (values.length < 4) values.push(Math.max(...values) + 50);
  const shift = normalizeMarketSeed(seed) % 4;
  return [...values.slice(shift), ...values.slice(0, shift)];
}

/** These choices depend only on the visible quote; they never leak the floor. */
export function negotiationChoices(state: MarketState, vendor: VendorId, fruit: FruitId): number[] {
  const price = getMarketQuote(state, vendor, fruit)?.price;
  if (price === undefined || price <= 50) return [];
  return [50, 100, 150, 200, 250, 300].map(discount => price - discount).filter(value => value >= 50).sort((a, b) => a - b);
}

/** Validate persisted data by replaying quotes and purchases. Not an online anti-cheat system. */
export function parseMarketState(value: unknown): MarketState | null {
  try {
    const raw = typeof value === 'string' ? JSON.parse(value) : value;
    if (!raw || typeof raw !== 'object' || raw.version !== MARKET_VERSION || !Number.isInteger(raw.seed) || raw.seed < 1 || raw.seed > 9999 || !validTick(raw.tick) || !raw.quotes || typeof raw.quotes !== 'object' || Array.isArray(raw.quotes) || !Array.isArray(raw.purchases) || raw.purchases.length > FRUITS.length) return null;
    const quoteEntries = Object.entries(raw.quotes);
    if (quoteEntries.length > FRUITS.length * VENDORS.length) return null;
    let state = { ...initialMarketState(raw.seed), tick: raw.tick };
    for (const [key, unknownQuote] of quoteEntries) {
      if (!unknownQuote || typeof unknownQuote !== 'object') return null;
      const quote = unknownQuote as MarketQuote;
      if (!validVendor(quote.vendorId) || !validFruit(quote.fruitId) || key !== quoteKey(quote.vendorId, quote.fruitId) || !validTick(quote.quotedTick) || quote.quotedTick > state.tick || !Array.isArray(quote.bids) || quote.bids.length > MAX_NEGOTIATIONS || !quote.bids.every(validBid)) return null;
      state = discoverQuote(state, quote.vendorId, quote.fruitId, quote.quotedTick);
      for (const bid of quote.bids) state = negotiate(state, quote.vendorId, quote.fruitId, bid).state;
      const expected = getMarketQuote(state, quote.vendorId, quote.fruitId)!;
      if (quote.quotedTick !== expected.quotedTick || quote.floor !== expected.floor || quote.initialPrice !== expected.initialPrice || quote.price !== expected.price || quote.attempts !== expected.attempts) return null;
    }
    for (const purchase of raw.purchases) {
      if (!purchase || typeof purchase !== 'object' || !validFruit(purchase.fruitId) || !validVendor(purchase.vendorId)) return null;
      const result = purchaseFruit(state, purchase.vendorId, purchase.fruitId);
      if (!result.ok) return null;
      const expected = result.state.purchases.at(-1)!;
      if (purchase.quantity !== expected.quantity || purchase.unitPrice !== expected.unitPrice || purchase.total !== expected.total) return null;
      state = result.state;
    }
    if (raw.spent !== state.spent || !raw.language || !nonnegativeInteger(raw.language.correct) || !nonnegativeInteger(raw.language.attempts) || raw.language.correct > raw.language.attempts || raw.language.attempts > 100_000) return null;
    return { ...state, language: { correct: raw.language.correct, attempts: raw.language.attempts } };
  } catch { return null; }
}
