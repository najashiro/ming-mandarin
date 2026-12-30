const button = (p, name) => p.getByRole('button', { name, exact: true });
const tap = (p, name) => button(p, name).tap();
const wallet = (p) =>
  p.evaluate(() => {
    const { coins, arcade, paid, wins, xp } = JSON.parse(localStorage.getItem('ming-world:online:club-v1'));
    return { coins, arcade, paid, wins, xp };
  });

// The cabinets are individual games. Play both through the UI, including a
// recoverable error. Then challenge the other actual player from the hall.
export async function runArcade({ page, partner, step, snap, expect, loadWorld, issue }) {
  const { makeQuestion } = await loadWorld('duel-bank');
  const { wordRows } = await loadWorld('duel-vocab');
  const { hours } = await loadWorld('mission');
  const { lines } = await loadWorld('lines');
  const cards = [...wordRows.map(([, , zh, py, es]) => ({ zh, py, es })), ...hours.map((id) => lines[id])];
  const players = [page, partner];
  const both = (fn) => Promise.all(players.map(fn));
  const cabinets = ['Reto mixto', '¿Qué hora es?', 'Laberinto'];
  const daily = players.map(() => ({ coins: 0, featured: -1, bests: [0, 0, 0] }));

  await step('Entrar a las tres máquinas del salón con dos monederos nuevos', async () => {
    await both(async (p, i) => {
      await tap(p, 'Duelos y juegos');
      await tap(p, 'Salón de juegos');
      await expect(p.locator('.mah-machine')).toHaveCount(3);
      await expect(p.locator('.mah-top')).toContainText('¥0/23');
      const featured = p.locator('.mah-machine').filter({ hasText: '×2' });
      await expect(featured).toHaveCount(1);
      daily[i].featured = Number(await featured.getAttribute('data-machine'));
    });
    expect(daily[0].featured).toBe(daily[1].featured);
    await snap(partner, 'Las tres máquinas y el multiplicador del día');
  });

  async function cabinet(p, i, mode, retry) {
    const state = daily[i];
    await tap(p, cabinets[mode]);
    const screen = p.locator('[data-cabinet="' + mode + '"]');
    const help = button(p, 'Ayuda en español');
    const score = screen.locator('.mah-number');
    const misses = mode === 2 && !retry && i === 1 ? 1 : 0;
    for (let round = 1; round <= 5; round++) {
      await expect(score).toHaveText('Ronda ' + round + ' de 5');
      await expect(help).toHaveAttribute('aria-pressed', 'false');
      await tap(p, 'Repetir audio');
      await help.tap();
      const zh = await screen.locator('.mah-word b').innerText();
      const hint = await screen.locator('.mah-word small').innerText();
      const answer = cards.find((c) => c.zh === zh && c.py + ' · ' + c.es === hint);
      expect(answer, 'La pista del salón debe coincidir con el vocabulario de Míng · ' + zh).toBeTruthy();
      if (mode === 1 && round >= 3) {
        const time = await screen.locator('.av-clock svg').getAttribute('aria-label');
        const [h, m] = time.split(':').map(Number);
        const hour = ['四', '五', '六'][h - 4],
          minute = ['00', '一刻', '半', '四十五分'][m / 15];
        expect(zh).toBe('现在' + hour + '点' + (m ? minute : ''));
        await expect(button(p, 'Comprobar')).toBeDisabled();
        await tap(p, hour);
        await tap(p, minute);
        await tap(p, 'Comprobar');
      } else {
        const options = screen.locator('[data-option]');
        await expect(options).toHaveCount(4);
        const right = button(screen, answer.es);
        if (misses && round === 1) {
          const maze = screen.locator('.mah-board');
          const wrong = (Number(await right.getAttribute('data-option')) + 1) % 4;
          await options.nth(wrong).tap();
          await expect(screen.locator('.mah-word')).toContainText('Inténtalo otra vez');
          await expect(maze).toHaveAttribute('aria-label', 'Laberinto. Paso 0 de 5');
          await snap(p, 'Un error de dirección conserva la posición');
        }
        await right.tap();
        await expect(right).toHaveAttribute('data-state', 'right');
        if (mode === 2)
          await expect(screen.locator('.mah-board')).toHaveAttribute(
            'aria-label',
            'Laberinto. Paso ' + round + ' de 5',
          );
      }
      await expect(p.locator('.mah-top')).toContainText(round - misses + '/5');
      await tap(p, round === 5 ? 'Ver resultado' : 'Siguiente');
    }
    const best = 5 - misses;
    const bonus = mode === 2 && !retry ? 3 : 0;
    const reward = (best - state.bests[mode]) * (mode === state.featured ? 2 : 1) + bonus;
    state.coins += reward;
    state.bests[mode] = best;
    await expect(p.locator('.mah-summary strong')).toHaveText('+¥' + reward);
    await expect(p.locator('.mah-summary span')).toContainText(best + '/5');
    await expect.poll(() => wallet(p)).toMatchObject({ coins: state.coins, arcade: state.bests, paid: 0 });
    await tap(p, 'Ver máquinas');
    await expect(p.locator('.mah-top')).toContainText('¥' + state.coins + '/23');
  }

  for (const [mode, name] of cabinets.entries()) {
    await step(name + ' · resolver cinco rondas en cada pantalla y revisar el pago', async () => {
      await both((p, i) => cabinet(p, i, mode, false));
    });
  }
  await step('Repetir el laberinto, pagar solo la mejora y comprobar el máximo diario de ¥23', async () => {
    await both((p, i) => cabinet(p, i, 2, true));
    await both(async (p) => {
      await expect(p.locator('.mah-note')).toContainText('Bono de ¥3 ganado');
      await expect(p.locator('.mah-top')).toContainText('¥23/23');
    });
    await snap(page, 'Tres marcas perfectas y bono único');
  });

  for (const [mode, topic, title] of [
    ['hanzi', 'all', 'Duelo de caracteres'],
    ['dragon', 'all', 'Batalla de dragones'],
    ['dragon', 'phrases', 'Ordenar frases de la lección 2'],
  ]) {
    const fromHall = mode === 'hanzi';
    const compose = topic === 'phrases';
    const [host, guest] = fromHall || compose ? players : [partner, page];
    const turns = fromHall ? 10 : 5;
    const start = await both(wallet);
    const options = { mode, lessons: compose ? [2] : [1, 2], topic, help: compose };
    let match;
    await step(
      title +
        ' · desafiar desde ' +
        (fromHall ? 'el salón' : compose ? 'el escritorio' : 'el móvil') +
        ' y aceptar',
      async () => {
        if (fromHall) {
          await tap(host, 'Desafiar a un compañero');
          await host.locator('[data-choose="hanzi"]').tap();
        } else {
          await tap(host, 'Duelos y juegos');
          await host.locator('[data-mode="dragon"]').tap();
        }
        const rival = host.getByLabel('Rival', { exact: true });
        const name = host === page ? 'MingBotB' : 'MingBotA';
        const option = rival.locator('option').filter({ hasText: name });
        if (fromHall) {
          // Keep the challenge open while the guest leaves a cabinet. The rival
          // list must unlock on its own, without a second navigation or a reload.
          await expect(option).toHaveText(name + ' · Ocupado');
          await expect(option).toHaveJSProperty('disabled', true);
          await tap(guest, 'Salir del salón');
          await tap(guest, 'Cerrar');
          await expect(button(guest, 'Duelos y juegos')).toBeVisible();
        }
        try {
          await expect(option).toHaveText(name, { timeout: 6500 });
        } catch {
          const label = (await option.allTextContents()).join(' ') || 'ausente';
          issue(
            host,
            name + ' ya está en la calle, pero aparece como «' + label + '» al desafiar. Se reabre el panel.',
          );
          await snap(host, 'El rival todavía no está disponible');
          await tap(host, 'Volver al club');
          await host.locator('[data-mode="' + mode + '"]').tap();
        }
        if (compose) {
          await host.getByLabel('Nivel', { exact: true }).selectOption('4');
          await tap(host, 'L1');
          await host.getByLabel('Tema', { exact: true }).selectOption('phrases');
          await host.getByLabel('Ayuda para ambos').check();
        }
        await expect(option).toHaveJSProperty('disabled', false);
        await rival.selectOption({ label: name });
        await tap(host, 'Enviar desafío');
        match = await host.locator('[data-match]').getAttribute('data-match');
        await expect(guest.locator('[data-match]')).toHaveAttribute('data-match', match);
        await tap(guest, 'Aceptar');
        await both((p) =>
          expect(p.locator('[data-arena="' + mode + '"][data-phase="countdown"]')).toBeVisible(),
        );
      },
    );
    await step(
      title + ' · contrastar las ' + turns + ' rondas, opciones y marcadores en los dos dispositivos',
      async () => {
        for (let round = 1; round <= turns; round++) {
          const q = makeQuestion(options, match, round);
          const labels = q.choices.map(
            (choice, i) => i + 1 + '. ' + (q.format === 'phrase' ? choice.zh : choice.es),
          );
          await both(async (p) => {
            const arena = p.locator('[data-phase="playing"]');
            await expect(arena.locator('.da-round')).toHaveAttribute('data-format', q.format);
            await expect(arena.locator('audio')).toHaveAttribute('src', q.audio);
            if (compose) {
              await expect(arena.locator('.av-assemble')).toBeVisible();
              await expect(button(p, 'Enviar')).toBeDisabled();
              if (round === 1) {
                await tap(p, 'Pinyin y español');
                await expect(arena.locator('.da-prompt span')).toContainText(q.py);
              }
              return;
            }
            const answers = arena.locator('[data-answer]');
            await expect(answers).toHaveCount(4);
            expect(
              await answers.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
            ).toEqual(labels);
          });
          if (round === 3) await snap(guest, title + ' · preguntas sincronizadas');
          // Alternate hosts. The guest misses odd rounds, even when answers are assembled.
          await both(async (p) => {
            const miss = p === guest && round % 2 === 1;
            if (!compose) return p.locator('[data-answer="' + ((q.correct + Number(miss)) % 4) + '"]').tap();
            const area = p.locator('.av-assemble');
            const pieces = area.locator('div').first().getByRole('button');
            const tiles = await pieces.allTextContents();
            const target = q.zh.replace(/[\p{P}\s]/gu, '');
            // The game presents chunks in reverse order, including repeated characters.
            const order = tiles.map((_, i) => i).reverse();
            expect(order.map((i) => tiles[i]).join('')).toBe(target);
            if (miss) order.reverse();
            if (round === 1) {
              await pieces.first().tap();
              await tap(p, 'Deshacer');
              await expect(pieces.first()).toBeEnabled();
            }
            for (const index of order) await pieces.nth(index).tap();
            await expect(area.locator('b')).toHaveText(order.map((i) => tiles[i]).join(''));
            await tap(p, 'Enviar');
          });
          await both(async (p) => {
            const reveal = p.locator('[data-phase="reveal"]');
            await expect(reveal.locator('[data-score="0"]')).toHaveText(String(round));
            await expect(reveal.locator('[data-score="1"]')).toHaveText(String(Math.floor(round / 2)));
            await expect(reveal.locator('[data-state="correct"]')).toHaveAttribute(
              'data-answer',
              String(q.correct),
            );
          });
        }
      },
    );
    await step(title + ' · verificar la victoria, la participación y los dos saldos', async () => {
      await both(async (p, i) => {
        const win = p === host;
        const coins = win ? (compose ? 10 : 15) : 5;
        const result = p.locator('[data-result="' + (win ? 'win' : 'loss') + '"]');
        await expect(result.locator('.da-winnings strong')).toHaveText('+¥' + coins);
        await expect
          .poll(() => wallet(p))
          .toMatchObject({
            coins: start[i].coins + coins,
            xp: start[i].xp + (win ? 10 : 3),
            wins: start[i].wins + Number(win),
            paid: start[i].paid + 1,
          });
      });
      await snap(host, title + ' · premio por ganar');
      await both((p) => tap(p, 'Volver a la ciudad'));
      await both((p, i) =>
        expect(p.locator('.mw-stats span').last()).toHaveText(
          '¥' + (start[i].coins + (p === host ? (compose ? 10 : 15) : 5)),
        ),
      );
    });
  }

  await step('Comparar los dos puestos de la clasificación local y el límite de premios', async () => {
    await both(async (p) => {
      await tap(p, 'Duelos y juegos');
      await expect(p.locator('.cl-info')).toContainText('0 de 3 duelos con premio');
      await tap(p, 'Clasificación');
      const rows = p.locator('.cl-board li');
      await expect(rows).toHaveCount(2);
      for (const [index, name, wins, points] of [
        [0, 'MingBotA', 2, 23],
        [1, 'MingBotB', 1, 16],
      ]) {
        const row = rows.nth(index);
        await expect(row.locator('b')).toHaveText(name);
        await expect(row.locator(':scope > span').last()).toHaveText(String(wins));
        await expect(row.locator('strong').last()).toHaveText(String(points));
      }
    });
    await snap(partner, 'Clasificación al terminar los tres duelos');
    await both((p) => tap(p, 'Cerrar'));
  });
}
