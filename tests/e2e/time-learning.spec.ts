import { expect, test, type Page } from '@playwright/test';
import { timeTokens } from '../../data/time-game';

const normalOrder = timeTokens.map(token => token.hanzi);

async function openTimeGame(page: Page, entry: 'direct' | 'catalog' = 'direct') {
  const events: Array<{ eventType: string; contentId: string; correct?: boolean }> = [];
  await page.route('**/api/analytics/collect', route => {
    const event = route.request().postDataJSON();
    if (event.contentId?.startsWith('hora:')) events.push(event);
    return route.fulfill({ status: 202, json: { recorded: true } });
  });
  await page.clock.install();
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () {
      window.setTimeout(() => this.dispatchEvent(new Event('ended')), 20);
      return Promise.resolve();
    };
  });
  await page.route('**/api/games/time', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ token: 'time-learning-test-token' }),
  }));
  await page.goto(entry === 'catalog' ? '/study/l4/games' : '/study/l4/games?game=hora');
  await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
  // Fijar los relojes después de que React haya creado sus identificadores de eventos.
  await page.evaluate(() => { Math.random = () => 0; });
  if (entry === 'catalog') await page.locator('[data-game="hora"]').getByRole('button', { name: /Jugar/ }).click();
  await expect(page.locator('.time-start')).toBeVisible();
  return events;
}

async function addAnswer(page: Page, tokens: string[]) {
  for (const token of tokens) await page.getByRole('button', { name: `Añadir ${token}`, exact: true }).click();
}

test('la práctica permite elegir 10, 20 o 30 preguntas y el reto conserva su límite de tiempo', async ({ page }) => {
  await openTimeGame(page);
  const option = (count: number) => page.getByRole('button', { name: `${count} preguntas`, exact: true });
  for (const count of [10, 20, 30]) {
    await expect(option(count)).toHaveAttribute('aria-pressed', String(count === 10));
  }
  await page.getByRole('button', { name: /Reto · 4 min/ }).click();
  await expect(page.getByRole('button', { name: /^\d+ preguntas$/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Practicar/ }).click();
  await option(30).click();
  await expect(option(30)).toHaveAttribute('aria-pressed', 'true');
  await expect(option(10)).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: /Comenzar/ }).click();
  await expect(page.locator('.time-hud')).toContainText('Pregunta 1 de 30');
  await expect(page.locator('.time-hud')).toContainText('Quedan 29 más');
  await expect(page.locator('.time-hud')).not.toContainText('puntos');
  await addAnswer(page, ['一', '点']);
  await page.getByRole('button', { name: /Confirmar/ }).click();
  await expect(page.locator('.time-hud')).toContainText('Pregunta 2 de 30');
  await expect(page.locator('.time-hud')).toContainText('Quedan 28 más');
});

for (const lastCorrect of [true, false]) {
  test(`la práctica termina con 10 preguntas y cuenta el último ${lastCorrect ? 'acierto' : 'error'}`, async ({ page }) => {
    const events = await openTimeGame(page, lastCorrect ? 'catalog' : 'direct');
    expect(events).toHaveLength(0);
    await page.getByRole('button', { name: /Comenzar/ }).click();
    await expect.poll(() => events.map(event => event.eventType)).toEqual(['game_started']);
    expect(events[0].contentId).toBe('hora:l4');
    const result = page.locator('.time-result');
    for (let n = 1; n <= 10; n++) {
      await expect(page.locator('.time-hud')).toContainText(`Pregunta ${n} de 10`);
      if (n === 10) await expect(page.locator('.time-hud')).toContainText('Última pregunta');
      const correct = n <= 2 || (n === 10 && lastCorrect);
      await addAnswer(page, correct ? ['一', '点'] : ['差']);
      await page.getByRole('button', { name: /Confirmar/ }).click();
      if (!correct) {
        await expect(page.locator('.time-correction')).toBeVisible();
        await expect(result).toHaveCount(0);
        await page.getByRole('button', { name: n === 10 ? /Ver resultado/ : /Continuar/ }).click();
      }
    }
    await expect(result).toContainText(`Acertaste ${lastCorrect ? 3 : 2} de 10`);
    await expect(result).not.toContainText(/puntos|ranking/i);
    await expect.poll(() => events.filter(event => event.eventType === 'game_completed')).toHaveLength(1);
    expect(events.find(event => event.eventType === 'game_completed')?.contentId).toBe('hora:l4');
    const exercises = events.filter(event => event.eventType === 'exercise_completed');
    expect(exercises).toHaveLength(10);
    expect(exercises.filter(event => event.correct)).toHaveLength(lastCorrect ? 3 : 2);
    expect(exercises.map(event => event.contentId)).toEqual(Array.from({ length: 10 }, (_, i) => `hora:l4:level-1:practice:reloj-${i + 1}`));
    // El azar fijo repite la hora, pero cada pregunta fallada cuenta por separado.
    const review = result.getByRole('button', { name: /Repasar errores/ });
    await expect(review).toContainText(lastCorrect ? '7' : '8');
    if (lastCorrect) {
      await review.click();
      for (let i = 1; i <= 7; i++) {
        await expect(page.locator('.time-hud')).toContainText(`Repaso ${i} de 7`);
        await addAnswer(page, ['一', '点']);
        await page.getByRole('button', { name: /Confirmar/ }).click();
      }
      await expect(result).toContainText('Corregiste 7 de 7');
      await expect(result).toContainText('Acertaste 3 de 10');
      await expect(review).toHaveCount(0);
    }
    await result.getByRole('button', { name: 'Jugar otra vez' }).click();
    await page.getByRole('button', { name: /Comenzar/ }).click();
    await expect(page.locator('.time-hud')).toContainText('Pregunta 1 de 10');
    await expect.poll(() => events.filter(event => event.eventType === 'game_started')).toHaveLength(2);
    expect(events).toHaveLength(13); // El repaso no añade partidas ni ejercicios.
  });
}

test('tocar el último carácter lo borra y el modo normal mantiene el orden de las opciones', async ({ page, hasTouch }) => {
  await openTimeGame(page);
  await page.getByRole('button', { name: /Comenzar/ }).click();
  const palette = page.locator('.time-palette button');
  const answer = page.locator('.time-answer .font-hanzi');
  await expect(palette).toHaveText(normalOrder);
  await addAnswer(page, ['一', '点', '点']);
  await page.getByRole('button', { name: /Borrar/ }).click();
  await expect(answer).toHaveText(['一', '点']);
  if (hasTouch) await answer.last().tap();
  else await answer.last().click();
  await expect(answer).toHaveText(['一']);
  await answer.last().click();
  await expect(page.getByRole('button', { name: /Borrar/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Confirmar/ })).toBeDisabled();
  await expect(palette).toHaveText(normalOrder);
});

test('Avanzado edita cada forma por separado y mezcla todas las opciones solo al cambiar de ronda', async ({ page }) => {
  await openTimeGame(page);
  await page.getByRole('switch', { name: 'Modo avanzado' }).click();
  await page.getByRole('button', { name: /Reto · 4 min/ }).click();
  await page.getByRole('button', { name: /Comenzar/ }).click();
  const palette = page.locator('.time-palette button');
  await expect(palette).toHaveCount(normalOrder.length);
  const firstOrder = await palette.allTextContents();
  expect(firstOrder).not.toEqual(normalOrder);
  expect([...firstOrder].sort()).toEqual([...normalOrder].sort());

  // Si se volviera a mezclar al editar, el orden cambiaría antes de confirmar.
  await page.evaluate(() => { Math.random = () => 0.42; });
  const first = page.locator('.time-answer').first();
  const second = page.locator('.time-answer').last();
  await addAnswer(page, ['一', '点', '十', '五', '分']);
  await second.click();
  await addAnswer(page, ['一', '点', '一', '刻', '差']);
  await first.locator('.font-hanzi').first().click();
  await expect(first).toHaveClass(/active/);
  await expect(first).toHaveAttribute('aria-label', 'Forma 1: 一点十五分');
  await second.locator('.font-hanzi').last().click();
  await expect(second).toHaveClass(/active/);
  await expect(second).toHaveAttribute('aria-label', 'Forma 2: 一点一刻');
  await expect(first).toHaveAttribute('aria-label', 'Forma 1: 一点十五分');
  await page.getByRole('button', { name: 'Abrir ayuda del juego de la hora' }).click();
  await page.clock.fastForward(2_000);
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  await expect(palette).toHaveText(firstOrder);

  await page.getByRole('button', { name: /Confirmar/ }).click();
  await expect(first).toHaveAttribute('aria-label', 'Forma 1: vacía');
  const nextOrder = await palette.allTextContents();
  expect(nextOrder).not.toEqual(firstOrder);
  expect([...nextOrder].sort()).toEqual([...normalOrder].sort());
});

test('la ayuda enseña un ejemplo fijo sin revelar el ejercicio actual', async ({ page }) => {
  await openTimeGame(page);
  await expect(page.getByRole('button', { name: /Practicar/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Comenzar/ }).click();
  await expect(page.locator('.time-clock')).toHaveAttribute('aria-label', 'Reloj 1:00');
  await page.getByRole('button', { name: 'Abrir ayuda del juego de la hora' }).click();
  const help = page.getByRole('dialog', { name: '帮助' });
  await expect(help.locator('.time-help-answer')).toContainText('Ejemplo · 9:30');
  await expect(help.locator('.time-help-answer')).toContainText('现在九点半');
  await expect(help.locator('.time-help-answer')).not.toContainText('现在一点');
  await help.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.locator('.time-hud')).toContainText('Pregunta 1 de 10');
  await expect(page.getByRole('button', { name: 'Abrir ayuda del juego de la hora' })).toBeFocused();
});

test('en el reto la ayuda informa del tiempo y no detiene el reloj', async ({ page }) => {
  await openTimeGame(page);
  await page.getByRole('button', { name: /Reto · 4 min/ }).click();
  await page.getByRole('button', { name: /Comenzar/ }).click();
  await page.getByRole('button', { name: 'Abrir ayuda del juego de la hora' }).click();
  const help = page.getByRole('dialog', { name: '帮助' });
  await expect(help).toContainText('El tiempo sigue corriendo mientras consultas la ayuda.');
  await page.clock.fastForward(30_000);
  await expect(page.locator('.time-timer')).toHaveText(/3:[0-3]\d/);
  await help.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.clock.fastForward(211_000);
  await expect(page.getByRole('heading', { name: 'Tu resultado', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Repasar errores/ })).toHaveCount(0);
});

test('el repaso conserva los relojes fallados y permite corregirlos sin cambiar los puntos del reto', async ({ page }) => {
  await openTimeGame(page);
  await page.getByRole('button', { name: /Reto · 4 min/ }).click();
  await page.getByRole('button', { name: /Comenzar/ }).click();
  const clock = page.locator('.time-clock');
  const result = page.locator('.time-result');
  const review = result.getByRole('button', { name: /Repasar errores/ });
  const answer = async (text: string) => {
    await addAnswer(page, [...text]);
    await page.getByRole('button', { name: /Confirmar/ }).click();
  };
  const checkClock = async (step: string, label: string, style: string) => {
    await expect(page.locator('.time-hud')).toContainText(`Repaso ${step}`);
    await expect(clock).toHaveAttribute('aria-label', label);
    await expect(clock).toHaveClass(style);
    await expect(page.locator('.time-answer')).toHaveAttribute('aria-label', 'Forma 1: vacía');
  };

  await expect(clock).toHaveAttribute('aria-label', 'Reloj 1:00');
  const firstStyle = await clock.evaluate(element => element.classList.value);
  await answer('差');
  await page.getByRole('button', { name: /Continuar/ }).click();
  await page.evaluate(() => { Math.random = () => 0.75; });
  await answer('一点');
  await expect(clock).toHaveAttribute('aria-label', 'Hora 10:00');
  const lastStyle = await clock.evaluate(element => element.classList.value);
  await answer('差');
  await page.clock.fastForward(241_000);
  await page.getByRole('button', { name: /Continuar/ }).click();
  await expect(result).toContainText('5 puntos');
  await expect(review).toContainText('2');

  await page.evaluate(() => { Math.random = () => 0.4; });
  await review.click();
  await page.clock.fastForward(241_000);
  await expect(page.locator('.time-timer')).toHaveCount(0);
  await checkClock('1 de 2', 'Reloj 1:00', firstStyle);
  await answer('一点');
  await checkClock('2 de 2', 'Hora 10:00', lastStyle);
  await answer('差');
  await page.getByRole('button', { name: /Ver resultado/ }).click();
  await expect(result).toContainText('Corregiste 1 de 2');
  await expect(result).toContainText('5 puntos');
  await expect(review).toContainText('1');
  await review.click();
  await checkClock('1 de 1', 'Hora 10:00', lastStyle);
  await answer('十点');
  await expect(result).toContainText('Corregiste 1 de 1');
  await expect(result).toContainText('5 puntos');
  await expect(review).toHaveCount(0);
});

test('el repaso avanzado permite comparar y volver a escribir dos formas distintas', async ({ page }) => {
  const events = await openTimeGame(page);
  await page.getByRole('switch', { name: 'Modo avanzado' }).click();
  await page.getByRole('button', { name: /Reto · 4 min/ }).click();
  await page.getByRole('button', { name: /Comenzar/ }).click();
  const palette = page.locator('.time-palette button');
  const order = await palette.allTextContents();
  const pair = async (second: string) => {
    await addAnswer(page, [...'一点十五分']);
    await page.locator('.time-answer').last().click();
    await addAnswer(page, [...second]);
    await page.getByRole('button', { name: /Confirmar/ }).click();
  };
  await pair('一点十五');
  await page.clock.fastForward(241_000);
  await page.getByRole('button', { name: /Continuar/ }).click();
  await page.getByText('Ver respuestas y correcciones').click();
  const mistake = page.locator('.time-mistakes article');
  await expect(mistake).toHaveCount(1);
  await expect(mistake.locator('.time-submitted .font-hanzi')).toHaveText(['一点十五分', '一点十五']);
  await expect(mistake).toContainText('Usaste la misma forma dos veces.');
  await expect(mistake.getByRole('button', { name: 'Escuchar 一点一刻' })).toBeVisible();
  await page.getByRole('button', { name: /Repasar errores/ }).click();
  await expect(page.locator('.time-hud')).toContainText('Repaso 1 de 1');
  await expect(page.locator('.time-answer .placeholder')).toHaveCount(2);
  await expect(palette).toHaveCount(normalOrder.length);
  await expect(palette).not.toHaveText(order);
  await pair('一点一刻');
  await expect(page.locator('.time-result')).toContainText('Corregiste 1 de 1');
  await expect(page.locator('.time-result')).toContainText('0 puntos');
  await expect(page.locator('.time-mistakes')).toHaveCount(0);
  expect(events.map(event => event.eventType)).toEqual(['game_started', 'exercise_completed', 'game_completed']);
  expect(events[1]).toMatchObject({ contentId: 'hora:l4:level-2:challenge:reloj-1', correct: false });
});

test('el reto conserva la corrección hasta Continuar, incluso al terminar el tiempo', async ({ page }) => {
  await openTimeGame(page);
  await page.getByRole('button', { name: /Reto · 4 min/ }).click();
  await page.getByRole('button', { name: /Comenzar/ }).click();
  await addAnswer(page, ['差']);
  await page.getByRole('button', { name: /Confirmar/ }).click();
  const correction = page.locator('.time-correction');
  await expect(correction).toContainText('Respuestas correctas');
  await expect(correction).toContainText('一点');
  await expect(correction.getByRole('button', { name: 'Escuchar 一点', exact: true })).toBeVisible();
  await page.clock.fastForward(2_000);
  await expect(correction).toBeVisible();
  await page.getByRole('button', { name: /Continuar/ }).click();
  await expect(correction).toHaveCount(0);
  await expect(page.locator('.time-answer')).toHaveAttribute('aria-label', 'Forma 1: vacía');
  await addAnswer(page, ['差']);
  await page.getByRole('button', { name: /Confirmar/ }).click();
  await page.clock.fastForward(241_000);
  await expect(correction).toContainText('Puedes revisar la respuesta antes de continuar a tu resultado.');
  await expect(page.locator('.time-timer')).toHaveText('0:00');
  await expect(page.locator('.time-result')).toHaveCount(0);
  await page.getByRole('button', { name: /Continuar/ }).click();
  await expect(page.getByRole('heading', { name: 'Tu resultado', exact: true })).toBeVisible();
  await expect(page.locator('.time-result')).toContainText('0 puntos');
});

test('Avanzado explica por qué dos variantes numéricas no son dos construcciones', async ({ page }) => {
  await openTimeGame(page);
  await page.getByRole('switch', { name: 'Modo avanzado' }).click();
  await page.getByRole('button', { name: '20 preguntas' }).click();
  await page.getByRole('button', { name: /Comenzar/ }).click();
  await expect(page.locator('.time-hud')).toContainText('Pregunta 1 de 20');
  await addAnswer(page, ['一', '点', '十', '五', '分']);
  await page.locator('.time-answer').nth(1).click();
  await addAnswer(page, ['一', '点', '十', '五']);
  const palette = page.locator('.time-palette button');
  const order = await palette.allTextContents();
  await page.getByRole('button', { name: /Confirmar/ }).click();
  await expect(page.locator('.time-correction')).toContainText('Las dos respuestas son correctas, pero usan la misma forma.');
  await expect(page.locator('.time-correction')).toContainText('En el modo avanzado necesitas dos construcciones diferentes.');
  await expect(page.locator('.time-correction')).toContainText('一点一刻');
  await expect(page.getByRole('button', { name: 'Quitar 分 de la forma 1' })).toBeDisabled();
  await expect(page.locator('.time-game')).not.toContainText('HARD');
  await page.getByRole('button', { name: /Continuar/ }).click();
  await expect(page.locator('.time-hud')).toContainText('Pregunta 2 de 20');
  await expect(palette).toHaveCount(normalOrder.length);
  await expect(palette).not.toHaveText(order);
});
