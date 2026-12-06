import { expect, test, type Locator, type Page } from '@playwright/test';
import { loadApplicationModule } from '../../scripts/lib/load-application-module.mjs';

const { getCurriculum } = loadApplicationModule('seed/curriculum.ts') as typeof import('@/seed/curriculum');
const { publicCorpusForScope } = loadApplicationModule('lib/corpus-v21.ts') as typeof import('@/lib/corpus-v21');
const { getVocabularyCard } = loadApplicationModule('lib/vocabulary.ts') as typeof import('@/lib/vocabulary');

const lessonScopes = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7'] as const;
const dialogueScopes = [...lessonScopes, 'l1-l2-l3-l4-l5-l6-l7'] as const;

async function openWord(page: Page, link: Locator, hanzi: string) {
  const destination = new URL((await link.getAttribute('href'))!, page.url());
  expect(destination.pathname).toMatch(/^\/study\/l[1-7]\/vocabulary$/);
  expect(destination.searchParams.get('card')).toBe(`v-${hanzi}`);
  await link.click();
  await expect(page).toHaveURL(url => url.pathname === destination.pathname && url.searchParams.get('card') === `v-${hanzi}`);
  await expect(page.locator('.active-vocabulary')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.vocabulary-card')).toHaveCount(1);
  const card = page.getByRole('article', { name: `Ficha de ${hanzi}`, exact: true });
  await expect(card).toBeVisible();
  await expect(card).toBeInViewport();
  await expect(card.locator('.vocabulary-word')).toHaveText(hanzi);
}

for (const scope of dialogueScopes) {
  test(`cada palabra del pinyin abre una tarjeta válida: ${scope}`, async ({ page }) => {
    await page.goto(`/study/${scope}/dialogues`);
    const turns = publicCorpusForScope(scope).dialogues.flatMap(dialogue => dialogue.turns);
    const phrases = getCurriculum(scope).sentences;
    const turnPinyin = page.locator('.dialogue-turn > p.dialogue-pinyin');
    const practicePinyin = page.locator('.dialogue-text article p.dialogue-pinyin');
    await expect(turnPinyin).toHaveCount(turns.filter(turn => turn.pinyin).length);
    await expect(practicePinyin).toHaveCount(phrases.length);
    expect(await turnPinyin.allTextContents()).toEqual(turns.filter(turn => turn.pinyin).map(turn => turn.pinyin!.normalize('NFC')));
    expect(await practicePinyin.allTextContents()).toEqual(phrases.map(phrase => phrase.pinyin.normalize('NFC')));

    // Inspect the rendered DOM rather than reproducing the segmentation algorithm.
    const lines = await page.locator('p.dialogue-pinyin').evaluateAll(elements => elements.map(element => {
      const remainder = element.cloneNode(true) as HTMLElement;
      remainder.querySelectorAll('a.dialogue-vocabulary-link').forEach(link => link.remove());
      return {
        text: element.textContent ?? '',
        unlinked: remainder.textContent ?? '',
        hrefs: Array.from(element.querySelectorAll<HTMLAnchorElement>('a.dialogue-vocabulary-link'), link => link.href),
      };
    }));
    for (const line of lines) {
      expect(line.unlinked, line.text).not.toMatch(/\p{Script=Latin}/u);
      expect(line.hrefs.length, line.text).toBeGreaterThan(0);
      for (const href of line.hrefs) {
        const url = new URL(href);
        const match = url.pathname.match(/^\/study\/(l[1-7])\/vocabulary$/);
        expect(match, href).not.toBeNull();
        const destinationScope = match![1] as typeof lessonScopes[number];
        const id = url.searchParams.get('card');
        expect(id && getVocabularyCard(destinationScope, id), href).toBeTruthy();
        expect(url.searchParams.get('returnTo'), href).toMatch(new RegExp(`^/study/${scope}/dialogues#`));
      }
    }
    await page.getByRole('button', { name: 'Pinyin', exact: true }).click();
    await expect(page.locator('a.dialogue-vocabulary-link:visible')).toHaveCount(0);
  });
}

test('el ejemplo del comedor enlaza palabras completas y vuelve al turno', async ({ page }) => {
  const route = '/study/l6/dialogues';
  await page.goto(route);
  const spanish = page.getByRole('button', { name: 'Español', exact: true });
  await spanish.click();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const row = page.locator('#turn-DLG-L6-1-1');
  const canteen = row.locator('p.dialogue-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^shítáng$/i });
  await expect(canteen).toHaveCount(1);
  await canteen.evaluate(element => window.scrollBy({ top: element.getBoundingClientRect().top - 220, behavior: 'instant' }));
  const top = await row.evaluate(element => element.getBoundingClientRect().top);
  await openWord(page, canteen, '食堂');
  const back = page.getByRole('link', { name: 'Volver al diálogo', exact: false });
  await expect(back).toHaveAttribute('href', `${route}#turn-DLG-L6-1-1`);
  await back.click();
  await expect(page).toHaveURL(url => url.pathname === route);
  await expect(row).toBeInViewport();
  await expect(spanish).toHaveAttribute('aria-pressed', 'true');
  await expect(row.locator('.dialogue-spanish')).toBeVisible();
  await expect.poll(() => row.evaluate((element, previousTop) => Math.abs(element.getBoundingClientRect().top - previousTop), top)).toBeLessThanOrEqual(3);

  const you = row.locator('p.dialogue-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^nǐ$/i });
  await openWord(page, you, '你');
});

test('el nombre del interlocutor abre su palabra completa', async ({ page }) => {
  await page.goto('/study/l6/dialogues');
  const name = page.locator('#turn-DLG-L6-1-2 .dialogue-turn-heading a.dialogue-vocabulary-link');
  await expect(name).toHaveText('Dīng Lìbō');
  await openWord(page, name, '丁力波');
});

test('háishi abre la tarjeta de elección como una sola palabra', async ({ page }) => {
  await page.goto('/study/l2/dialogues');
  const word = page.locator('.dialogue-text article p.dialogue-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^háishi$/i });
  await expect(word).toHaveCount(1);
  await word.click();
  await expect(page.locator('.vocabulary-card')).toHaveCount(1);
  const card = page.getByRole('article', { name: 'Ficha de 还是', exact: true });
  await expect(card).toBeInViewport();
  await expect(card.locator('.word-pinyin')).toHaveText('háishi');
  await expect(card.locator('.vocabulary-translation')).toHaveText('o (en una pregunta de elección)');
});

for (const route of ['/study/l1/dialogues', '/lesson/1/dialogues']) {
  test(`las frases para practicar también enlazan palabras: ${route}`, async ({ page }) => {
    await page.goto(route);
    const firstPhrase = page.locator('.dialogue-text article').first();
    const word = firstPhrase.locator('p.dialogue-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^hǎo$/i });
    await openWord(page, word, '好');
    const back = page.getByRole('link', { name: 'Volver al diálogo', exact: false });
    await expect(back).toHaveAttribute('href', new RegExp(`^${route}#`));
    await back.click();
    await expect(firstPhrase).toBeInViewport();
  });
}

test('Atrás recupera la posición y las ayudas después de consultar vocabulario', async ({ page }) => {
  const route = '/study/l6/dialogues';
  await page.goto(route);
  const pinyin = page.getByRole('button', { name: 'Pinyin', exact: true });
  const spanish = page.getByRole('button', { name: 'Español', exact: true });
  await spanish.click();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const word = page.locator('.dialogue-turn').nth(16).locator('p.dialogue-pinyin a.dialogue-vocabulary-link').first();
  await word.evaluate(element => window.scrollBy({ top: element.getBoundingClientRect().top - 220, behavior: 'instant' }));
  await expect(word).toBeInViewport();
  const top = await word.evaluate(element => element.getBoundingClientRect().top);
  await word.click();
  await expect(page.locator('.vocabulary-card')).toHaveCount(1);
  await expect(page.locator('.vocabulary-card')).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(url => url.pathname === route);
  await expect(pinyin).toHaveAttribute('aria-pressed', 'true');
  await expect(spanish).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => word.evaluate((element, previousTop) => Math.abs(element.getBoundingClientRect().top - previousTop), top)).toBeLessThanOrEqual(3);
});

test('el teclado permite abrir una tarjeta desde el pinyin', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'El toque se comprueba con las navegaciones anteriores.');
  await page.goto('/study/l6/dialogues');
  const word = page.locator('#turn-DLG-L6-1-1 p.dialogue-pinyin a.dialogue-vocabulary-link').filter({ hasText: /^shítáng$/i });
  await word.focus();
  await expect(word).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(url => url.searchParams.get('card') === 'v-食堂');
  await expect(page.getByRole('article', { name: 'Ficha de 食堂', exact: true })).toBeInViewport();
});
