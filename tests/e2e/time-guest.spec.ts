import { expect, test } from '@playwright/test';

test('visitor can start the time challenge and choose to save the ranking after it ends', async ({ page }) => {
  await page.clock.install();
  const events: string[] = [];
  await page.route('**/api/analytics/collect', route => {
    const event = route.request().postDataJSON();
    if (event.contentId?.startsWith('hora:')) events.push(event.eventType);
    return route.fulfill({ status: 202, json: { recorded: true } });
  });
  await page.route('**/api/games/time', async route => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ token: 'signed-test-token' }) });
    } else {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ rank: 1, ranking: [{ rank: 1, player_name: 'Ana', score: 0 }] }) });
    }
  });
  await page.route('**/api/auth/guest', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await page.goto('/study/l1/games?game=hora');
  await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
  await page.getByRole('button', { name: /Reto · 4 min/ }).click();
  await page.getByRole('button', { name: /Comenzar/ }).click();
  await expect(page.locator('.time-timer')).toHaveText('4:00');
  await expect.poll(() => events).toEqual(['game_started']);
  await page.clock.fastForward(241_000);
  await expect(page.getByRole('heading', { name: 'Tu resultado' })).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => events).toEqual(['game_started', 'game_completed']);
  await expect(page.getByText('¿Quieres guardar tu resultado en el ranking Normal · 4 min?')).toBeVisible();
  await page.getByLabel('Nombre').fill('Ana');
  await page.getByRole('button', { name: 'Guardar en el ranking' }).click();
  await expect(page.getByText('Ranking guardado · Puesto #1')).toBeVisible();
  expect(events).toEqual(['game_started', 'game_completed']);
});
