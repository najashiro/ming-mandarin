const tap = (p, name) => p.getByRole('button', { name, exact: true }).tap();
const own = (p) => p.locator('.mw-reaction-self');
const seen = (p) => p.locator('.mw-peer .mw-reaction');

export async function runGestures({ page, partner, expect, step, snap, loadWorld }) {
  const { gestures, gestureMs } = await loadWorld('gestures');
  const people = [page, partner];
  const noBadge = async (p) => {
    await expect(
      p.locator('.mw-reaction:visible'),
      'El gesto debe desaparecer sin dejar residuos',
    ).toHaveCount(0, { timeout: gestureMs + 1500 });
  };
  async function perform(sender, id, first = false) {
    const receiver = sender === page ? partner : page;
    const [, glyph, label] = gestures.find(([key]) => key === id);
    await tap(sender, 'Gestos y foto');
    await tap(sender, label);
    await expect(sender.locator('.av-wheel')).toBeHidden();
    await Promise.all(
      [own(sender), seen(receiver)].map(async (badge) => {
        await expect(badge).toHaveAttribute('data-gesture', id, { timeout: gestureMs });
        await expect(badge).toHaveText(glyph);
        await expect(badge).toBeInViewport({ ratio: 0.92 });
        expect(await badge.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
      }),
    );
    await expect(own(sender)).toHaveAttribute('aria-label', 'Tú · ' + label);
    await expect(seen(receiver)).toHaveAttribute(
      'aria-label',
      (sender === page ? 'MingBotA' : 'MingBotB') + ' · ' + label,
    );
    expect(await own(sender).evaluate((el) => el.classList.contains('mw-reaction-first'))).toBe(first);
    await expect(seen(receiver).locator('..').getByRole('button')).toBeVisible();
  }

  await step('Abrir la rueda en el móvil y comprobar las siete acciones y la cámara', async () => {
    await Promise.all(people.map((p) => expect(p.locator('.mw-peer-badge')).toBeVisible()));
    await tap(partner, 'Gestos y foto');
    const wheel = partner.getByRole('group', { name: 'Gestos', exact: true });
    await expect(wheel.locator('.av-wheel button')).toHaveCount(gestures.length + 1);
    for (const name of [...gestures.map(([, , name]) => name), 'Guardar foto de grupo']) {
      const action = wheel.getByRole('button', { name, exact: true });
      await expect(action).toBeInViewport({ ratio: 0.98 });
      await action.tap({ trial: true });
    }
    await snap(partner, 'Rueda de gestos y foto');
    await partner.getByRole('button', { name: 'Cerrar gestos' }).tap({ position: { x: 20, y: 20 } });
  });

  await step('MingBotB guiña un ojo y MingBotA ve la misma reacción sobre el nombre', async () => {
    await perform(partner, 'wink');
    await Promise.all([
      snap(partner, 'Guiño propio en tercera persona'),
      snap(page, 'El guiño del compañero'),
    ]);
    await Promise.all(people.map(noBadge));
  });

  await step('Intercambiar seis gestos sin apilar símbolos ni perder el nombre del compañero', async () => {
    for (const [i, [id]] of gestures.filter(([key]) => key !== 'wink').entries()) {
      await perform(people[i % 2], id);
      if (id === 'heart') await snap(partner, 'Un gesto de cariño desde el otro dispositivo');
    }
    await Promise.all(people.map(noBadge));
  });

  await step('Pasar a primera persona, responder y girar el móvil sin dejar el gesto fijado', async () => {
    await tap(partner, 'Cambiar a primera persona');
    await perform(partner, 'wink', true);
    await snap(partner, 'Confirmación junto al control de gestos');
    await partner.setViewportSize({ width: 740, height: 320 });
    await Promise.all(people.map(noBadge));
    await tap(partner, 'Cambiar a tercera persona');
    await perform(partner, 'wave');
    await snap(partner, 'Saludo en horizontal');
    await perform(page, 'like');
    await snap(partner, 'Respuesta junto al nombre en horizontal');
  });
}
