import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CurriculumScope } from '../../data/types';
import { loadApplicationModule } from '../../scripts/lib/load-application-module.mjs';

const { getVocabularyCard } = loadApplicationModule('lib/vocabulary.ts') as typeof import('@/lib/vocabulary');

const xiangExamples = [
  { hanzi: '我想买点儿苹果。', pinyin: 'Wǒ xiǎng mǎi diǎnr píngguǒ.', words: ['我', '想', '买', '一点儿', '苹果'] },
  { hanzi: '你想不想看电影？', pinyin: 'Nǐ xiǎng bu xiǎng kàn diànyǐng?', words: ['你', '想', '不', '想', '看', '电影'] },
  { hanzi: '我不想去上海。', pinyin: 'Wǒ bù xiǎng qù Shànghǎi.', words: ['我', '不', '想', '去', '上海'] },
];

test.beforeEach(async ({ context }) => {
  await context.route('**/api/analytics/**', route => route.fulfill({ status: 204, body: '' }));
});

async function openWord(page: Page, link: Locator, hanzi: string, returnTo: string, hasTouch: boolean) {
  const destination = new URL((await link.getAttribute('href'))!, page.url());
  expect(destination.pathname).toMatch(/^\/study\/l[1-7]\/vocabulary$/);
  expect(destination.searchParams.get('card')).toBe(`v-${hanzi}`);
  expect(destination.searchParams.get('returnTo')).toBe(returnTo);
  await expect(link).not.toHaveAttribute('target', '_blank');
  if (hasTouch) await link.tap();
  else await link.click();
  await expect(page).toHaveURL(url => url.pathname === destination.pathname && url.searchParams.get('card') === `v-${hanzi}`);
  await expect(page.locator('.active-vocabulary')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.vocabulary-card')).toHaveCount(1);
  const card = page.getByRole('article', { name: `Ficha de ${hanzi}`, exact: true });
  await expect(card).toBeInViewport();
  await expect(card.locator('.vocabulary-word')).toHaveText(hanzi);
}

async function expectLinkedReading(reading: Locator, text: string, returnTo: string) {
  await expect(reading).toHaveText(text);
  const { hrefs, unlinked } = await reading.evaluate(element => {
    const remainder = element.cloneNode(true) as HTMLElement;
    remainder.querySelectorAll('a.dialogue-vocabulary-link').forEach(link => link.remove());
    return {
      hrefs: Array.from(element.querySelectorAll<HTMLAnchorElement>('a.dialogue-vocabulary-link'), link => link.href),
      unlinked: remainder.textContent ?? '',
    };
  });
  expect(hrefs.length, text).toBeGreaterThan(0);
  expect(unlinked, text).not.toMatch(/\p{Script=Latin}/u);
  for (const href of hrefs) {
    const destination = new URL(href);
    const match = destination.pathname.match(/^\/study\/(l[1-7])\/vocabulary$/);
    expect(match, href).not.toBeNull();
    const id = destination.searchParams.get('card');
    expect(id && getVocabularyCard(match![1] as CurriculumScope, id), href).toBeTruthy();
    expect(destination.searchParams.get('returnTo'), href).toBe(returnTo);
  }
}

for (const scope of ['l7', 'l1-l2-l3-l4-l5-l6-l7']) {
  test(`${scope}: el pinyin de 想 abre la tarjeta exacta y vuelve al tema con sus ayudas`, async ({ page, hasTouch }, info) => {
    const route = `/study/${scope}/grammar`;
    const returnTo = `${route}#g-l7-xiang`;
    await page.goto(returnTo);
    const topic = page.getByTestId('grammar-topic');
    await expect(topic).toHaveAttribute('id', 'g-l7-xiang');
    const examples = topic.locator('.grammar-examples-guide').getByTestId('grammar-example');
    await expect(examples).toHaveCount(xiangExamples.length);
    for (const [index, expected] of xiangExamples.entries()) {
      const example = examples.nth(index);
      await expect(example.locator('.grammar-example-hanzi')).toHaveText(expected.hanzi);
      await expect(example.locator('.grammar-reading-pinyin')).toHaveText(expected.pinyin);
      const links = example.locator('.grammar-reading-pinyin a.dialogue-vocabulary-link');
      await expect(links).toHaveCount(expected.words.length);
      const hrefs = await links.evaluateAll(elements => elements.map(element => (element as HTMLAnchorElement).href));
      expect(hrefs.map(href => new URL(href).searchParams.get('card'))).toEqual(expected.words.map(word => `v-${word}`));
      for (const href of hrefs) expect(new URL(href).searchParams.get('returnTo')).toBe(returnTo);
      await expect(example.getByRole('button', { name: /Escuchar/ }).first()).toBeVisible();
    }

    // The shortened quantity 点儿 must open 一点儿, not the clock-time word 点（钟）.
    const spanish = page.getByRole('button', { name: 'Español', exact: true });
    await spanish.click();
    const quantity = examples.first().locator('.grammar-reading-pinyin a').filter({ hasText: /^diǎnr$/ });
    await openWord(page, quantity, '一点儿', returnTo, hasTouch);
    const back = page.getByRole('link', { name: 'Volver a gramática', exact: false });
    await expect(back).toHaveAttribute('href', returnTo);
    if (hasTouch) await back.tap();
    else await back.click();
    await expect(page).toHaveURL(url => url.pathname === route && url.hash === '#g-l7-xiang');
    await expect(topic).toHaveAttribute('id', 'g-l7-xiang');
    await expect(page.getByTestId('grammar-topics')).toHaveValue('g-l7-xiang');
    await expect(spanish).toHaveAttribute('aria-pressed', 'false');
    await expect(topic.locator('.grammar-reading-spanish')).toHaveCount(0);

    const pinyin = page.getByRole('button', { name: 'Pinyin', exact: true });
    await expect(pinyin).toHaveAttribute('aria-pressed', 'true');
    await pinyin.click();
    await expect(topic.locator('a.dialogue-vocabulary-link')).toHaveCount(0);
    await expect(examples.locator('.grammar-example-hanzi')).toHaveText(xiangExamples.map(example => example.hanzi));
    await expect(examples.first().locator('a.linked-hanzi').first()).toBeVisible();
    await pinyin.click();
    await expect(quantity).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await examples.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`grammar-linked-pinyin-${scope}.png`), fullPage: true });
  });
}

test('las palabras de la regla y del patrón también enlazan sus tarjetas', async ({ page, hasTouch }) => {
  const returnTo = '/study/l6/grammar#g-l6-locatives';
  await page.goto(returnTo);
  const topic = page.getByTestId('grammar-topic');
  await expect(topic).toHaveAttribute('id', 'g-l6-locatives');
  const pattern = topic.locator('.grammar-pattern-guide');
  const de = pattern.locator('.grammar-reading-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^de$/ });
  await expect(de).toHaveCount(1);
  await openWord(page, de, '的', returnTo, hasTouch);
  await page.goBack();
  await expect(topic).toHaveAttribute('id', 'g-l6-locatives');
  await expect(de).toBeVisible();

  await page.goto('/study/l7/grammar#g-l7-xiang');
  await expect(topic).toHaveAttribute('id', 'g-l7-xiang');
  const ruleWord = topic.locator('.grammar-topic-explanation .grammar-rule-term').filter({ has: page.locator('dt', { hasText: /^想$/ }) });
  const xiang = ruleWord.locator('.grammar-reading-pinyin a.dialogue-vocabulary-link');
  await expect(xiang).toHaveText('xiǎng');
  expect(new URL((await xiang.getAttribute('href'))!, page.url()).searchParams.get('card')).toBe('v-想');
});

test('el pinyin de las filas de una tabla conserva la frase y enlaza vocabulario', async ({ page, hasTouch }) => {
  const returnTo = '/study/l4/grammar#GR-L4-BOOK-04-10-03';
  await page.goto(returnTo);
  const topic = page.getByTestId('grammar-topic');
  await expect(topic).toHaveAttribute('id', 'GR-L4-BOOK-04-10-03');
  const firstRow = topic.locator('.grammar-source-table').first().locator('.grammar-row-aid').first();
  await expect(firstRow.locator('.grammar-reading-pinyin')).toHaveText('Wǒ míngtiān yǒu hěn duō kè.');
  const tomorrow = firstRow.locator('.grammar-reading-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^míngtiān$/ });
  await openWord(page, tomorrow, '明天', returnTo, hasTouch);
  await page.getByRole('link', { name: 'Volver a gramática', exact: false }).click();
  await expect(topic).toHaveAttribute('id', 'GR-L4-BOOK-04-10-03');
  await expect(tomorrow).toBeVisible();
});

test('las tablas numéricas y de horas enlazan el pinyin sin mezclar etiquetas ni notas', async ({ page }) => {
  const numberReturnTo = '/study/l4/grammar#GR-L4-BOOK-04-09-01';
  await page.goto(numberReturnTo);
  const topic = page.getByTestId('grammar-topic');
  await expect(topic).toHaveAttribute('id', 'GR-L4-BOOK-04-09-01');
  const numbers = topic.locator('.grammar-source-table').first();
  await expect(numbers.locator('tbody > tr').first().locator('td')).toHaveText(['11', '十一']);
  await expectLinkedReading(numbers.locator('.grammar-row-aid .grammar-reading-pinyin').first(), 'shíyī', numberReturnTo);

  const timeReturnTo = '/study/l4/grammar#GR-L4-BOOK-04-09-05';
  await page.goto(timeReturnTo);
  await expect(topic).toHaveAttribute('id', 'GR-L4-BOOK-04-09-05');
  const times = topic.locator('.grammar-source-table');
  const printedRows = times.locator('tbody > tr:not(.grammar-row-aid)');
  const readings = times.locator('.grammar-row-aid .grammar-reading-pinyin');
  await expect(printedRows.nth(1).locator('td')).toHaveText([
    '2:05',
    '两点零（líng, cero）五分',
    'Cuando “分” se usa con un número menor a 10, se debe añadir “零” antes del número.',
  ]);
  await expectLinkedReading(readings.nth(1), 'Liǎng diǎn líng wǔ fēn', timeReturnTo);
  await expect(printedRows.nth(4).locator('td')).toHaveText(['2:15', '两点一刻 o 两点十五（分）', '']);
  await expectLinkedReading(readings.nth(4), 'Liǎng diǎn yí kè / liǎng diǎn shíwǔ (fēn)', timeReturnTo);
});

test('los ejemplos de referencia del libro enlazan vocabulario y regresan a sus referencias', async ({ page, hasTouch }) => {
  const returnTo = '/study/l4/grammar#book-reference-heading';
  await page.goto(returnTo);
  const example = page.locator('.book-reference .book-key-phrases li').first();
  await expect(example.locator('.book-key-phrase-hanzi')).toHaveText('我明天有很多课。');
  const reading = example.locator('.pinyin-text');
  await expectLinkedReading(reading, 'Wǒ míngtiān yǒu hěn duō kè.', returnTo);
  const tomorrow = reading.locator('a.dialogue-vocabulary-link').filter({ hasText: /^míngtiān$/ });
  await openWord(page, tomorrow, '明天', returnTo, hasTouch);
  const back = page.getByRole('link', { name: 'Volver a gramática', exact: false });
  await expect(back).toHaveAttribute('href', returnTo);
  await back.click();
  await expect(page).toHaveURL(url => url.pathname === '/study/l4/grammar' && url.hash === '#book-reference-heading');
  await expect(page.locator('#book-reference-heading')).toBeInViewport();
  await expect(tomorrow).toBeVisible();
});

for (const scope of ['l7', 'l1-l2-l3-l4-l5-l6-l7']) {
  test(`${scope}: 分 abre la ficha monetaria de L7 y la ficha de minutos en L4`, async ({ page, hasTouch }) => {
    const returnTo = `/study/${scope}/grammar#g-l7-money`;
    await page.goto(returnTo);
    const topic = page.getByTestId('grammar-topic');
    await expect(topic).toHaveAttribute('id', 'g-l7-money');
    const term = topic.locator('.grammar-topic-explanation .grammar-rule-term').filter({ has: page.locator('dt', { hasText: /^分$/ }) });
    const currency = term.locator('.grammar-reading-pinyin a.dialogue-vocabulary-link');
    await expect(currency).toHaveText('fēn');
    expect(new URL((await currency.getAttribute('href'))!, page.url()).pathname).toBe('/study/l7/vocabulary');
    await openWord(page, currency, '分', returnTo, hasTouch);
    await expect(page.locator('.vocabulary-card .vocabulary-translation')).toHaveText('fen (clasificador de un centavo)');

    const minuteReturnTo = `/study/${scope === 'l7' ? 'l4' : scope}/grammar#GR-L4-BOOK-04-09-05`;
    await page.goto(minuteReturnTo);
    await expect(topic).toHaveAttribute('id', 'GR-L4-BOOK-04-09-05');
    const minute = topic.locator('.grammar-row-aid .grammar-reading-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^fēn$/ }).first();
    expect(new URL((await minute.getAttribute('href'))!, page.url()).pathname).toBe('/study/l4/vocabulary');
    await openWord(page, minute, '分', minuteReturnTo, hasTouch);
    await expect(page.locator('.vocabulary-card .vocabulary-translation')).toHaveText('minuto');
  });
}
