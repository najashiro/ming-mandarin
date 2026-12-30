import { expect, test, type Page } from '@playwright/test';
import { lines } from '../../components/world/lines';

// Use one Playwright project at a time. The two real clients share an isolated room.
test.skip(process.env.WORLD_ONLINE_TEST !== '1', 'Requiere una sala de prueba en línea aislada');

const world = '/world/encuentro-42b5a718a8bf4f4993238f4627971b96';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const company = (page: Page) => button(page, 'Compañeros en línea');
const peer = (page: Page, alias: string) => page.locator('.mw-peer[data-peer-id]').filter({ hasText: alias });

async function join(page: Page, alias: string, avatar: number, count: number) {
  await page.goto(world, { waitUntil: 'domcontentloaded' });
  const form = page.locator('.mw-join');
  await expect(form).toBeVisible({ timeout: 25_000 });
  await form.getByLabel('Alias', { exact: true }).fill(alias);
  await button(page, `Avatar ${avatar}`).tap();
  await button(page, 'Entrar a Pekín').tap();
  await expect(company(page)).toHaveAttribute('data-count', String(count), { timeout: 25_000 });
  await expect(page.locator('.mw-atlas, .mw-minimap')).toHaveCount(0);
}

test('dos jugadores se ven, se saludan, caminan, se encuentran y salen de la sala', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(100_000);
  const options = {
    baseURL: process.env.WORLD_BASE_URL ?? baseURL,
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  } as const;
  const first = await browser.newContext(options);
  const second = await browser.newContext(options);
  try {
    const [ana, luis] = await Promise.all([first.newPage(), second.newPage()]);
    await join(ana, 'Ana', 1, 1);
    await join(luis, 'Luis', 4, 2);
    await expect(company(ana)).toHaveAttribute('data-count', '2', { timeout: 15_000 });
    await expect(peer(ana, 'Luis')).toBeVisible({ timeout: 10_000 });
    await expect(peer(luis, 'Ana')).toBeVisible({ timeout: 10_000 });

    await button(ana, 'Hablar con compañeros').tap();
    await ana.locator('[data-phrase="hi"]').tap();
    const greeting = luis.locator('.mw-heard').filter({ hasText: 'Ana' });
    await expect(greeting).toBeVisible({ timeout: 10_000 });
    await expect(greeting).toContainText(lines.introHello.zh);

    await company(luis).tap();
    const member = luis.locator('.mw-company [data-member]');
    await expect(member).toHaveCount(1);
    await expect(member).toContainText('Ana');
    const distance = async () => {
      const metres = (await member.innerText()).match(/(\d+(?:[.,]\d+)?)\s*m\b/);
      return Number(metres?.[1].replace(',', '.'));
    };
    await expect.poll(distance).toBeGreaterThan(0);
    const start = await distance();
    await ana.keyboard.down('ArrowDown');
    try {
      await expect.poll(distance, { timeout: 10_000 }).toBeGreaterThan(start + 1);
    } finally {
      await ana.keyboard.up('ArrowDown');
    }

    await button(luis, 'Encontrar a Ana').tap();
    await expect(luis.locator('.mw-company')).toBeHidden();
    await expect(peer(luis, 'Ana')).toBeVisible();
    await company(luis).tap();
    await expect.poll(distance).toBeLessThan(3.2);
    await button(luis, 'Salir de la sala').tap();
    await expect(luis.locator('.mw-join')).toBeVisible();
    await expect(company(ana)).toHaveAttribute('data-count', '1', { timeout: 15_000 });
    await expect(peer(ana, 'Luis')).toHaveCount(0);
  } finally {
    await Promise.all([first.close(), second.close()]);
  }
});
