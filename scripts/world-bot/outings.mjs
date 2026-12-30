import sharp from 'sharp';

const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).tap();
const place = (p, name) => p.locator('button.av-place').filter({ hasText: name });

// Two empty profiles earn their money by playing. All checkout and movement
// happen in the UI, even when the other player is in the same destination.
export async function runOutings({ page, partner, step, snap, issue, expect, loadWorld }) {
  const {
    missions: { market },
  } = await loadWorld('companion-missions');
  const { lines } = await loadWorld('lines');
  const { counter } = await loadWorld('checkout-lines');
  const { avatarLineSource } = await loadWorld('avatar-voice');
  const { wordRows } = await loadWorld('duel-vocab');
  const words = new Map(wordRows.map((row) => [row[6], row[2]]));
  for (const { src, zh } of Object.values(lines)) if (!words.has(src)) words.set(src, zh);
  const both = (fn) => Promise.all([page, partner].map(fn));
  const balance = (p, yuan) => expect(p.locator('.cl-money')).toHaveText('¥' + yuan);
  const cash = (p, yuan) => expect(p.locator('.mw-stats span').last()).toHaveText('¥' + yuan);
  const earned = market.prize + 50;
  const outfits = [
    [/Flor de cerezo/, /Gorro de lana/],
    [/Azul de Pekín/, /Gorra de mar/],
  ];
  const drinks = ['tea', 'coffee'];

  async function visit(p, name) {
    await tap(p, 'Duelos y juegos');
    await tap(p, /Avenida de Pekín/);
    await tap(p, name);
    // A collision at a shared entrance can leave one avatar just outside
    // interaction range. Keep the incident even if the club shortcut works.
    try {
      await place(p, name).tap({ timeout: 3500 });
    } catch (error) {
      if (error.name !== 'TimeoutError' || name !== 'Tienda de ropa') throw error;
      issue(
        p,
        'Al llegar juntos a la tienda, un jugador se quedó sin botón de entrada. Se usa el acceso del club.',
      );
      await snap(p, 'Falta la entrada a la tienda');
      await tap(p, 'Duelos y juegos');
      await tap(p, /Tienda y armario/);
    }
  }

  await step(
    'Negociar las fresas entre el móvil y el escritorio y comprobar los dos historiales',
    async () => {
      await both((p) => cash(p, 0));
      await tap(partner, 'Duelos y juegos');
      await tap(partner, 'Chat, voz y misiones en pareja');
      await tap(partner.getByRole('group', { name: 'Compañeros en la sala' }), 'MingBotA');
      await partner.locator('.cp-market').tap();
      await expect(page.locator('.cp-heading')).toContainText('MingBotB');
      await tap(page, 'Aceptar');
      for (const [turn, [, answer]] of market.turns.entries()) {
        const speaker = turn % 2 === 0 ? page : partner;
        const text = lines[answer].zh;
        await speaker.locator('.cp-answer').filter({ hasText: text }).tap();
        await both(async (p) => {
          const log = p.getByRole('log', { name: 'Conversación' }).locator('[data-own]');
          await expect(log).toHaveCount(turn + 1);
          await expect(log.last()).toHaveAttribute('data-own', String(p === speaker));
          await expect(log.last()).toContainText(text);
        });
      }
      await both((p) => expect(p.locator('.cp-banner')).toContainText('+' + market.prize + ' yuanes'));
      await snap(partner, 'Fresas para dos · compra en mandarín');
      await both((p) => tap(p, 'Volver a Pekín'));
      await both((p) => cash(p, market.prize));
    },
  );

  await step(
    'Escuchar las diez palabras semanales, corregir un error y cobrar una sola vez por perfil',
    async () => {
      await both(async (p) => {
        await tap(p, 'Duelos y juegos');
        await tap(p, 'Trabajos y retos');
        await tap(p, /Diez palabras de la semana/);
      });
      for (let i = 1; i <= 10; i++) {
        const sources = await both(async (p) => {
          await expect(p.locator('.cl-card h3')).toHaveText('Desafío semanal · ' + i + '/10');
          const audio = p.locator('.cl-card audio');
          const source = await audio.getAttribute('src');
          await expect.poll(() => audio.evaluate((a) => !a.error && a.currentTime > 0)).toBe(true);
          return source;
        });
        expect(sources[1], 'El desafío semanal debe coincidir en los dos perfiles').toBe(sources[0]);
        const answer = words.get(sources[0]);
        expect(answer, 'La palabra ' + i + ' debe tener una grabación del curso').toBeTruthy();
        if (i === 1) {
          const wrong = (await partner.locator('.av-goods button').allTextContents()).find(
            (text) => text !== answer,
          );
          expect(wrong, 'La pregunta debe ofrecer al menos una alternativa incorrecta').toBeTruthy();
          await tap(partner, wrong);
          await expect(partner.locator('.cl-card')).toContainText('Escucha otra vez');
          await balance(partner, market.prize);
          await tap(partner, 'Escuchar de nuevo');
        }
        await both((p) => tap(p, answer));
      }
      await both(async (p) => {
        await expect(p.locator('.av-prize')).toContainText('+¥50');
        await expect(button(p, /Diez palabras de la semana/)).toBeDisabled();
        await balance(p, earned);
        await tap(p, 'Cerrar');
      });
    },
  );

  await step('Cancelar un pedido y pedir té y café en mandarín con la voz de cada avatar', async () => {
    await both((p) => visit(p, 'Cafetería'));
    await tap(page, 'Pedir en mandarín · ¥3');
    await tap(page, 'Ver ayuda');
    await expect(page.locator('.av-picks')).toContainText(counter.coffee.es);
    await tap(page, 'Cancelar');
    await balance(page, earned);
    await expect(page.locator('.cl-card')).toContainText('Bebidas servidas · 0');
    await both(async (p, i) => {
      await tap(p, 'Pedir en mandarín · ¥3');
      await expect(p.locator('.av-picks small')).toHaveCount(0);
      const id = drinks[i];
      const choice = p.locator('.av-picks button').filter({ hasText: counter[id].zh });
      await choice.tap();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
      const audio = p.locator('.av-check audio');
      await expect(audio).toHaveAttribute('src', avatarLineSource(id, i));
      await expect.poll(() => audio.evaluate((a) => a.ended && !a.error)).toBe(true);
    });
    await snap(partner, 'MingBotB elige café en la avenida');
    await tap(page, 'Pagar ¥3');
    await balance(page, earned - 3);
    await balance(partner, earned);
    await tap(partner, 'Pagar ¥3');
    await both(async (p) => {
      await expect(p.locator('.cl-card')).toContainText('Bebidas servidas · 1');
      await balance(p, earned - 3);
      await tap(p, 'Cerrar');
    });
  });

  await step(
    'Combinar un conjunto y un gorro por persona, verificar las dos compras en el armario',
    async () => {
      await both(async (p, i) => {
        await visit(p, 'Tienda de ropa');
        await tap(p, i ? 'Chico' : 'Chica');
        await tap(p, outfits[i][0]);
        await tap(p, 'Prendas');
        await p.getByLabel('Tipo de prenda').selectOption('hat');
        await tap(p, outfits[i][1]);
        await expect(p.locator('.ma-summary')).toContainText('2 compras nuevas');
        await tap(p, 'Comprar y vestir · ¥25');
        await p.locator('.av-picks button').filter({ hasText: counter.fits.zh }).tap();
        await tap(p, 'Pagar ¥25');
        await balance(p, earned - 28);
        await tap(p, 'Armario');
        await expect(p.locator('.ma-kind strong')).toHaveText('2');
        for (const item of outfits[i]) {
          const worn = button(p, item);
          await expect(worn).toBeVisible();
          if (
            (await worn.getAttribute('aria-pressed')) !== 'true' ||
            !(await worn.innerText()).includes('Puesto')
          ) {
            issue(p, 'El armario no señala como puesta una de las dos prendas que el personaje ya lleva.');
            await snap(p, 'El conjunto con gorro no indica las dos prendas puestas');
          }
        }
        for (const item of outfits[1 - i]) await expect(button(p, item)).toHaveCount(0);
      });
      await snap(page, 'Conjunto y gorro comprados en una sola operación');
      await both((p) => tap(p, 'Cerrar'));
    },
  );

  await step(
    'Ver bicicletas sin saldo suficiente y visitar el apartamento sin comprar decoración',
    async () => {
      await visit(page, 'Bicicletas');
      await expect(button(page, 'Comprar bicicleta · ¥150')).toBeDisabled();
      await balance(page, earned - 28);
      await tap(page, 'Cerrar');
      await visit(partner, 'Mi apartamento');
      const themes = partner.locator('.av-themes button');
      await expect(themes).toHaveCount(3);
      for (const theme of await themes.all()) await expect(theme).toBeDisabled();
      await tap(partner, 'Visitar apartamento');
      await expect(place(partner, 'Mi apartamento')).toBeVisible();
      await both((p) => cash(p, earned - 28));
    },
  );

  await step(
    'Encontrarse junto al apartamento y comprobar la foto de grupo en ambos dispositivos',
    async () => {
      await tap(page, 'Compañeros en línea');
      await tap(page, 'Encontrar a MingBotB');
      await both(async (p) => {
        await tap(p, 'Compañeros en línea');
        const peer = p.locator('.mw-member[data-member] small');
        await expect(peer).toContainText('Cerca');
        await expect
          .poll(async () => parseFloat(await peer.innerText()), {
            message: 'Los dos avatares deben estar a menos de 4 m para entrar en la foto',
          })
          .toBeLessThan(4);
        await tap(p, 'Volver a la calle');
      });
      await both(async (p) => {
        await tap(p, 'Gestos y foto');
        await tap(p, 'Guardar foto de grupo');
        const image = p.getByRole('img', { name: 'Foto de grupo en Pekín' });
        await expect(image).toBeVisible();
        await image.evaluate((img) => img.decode());
        const link = p.getByRole('link', { name: 'Guardar foto' });
        await expect(link).toHaveAttribute('download', 'Ming-World.png');
        await expect(link).toHaveAttribute('href', await image.getAttribute('src'));
        // Sample the preview, not the HUD. Look for the two shirts under
        // changing light rather than requiring a pixel-perfect screenshot.
        const pixels = await sharp(await image.screenshot())
          .removeAlpha()
          .raw()
          .toBuffer();
        let pink = 0,
          blue = 0;
        for (let k = 0; k < pixels.length; k += 3) {
          const r = pixels[k],
            g = pixels[k + 1],
            b = pixels[k + 2];
          if (r - g > 45 && b - g > 14 && r - b > 24) pink++;
          if (g - r > 48 && b - g > 15) blue++;
        }
        if (Math.min(pink, blue) < pixels.length / 3000)
          issue(p, 'Revisar la foto. No se distinguen los dos colores de la ropa de los amigos.');
      });
      await snap(page, 'Foto de los amigos en escritorio');
      await snap(partner, 'Foto de los amigos en móvil');
      await both(async (p) => {
        await tap(p, 'Volver');
        await cash(p, earned - 28);
        await expect(button(p, 'Compañeros en línea')).toHaveAttribute('data-count', '2');
      });
    },
  );

  await step(
    'Comprobar los progresos individuales y escuchar los cuatro modelos de tono sin activar el micrófono',
    async () => {
      await both(async (p, i) => {
        await tap(p, 'Duelos y juegos');
        await tap(p, 'Mi aprendizaje');
        const listening = p.locator('.av-meter').filter({ hasText: 'Comprensión auditiva' });
        // Only the phone chose one wrong answer in the ten-word challenge.
        await expect(listening.locator('b')).toHaveText(i ? '91%' : '100%');
        await tap(p, 'Practicar tonos');
        for (const tone of i ? [2, 4] : [1, 3]) {
          const select = button(p, new RegExp('^Tono ' + tone + ' ·'));
          await select.tap();
          await expect(select).toHaveAttribute('aria-pressed', 'true');
          await expect(p.locator('.mt-graph svg')).toBeVisible();
          await expect(button(p, 'Comparar mi voz')).toBeEnabled();
          await tap(p, /^Escuchar /);
          const audio = p.locator('.mw-tones audio');
          await expect.poll(() => audio.evaluate((a) => a.ended && !a.error)).toBe(true);
        }
        await tap(p, 'Ayuda con la palabra');
        await expect(button(p, 'Ayuda con la palabra')).toHaveAttribute('aria-pressed', 'true');
        await expect(p.locator('.mt-mic')).toHaveAttribute('data-active', 'false');
      });
      await snap(partner, 'Curva del cuarto tono y ayuda de pronunciación');
      await both((p) => tap(p, 'Cerrar'));
    },
  );

  await step('Agregar a un amigo y comprobar que cada jugador decide a quién marcar', async () => {
    await both(async (p, i) => {
      await tap(p, 'Compañeros en línea');
      await tap(p, i ? 'Perfil de MingBotA' : 'Perfil de MingBotB');
      await expect(button(p, 'Agregar amigo')).toBeVisible();
    });
    await tap(page, 'Agregar amigo');
    await expect(button(page, 'Amigo')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(partner, 'Agregar amigo')).toBeVisible();
    await tap(partner, 'Agregar amigo');
    await expect(button(partner, 'Amigo')).toHaveAttribute('aria-pressed', 'true');
    await both(async (p) => {
      await tap(p, 'Cerrar');
      await tap(p, 'Compañeros en línea');
      await expect(p.locator('.mw-member[data-member] .mw-peer-link')).toContainText('★');
      await tap(p, 'Volver a la calle');
      await cash(p, earned - 28);
    });
  });
}
