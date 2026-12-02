import { expect, test } from '@playwright/test';
import lesson6 from '../../data/lesson6-public.json' with { type: 'json' };

test('changing topic clears the previous answer and uses the matching lesson help', async ({ page }, info) => {
  await page.goto('/study/l6/games/grammar');
  const topic = page.getByRole('combobox', { name: 'Tema de práctica' });
  const reference = page.getByTestId('grammar-practice-reference').getByRole('link');
  await topic.selectOption('g-l6-gen-gei');
  await expect(reference).toHaveAttribute('href', '/study/l6/grammar#g-l6-gen-gei');
  await page.getByRole('button', { name: 'Añadir: 你', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Tu frase ordenada' }).getByRole('button')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ver modelo de apoyo' }).click();
  await expect(page.locator('.grammar-practice-model-hanzi')).toHaveText('你跟我来。');

  await topic.selectOption('g-l6-gei');
  await expect(reference).toHaveAttribute('href', '/study/l6/grammar#g-l6-gei');
  await expect(page.getByRole('group', { name: 'Tu frase ordenada' }).getByRole('button')).toHaveCount(0);
  await expect(page.locator('.grammar-practice-model')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Comprobar', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Ver modelo de apoyo' }).click();
  await expect(page.locator('.grammar-practice-model-hanzi')).toHaveText('我给你介绍一下，好吗？');
  await expect(page.locator('.grammar-practice-model-translation')).toContainText('Te hago una breve presentación');
  await expect(page.locator('.grammar-practice-bank .grammar-practice-focus')).toHaveText('给');
  await expect(page.locator('.grammar-practice-bank .font-hanzi').first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('grammar-game.png'), fullPage: true });
  const popupPromise = page.waitForEvent('popup');
  await reference.click();
  const help = await popupPromise;
  await expect(help.getByTestId('grammar-topic')).toHaveAttribute('id', 'g-l6-gei');
  await help.close();

  await page.getByRole('combobox', { name: 'Lección de práctica' }).selectOption('7');
  await expect(topic).toHaveValue('');
  await expect(reference).toHaveAttribute('href', '/study/l7/grammar#g-l7-xiang');
  await expect(page.locator('.grammar-practice-model')).toHaveCount(0);
});

test('advancing in all topics updates the rule reference for the current exercise', async ({ page }) => {
  await page.route('**/api/practice', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
  await page.goto('/study/l6/games/grammar');
  const reference = page.getByTestId('grammar-practice-reference').getByRole('link');
  await expect(reference).toHaveAttribute('href', '/study/l6/grammar#g-l6-zai');
  for (const sentence of lesson6.sentences.slice(0, 2)) {
    for (const token of sentence.tokens) await page.getByRole('button', { name: `Añadir: ${token}`, exact: true }).click();
    await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
    await expect(page.getByRole('heading', { name: '¡Bien hecho!' })).toBeVisible();
    await page.getByRole('button', { name: 'Siguiente frase' }).click();
  }
  await expect(reference).toHaveAttribute('href', '/study/l6/grammar#g-l6-existence');
  await expect(page.locator('.grammar-practice-count')).toHaveText('3 / 9 frases');
});

test('the catalog opens grammar practice immediately after the directions game', async ({ page }) => {
  await page.goto('/study/l6/games');
  const cards = page.locator('[data-game]');
  const ids = await cards.evaluateAll(items => items.map(item => item.getAttribute('data-game')));
  expect(ids[ids.indexOf('direcciones') + 1]).toBe('gramatica');
  const game = page.locator('[data-game="gramatica"]');
  await expect(game.getByRole('heading')).toHaveText('Práctica gramatical');
  await game.getByRole('link', { name: 'Jugar' }).click();
  await expect(page).toHaveURL(/\/study\/l6\/games\/grammar$/);
  await expect(page.getByTestId('grammar-game')).toBeVisible();
});
