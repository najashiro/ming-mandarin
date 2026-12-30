// Shuffle each group once before repeating any action. The seed only controls
// our choices, never the game clock, the rewards or the players' random IDs.
function sampler(seed) {
  let state = seed;
  return (items) => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((state / 4294967296) * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
}

// Hit-test the actual centre of on-screen controls. A modal can intentionally
// cover the street so only call this when back in free movement.
export async function obstructed(page) {
  return page.locator('.mw-out button:visible:not([disabled]), .mw-out .mw-stick').evaluateAll((nodes) => {
    const label = (el) =>
      el?.getAttribute('aria-label') || el?.innerText?.trim().slice(0, 60) || 'otro elemento';
    const issues = [];
    // A tap near the edge must work even when both centres are still clear.
    const venue = nodes.find((el) => el.matches('.av-place'));
    const mission = nodes.find((el) => el.matches('.mw-go'));
    if (venue && mission) {
      const a = venue.getBoundingClientRect();
      const b = mission.getBoundingClientRect();
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
        issues.push(`«${label(venue)}» y «${label(mission)}» se superponen en ${innerWidth} × ${innerHeight}.`);
      }
    }
    for (const el of nodes) {
      const { width, height, x, y } = el.getBoundingClientRect();
      const cx = x + width / 2,
        cy = y + height / 2;
      const onTop = document.elementFromPoint(cx, cy);
      if (el.contains(onTop)) continue;
      const target = onTop?.closest('button,[role="group"]');
      const detail = onTop
        ? 'el toque llega a «' + label(target) + '»'
        : 'el centro queda fuera de la pantalla';
      issues.push(
        '«' +
          label(el) +
          '» no recibe el toque en el centro. En ' +
          innerWidth +
          ' × ' +
          innerHeight +
          ', ' +
          detail +
          '.',
      );
    }
    return issues;
  });
}

export async function runExplore({ page, step, snap, expect, issue, seed, steps, loadWorld }) {
  const mix = sampler(seed);
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const tap = (name) => button(name).tap();
  const close = () => tap('Cerrar');
  const settings = [
    [390, 710],
    [852, 294],
    [320, 568],
    [667, 269],
    [360, 640],
    [568, 236],
    [430, 778],
  ];
  const actions = [
    [
      'Consultar el mapa',
      async () => {
        await tap('Mapa y misiones');
        await expect(page.getByRole('img', { name: 'Tu ubicación' })).toBeVisible();
        await close();
      },
    ],
    [
      'Abrir la invitación en la mochila',
      async () => {
        await tap('Mochila');
        await tap('Invitación');
        await close();
      },
    ],
    [
      'Consultar los controles en español',
      async () => {
        await tap('Ayuda en español');
        await expect(page.locator('.mw-guide')).toBeVisible();
        await close();
      },
    ],
    [
      'Cambiar de cámara',
      async () => {
        const cam = button(/^Cambiar a .* persona$/);
        const before = await cam.getAttribute('aria-pressed');
        await cam.tap();
        await expect(cam).toHaveAttribute('aria-pressed', String(before !== 'true'));
      },
    ],
    [
      'Consultar la sala',
      async () => {
        await tap('Compañeros en línea');
        await expect(page.locator('.mw-roster')).toContainText('MingBotA');
        await tap('Volver a la calle');
      },
    ],
    [
      'Practicar una frase con ayuda',
      async () => {
        await tap('Hablar con compañeros');
        const line = page.locator('[data-phrase]').first();
        await expect(line.locator('small')).toHaveCount(0);
        await tap('Ayuda en español');
        await expect(line.locator('[lang="es"]')).toBeVisible();
        await line.tap();
        await close();
      },
    ],
    [
      'Usar un gesto',
      async () => {
        await tap('Gestos y foto');
        await page.locator('.av-wheel button').filter({ hasText: 'Saludar' }).tap();
        await expect(page.locator('.av-wheel')).toBeHidden();
      },
    ],
    [
      'Abrir y cerrar el club',
      async () => {
        await tap('Duelos y juegos');
        await expect(button('Trabajos y retos')).toBeVisible();
        await close();
      },
    ],
  ];
  async function resize([width, height]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
    // ScreenGuide waits 350 ms for the iOS toolbar before showing its tip.
    await page.waitForTimeout(480);
    const dismiss = button('Cerrar aviso de pantalla completa');
    if (await dismiss.isVisible()) await dismiss.tap();
  }
  async function checkStreet() {
    await expect(page.locator('.mw-out .mw-stick')).toBeVisible();
    await expect(button('Compañeros en línea')).toHaveAttribute('data-count', '1');
    const problems = await obstructed(page);
    if (!problems.length) return;
    await page.waitForTimeout(320);
    const again = await obstructed(page);
    for (const problem of problems) if (again.includes(problem)) issue(page, problem);
  }

  let sizes = [],
    deck = [];
  for (let n = 0; n < steps; n++) {
    if (!sizes.length) sizes = mix(settings);
    if (!deck.length) deck = mix(actions);
    const size = sizes.pop(),
      [name, action] = deck.pop();
    await step(name + ' · ' + size.join(' × '), async () => {
      await resize(size);
      await action();
      await checkStreet();
    });
  }

  const { venueNames } = await loadWorld('city');
  for (const venue of Object.values(venueNames)) {
    await step('Club → Avenida de Pekín → ' + venue + ' · girar con la llamada pendiente', async () => {
      await resize([390, 710]);
      await tap('Duelos y juegos');
      await tap(/Avenida de Pekín/);
      await tap(venue);
      const door = page.locator('button.av-place');
      await expect(door).toHaveText(venue);
      await checkStreet();
      if (venue === 'Cine') await snap(page, 'Puerta del cine en vertical');
      for (const size of [
        [844, 390],
        [568, 236],
        [667, 269],
        [852, 294],
      ]) {
        await resize(size);
        await expect(door).toBeVisible();
        await checkStreet();
      }
      // Only if the centre is covered by the box office button, confirm what
      // a real, unforced tap does. Never send blind taps to other controls.
      if (venue === 'Cine') {
        const point = await button('Contestar a Song Hua').evaluate((el) => {
          const r = el.getBoundingClientRect(),
            x = r.x + r.width / 2,
            y = r.y + r.height / 2;
          return document.elementFromPoint(x, y)?.closest('button.av-place') ? { x, y } : null;
        });
        if (point) {
          await snap(page, 'Incidencia · La llamada queda debajo del botón del cine');
          await page.touchscreen.tap(point.x, point.y);
          await expect(button('B4')).toBeVisible();
          await expect(page.locator('.mw-dialogue')).toBeHidden();
          issue(
            page,
            'Se confirmó con un toque en el centro de la llamada. Se abrió la selección de butacas en lugar del diálogo.',
          );
          await snap(page, 'Resultado del toque en la llamada');
          await close();
        } else {
          await snap(page, 'Cine y llamada en horizontal');
          await tap('Contestar a Song Hua');
          await expect(page.locator('.mw-call[data-turn="call"]')).toBeVisible();
          await close();
          await door.tap();
          await expect(button('B4')).toBeVisible();
          await close();
        }
      }
    });
  }
  await step('Volver a vertical y comprobar que se puede usar el mapa', async () => {
    await resize([390, 710]);
    await tap('Mapa y misiones');
    await expect(page.getByRole('img', { name: 'Tu ubicación' })).toBeVisible();
    await close();
    await checkStreet();
  });
}
