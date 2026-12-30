import { expect, test, type Page } from '@playwright/test';
import { makeQuestion } from '../../components/world/duel-bank';

test.skip(process.env.WORLD_ONLINE_TEST !== '1', 'Requiere una sala aislada de prueba');
const world = '/world/encuentro-42b5a718a8bf4f4993238f4627971b96';
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function join(p: Page, name: string, n: number) {
  await p.goto(world, { waitUntil: 'domcontentloaded' });
  await p.getByLabel('Alias', { exact: true }).fill(name, { timeout: 25000 });
  await btn(p, 'Entrar a Pekín').click();
  await expect(btn(p, 'Compañeros en línea')).toHaveAttribute('data-count', String(n), { timeout: 30000 });
}
test('dos alumnos compiten, una tercera persona anima y los premios se conservan', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(135000);
  const options = {
    baseURL: process.env.WORLD_BASE_URL ?? baseURL,
    viewport: { width: 390, height: 710 },
    hasTouch: true,
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  } as const;
  const pages = await Promise.all([
    browser.newPage(options),
    browser.newPage(options),
    browser.newPage({ ...options, viewport: { width: 852, height: 294 } }),
  ]);
  const [host, guest, spectator] = pages;
  try {
    await join(host, 'Sol', 1);
    await join(guest, 'Mar', 2);
    await join(spectator, 'Luna', 3);
    await expect(btn(host, 'Compañeros en línea')).toHaveAttribute('data-count', '3', { timeout: 15000 });
    await btn(host, 'Duelos y juegos').click();
    await host.locator('[data-mode=race]').click();
    await host.getByLabel('Rival', { exact: true }).selectOption({ label: 'Mar' });
    await btn(host, 'Enviar desafío').click();
    const id = await host.locator('[data-match]').getAttribute('data-match');
    await btn(guest, 'Aceptar').click();
    await btn(spectator, 'Duelos y juegos').click();
    await spectator.locator('.cl-live').click({ timeout: 12000 });
    await expect(spectator.locator('[data-seat=spectator]')).toBeVisible({ timeout: 15000 });
    for (let r = 1; r <= 5; r++) {
      const q = makeQuestion({ mode: 'race', lessons: [1, 2], topic: 'all', help: false }, id!, r);
      if (r === 1) await spectator.locator('[data-cheer]').click();
      await Promise.all(
        [host, guest].map((p, i) =>
          p
            .locator('[data-phase=playing] [data-answer="' + ((q.correct + i) % 4) + '"]:enabled')
            .click({ timeout: 14000 }),
        ),
      );
      await expect(host.locator('[data-score="0"]')).toHaveText(String(r), { timeout: 10000 });
    }
    await expect(host.locator('[data-result=win]')).toContainText('¥15', { timeout: 10000 });
    await expect(guest.locator('[data-result=loss]')).toContainText('¥5', { timeout: 10000 });
    await expect(spectator.locator('[data-result=spectator]')).toBeVisible({ timeout: 10000 });
    await btn(host, 'Volver a la ciudad').click();
    // Only spendable cash is shown. The ¥30 story budget remains separate.
    await expect(host.locator('.mw-stats')).toContainText('¥15');
  } finally {
    await Promise.all(pages.map((p) => p.close()));
  }
});
