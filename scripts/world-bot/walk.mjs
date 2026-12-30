// Walk through the public UI. Position is read from the map, never from the 3D engine.
export async function runWalk({ page, step, snap, expect, loadWorld }) {
  const { avatarLineSource } = await loadWorld('avatar-voice');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const tap = (name) => button(name).tap();
  const map = page.getByRole('dialog', { name: 'Mapa de Pekín' });
  const marker = map.getByRole('img', { name: 'Tu ubicación' });
  const stick = page.getByRole('group', { name: 'Palanca para caminar' });
  const portrait = page.viewportSize();
  const dialogue = page.locator('.mw-dialogue');
  const prompt = dialogue.locator('.mw-utterance');
  const position = async () => {
    await tap('Mapa y misiones');
    await expect(marker).toBeVisible();
    return marker.evaluate((el) => ({ z: Number(el.dataset.z), top: parseFloat(el.style.top) }));
  };

  await step('Abrir el mapa, caminar con la palanca y comprobar que la flecha avanza', async () => {
    await expect(map).toHaveCount(0);
    const start = await position();
    await tap('Cerrar');
    await expect(stick).toBeInViewport({ ratio: 0.98 });
    const box = await stick.boundingBox();
    if (!box) throw Error('La palanca desapareció al volver a la calle.');
    const x = box.x + box.width / 2;
    // Playwright's touchscreen only supports taps. Drag with a real pointer so
    // the game's hit testing, pointer capture and release all run normally.
    await page.mouse.move(x, box.y + box.height / 2);
    await page.mouse.down();
    try {
      await page.mouse.move(x, box.y + box.height * 0.12, { steps: 3 });
      await page.waitForTimeout(750); // Distance is a function of how long the joystick is held.
    } finally {
      await page.mouse.up();
    }
    const end = await position();
    expect(end.z, 'La palanca no movió al personaje hacia delante').toBeLessThan(start.z - 0.2);
    expect(end.top, 'El marcador visual se quedó en el mismo sitio').toBeLessThan(start.top);
    await snap(page, 'Ubicación después de caminar');
    await tap('Cerrar');
    await expect(map).toHaveCount(0);
  });

  await step('Pasar a primera persona, girar a horizontal y volver a tercera persona', async () => {
    await tap('Cambiar a primera persona');
    await expect(button('Cambiar a tercera persona')).toBeVisible();
    await page.setViewportSize({ width: 844, height: 294 });
    const landscape = () => page.locator('.mw-canvas').evaluate((el) => el.width > el.height);
    await expect.poll(landscape).toBe(true);
    await expect(stick).toBeInViewport({ ratio: 0.98 });
    await expect(button('Mapa y misiones')).toBeInViewport({ ratio: 0.98 });
    await snap(page, 'Primera persona en horizontal');
    const dismiss = button('Cerrar aviso de pantalla completa');
    if (await dismiss.isVisible()) await dismiss.tap();
    await tap('Cambiar a tercera persona');
    await page.setViewportSize(portrait);
    await expect.poll(landscape).toBe(false);
    await expect(button('Cambiar a primera persona')).toBeInViewport({ ratio: 0.98 });
    await expect(page.locator('.mw-screen-tip')).toBeHidden();
  });

  const voices = new Set();
  const trackAudio = (response) => {
    const path = new URL(response.url()).pathname;
    if (response.ok() && path.startsWith('/audio/')) voices.add(path);
  };
  page.on('response', trackAudio);
  try {
    await step('Viajar a la universidad y mostrar pinyin y español solo al pedir ayuda', async () => {
      await tap('Mapa y misiones');
      await map.locator('[data-mission="intro"]').tap();
      await map.locator('.mw-travel').tap();
      await tap('Conocer a Ma Dawei');
      await expect(dialogue).toHaveAttribute('data-turn', 'intro');
      await expect(prompt.locator('.mw-words strong')).toHaveText(/\p{Script=Han}/u);
      await expect(dialogue.locator('.mw-help-text')).toHaveCount(0);
      await tap('Mostrar pinyin');
      await expect(prompt.locator('[lang="zh-Latn"]')).toBeVisible();
      await expect(prompt.locator('[lang="es"]')).toHaveCount(0);
      await tap('Mostrar español');
      await expect(prompt.locator('[lang="es"]')).toBeVisible();
      await tap('Ocultar ayudas');
      await expect(dialogue.locator('.mw-help-text')).toHaveCount(0);
      await expect.poll(() => voices.has('/audio/world/npc/introHello.mp3')).toBe(true);
    });

    await step('Saludar, comprobar el audio del jugador y leer los dos últimos mensajes', async () => {
      await dialogue.locator('[data-reply="hi"]').tap();
      const selected = dialogue.locator('.mw-choice.is-selected [data-reply="hi"]');
      await expect(selected).toBeDisabled();
      await expect(dialogue).toHaveAttribute('data-turn', 'introName', { timeout: 16_000 });
      await expect(page.locator('.mw-warning')).toHaveCount(0);
      expect(voices.has(avatarLineSource('hi', 0)), 'Faltó el saludo de Marin para el avatar 1').toBe(true);
      const history = dialogue.locator('.mw-history li:visible');
      await expect(history).toHaveCount(2);
      await expect(history.first()).toHaveAttribute('data-role', 'npc');
      await expect(history.last()).toHaveAttribute('data-role', 'player');
      await expect(history.last()).toHaveAttribute('data-line', 'hi');
      await snap(page, 'Conversación en el campus');
    });

    await step(
      'Completar la presentación de las lecciones 1 y 2 y verificar el progreso en el mapa',
      async () => {
        for (const [reply, next] of [
          ['mary', 'introCountry'],
          ['peru', 'introStudy'],
          ['alsoChinese', 'introMeet'],
        ]) {
          await dialogue.locator('[data-reply="' + reply + '"]').tap();
          await expect(dialogue).toHaveAttribute('data-turn', next, { timeout: 16_000 });
          await expect(page.locator('.mw-warning')).toHaveCount(0);
          const history = dialogue.locator('.mw-history li:visible');
          await expect(history).toHaveCount(2);
          await expect(history.last()).toHaveAttribute('data-line', reply);
        }
        await dialogue.locator('[data-reply="gladToo"]').tap();
        await expect(dialogue).toBeHidden({ timeout: 16_000 });
        await expect(page.locator('.mw-warning')).toHaveCount(0);
        await expect(page.locator('.mw')).toHaveAttribute('data-stage', '1');
        await tap('Mapa y misiones');
        await expect(map.locator('[data-mission="intro"] .is-done')).toBeVisible();
        await expect(map.locator('.mw-journey-meter')).toContainText('1/8');
        await tap('Cerrar');
        await expect(stick).toBeVisible();
      },
    );
  } finally {
    page.off('response', trackAudio);
  }
}
