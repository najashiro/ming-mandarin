import { describe, expect, it } from 'vitest';
import { FRUITS, MARKET_BUDGET, MARKET_VERSION, MAX_MARKET_TICK, VENDORS, type FruitId, type VendorId } from '@/data/fruit-market';
import { getArcadeGame, getArcadeGamePath } from '@/data/arcade-games';
import lesson7 from '@/data/lesson7-public.json';
import {
  advanceMarket, chineseMoney, createMarket, discoverQuote, formatMoney, getLiveMarket, getMarketQuote, marketEvents,
  initialMarketState, negotiate, negotiationChoices, normalizeMarketSeed, parseMarketState,
  priceChoices, purchaseFruit, quantityChinese, recordLanguageAttempt, summarizeMarket,
} from '@/lib/fruit-market';

describe('El mercado de frutas de Ming', () => {
  it('une las siete frutas de la hoja con naranja y uva del corpus, conservando sus lecturas', () => {
    expect(FRUITS.map(fruit => fruit.id)).toEqual(['apple', 'strawberry', 'blueberry', 'banana', 'watermelon', 'cherry', 'mango', 'orange', 'grape']);
    expect(FRUITS.map(fruit => fruit.quantity)).toEqual([5, 2, 1, 1, 0.5, 0.5, 2, 1, 1]);
    expect(FRUITS.reduce((sum, fruit) => sum + fruit.quantity, 0)).toBe(14);
    expect(new Set(FRUITS.map(fruit => fruit.id)).size).toBe(9);
    expect(new Set(FRUITS.map(fruit => fruit.hanzi)).size).toBe(9);
    expect(FRUITS.every(fruit => fruit.name && fruit.en && fruit.pinyin)).toBe(true);
    expect(FRUITS.map(fruit => fruit.en)).toEqual(['Apples', 'Strawberries', 'Blueberries', 'Bananas', 'Watermelon', 'Cherries', 'Mangoes', 'Oranges', 'Grapes']);
    for (const fruit of FRUITS.filter(fruit => fruit.source === 'lesson7')) {
      expect(lesson7.vocabulary.find(word => word.hanzi === fruit.hanzi)?.pinyin).toBe(fruit.pinyin);
    }
    expect(FRUITS.filter(fruit => fruit.source === 'worksheet').map(fruit => fruit.hanzi)).toEqual(['蓝莓', '西瓜', '芒果']);
    expect(FRUITS.filter(fruit => fruit.source === 'lesson7')).toHaveLength(6);
  });

  it('el mercado de nueve frutas está disponible en L7 y su repaso, no en ámbitos anteriores', () => {
    for (const scope of ['l7', 'l1-l2-l3-l4-l5-l6-l7'] as const) {
      const game = getArcadeGame(scope, 'mercado-frutas');
      expect(game).toBeDefined();
      expect(getArcadeGamePath(scope, game!)).toBe(`/study/${scope}/games/fruit-market`);
      expect(createMarket(207).items).toHaveLength(9);
    }
    for (const scope of ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l1-l2-l3-l4-l5-l6'] as const) {
      expect(getArcadeGame(scope, 'mercado-frutas')).toBeUndefined();
    }
  });

  it('todos los 9999 retos permiten comprar la lista y ofrecen alternativas reales entre puestos', () => {
    const checked = new Set<number>();
    for (let seed = 1; seed <= 9999; seed++) {
      const market = createMarket(seed);
      const maximum = market.items.reduce((sum, item) => sum + Math.max(...Object.values(item.offers).map(offer => offer.price)) * item.quantity, 0);
      if (market.items.length !== 9 || maximum > MARKET_BUDGET) throw new Error(`Unaffordable basket: ${seed}`);
      if (!market.items.some(item => item.offers.lin.price < item.offers.mei.price) || !market.items.some(item => item.offers.mei.price < item.offers.lin.price)) throw new Error(`No price comparison: ${seed}`);
      for (const item of market.items) for (const offer of Object.values(item.offers)) {
        if (offer.price % 50 !== 0 || offer.floor % 50 !== 0 || offer.floor <= 0 || offer.floor >= offer.price) throw new Error(`Invalid negotiation range: ${seed}/${item.fruitId}`);
      }
      checked.add(seed);
    }
    expect(checked.size).toBe(9999);
  });

  it('repite exactamente las condiciones al reintentar el reto y normaliza códigos inválidos', () => {
    expect(createMarket(81)).toEqual(createMarket(81));
    expect(createMarket(81)).not.toEqual(createMarket(82));
    expect(initialMarketState(81)).toEqual(initialMarketState(81));
    expect(normalizeMarketSeed('0001')).toBe(1);
    for (const value of [-1, 0, 10000, 2.5, Infinity, NaN, '4oops', {}, null]) expect(normalizeMarketSeed(value)).toBe(7);
  });

  it('mantiene el presupuesto y la relación existencias-precio en los 9999 códigos y ciclos límite', () => {
    let highestBasket = 0;
    for (let seed = 1; seed <= 9999; seed++) for (const tick of [0, 1, 36, 71, MAX_MARKET_TICK]) {
      const market = createMarket(seed, tick);
      let total = 0;
      for (const item of market.items) {
        const offers = Object.values(item.offers).sort((a, b) => a.stock - b.stock);
        total += Math.max(...offers.map(offer => offer.price)) * item.quantity;
        if (offers.some((offer, index) => offer.stock < item.quantity || offer.price > 1400 || offer.price < 100 || offer.price % 50 !== 0 || (index > 0 && offer.price > offers[index - 1].price))) throw new Error(`Invalid abundance relation: ${seed}/${tick}/${item.fruitId}`);
      }
      if (total > MARKET_BUDGET) throw new Error(`Unaffordable basket: ${seed}/${tick}`);
      highestBasket = Math.max(highestBasket, total);
    }
    expect(highestBasket).toBe(9975);
  });

  it('no revela precios hasta preguntar y volver a preguntar no reinicia el regateo', () => {
    const initial = initialMarketState(7);
    expect(initial.quotes).toEqual({});
    expect(purchaseFruit(initial, 'lin', 'apple').ok).toBe(false);
    expect(negotiate(initial, 'lin', 'apple', 50).state).toBe(initial);
    let state = discoverQuote(initial, 'lin', 'apple');
    expect(initial.quotes).toEqual({});
    state = negotiate(state, 'lin', 'apple', 50).state;
    expect(discoverQuote(state, 'lin', 'apple')).toBe(state);
    expect(getMarketQuote(state, 'lin', 'apple')?.attempts).toBe(1);
  });

  it('limita a dos propuestas por fruta y vendedora, acepta el mínimo y nunca sube precios', () => {
    for (const vendor of VENDORS) for (const fruit of FRUITS) {
      const market = createMarket(19), offer = market.items.find(item => item.fruitId === fruit.id)!.offers[vendor.id];
      let state = discoverQuote(initialMarketState(19), vendor.id, fruit.id);
      const first = negotiate(state, vendor.id, fruit.id, offer.floor - 50);
      expect(first.outcome).toBe('counter');
      expect(first.price).toBeLessThan(offer.price);
      expect(first.price).toBeGreaterThanOrEqual(offer.floor);
      state = first.state;
      const second = negotiate(state, vendor.id, fruit.id, offer.floor);
      expect(second.outcome).toBe('accepted');
      expect(second.price).toBe(offer.floor);
      const third = negotiate(second.state, vendor.id, fruit.id, 50);
      expect(third.outcome).toBe('exhausted');
      expect(third.state).toBe(second.state);
      expect(getMarketQuote(third.state, vendor.id, fruit.id)?.attempts).toBe(2);
      expect(discoverQuote(third.state, vendor.id, fruit.id)).toBe(third.state);
    }
  });

  it('una propuesta por encima del precio no lo aumenta y precios inválidos no modifican el estado', () => {
    const state = discoverQuote(initialMarketState(8), 'mei', 'strawberry');
    const price = getMarketQuote(state, 'mei', 'strawberry')!.price;
    expect(negotiate(state, 'mei', 'strawberry', price + 50).price).toBe(price);
    for (const invalid of [NaN, Infinity, -50, 0, 12.5, 51, 10050]) {
      const result = negotiate(state, 'mei', 'strawberry', invalid);
      expect(result.outcome).toBe('rejected');
      expect(result.state).toBe(state);
    }
  });

  it('los mínimos iniciales de cuatro puestos son alcanzables y el referente teórico no promete una compra histórica', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const market = createMarket(seed);
      let state = initialMarketState(seed);
      for (const item of market.items) {
        const vendor = VENDORS.reduce((best, vendor) => item.offers[vendor.id].floor < item.offers[best].floor ? vendor.id : best, VENDORS[0].id);
        state = discoverQuote(state, vendor, item.fruitId);
        expect(negotiationChoices(state, vendor, item.fruitId)).toContain(item.offers[vendor].floor);
        state = negotiate(state, vendor, item.fruitId, item.offers[vendor].floor).state;
        const purchase = purchaseFruit(state, vendor, item.fruitId);
        expect(purchase.ok).toBe(true);
        state = purchase.state;
      }
      const summary = summarizeMarket(state);
      expect(summary.complete).toBe(true);
      expect(summary.spent).toBe(market.items.reduce((sum, item) => sum + Math.min(...Object.values(item.offers).map(offer => offer.floor)) * item.quantity, 0));
      expect(summary.spent).toBeGreaterThanOrEqual(summary.optimal);
      expect(summary.remaining).toBe(MARKET_BUDGET - summary.spent);
      expect(summary.comparisonSavings + summary.negotiationSavings).toBe(market.items.reduce((sum, item) => sum + Math.max(...Object.values(item.offers).map(offer => offer.price)) * item.quantity, 0) - summary.spent);
    }
  });

  it('compra exactamente la cantidad de la lista, evita duplicados y conserva dinero entero', () => {
    let state = initialMarketState(47);
    for (const fruit of FRUITS) {
      state = discoverQuote(state, 'lin', fruit.id);
      const quote = getMarketQuote(state, 'lin', fruit.id)!;
      const result = purchaseFruit(state, 'lin', fruit.id);
      expect(result.ok).toBe(true);
      const purchase = result.state.purchases.at(-1)!;
      expect(purchase.quantity).toBe(fruit.quantity);
      expect(purchase.total).toBe(quote.price * fruit.quantity);
      expect(Number.isInteger(purchase.total)).toBe(true);
      expect(purchaseFruit(result.state, 'lin', fruit.id).state).toBe(result.state);
      expect(purchaseFruit(result.state, 'mei', fruit.id).ok).toBe(false);
      expect(negotiate(result.state, 'lin', fruit.id, 50).state).toBe(result.state);
      state = result.state;
    }
    expect(summarizeMarket(state).complete).toBe(true);
    expect(state.purchases).toHaveLength(9);
    expect(state.spent).toBe(state.purchases.reduce((sum, purchase) => sum + purchase.total, 0));
    expect(purchaseFruit(state, 'fake' as VendorId, 'apple').ok).toBe(false);
    expect(purchaseFruit(state, 'lin', 'fake' as FruitId).ok).toBe(false);
  });

  it('la precisión lingüística se registra aparte del gasto', () => {
    let state = initialMarketState(7);
    state = recordLanguageAttempt(state, true);
    state = recordLanguageAttempt(state, false);
    expect(summarizeMarket(state).accuracy).toBe(50);
    expect(state.spent).toBe(0);
    expect(summarizeMarket(state).complete).toBe(false);
  });

  it('restaura una partida revalidando cada propuesta y recibo, sin confiar en un total guardado', () => {
    let state = discoverQuote(initialMarketState(9), 'lin', 'apple');
    state = negotiate(state, 'lin', 'apple', 50).state;
    state = purchaseFruit(state, 'lin', 'apple').state;
    state = recordLanguageAttempt(state, true);
    expect(parseMarketState(JSON.stringify(state))).toEqual(state);
    expect(parseMarketState(state)).toEqual(state);
    expect(parseMarketState({ ...state, spent: state.spent - 1 })).toBeNull();
    expect(parseMarketState({ ...state, purchases: [...state.purchases, ...state.purchases] })).toBeNull();
    expect(parseMarketState({ ...state, language: { correct: 4, attempts: 2 } })).toBeNull();
    expect(parseMarketState({ ...state, quotes: { 'lin:apple': { ...state.quotes['lin:apple'], attempts: 0 } } })).toBeNull();
    expect(parseMarketState({ ...state, purchases: [{ ...state.purchases[0], total: 0 }] })).toBeNull();
    for (const invalid of ['{broken', null, 8, {}, { ...state, version: 1 }, { ...state, version: 2 }, { ...state, quotes: [] }]) expect(parseMarketState(invalid)).toBeNull();
  });

  it('rechaza el formato antiguo de siete frutas y solo completa la misión al comprar las nueve', () => {
    let state = initialMarketState(207);
    expect(MARKET_VERSION).toBe(3);
    expect(state.version).toBe(3);
    expect(parseMarketState({ ...state, version: 1 })).toBeNull();
    for (const fruit of FRUITS.slice(0, 7)) {
      state = discoverQuote(state, 'lin', fruit.id);
      state = purchaseFruit(state, 'lin', fruit.id).state;
    }
    expect(summarizeMarket(state)).toMatchObject({ complete: false, completedCount: 7, totalCount: 9 });
    expect(parseMarketState(state)).toEqual(state);
    expect(parseMarketState({ ...state, version: 1 })).toBeNull();
    for (const fruit of FRUITS.slice(7)) {
      state = discoverQuote(state, 'mei', fruit.id);
      state = purchaseFruit(state, 'mei', fruit.id).state;
    }
    expect(summarizeMarket(state)).toMatchObject({ complete: true, completedCount: 9, totalCount: 9 });
    expect(parseMarketState(state)).toEqual(state);
  });

  it('no acepta precios manipulados ni estados con saldo incoherente', () => {
    const state = discoverQuote(initialMarketState(7), 'lin', 'apple');
    for (const price of [-50, 0, NaN, Infinity, 9999]) {
      const invalid = { ...state, quotes: { 'lin:apple': { ...state.quotes['lin:apple']!, price } } };
      expect(purchaseFruit(invalid, 'lin', 'apple').ok).toBe(false);
      expect(parseMarketState(invalid)).toBeNull();
    }
    expect(purchaseFruit({ ...state, spent: -100 }, 'lin', 'apple').ok).toBe(false);
    expect(purchaseFruit({ ...state, spent: 9990 }, 'lin', 'apple').ok).toBe(false);
  });


  it('cuatro puestos relacionan mayor abundancia con precios iguales o menores, también después de comprar', () => {
    expect(VENDORS.map(vendor => vendor.id)).toEqual(['lin', 'mei', 'chen', 'lan']);
    expect(VENDORS.map(vendor => vendor.hanzi)).toEqual(['林', '梅', '陈', '兰']);
    for (const seed of [1, 7, 19, 207, 9999]) for (const tick of [0, 1, 17, 36, 71, 200, MAX_MARKET_TICK]) {
      let state = { ...initialMarketState(seed), tick };
      state = discoverQuote(state, 'chen', 'blueberry');
      const before = getLiveMarket(state);
      state = purchaseFruit(state, 'chen', 'blueberry').state;
      const after = getLiveMarket(state);
      expect(before.items[2].offers.chen.stock - after.items[2].offers.chen.stock).toBe(1);
      for (const market of [before, after]) for (const item of market.items) {
        const offers = Object.values(item.offers).sort((a, b) => a.stock - b.stock);
        for (let index = 1; index < offers.length; index++) expect(offers[index].price).toBeLessThanOrEqual(offers[index - 1].price);
        for (const offer of offers) {
          expect(offer.stock).toBeGreaterThan(0);
          expect(offer.price).toBeGreaterThanOrEqual(100);
          expect(offer.price).toBeLessThanOrEqual(1400);
          expect(offer.price % 50).toBe(0);
        }
      }
      expect(parseMarketState(state)).toEqual(state);
    }
  });

  it('dos clientes por ciclo reducen existencias y las reposiciones evitan agotar la misión', () => {
    let state = initialMarketState(207);
    expect(marketEvents(state)).toEqual([]);
    let restocks = 0, priceChanges = 0;
    for (let tick = 1; tick <= 144; tick++) {
      const before = getLiveMarket(state);
      const next = advanceMarket(state);
      expect(next.tick).toBe(tick);
      expect(state.tick).toBe(tick - 1);
      state = next;
      const events = marketEvents(state), after = getLiveMarket(state);
      expect(events.filter(event => event.kind === 'purchase')).toHaveLength(2);
      for (const event of events) {
        const delta = event.afterStock - event.beforeStock;
        expect(delta).toBe(event.kind === 'purchase' ? -event.quantity : event.quantity);
        if (event.kind === 'restock') { restocks++; expect(event.afterPrice).toBeLessThanOrEqual(event.beforePrice); }
        else expect(event.afterPrice).toBeGreaterThanOrEqual(event.beforePrice);
        if (event.afterPrice !== event.beforePrice) priceChanges++;
      }
      for (const fruit of FRUITS) for (const vendor of VENDORS) {
        const relevant = events.filter(event => event.fruitId === fruit.id && event.vendorId === vendor.id);
        const oldOffer = before.items.find(item => item.fruitId === fruit.id)!.offers[vendor.id];
        const newOffer = after.items.find(item => item.fruitId === fruit.id)!.offers[vendor.id];
        expect(newOffer.stock).toBeGreaterThanOrEqual(fruit.quantity);
        if (relevant.length) {
          expect(relevant[0].beforeStock).toBe(oldOffer.stock);
          expect(relevant.at(-1)!.afterStock).toBe(newOffer.stock);
          expect(relevant.at(-1)!.afterPrice).toBe(newOffer.price);
        } else expect(newOffer).toEqual(oldOffer);
      }
      expect(after.items.reduce((sum, item) => sum + Math.max(...Object.values(item.offers).map(offer => offer.price)) * item.quantity, 0)).toBeLessThanOrEqual(MARKET_BUDGET);
    }
    expect(restocks).toBeGreaterThan(0);
    expect(priceChanges).toBeGreaterThan(0);
    const end = { ...state, tick: MAX_MARKET_TICK };
    expect(advanceMarket(end)).toBe(end);
  });

  it('congela la cotización escuchada y sus mínimos aunque otros clientes cambien el mercado', () => {
    let state = initialMarketState(207);
    for (let index = 0; index < 3; index++) state = advanceMarket(state);
    const heardTick = state.tick;
    const heard = createMarket(state.seed, heardTick).items[2].offers.lan;
    for (let index = 0; index < 75; index++) state = advanceMarket(state);
    state = discoverQuote(state, 'lan', 'blueberry', heardTick);
    expect(state.quotes['lan:blueberry']).toMatchObject({ quotedTick: heardTick, initialPrice: heard.price, floor: heard.floor });
    state = negotiate(state, 'lan', 'blueberry', heard.floor).state;
    const agreed = state.quotes['lan:blueberry'];
    for (let index = 0; index < 100; index++) state = advanceMarket(state);
    expect(discoverQuote(state, 'lan', 'blueberry')).toBe(state);
    expect(state.quotes['lan:blueberry']).toEqual(agreed);
    const purchase = purchaseFruit(state, 'lan', 'blueberry');
    expect(purchase.ok).toBe(true);
    expect(purchase.state.purchases[0].unitPrice).toBe(heard.floor);
    expect(parseMarketState(purchase.state)).toEqual(purchase.state);
    for (const quotedTick of [-1, state.tick + 1, NaN, Infinity, 1.5]) expect(discoverQuote(state, 'chen', 'apple', quotedTick)).toBe(state);
  });

  it('revalida ticks, mínimos y cotizaciones persistidas sin confiar en el precio almacenado', () => {
    let state = { ...initialMarketState(207), tick: 63 };
    state = discoverQuote(state, 'chen', 'grape', 2);
    state = negotiate(state, 'chen', 'grape', 50).state;
    state = purchaseFruit(state, 'chen', 'grape').state;
    expect(parseMarketState(state)).toEqual(state);
    for (const tick of [-1, MAX_MARKET_TICK + 1, 0.5, NaN, Infinity, undefined]) expect(parseMarketState({ ...state, tick })).toBeNull();
    const quote = state.quotes['chen:grape']!;
    for (const change of [{ floor: quote.floor - 50 }, { quotedTick: -1 }, { quotedTick: 64 }, { initialPrice: quote.initialPrice + 50 }]) {
      expect(parseMarketState({ ...state, quotes: { 'chen:grape': { ...quote, ...change } } })).toBeNull();
    }
    expect(parseMarketState({ ...state, version: 2 })).toBeNull();
    expect(createMarket(207, MAX_MARKET_TICK)).toEqual(createMarket(207, MAX_MARKET_TICK));
  });

  it('presenta cantidades, medio jin y precios sin ambigüedad', () => {
    expect(quantityChinese(0.5)).toEqual({ hanzi: '半斤', pinyin: 'bàn jīn' });
    expect(quantityChinese(1)).toEqual({ hanzi: '一斤', pinyin: 'yì jīn' });
    expect(quantityChinese(2)).toEqual({ hanzi: '两斤', pinyin: 'liǎng jīn' });
    expect(quantityChinese(5)).toEqual({ hanzi: '五斤', pinyin: 'wǔ jīn' });
    expect(chineseMoney(550)).toEqual({ hanzi: '五块五毛', pinyin: 'wǔ kuài wǔ máo' });
    expect(chineseMoney(225)).toEqual({ hanzi: '两块二毛五分', pinyin: 'liǎng kuài èr máo wǔ fēn' });
    expect(chineseMoney(100)).toEqual({ hanzi: '一块', pinyin: 'yí kuài' });
    expect(chineseMoney(110)).toEqual({ hanzi: '一块一毛', pinyin: 'yí kuài yì máo' });
    expect(chineseMoney(1200)).toEqual({ hanzi: '十二块', pinyin: "shí'èr kuài" });
    expect(chineseMoney(2200)).toEqual({ hanzi: '二十二块', pinyin: "èrshí'èr kuài" });
    expect(chineseMoney(50)).toEqual({ hanzi: '五毛', pinyin: 'wǔ máo' });
    expect(chineseMoney(10000)).toEqual({ hanzi: '一百块', pinyin: 'yì bǎi kuài' });
    expect(chineseMoney(10100).hanzi).toBe('一百零一块');
    expect(formatMoney(225)).toBe('¥ 2,25');
    for (const invalid of [-1, NaN, Infinity, 1.2, 100000]) expect(() => chineseMoney(invalid)).toThrow();
    for (const invalid of [-1, 0, 0.25, NaN, Infinity, 100]) expect(() => quantityChinese(invalid)).toThrow();
    for (const price of [50, 100, 550, 1250]) for (let seed = 1; seed < 5; seed++) {
      const choices = priceChoices(price, seed);
      expect(choices).toContain(price);
      expect(new Set(choices).size).toBe(4);
      expect(choices.every(value => Number.isInteger(value) && value > 0)).toBe(true);
      expect(priceChoices(price, seed)).toEqual(choices);
    }
  });
});
