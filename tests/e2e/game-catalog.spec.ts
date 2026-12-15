import { expect, test } from '@playwright/test';

const fullScope = 'l1-l2-l3-l4-l5-l6-l7';
const labels = ['Lección 1', 'Lección 2', 'Lección 3', 'Lección 4', 'Lección 5', 'Lección 6', 'Lección 7', 'Repaso general'];

test('el mercado de frutas pertenece a Juegos de la lección 7 y al repaso general', async ({ page }) => {
  for (const scope of ['l7', fullScope]) {
    await page.goto(`/study/${scope}/games`);
    const card = page.locator('[data-game="mercado-frutas"]');
    await expect(card.getByRole('heading', { name: 'El mercado de frutas de Ming', exact: true })).toBeVisible();
    await expect(card.getByRole('link', { name: 'Jugar', exact: true })).toHaveAttribute('href', `/study/${scope}/games/fruit-market`);
  }
  await page.goto('/study/l6/games');
  await expect(page.locator('[data-game="mercado-frutas"]')).toHaveCount(0);
  const response = await page.goto('/study/l6/games/fruit-market');
  expect(response?.status()).toBe(404);
});

test('el catálogo explica las habilidades y se adapta sin desbordes', async ({ page }, info) => {
  for (const width of info.project.name === 'webkit-iphone' ? [320, 390] : [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/study/${fullScope}/games`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
    await expect(page.locator('.game-grid article h2')).toHaveText(['Reto triple', 'Reto Mixto', 'Vocabulario Mix', '¿Qué hora es?', '¿Dónde se escondió?', 'Una llamada, mil vueltas', 'Práctica gramatical', 'El ojo del dragón', 'El mercado de frutas de Ming', 'Conversación', 'Hanzi Lab', 'Organiza el cumpleaños', 'Lianxi · Ejercicios']);
    await expect(page.locator('.game-grid article').last()).toHaveAttribute('data-game', 'lianxi');
    await expect(page.locator('[data-game="lianxi"] .game-beta-badge')).toHaveText('Beta');
    await expect(page.locator('.arcade-catalog')).toBeVisible();
    await expect(page.locator('[data-game="escena-viva"], [data-game="historia-detective"]')).toHaveCount(0);
    await expect(page.locator('#arena')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('游戏·Yóuxì·Juegos');
    await expect(page.locator('.page-hero, .game-catalog-heading, .curriculum-nav')).toHaveCount(0);
    await expect(page.getByRole('combobox')).toHaveCount(0);
    const header = await page.locator('.games-page-header').boundingBox();
    const firstCard = await page.locator('.game-grid article').first().boundingBox();
    expect(firstCard!.y - (header!.y + header!.height)).toBeLessThanOrEqual(24);
    await expect(page.locator('[data-game="conversacion"]')).toContainText('completa el diálogo');
    await expect(page.locator('[data-game="conversacion"]')).not.toContainText('Habla con personajes');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: info.outputPath('games-' + width + '.png'), fullPage: true });
    await page.screenshot({ path: info.outputPath('games-' + width + '-viewport.png') });
  }
});

test('abrir un juego aparta el catálogo, enfoca la actividad y devuelve el foco al salir', async ({ page }) => {
  await page.goto('/study/l3/games');
  for (const id of ['reto-mixto', 'conversacion', 'hora']) {
    const launcher = page.locator('[data-game="' + id + '"]').getByRole('button', { name: /Jugar/ });
    await launcher.click();
    await expect(page.locator('.arcade-catalog')).toBeHidden();
    await expect(page.locator('#arena')).toBeFocused();
    await page.locator('#arena').getByRole('button', { name: 'Cerrar', exact: true }).click();
    await expect(page.locator('.arcade-catalog')).toBeVisible();
    await expect(launcher).toBeFocused();
  }
});

test('los dos juegos configurables conservan las opciones de estudio dentro del juego', async ({ page }) => {
  await page.goto(`/study/${fullScope}/games?game=reto-mixto`);
  const content = page.locator('.mixed-challenge').getByRole('group', { name: 'Contenido', exact: true });
  await expect(content.getByRole('button')).toHaveText(labels);
  await expect(content.getByRole('button', { name: 'Repaso general' })).toHaveAttribute('aria-pressed', 'true');
  await content.getByRole('button', { name: 'Lección 4' }).click();
  await expect(content.locator('.mixed-selected-scope')).toHaveText('Lección 4');
  await page.goto(`/study/${fullScope}/games/vocabulary-mix`);
  await expect(page.getByRole('combobox', { name: 'Contenido' }).locator('option')).toHaveText(labels);
});

test('los enlaces antiguos conservan su contenido sin ofrecer combinaciones como filtros', async ({ page }) => {
  await page.goto('/study/l1-l2-l3/games?game=reto-mixto');
  await expect(page.locator('.mixed-selected-scope')).toHaveText('Repaso hasta la lección 3');
  await expect(page.locator('.mixed-challenge').getByRole('group', { name: 'Contenido', exact: true }).getByRole('button')).toHaveText(labels.slice(0, 3));
  await page.goto('/study/l1-l2/games/vocabulary-mix');
  const selector = page.getByRole('combobox', { name: 'Contenido' });
  await expect(selector).toHaveValue('l1-l2');
  await expect(selector.locator('option:not([disabled])')).toHaveText(labels);
  await selector.selectOption('l4');
  await expect(page).toHaveURL(/\/study\/l4\/games\/vocabulary-mix$/);
});
