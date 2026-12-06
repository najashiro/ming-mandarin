import { expect, test } from '@playwright/test';

for (const scope of ['l1', 'l2', 'l3', 'l4', 'l6', 'l1-l2-l3-l4']) {
  test(`independent reading controls: ${scope}`, async ({ page }) => {
    await page.goto(`/study/${scope}/dialogues`);
    await expect(page.getByRole('heading', { level: 1, name: /^对话\s*duìhuà\s*Diálogos$/ })).toBeVisible();
    const pinyin = page.getByRole('button', { name: 'Pinyin', exact: true });
    const spanish = page.getByRole('button', { name: 'Español', exact: true });
    const turns = page.locator('.dialogue-turn');
    const chinese = turns.first().locator('.dialogue-turn-text');
    const romanization = turns.first().locator('p.dialogue-pinyin');
    const translation = turns.first().locator('.dialogue-spanish');
    await expect(pinyin).toHaveAttribute('aria-pressed', 'true');
    await expect(spanish).toHaveAttribute('aria-pressed', 'false');
    await expect(chinese).toBeVisible();
    await expect(romanization).toBeVisible();
    await expect(translation).toBeHidden();
    if (scope === 'l4') {
      await expect(turns).toHaveCount(27);
      await expect(translation).toHaveText('Lin Na, ¿qué vas a hacer mañana?');
    }
    await spanish.click();
    await expect(translation).toBeVisible();
    await expect(romanization).toBeVisible();
    await pinyin.click();
    await expect(page.locator('.dialogue-reading-aids .pinyin-text:visible')).toHaveCount(0);
    await expect(translation).toBeVisible();
    await expect(chinese).toBeVisible();
    await spanish.click();
    await expect(translation).toBeHidden();
    await expect(chinese).toBeVisible();
    await pinyin.click();
    await expect(romanization).toBeVisible();
    await expect(page.locator('.dialogue-text .dialogue-pinyin').first()).toBeVisible();
    await expect(page.locator('.dialogue-text .dialogue-spanish').first()).toBeHidden();
    await spanish.click();
    await expect(page.locator('.dialogue-text .dialogue-spanish').first()).toBeVisible();
  });
}

test('legacy lesson 1 has the same defaults', async ({ page }) => {
  await page.goto('/lesson/1/dialogues');
  await expect(page.getByRole('button', { name: 'Pinyin', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.dialogue-spanish').first()).toBeHidden();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.locator('.dialogue-spanish').first()).toBeVisible();
});

const readingAidChanges = [
  { button: 'Español', pinyin: true, spanish: true },
  { button: 'Español', pinyin: true, spanish: false },
  { button: 'Pinyin', pinyin: false, spanish: false },
  { button: 'Pinyin', pinyin: true, spanish: false },
  { button: 'Mostrar pinyin y español', pinyin: true, spanish: true },
  { button: 'Ocultar pinyin y español', pinyin: false, spanish: false },
] as const;

for (const target of [
  { name: 'el turno que se está leyendo', selector: '#turn-DLG-L6-1-12' },
  { name: 'la frase de práctica que se está leyendo', selector: '.dialogue-text article' },
  { name: 'la frase de práctica al final en pantalla alta', selector: '.dialogue-text article', viewport: { width: 1440, height: 1000 } },
]) {
  test(`cambiar las ayudas conserva ${target.name} bajo la barra`, async ({ page, hasTouch }) => {
    test.skip(Boolean(target.viewport) && hasTouch, 'El límite inferior se reproduce en escritorio de 1440 × 1000.');
    if (target.viewport) await page.setViewportSize(target.viewport);
    await page.goto('/study/l6/dialogues');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const row = page.locator(target.selector).first();
    const chinese = row.locator('.dialogue-turn-text, h3');
    const controls = page.getByRole('region', { name: 'Ayudas para todos los diálogos', exact: true });
    await row.scrollIntoViewIfNeeded();
    await row.evaluate(element => {
      const toolbar = document.querySelector('.dialogue-reading-controls')!.getBoundingClientRect();
      window.scrollBy({ top: element.getBoundingClientRect().top - toolbar.bottom - 16, behavior: 'instant' });
    });
    await expect(controls).toBeInViewport();
    await expect(chinese).toBeInViewport();
    const initialTop = await row.evaluate(element => element.getBoundingClientRect().top);
    if (target.viewport) {
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight - window.scrollY)).toBeLessThanOrEqual(1);
    }

    for (const change of readingAidChanges) {
      await test.step(`${change.button}: pinyin ${change.pinyin}, español ${change.spanish}`, async () => {
        const button = controls.getByRole('button', { name: change.button, exact: true });
        if (hasTouch) await button.tap();
        else await button.click();
        await expect(controls.getByRole('button', { name: 'Pinyin', exact: true })).toHaveAttribute('aria-pressed', String(change.pinyin));
        await expect(controls.getByRole('button', { name: 'Español', exact: true })).toHaveAttribute('aria-pressed', String(change.spanish));
        await expect.poll(() => row.evaluate((element, top) =>
          Math.abs(element.getBoundingClientRect().top - top), initialTop)).toBeLessThanOrEqual(3);
        await expect(chinese).toBeInViewport();
        await expect(row.locator('p.dialogue-pinyin')).toBeVisible({ visible: change.pinyin });
        await expect(row.locator('.dialogue-spanish')).toBeVisible({ visible: change.spanish });
      });
    }
    if (target.viewport) {
      await chinese.getByRole('link', { name: /Abrir ficha de/ }).first().click();
      await expect(page.locator('#hanzi-detail-start')).toBeInViewport();
      await page.goBack();
      await expect(page).toHaveURL(url => url.pathname === '/study/l6/dialogues');
      await expect(controls.getByRole('button', { name: 'Pinyin', exact: true })).toHaveAttribute('aria-pressed', 'false');
      await expect(controls.getByRole('button', { name: 'Español', exact: true })).toHaveAttribute('aria-pressed', 'false');
      await expect.poll(() => row.evaluate((element, top) =>
        Math.abs(element.getBoundingClientRect().top - top), initialTop)).toBeLessThanOrEqual(3);
      await expect(chinese).toBeInViewport();
    }
  });
}

test('cambiar las ayudas al inicio conserva el encabezado y no desplaza la página', async ({ page, hasTouch }) => {
  await page.goto('/study/l6/dialogues');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const heading = page.getByRole('heading', { level: 1, name: /^对话\s*duìhuà\s*Diálogos$/ });
  const controls = page.getByRole('region', { name: 'Ayudas para todos los diálogos', exact: true });
  const initialTop = await heading.evaluate(element => element.getBoundingClientRect().top);
  for (const change of readingAidChanges) {
    const button = controls.getByRole('button', { name: change.button, exact: true });
    if (hasTouch) await button.tap();
    else await button.click();
    await expect(controls.getByRole('button', { name: 'Pinyin', exact: true })).toHaveAttribute('aria-pressed', String(change.pinyin));
    await expect(controls.getByRole('button', { name: 'Español', exact: true })).toHaveAttribute('aria-pressed', String(change.spanish));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
    expect(await heading.evaluate((element, top) => Math.abs(element.getBoundingClientRect().top - top), initialTop)).toBeLessThanOrEqual(1);
    await expect(heading).toBeInViewport();
  }
});

test('el teclado controla cada ayuda y el botón global sincroniza diálogos y frases', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'El teclado se comprueba en escritorio.');
  await page.goto('/study/l6/dialogues');
  const controls = page.getByRole('region', { name: 'Ayudas para todos los diálogos', exact: true });
  const pinyin = controls.getByRole('button', { name: 'Pinyin', exact: true });
  const spanish = controls.getByRole('button', { name: 'Español', exact: true });
  const firstTurn = page.locator('.dialogue-turn').first();
  const firstPhrase = page.locator('.dialogue-text article').first();

  await pinyin.focus();
  await page.keyboard.press('Space');
  await expect(pinyin).toBeFocused();
  await expect(pinyin).toHaveAttribute('aria-pressed', 'false');
  await expect(firstTurn.locator('p.dialogue-pinyin')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(spanish).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(spanish).toHaveAttribute('aria-pressed', 'true');
  await expect(firstTurn.locator('.dialogue-spanish')).toBeVisible();
  await expect(firstTurn.locator('p.dialogue-pinyin')).toBeHidden();

  const showAll = controls.getByRole('button', { name: 'Mostrar pinyin y español', exact: true });
  await showAll.focus();
  await page.keyboard.press('Enter');
  await expect(pinyin).toHaveAttribute('aria-pressed', 'true');
  await expect(spanish).toHaveAttribute('aria-pressed', 'true');
  for (const row of [firstTurn, firstPhrase]) {
    await expect(row.locator('p.dialogue-pinyin')).toBeVisible();
    await expect(row.locator('.dialogue-spanish')).toBeVisible();
  }

  const hideAll = controls.getByRole('button', { name: 'Ocultar pinyin y español', exact: true });
  await expect(hideAll).toBeFocused();
  await page.keyboard.press('Space');
  await expect(pinyin).toHaveAttribute('aria-pressed', 'false');
  await expect(spanish).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.dialogue-reading-aids .dialogue-pinyin:visible')).toHaveCount(0);
  await expect(page.locator('.dialogue-reading-aids .dialogue-spanish:visible')).toHaveCount(0);
  await expect(firstTurn.locator('.dialogue-turn-text')).toBeVisible();
  await expect(firstPhrase.getByRole('heading')).toBeVisible();
});

test('el encabezado y las ayudas caben en móvil al mostrar y ocultar todo', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Comprueba el diseño y los controles táctiles.');
  await page.goto('/study/l6/dialogues');
  const heading = page.getByRole('heading', { level: 1, name: /^对话\s*duìhuà\s*Diálogos$/ });
  const controls = page.getByRole('region', { name: 'Ayudas para todos los diálogos', exact: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: test.info().outputPath('dialogues-l6-default-390.png') });
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(heading).toBeVisible();
    for (const element of [heading, ...await controls.getByRole('button').all()]) {
      const bounds = await element.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    }
    await controls.getByRole('button', { name: 'Mostrar pinyin y español', exact: true }).tap();
    await expect(page.locator('.dialogue-turn .dialogue-spanish').first()).toBeVisible();
    await expect(page.locator('.dialogue-text .dialogue-spanish').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: test.info().outputPath(`dialogues-l6-${width}.png`) });
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
    await expect(controls).toBeInViewport();
    expect(await controls.evaluate(element => {
      const topbar = document.querySelector('.topbar')!.getBoundingClientRect();
      return element.getBoundingClientRect().top - topbar.bottom;
    })).toBeGreaterThanOrEqual(-1);
    await controls.getByRole('button', { name: 'Ocultar pinyin y español', exact: true }).tap();
    await expect(page.locator('.dialogue-reading-aids .dialogue-pinyin:visible')).toHaveCount(0);
    await expect(page.locator('.dialogue-reading-aids .dialogue-spanish:visible')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }
});

test('el cursor y el teclado revelan el tono de cada aparición de 谢', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'La interacción con el cursor se comprueba en escritorio.');
  await page.goto('/study/l1/dialogues');
  await page.getByRole('button', { name: 'Pinyin', exact: true }).click();
  const turn = page.locator('.dialogue-turn-text').filter({ hasText: '谢谢。你最近怎么样？' });
  const thanks = turn.getByRole('link', { name: 'Abrir ficha de 谢', exact: true });
  const tooltip = page.getByRole('tooltip');

  await thanks.first().hover();
  await expect(tooltip).toHaveText(/^xiè$/i);
  await thanks.nth(1).hover();
  await expect(tooltip).toHaveText(/^xie$/i);
  await turn.getByText('。', { exact: true }).hover();
  await expect(tooltip).toBeHidden();

  await thanks.first().focus();
  await page.keyboard.press('Tab');
  await expect(thanks.nth(1)).toBeFocused();
  await expect(tooltip).toHaveText(/^xie$/i);
  await page.keyboard.press('Shift+Tab');
  await expect(thanks.first()).toBeFocused();
  await expect(tooltip).toHaveText(/^xiè$/i);
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await expect(thanks.first()).toBeFocused();
});

test('las frases para practicar y la lección original permiten consultar un carácter', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'Comprueba el cursor en ambas vistas.');
  for (const route of ['/study/l1/dialogues', '/lesson/1/dialogues']) {
    await page.goto(route);
    await page.getByRole('button', { name: 'Pinyin', exact: true }).click();
    const greeting = page.locator('.dialogue-text article').first();
    await greeting.getByText('好', { exact: true }).hover();
    await expect(page.getByRole('tooltip')).toHaveText(/^hǎo$/i);
    await expect(greeting.locator('.dialogue-pinyin')).toBeHidden();
  }
});

test('en pantalla táctil se puede consultar un carácter y luego abrir su ficha', async ({ page, hasTouch, browserName }) => {
  test.skip(!hasTouch, 'Requiere pantalla táctil.');
  await page.goto('/study/l1/dialogues');
  await page.getByRole('button', { name: 'Pinyin', exact: true }).click();
  const glyph = page.locator('.dialogue-turn-text').first().getByRole('link', { name: 'Abrir ficha de 好', exact: true });
  await glyph.scrollIntoViewIfNeeded();
  const bounds = await glyph.boundingBox();
  if (!bounds) throw new Error('El carácter no está visible');
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  const tooltip = page.getByRole('tooltip');

  if (browserName === 'chromium') {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await expect(tooltip).toHaveText(/^hǎo$/i);
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  } else {
    // Playwright solo expone el toque corto nativo en WebKit.
    const touch = { pointerType: 'touch', pointerId: 4, isPrimary: true, clientX: x, clientY: y };
    await glyph.dispatchEvent('pointerdown', { ...touch, button: 0, buttons: 1 });
    // WebKit puede enviar movimientos del ratón mientras el dedo sigue pulsando.
    await glyph.dispatchEvent('pointermove', { pointerType: 'mouse', pointerId: 1, clientX: x - 20, clientY: y });
    await expect(tooltip).toHaveText(/^hǎo$/i);
    await glyph.dispatchEvent('pointerup', { ...touch, button: 0, buttons: 0 });
    await glyph.dispatchEvent('click', { detail: 1, button: 0 });
  }
  await expect(page).toHaveURL(/\/study\/l1\/dialogues$/);
  await glyph.tap();
  await expect(page.locator('#hanzi-detail-start')).toHaveAttribute('data-character', '好');
});

test('Atrás desde Hanzi recupera el turno o la frase y sus ayudas de lectura', async ({ page }) => {
  const dialogues = '/study/l4/dialogues';
  await page.goto(dialogues);
  const pinyin = page.getByRole('button', { name: 'Pinyin', exact: true });
  const spanish = page.getByRole('button', { name: 'Español', exact: true });
  await pinyin.click();
  await spanish.click();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  for (const row of [page.locator('.dialogue-turn').nth(16), page.locator('.dialogue-text article').first()]) {
    const glyph = row.getByRole('link', { name: /Abrir ficha de/ }).first();
    await glyph.evaluate(element => {
      window.scrollBy({ top: element.getBoundingClientRect().top - 220, behavior: 'instant' });
    });
    await expect(glyph).toBeInViewport();
    const initialTop = await glyph.evaluate(element => element.getBoundingClientRect().top);
    const character = await glyph.innerText();
    await glyph.click();
    await expect(page.locator('#hanzi-detail-start')).toHaveAttribute('data-character', character);
    await expect(page.locator('#hanzi-detail-start')).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL(url => url.pathname === dialogues);
    await expect.poll(async () => {
      const currentTop = await glyph.evaluate(element => element.getBoundingClientRect().top);
      return Math.abs(currentTop - initialTop);
    }).toBeLessThanOrEqual(3);
    await expect(pinyin).toHaveAttribute('aria-pressed', 'false');
    await expect(spanish).toHaveAttribute('aria-pressed', 'true');
  }

  const practiceGlyph = page.locator('.dialogue-text article').first().getByRole('link').first();
  const practiceTop = await practiceGlyph.evaluate(element => element.getBoundingClientRect().top);
  await page.goForward();
  await expect(page.locator('#hanzi-detail-start')).toBeInViewport();
  await page.goBack();
  await expect(spanish).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => practiceGlyph.evaluate((element, top) =>
    Math.abs(element.getBoundingClientRect().top - top), practiceTop)).toBeLessThanOrEqual(3);

  await page.goForward();
  await expect(page.locator('#hanzi-detail-start')).toBeInViewport();
  await page.goto(dialogues);
  await expect(pinyin).toHaveAttribute('aria-pressed', 'true');
  await expect(spanish).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('heading', { level: 1, name: /^对话\s*duìhuà\s*Diálogos$/ })).toBeInViewport();
});
