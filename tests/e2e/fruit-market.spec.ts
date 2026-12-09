import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { FRUITS, VENDORS, type MarketFruit, type MarketState, type VendorId } from '../../data/fruit-market';
import { VENDOR_PROFILES } from '../../data/fruit-market-vendors';
import { advanceMarket, chineseMoney, createMarket, discoverQuote, initialMarketState, marketEvents, purchaseFruit, quantityChinese } from '../../lib/fruit-market';

if (process.env.FRUIT_MARKET_BASE_URL) test.use({ baseURL: process.env.FRUIT_MARKET_BASE_URL });
// Workflow checks exercise the supported reduced-motion mode. The dedicated
// scene test below uses ordinary motion and verifies the actual WebGL canvas.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const seed = 207;
const destination = `/study/l7/games/fruit-market?reto=${seed}`;
const market = createMarket(seed);
const storageKey = (code = seed) => `ming:fruit-market:v4:${code}`;
const money = (fen: number) => `¥ ${(fen / 100).toFixed(fen % 100 ? 2 : 0)}`;
const workspace = (page: Page) => page.locator('.fm-dialogue');
const progress = (page: Page) => page.getByRole('progressbar', { name: '购物清单', exact: true });
const balance = (page: Page) => page.getByTestId('market-balance');

async function startSolo(page: Page, audio = false) {
  await page.goto(destination);
  await expect(page.locator('main.fruit-market')).toHaveAttribute('data-help', 'zh');
  if (!audio) await page.getByRole('button', { name: '声音已开启', exact: true }).click();
  await page.getByRole('button', { name: /^开始采购/ }).click();
  await expect(workspace(page)).toHaveAttribute('data-stage', 'ask');
  await expect(page.locator('.fm-vendors [data-vendor]')).toHaveCount(4);
}

async function assemble(page: Page, tokens: string[], submit: 'ask' | 'confirm') {
  for (const token of tokens) await workspace(page).locator(`[data-word="${token}"]`).click();
  await expect(workspace(page).locator(`[data-submit="${submit}"]`)).toBeEnabled();
  await workspace(page).locator(`[data-submit="${submit}"]`).click();
}

async function askPrice(page: Page, fruit: MarketFruit, vendor: VendorId) {
  await page.locator(`.fm-vendors [data-vendor="${vendor}"]`).click();
  await page.locator(`.fm-inventory [data-fruit="${fruit.id}"]`).click();
  await assemble(page, [fruit.hanzi, '多少钱', '一斤'], 'ask');
  await expect(workspace(page)).toHaveAttribute('data-stage', 'quote');
  const frozenTick = Number(await workspace(page).getAttribute('data-quoted-tick'));
  const price = createMarket(seed, frozenTick).items.find(item => item.fruitId === fruit.id)!.offers[vendor].price;
  await workspace(page).locator(`[data-value="${price}"]`).click();
  await expect(workspace(page)).toHaveAttribute('data-stage', 'trade');
  return price;
}

async function orderAndPay(page: Page, fruit: MarketFruit, unitPrice: number, wrongPayment = false) {
  const total = unitPrice * fruit.quantity;
  // A new action replaces the price choices beneath the previous pointer.
  // Move away before targeting it so a hover lift cannot straddle that edge.
  await page.mouse.move(0, 0);
  await workspace(page).getByRole('button', { name: /^我要买/ }).click();
  await expect(workspace(page).locator('.fm-speech')).toHaveAttribute('data-speaker', 'student');
  await assemble(page, ['我要', quantityChinese(fruit.quantity).hanzi, fruit.hanzi], 'confirm');
  await expect(workspace(page)).toHaveAttribute('data-stage', 'pay');
  await expect(workspace(page).locator('.fm-speech')).toHaveAttribute('data-speaker', 'vendor');
  if (wrongPayment) {
    const before = await balance(page).innerText();
    await workspace(page).locator(`[data-pay]:not([data-pay="${total}"])`).first().click();
    await expect(workspace(page).locator('.fm-feedback')).toContainText('还没有扣钱');
    await expect(balance(page)).toHaveText(before);
    await expect(progress(page)).toHaveAttribute('aria-valuenow', '0');
    await expect(workspace(page)).toHaveAttribute('data-stage', 'pay');
  }
  await workspace(page).locator(`[data-pay="${total}"]`).click();
  await expect(workspace(page)).toHaveAttribute('data-stage', 'purchased');
  await expect(page.locator(`.fm-inventory [data-fruit="${fruit.id}"]`)).toHaveClass(/bought/);
  return total;
}

async function readSaved(page: Page, code = seed): Promise<{ version: number; seed: number; state: MarketState; phase: string }> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey(code));
}

function completedState() {
  let state = initialMarketState(seed);
  for (const fruit of FRUITS) {
    state = discoverQuote(state, 'lin', fruit.id);
    state = purchaseFruit(state, 'lin', fruit.id).state;
  }
  return state;
}

test('empieza en chino, ofrece las nueve frutas y conserva las ayudas ES/EN y el pinyin opcional', async ({ page }) => {
  await page.goto(destination);
  const root = page.locator('main.fruit-market');
  await expect(root).toHaveAttribute('data-help', 'zh');
  await expect(root).toHaveAttribute('lang', 'zh-CN');
  await expect(page.locator('.fm-intro h1')).toHaveText('明的水果市场');
  await expect(page.locator('[data-preview-fruit]')).toHaveCount(9);
  await expect(page.locator('.fm-players, .fm-scoreboard, .fm-player-banner')).toHaveCount(0);
  await expect(page.locator('.fm-preview [lang="es"], .fm-preview [lang="en"]')).toHaveCount(0);

  await page.locator('.fm-language-button').click();
  await page.locator('[data-language="es"]').click();
  await expect(root).toHaveAttribute('data-help', 'es');
  await expect(page.locator('.fm-intro h1 [lang="zh-CN"]')).toHaveText('明的水果市场');
  await expect(page.locator('.fm-intro h1 [lang="es"]')).toHaveText('El mercado de frutas de Ming');
  await page.getByLabel(/Mostrar pinyin/).check();
  await page.getByLabel(/Audio en chino/).uncheck();
  await page.getByLabel(/Música de fondo/).uncheck();
  await page.locator('#market-settings').getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.locator('.fm-start-button').click();
  await expect(workspace(page).locator('.fm-pinyin')).toBeVisible();
  await expect(page.locator('[data-fruit="apple"]')).toContainText('苹果');
  await expect(page.locator('[data-fruit="apple"]')).toContainText('píngguǒ');
  await expect(page.locator('[data-fruit="apple"]')).toContainText('Manzanas');
  await page.reload();
  await expect(root).toHaveAttribute('data-help', 'es');
  await expect(workspace(page).locator('.fm-pinyin')).toBeVisible();

  await page.locator('.fm-language-button').click();
  await page.locator('[data-language="en"]').click();
  await page.locator('#market-settings').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(root).toHaveAttribute('data-help', 'en');
  await expect(page.locator('[data-fruit="apple"]')).toContainText('Apples');
  await expect(page.locator('[data-fruit="orange"]')).toContainText('Oranges');
  await expect(page.locator('[data-fruit="grape"]')).toContainText('Grapes');
  await expect(page.locator('.fm-place h1 [lang="zh-CN"]')).toHaveText('明的水果市场');
  await expect(workspace(page).locator('[data-word="多少钱"]')).toBeVisible();
  await page.reload();
  await expect(root).toHaveAttribute('data-help', 'en');
  await expect(workspace(page).locator('.fm-pinyin')).toBeVisible();
});

test('comprende precios antes de guardarlos, compara ambos puestos y conserva el límite de dos regateos', async ({ page }) => {
  test.setTimeout(90_000);
  await startSolo(page);
  const fruit = FRUITS[0];
  const linPrice = market.items[0].offers.lin.price;
  let meiPrice = market.items[0].offers.mei.price;
  await assemble(page, [fruit.hanzi, '多少钱', '一斤'], 'ask');
  await workspace(page).locator(`[data-value]:not([data-value="${linPrice}"])`).first().click();
  await expect(workspace(page)).toHaveAttribute('data-stage', 'quote');
  await expect(workspace(page).locator('.fm-feedback')).toContainText('再听一遍');
  await expect(balance(page)).toHaveText('¥ 100');
  await expect.poll(async () => Object.keys((await readSaved(page)).state.quotes)).toEqual([]);
  await workspace(page).locator(`[data-value="${linPrice}"]`).click();
  await workspace(page).locator('.fm-compare-link').click();
  await expect(page.locator('[data-vendor="mei"]')).toHaveAttribute('aria-pressed', 'true');
  await assemble(page, [fruit.hanzi, '多少钱', '一斤'], 'ask');
  meiPrice = createMarket(seed, Number(await workspace(page).getAttribute('data-quoted-tick'))).items[0].offers.mei.price;
  await workspace(page).locator(`[data-value="${meiPrice}"]`).click();

  const listTrigger = page.locator('.fm-basket-button');
  await listTrigger.click();
  const list = page.getByRole('dialog', { name: '购物清单', exact: true });
  const appleRow = list.locator('.fm-list-row').filter({ hasText: '苹果' });
  await expect(appleRow).toContainText(money(linPrice));
  await expect(appleRow).toContainText(money(meiPrice));
  await expect(list.locator('.fm-list-row')).toHaveCount(9);
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(listTrigger).toBeFocused();

  await page.locator('[data-vendor="lin"]').click();
  await workspace(page).getByRole('button', { name: /^便宜点儿吧/ }).click();
  for (let attempt = 0; attempt < 2; attempt++) {
    await workspace(page).locator('[data-offer]').first().click();
    await workspace(page).getByRole('button', { name: '问问卖家', exact: true }).click();
  }
  await expect(workspace(page).getByRole('button', { name: '价格已定', exact: true })).toBeDisabled();
  const agreed = await workspace(page).locator('.fm-price-row').innerText();
  await expect.poll(async () => (await readSaved(page)).state.quotes['lin:apple']?.attempts).toBe(2);
  await page.locator('[data-vendor="mei"]').click();
  await expect(workspace(page).getByRole('button', { name: /^便宜点儿吧/ })).toBeEnabled();
  await page.locator('[data-vendor="lin"]').click();
  await expect(workspace(page).getByRole('button', { name: '价格已定', exact: true })).toBeDisabled();
  await page.reload();
  await expect(workspace(page)).toHaveAttribute('data-stage', 'trade');
  await expect(workspace(page).locator('.fm-price-row')).toHaveText(agreed, { useInnerText: true });
  await expect(workspace(page).getByRole('button', { name: '价格已定', exact: true })).toBeDisabled();
  expect((await readSaved(page)).state.quotes['mei:apple']?.price).toBe(meiPrice);
  await expect(balance(page)).toHaveText('¥ 100');
});

test('compra las nueve frutas, restaura la cesta y cobra únicamente el importe correcto', async ({ page }) => {
  test.setTimeout(180_000);
  await startSolo(page);
  let spent = 0;
  for (const [index, fruit] of FRUITS.entries()) {
    const vendor = VENDORS[index % VENDORS.length].id;
    const price = await askPrice(page, fruit, vendor);
    spent += await orderAndPay(page, fruit, price, index === 0);
    await expect(balance(page)).toHaveText(money(10_000 - spent));
    await expect(progress(page)).toHaveAttribute('aria-valuenow', String(index + 1));
    if (index === 0) {
      await page.reload();
      await expect(page.locator('[data-fruit="apple"]')).toHaveClass(/bought/);
      await page.locator('[data-fruit="apple"]').click();
      await expect(workspace(page)).toHaveAttribute('data-stage', 'purchased');
      await expect(workspace(page).locator('[data-pay]')).toHaveCount(0);
      await expect(balance(page)).toHaveText(money(10_000 - spent));
    }
    if (index === 6) {
      await expect(workspace(page).getByRole('button', { name: /^完成采购/ })).toHaveCount(0);
      await expect(workspace(page).getByRole('button', { name: /^买下一种水果/ })).toBeVisible();
    }
  }
  await expect(progress(page)).toHaveAttribute('aria-valuemax', '9');
  await workspace(page).getByRole('button', { name: /^完成采购/ }).click();
  await expect(page.locator('.fm-results h1')).toHaveText('买齐了，真棒！');
  await expect(page.locator('.fm-receipt-total strong')).toHaveText(money(spent));
  await expect(page.locator('.fm-receipt-row')).toHaveCount(9);
  for (const fruit of FRUITS) await expect(page.locator('.fm-receipt')).toContainText(fruit.hanzi);
  await expect(page.locator('.fm-scoreboard, .fm-player-banner, .fm-score-row')).toHaveCount(0);
  await expect.poll(async () => (await readSaved(page)).phase).toBe('finished');
  expect((await readSaved(page)).state).toMatchObject({ version: 3, spent });
  if (process.env.FRUIT_MARKET_CAPTURE === '1') {
    await writeFile('/tmp/ming-market-receipt.json', JSON.stringify((await readSaved(page)).state, null, 2));
  }
  await page.reload();
  await expect(page.locator('.fm-receipt-total strong')).toHaveText(money(spent));
});

test('reintenta la misma misión y prepara un nuevo código que persiste al recargar', async ({ page }) => {
  await page.goto(destination);
  await page.evaluate(({ key, state, code }) => {
    localStorage.setItem(key, JSON.stringify({ version: 4, seed: code, state, phase: 'finished' }));
    localStorage.setItem('ming:fruit-market:preferences', JSON.stringify({ help: 'zh', pinyin: false, audio: false, music: false }));
  }, { key: storageKey(), state: completedState(), code: seed });
  await page.reload();
  await expect(page.locator('.fm-results h1')).toHaveText('买齐了，真棒！');
  await page.getByRole('button', { name: /^再挑战一次/ }).click();
  await expect(page).toHaveURL(destination);
  await expect(workspace(page)).toHaveAttribute('data-stage', 'ask');
  await expect(balance(page)).toHaveText('¥ 100');
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '0');
  await expect.poll(async () => (await readSaved(page)).state.purchases.length).toBe(0);
  await expect.poll(async () => Object.keys((await readSaved(page)).state.quotes).length).toBe(0);
  await askPrice(page, FRUITS[0], 'lin');
  await expect(workspace(page).getByRole('button', { name: /^便宜点儿吧/ })).toContainText('2');

  await page.locator('.fm-reset-trigger').click();
  const reset = page.getByRole('dialog', { name: '逛一个新市场', exact: true });
  await reset.getByRole('button', { name: '逛一个新市场', exact: true }).click();
  await expect(page).toHaveURL('/study/l7/games/fruit-market?reto=208');
  await expect(page.locator('.fm-start-button')).toBeVisible();
  await page.locator('.fm-code summary').click();
  await expect(page.getByRole('textbox', { name: '市场编号', exact: true })).toHaveValue('208');
  await page.reload();
  await expect(page).toHaveURL('/study/l7/games/fruit-market?reto=208');
  await expect(page.locator('.fm-start-button')).toBeVisible();
  await page.locator('.fm-start-button').press('Enter');
  await expect(page.locator('.fm-place')).toContainText('0208');
  await expect(balance(page)).toHaveText('¥ 100');
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '0');
  await page.reload();
  await expect(page.locator('.fm-place')).toContainText('0208');
  await page.goto(destination);
  await expect(page.locator('.fm-start-button')).toBeVisible();
});

test('descarta sesiones corruptas y antiguas de siete frutas sin inventar progreso', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(destination);
  const state = initialMarketState(seed);
  const invalid = [
    '{broken JSON',
    JSON.stringify({ version: 4, seed, state: { ...state, spent: -500 }, phase: 'playing' }),
    JSON.stringify({ version: 4, seed, state, phase: 'finished' }),
    JSON.stringify({ version: 4, seed, state: { ...state, version: 1 }, phase: 'playing' }),
    JSON.stringify({ version: 3, seed, state, phase: 'playing' }),
    JSON.stringify({ version: 4, seed, state: { ...state, version: 2 }, phase: 'playing' }),
    JSON.stringify({ version: 4, seed, state: { ...state, tick: -1 }, phase: 'playing' }),
  ];
  for (const saved of invalid) {
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: storageKey(), value: saved });
    await page.reload();
    await expect(page.locator('.fm-start-button')).toBeVisible();
    await expect(page.locator('.fm-receipt, .fm-hud')).toHaveCount(0);
  }
  await page.getByRole('button', { name: '声音已开启', exact: true }).click();
  await page.locator('.fm-start-button').click();
  await expect(balance(page)).toHaveText('¥ 100');
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '0');
  expect(errors).toEqual([]);
});

test('conserva una escena 3D estable, controles móviles y una compra con movimiento normal', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await startSolo(page);
  const scene = page.locator('[data-scene-status]');
  await expect(scene).toHaveAttribute('data-scene-status', /ready|unavailable/, { timeout: 30_000 });
  const status = await scene.getAttribute('data-scene-status');
  test.info().annotations.push({ type: 'WebGL', description: status ?? 'unknown' });
  if (status === 'ready') {
    const canvas = scene.locator('canvas');
    await expect(canvas).toHaveCount(1);
    expect(await canvas.evaluate(element => (element as HTMLCanvasElement).width > 100 && (element as HTMLCanvasElement).height > 100)).toBe(true);
    await canvas.evaluate(element => element.setAttribute('data-test-instance', 'original'));
    await page.locator('[data-vendor="chen"]').click();
    await page.locator('[data-vendor="lan"]').click();
    await page.locator('[data-fruit="grape"]').click();
    await expect(canvas).toHaveAttribute('data-test-instance', 'original');
    await expect(scene).toHaveAttribute('data-scene-status', 'ready');
    expect(await canvas.evaluate(element => (element as HTMLCanvasElement).getContext('webgl2')?.isContextLost())).toBe(false);
  } else {
    await expect(scene.locator('.fm-3d-fallback')).toBeVisible();
    await page.locator('[data-vendor="chen"]').click();
    await page.locator('[data-vendor="lan"]').click();
    await page.locator('[data-fruit="grape"]').click();
  }
  await expect(page.locator('[data-vendor="lan"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-fruit="grape"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(workspace(page).locator('[data-word="葡萄"]')).toBeVisible();
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(balance(page)).toBeVisible();
    await expect(workspace(page).locator('[data-word="葡萄"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  }
  const grapes = FRUITS.find(fruit => fruit.id === 'grape')!;
  const price = await askPrice(page, grapes, 'lan');
  await orderAndPay(page, grapes, price);
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '1');
  await expect(balance(page)).toHaveText(money(10_000 - price * grapes.quantity));
  if (status === 'ready') await expect(scene.locator('canvas')).toHaveAttribute('data-test-instance', 'original');
});


test('los clientes cambian la oferta cada 45 segundos, conservan la cotización y esperan con paneles o pestaña oculta', async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.install();
  await startSolo(page);
  const beforeTick = (await readSaved(page)).state;
  const nextPurchase = marketEvents(advanceMarket(beforeTick)).find(event => event.kind === 'purchase')!;
  const fruit = FRUITS.find(item => item.id === nextPurchase.fruitId)!;
  const vendor = nextPurchase.vendorId;
  await page.locator(`[data-vendor="${vendor}"]`).click();
  await page.locator(`[data-fruit="${fruit.id}"]`).click();
  const stockBefore = await workspace(page).locator('.fm-supply b').innerText();
  await assemble(page, [fruit.hanzi, '多少钱', '一斤'], 'ask');
  const heardTick = Number(await workspace(page).getAttribute('data-quoted-tick'));
  expect(heardTick).toBe(beforeTick.tick);
  const heardPrice = createMarket(seed, heardTick).items.find(item => item.fruitId === fruit.id)!.offers[vendor].price;
  const heardSpeech = await workspace(page).locator('.fm-speech p').innerText();
  await page.clock.runFor(46_000);
  await expect.poll(async () => (await readSaved(page)).state.tick).toBe(heardTick + 1);
  await expect(workspace(page).locator('.fm-supply b')).not.toHaveText(stockBefore);
  await expect(workspace(page).locator('.fm-speech p')).toHaveText(heardSpeech);
  await expect(workspace(page).locator('.fm-speech p')).toContainText(chineseMoney(heardPrice).hanzi);
  await workspace(page).locator(`[data-value="${heardPrice}"]`).click();
  await expect.poll(async () => (await readSaved(page)).state.quotes[`${vendor}:${fruit.id}`]?.quotedTick).toBe(heardTick);
  const pausedTick = (await readSaved(page)).state.tick;

  await page.locator('.fm-basket-button').click();
  await page.clock.runFor(46_000);
  expect((await readSaved(page)).state.tick).toBe(pausedTick);
  await page.keyboard.press('Escape');
  await page.locator('.fm-language-button').click();
  await page.clock.runFor(46_000);
  expect((await readSaved(page)).state.tick).toBe(pausedTick);
  await page.keyboard.press('Escape');
  await page.locator('.fm-reset-trigger').click();
  await page.clock.runFor(46_000);
  expect((await readSaved(page)).state.tick).toBe(pausedTick);
  await page.locator('.fm-reset-dialog .primary').click();

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(46_000);
  expect((await readSaved(page)).state.tick).toBe(pausedTick);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'visibilityState'); Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(46_000);
  await expect.poll(async () => (await readSaved(page)).state.tick).toBe(pausedTick + 1);
  await expect(workspace(page).locator('.fm-price-row')).toContainText(money(heardPrice));
  await orderAndPay(page, fruit, heardPrice);
  await expect(balance(page)).toHaveText(money(10_000 - heardPrice * fruit.quantity));
  const saved = await readSaved(page);
  expect(saved.state.purchases[0].unitPrice).toBe(heardPrice);
  await page.reload();
  expect((await readSaved(page)).state.tick).toBe(saved.state.tick);
});

test('las acciones de escuchar solicitan grabaciones existentes sin errores de carga', async ({ page }) => {
  test.setTimeout(60_000);
  const audioErrors: string[] = [];
  page.on('response', response => { if (response.url().includes('/audio/') && response.status() >= 400) audioErrors.push(response.url()); });
  await startSolo(page, true);
  const manifest = JSON.parse(await readFile(new URL('../../data/fruit-market-audio.json', import.meta.url), 'utf8')) as { clips: Array<{ input: string; file: string; kind: string }> };
  const fruit = FRUITS.find(item => item.id === 'blueberry')!;
  const fruitClip = '/audio/fruit-market/' + manifest.clips.find(clip => clip.input === fruit.hanzi)!.file;
  const requestFruit = page.waitForResponse(response => new URL(response.url()).pathname === fruitClip);
  await page.locator('[data-fruit="blueberry"]').click();
  expect((await requestFruit).ok()).toBe(true);
  await workspace(page).locator('.fm-fruit-voice').click();
  const priceClips = manifest.clips.filter(clip => clip.kind === 'price').map(clip => '/audio/fruit-market/' + clip.file);
  const requestPrice = page.waitForResponse(response => priceClips.includes(new URL(response.url()).pathname));
  await assemble(page, [fruit.hanzi, '多少钱', '一斤'], 'ask');
  expect((await requestPrice).ok()).toBe(true);
  await workspace(page).locator('.fm-speech button').click();
  await expect(workspace(page).locator('.fm-speech button')).toHaveClass(/playing/);
  expect(audioErrors).toEqual([]);
});

test('explica la misión, pausa el mercado y distingue las cuatro vendedoras y sus existencias', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.install();
  await startSolo(page);
  const trigger = page.locator('.fm-help-button');
  const initialTick = (await readSaved(page)).state.tick;
  await trigger.click();
  const help = page.getByRole('dialog', { name: '怎么玩', exact: true });
  await expect(help.locator('.fm-guide-goal')).toContainText('100块');
  await expect(help.locator('.fm-guide-steps > li')).toHaveCount(5);
  await expect(help).toContainText('45秒');
  await expect(help).toContainText('两次');
  await expect(help.locator('.fm-close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(help.locator('.fm-button.primary')).toBeFocused();
  await page.clock.runFor(46_000);
  expect((await readSaved(page)).state.tick).toBe(initialTick);
  await page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await page.locator('[data-fruit="blueberry"]').click();
  const stocks = new Set<string>();
  const traits = new Set<string>();
  for (const vendor of VENDORS) {
    await page.locator(`[data-vendor="${vendor.id}"]`).click();
    const profile = VENDOR_PROFILES[vendor.id];
    const intro = workspace(page).locator(`[data-vendor-profile="${vendor.id}"]`);
    await expect(intro).toContainText(profile.trait.zh);
    await expect(intro).toContainText(profile.description.zh);
    await expect(intro.locator('.fm-specialties > span')).toHaveCount(profile.specialties.length);
    await expect(workspace(page).locator('.fm-speech p')).toHaveText(profile.greeting.hanzi);
    traits.add(profile.trait.zh);
    const currentTick = (await readSaved(page)).state.tick;
    const stock = createMarket(seed, currentTick).items.find(item => item.fruitId === 'blueberry')!.offers[vendor.id].stock;
    await expect(workspace(page).locator('.fm-supply b')).toHaveText(`${stock} 斤`);
    stocks.add(await workspace(page).locator('.fm-supply b').innerText());
  }
  expect(traits.size).toBe(4);
  expect(stocks.size).toBe(4);
  await page.locator('.fm-language-button').click();
  await page.locator('[data-language="es"]').click();
  await page.locator('#market-settings').getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(workspace(page).locator('[data-vendor-profile="lan"]')).toContainText(VENDOR_PROFILES.lan.trait.es);
  await expect(workspace(page).locator('.fm-speech > div > small[lang="es"]')).toHaveText(VENDOR_PROFILES.lan.greeting.es);
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Cómo jugar', exact: true }).locator('.fm-guide-goal [lang="es"]')).toContainText('nueve frutas');
  await page.keyboard.press('Escape');
});
