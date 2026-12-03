import { readFileSync, readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import lesson5 from '../../data/lesson5-public.json' with { type: 'json' };
import lesson6 from '../../data/lesson6-public.json' with { type: 'json' };

const generalPath = '/study/l1-l2-l3-l4-l5-l6-l7/games?game=reto-mixto';
const recordedTextByFile = new Map<string, string>();
for (const file of [...readdirSync('data').filter(file => file.endsWith('-audio.json')), 'pronunciation.json']) {
  const manifest = JSON.parse(readFileSync(`data/${file}`, 'utf8')) as { clips?: { file: string; input: string }[] };
  for (const clip of manifest.clips ?? []) recordedTextByFile.set(clip.file, clip.input);
}

test.beforeEach(async ({ page, context }) => {
  await context.route('**/api/vocabulary/images', route => route.fulfill({ json: [] }));
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.Audio = function (src?: string) {
      const audio = new NativeAudio(src);
      (window as typeof window & { mixedLessonAudio?: HTMLAudioElement }).mixedLessonAudio = audio;
      return audio;
    } as unknown as typeof Audio;
  });
});

async function seed(page: Page, initial: number) {
  await page.evaluate(initial => {
    let state = initial;
    Math.random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 32; };
  }, initial);
}

async function expectQuestionLessonVisible(page: Page) {
  const label = page.getByLabel('Lección de la pregunta');
  await expect(label).toBeInViewport();
  await expect.poll(() => label.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const header = document.querySelector('.topbar')!.getBoundingClientRect();
    return rect.top >= header.bottom && rect.bottom <= innerHeight;
  })).toBe(true);
}

async function answerLessonQuestion(page: Page, lesson: typeof lesson5 | typeof lesson6) {
  const game = page.locator('.mixed-challenge.playing');
  let expected: string;
  if (await game.locator('.mixed-construction').count()) {
    const clue = await game.locator('.mixed-sentence-cue').textContent();
    const sentence = lesson.sentences.find(sentence => sentence.translation === clue);
    expect(sentence, `La frase pertenece a la lección seleccionada: ${clue}`).toBeDefined();
    expected = sentence!.hanzi;
    for (const token of sentence!.tokens) {
      await game.locator('.mixed-token-bank').getByRole('button', { name: token, exact: true }).first().click();
    }
    await game.getByRole('button', { name: 'Comprobar', exact: true }).click();
  } else {
    const options = game.locator('.mixed-text-options button');
    await expect(options).toHaveCount(4);
    for (const option of await options.allTextContents()) {
      expect(lesson.vocabulary.some(word => word.hanzi === option.trim()), `Opción dentro de la lección: ${option}`).toBe(true);
    }
    await game.getByRole('button', { name: 'Escuchar audio de la pregunta', exact: true }).click();
    const audioFile = await page.evaluate(() => {
      const source = (window as typeof window & { mixedLessonAudio?: HTMLAudioElement }).mixedLessonAudio?.src;
      return source ? new URL(source).pathname.split('/').at(-1) : undefined;
    });
    expect(audioFile).toBeTruthy();
    const recording = recordedTextByFile.get(audioFile!)!;
    const clean = (value: string) => value.replace(/[\s，。！？、；：“”‘’.,!?;:'"()]/g, '');
    const word = lesson.vocabulary.find(word => clean(word.hanzi) === clean(recording));
    expect(word, `Audio dentro de la lección: ${recording}`).toBeDefined();
    expected = word!.hanzi;
    await game.locator('.mixed-text-options').getByRole('button', { name: expected, exact: true }).click();
  }
  await expect(game.locator('.mixed-feedback.correct > strong')).toHaveText(expected);
  return expected;
}

test('Reto Mixto: desde repaso general completa 30 rondas solo de L5 y muestra su lección', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: info.project.name === 'chromium' ? 320 : 390, height: 844 });
  await page.goto(generalPath);
  await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
  const session = page.getByLabel('Contenido de la sesión');
  await expect(session).toHaveCount(1);
  await expect(session.locator('span').first()).toHaveText('Repaso general');
  const setup = page.locator('.mixed-challenge.setup');
  await setup.getByRole('button', { name: 'Lección 5', exact: true }).click();
  await expect(session.locator('span').first()).toHaveText('Lección 5');
  await setup.getByRole('button', { name: '30', exact: true }).click();
  await page.evaluate(() => { Math.random = () => .35; });
  await setup.getByRole('button', { name: 'Comenzar reto', exact: true }).click();
  const game = page.locator('.mixed-challenge.playing');
  const seen = new Set<string>();
  for (let index = 0; index < 30; index++) {
    await expect(game.locator('.mixed-hud h2')).toHaveText(`Ronda ${index + 1} / 30`);
    await expect(page.getByLabel('Contenido de la sesión').locator('span').first()).toHaveText('Lección 5');
    await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lección 5');
    await expect(game.locator('.mixed-retry-label')).toHaveCount(0);
    await expectQuestionLessonVisible(page);
    if (index === 0) {
      await expect(game.locator('.mixed-sentence-cue')).toHaveText('Viernes 25 de diciembre de 2020 a las ocho y veinticinco de la noche.');
      await page.screenshot({ path: info.outputPath('lesson5-date-question.png'), animations: 'disabled' });
    }
    const expected = await answerLessonQuestion(page, lesson5);
    expect(seen.has(expected), `Sin repetición evitable: ${expected}`).toBe(false);
    seen.add(expected);
    await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lección 5');
    await game.getByRole('button', { name: 'Continuar →', exact: true }).click();
  }
  expect(seen.size).toBe(30);
  const results = page.locator('.mixed-challenge.results');
  await expect(results).toBeVisible();
  await expect(results.locator('.mixed-result-score')).toContainText('30 de 30 respuestas correctas');
  await expect(page.getByLabel('Contenido de la sesión').locator('span').first()).toHaveText('Lección 5');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('Reto Mixto: el repaso general identifica las lecciones compartidas de la palabra', async ({ page }) => {
  await page.goto(generalPath);
  await expect(page.getByRole('button', { name: 'Comenzar reto', exact: true })).toBeEnabled();
  await seed(page, 2983);
  await page.getByRole('button', { name: 'Comenzar reto', exact: true }).click();
  const game = page.locator('.mixed-challenge.playing');
  await expect(page.getByLabel('Contenido de la sesión').locator('span').first()).toHaveText('Repaso general');
  await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lecciones 1, 2 y 3');
  await expectQuestionLessonVisible(page);
  await game.locator('.mixed-text-options').getByRole('button', { name: '我', exact: true }).click();
  await expect(game.locator('.mixed-feedback.correct > strong')).toHaveText('我');
  await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lecciones 1, 2 y 3');
});

test('Reto Mixto: una conversación del repaso general muestra la lección de su pregunta', async ({ page }) => {
  await page.goto(generalPath);
  await expect(page.getByRole('button', { name: 'Comenzar reto', exact: true })).toBeEnabled();
  await page.evaluate(() => { Math.random = () => .2; });
  await page.getByRole('button', { name: 'Comenzar reto', exact: true }).click();
  const game = page.locator('.mixed-challenge.playing');
  await expect(game.locator('.mixed-progress-head .eyebrow')).toHaveText('Conversación');
  await expect(game.locator('.mixed-dialogue-bubble p')).toHaveText('认识你很高兴。');
  await expectQuestionLessonVisible(page);
  await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lección 1');
  await expect(page.getByLabel('Contenido de la sesión').locator('span').first()).toHaveText('Repaso general');
});

test('Reto Mixto: L6 conserva su lección e identifica el repaso de un error', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/study/l6/games?game=reto-mixto');
  await expect(page.getByRole('button', { name: 'Comenzar reto', exact: true })).toBeEnabled();
  await seed(page, 682);
  await page.getByRole('button', { name: 'Comenzar reto', exact: true }).click();
  const game = page.locator('.mixed-challenge.playing');
  await expect(page.getByLabel('Contenido de la sesión').locator('span').first()).toHaveText('Lección 6');
  await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lección 6');
  await expect(game.locator('.mixed-retry-label')).toHaveCount(0);
  await expectQuestionLessonVisible(page);
  await game.locator('.mixed-text-options').getByRole('button', { name: '北边', exact: true }).click();
  await expect(game.locator('.mixed-feedback.incorrect > strong')).toHaveText('后边');
  await expect(game.locator('.mixed-hud h2')).toHaveText('Ronda 1 / 11');
  let foundRetry = false;
  for (let index = 1; index <= 7; index++) {
    await game.getByRole('button', { name: 'Continuar →', exact: true }).click();
    await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lección 6');
    await expectQuestionLessonVisible(page);
    const isRetry = await game.locator('.mixed-retry-label').count() > 0;
    const expected = await answerLessonQuestion(page, lesson6);
    if (isRetry) {
      expect(expected).toBe('后边');
      await expect(game.locator('.mixed-retry-label')).toHaveText('Repaso de un error');
      foundRetry = true;
      break;
    }
  }
  expect(foundRetry).toBe(true);
});

test('Reto Mixto: escribir palabras también muestra la lección elegida', async ({ page }) => {
  await page.goto(generalPath);
  const setup = page.locator('.mixed-challenge.setup');
  await setup.getByRole('button', { name: 'Lección 5', exact: true }).click();
  await setup.getByRole('button', { name: 'Avanzado · escribir palabras', exact: true }).click();
  await setup.getByRole('button', { name: 'Comenzar reto', exact: true }).click();
  const game = page.locator('.mixed-challenge.playing');
  await expect(game.locator('.mixed-progress-head .eyebrow')).toHaveText('Escribir palabras · Avanzado');
  await expectQuestionLessonVisible(page);
  await expect(game.getByLabel('Lección de la pregunta')).toHaveText('Lección 5');
  await expect(page.getByLabel('Contenido de la sesión').locator('span').first()).toHaveText('Lección 5');
});
