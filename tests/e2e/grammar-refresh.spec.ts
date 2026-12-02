import { expect, test } from '@playwright/test';

for (const width of [320, 390]) {
  test(`L6 separa compañía y destinatario con objetivos rojos a ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/study/l6/grammar#g-l6-gei');
    const selector = page.getByRole('combobox', { name: 'Tema de gramática' });
    const topic = page.getByTestId('grammar-topic');
    await expect(selector.locator('option')).toHaveCount(9);
    await expect(topic).toHaveAttribute('id', 'g-l6-gei');
    await expect(topic.locator('.grammar-example-hanzi').filter({ hasText: '你跟我来' })).toHaveCount(0);
    await expect(topic).toContainText('para');
    await expect(topic.locator('.grammar-focus').first()).toBeVisible();
    const highlighted = await topic.locator('.grammar-example-hanzi .grammar-focus').allTextContents();
    expect(highlighted.length).toBeGreaterThan(0);
    expect(highlighted.every(text => text === '给')).toBe(true);
    await expect(topic).not.toContainText('Te lo presento un momento');
    await expect(topic.locator('.grammar-reading-spanish').filter({ hasText: /^dar$/ })).toHaveCount(0);
    for (const example of await topic.getByTestId('grammar-example').all()) {
      await expect(example.getByRole('button')).toHaveCount(1);
      const button = await example.getByRole('button').boundingBox();
      expect(button!.width).toBeLessThanOrEqual(48);
      expect(button!.height).toBeGreaterThanOrEqual(40);
    }
    await expect(page.locator('.grammar-practice')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Más despacio/ })).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`gei-${width}.png`), fullPage: true });

    await selector.selectOption('g-l6-gen-gei');
    await expect(topic).toHaveAttribute('id', 'g-l6-gen-gei');
    await expect(topic.locator('.grammar-example-hanzi').first()).toHaveText('你跟我来。');
    await expect(topic.locator('.grammar-example-hanzi .grammar-focus').first()).toHaveText('跟');
    await expect(topic.locator('.grammar-example-hanzi').filter({ hasText: '给' })).toHaveCount(0);
    await expect(topic.locator('.grammar-source-table').filter({ hasText: '给' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.reload();
    await expect(selector).toHaveValue('g-l6-gen-gei');
    await page.screenshot({ path: info.outputPath(`gen-${width}.png`), fullPage: true });
  });
}

test('cambiar lección limpia el tema anterior y conserva las ayudas elegidas', async ({ page }) => {
  await page.goto('/study/l6/grammar#g-l6-gei');
  await expect(page.getByTestId('grammar-topic')).toHaveAttribute('id', 'g-l6-gei');
  await page.getByRole('button', { name: 'Ocultar pinyin y español', exact: true }).click();
  await page.getByRole('combobox', { name: 'Cambiar lección de estudio' }).selectOption('l1');
  await expect(page).toHaveURL(/\/study\/l1\/grammar$/);
  await expect(page.getByTestId('grammar-topic')).toHaveAttribute('id', 'g-ma');
  await expect(page.getByTestId('grammar-topics')).toHaveValue('g-ma');
  await expect(page.getByTestId('grammar-topic').locator('.grammar-reading-pinyin, .grammar-reading-spanish')).toHaveCount(0);
});
