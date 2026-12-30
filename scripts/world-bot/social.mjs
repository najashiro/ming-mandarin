const button = (p, name) => p.getByRole('button', { name, exact: true });
const tap = (p, name) => button(p, name).tap();
const messages = (p) => p.getByRole('log', { name: 'Conversación' }).locator('[data-own]');
const wallet = (p) =>
  p.evaluate(() => {
    const { coins, paid, xp, wins, paidToday } = JSON.parse(
      localStorage.getItem('ming-world:online:club-v1'),
    );
    return { coins, paid, xp, wins, paidToday };
  });

async function choosePeer(p, alias) {
  await tap(p, 'Duelos y juegos');
  await tap(p, 'Chat, voz y misiones en pareja');
  await button(p.getByRole('group', { name: 'Compañeros en la sala' }), alias).tap();
}

export async function runSocial({ page, partner, step, snap, expect, loadWorld }) {
  const {
    missions: { intro },
  } = await loadWorld('companion-missions');
  const { lines } = await loadWorld('lines');
  const both = (check) => Promise.all([page, partner].map(check));
  const start = await both(wallet);

  async function checkMessage(sender, text, count) {
    await both(async (p) => {
      const log = messages(p);
      await expect(log).toHaveCount(count);
      await expect(log.last()).toHaveAttribute('data-own', String(sender === p));
      await expect(log.last()).toContainText(text);
    });
  }

  async function answerTurn(i) {
    // The invited player opens the dialogue.
    const player = i % 2 ? page : partner;
    const line = lines[intro.turns[i][1]];
    const options = player.locator('.cp-answer');
    await expect(options).toHaveCount(3);
    await options.filter({ hasText: line.zh }).tap();
    await checkMessage(player, line.zh, i + 1);
  }

  await step('Invitar a MingBotB a presentarse y aceptar desde el móvil', async () => {
    await choosePeer(page, 'MingBotB');
    await page.locator('.cp-intro').tap();
    await expect(partner.locator('.cp-heading')).toContainText('MingBotA');
    await tap(partner, 'Aceptar');
    await expect(partner.locator('.cp-answer')).toHaveCount(3);
    await expect(page.locator('.cp-answer')).toHaveCount(0);
    await expect(partner.locator('.cp-answer [lang="es"]')).toHaveCount(0);
  });

  await step('Equivocarse sin perder el turno y pedir ayuda solo en el móvil', async () => {
    const [, correct, wrong] = intro.turns[0];
    await partner.locator('.cp-answer').filter({ hasText: lines[wrong].zh }).tap();
    await expect(partner.locator('.cp-notice')).toContainText('prueba otra respuesta');
    await both((p) => expect(messages(p)).toHaveCount(0));
    await tap(partner, 'Ayuda en pinyin y español');
    const clue = partner.locator('.cp-answer').filter({ hasText: lines[correct].zh }).locator('small');
    await expect(clue).toContainText(lines[correct].py);
    await expect(clue).toContainText(lines[correct].es);
    await expect(button(page, 'Ayuda en pinyin y español')).toHaveAttribute('aria-pressed', 'false');
    await snap(partner, 'Ayuda pedida tras una respuesta incorrecta');
    await answerTurn(0);
    await expect(button(partner, 'Ayuda en pinyin y español')).toHaveAttribute('aria-pressed', 'false');
  });

  await step('Alternar los turnos de la presentación y comprobar ambos historiales', async () => {
    for (let i = 1; i < intro.turns.length; i++) await answerTurn(i);
  });

  await step('Comprobar el premio de ¥' + intro.prize + ' en ambos saldos y regresar a Pekín', async () => {
    await both(async (p, i) => {
      await expect(p.locator('.cp-banner')).toContainText('+' + intro.prize + ' yuanes');
      await expect
        .poll(() => wallet(p))
        .toMatchObject({
          coins: start[i].coins + intro.prize,
          paidToday: ['coop-intro'],
        });
    });
    await snap(partner, 'Misión en pareja completada');
    await both((p) => tap(p, 'Volver a Pekín'));
    await both((p) => expect(button(p, 'Duelos y juegos')).toBeVisible());
  });

  await step('Invitar desde el móvil y abrir un chat vacío sin copiar la conversación anterior', async () => {
    await choosePeer(partner, 'MingBotA');
    await tap(partner, 'Chat escrito');
    await expect(page.locator('.cp-heading')).toContainText('MingBotB');
    await tap(page, 'Aceptar');
    await both(async (p) => {
      await expect(p.getByLabel('Escribe un mensaje')).toBeVisible();
      await expect(button(p, 'Enviar mensaje')).toBeDisabled();
      await expect(messages(p)).toHaveCount(0);
    });
  });

  await step('Preguntar y responder en chino por el chat', async () => {
    for (const [sender, line, count] of [
      [page, lines.askName, 1],
      [partner, lines.mary, 2],
    ]) {
      const input = sender.getByLabel('Escribe un mensaje');
      await input.fill(line.zh);
      await tap(sender, 'Enviar mensaje');
      await expect(input).toHaveValue('');
      await checkMessage(sender, line.zh, count);
    }
    await snap(page, 'Chat después de los dos envíos');
  });

  await step('Salir del chat y comprobar que el otro jugador recibe el aviso', async () => {
    await tap(page, 'Cerrar compañeros');
    await expect(partner.locator('.cp-notice')).toContainText('Tu compañero salió');
    await tap(partner, 'Cerrar compañeros');
    await both((p) => expect(button(p, 'Duelos y juegos')).toBeVisible());
  });
  await step('Salir de la sala y comprobar que el otro jugador deja de ver al compañero', async () => {
    await tap(partner, 'Compañeros en línea');
    await tap(partner, 'Salir de la sala');
    await expect(button(partner, 'Entrar a Pekín')).toBeVisible();
    await expect(button(page, 'Compañeros en línea')).toHaveAttribute('data-count', '1', { timeout: 16000 });
    await expect(button(page, 'Ver a MingBotB')).toHaveCount(0);
  });
}

export async function runDuel({ page, partner, step, snap, expect, loadWorld }) {
  const { makeQuestion } = await loadWorld('duel-bank');
  const both = (check) => Promise.all([page, partner].map(check));
  const start = await both(wallet);
  const options = { mode: 'race', lessons: [1, 2], topic: 'all', help: false };
  let match;
  await step('Desafiar a MingBotB a una carrera de escucha de las lecciones 1 y 2', async () => {
    await tap(page, 'Duelos y juegos');
    await page.locator('[data-mode="race"]').tap();
    await page.getByLabel('Rival', { exact: true }).selectOption({ label: 'MingBotB' });
    await tap(page, 'Enviar desafío');
    await expect(partner.locator('.cl-me')).toContainText('MingBotA');
    match = await page.locator('[data-match]').getAttribute('data-match');
    await expect(partner.locator('[data-match]')).toHaveAttribute('data-match', match);
    await tap(partner, 'Aceptar');
    await both((p) => expect(p.locator('[data-phase="countdown"]')).toBeVisible());
  });

  for (let round = 1; round <= 5; round++) {
    await step(
      'Ronda ' + round + ' · comprobar el audio asignado, las opciones y el marcador en ambas pantallas',
      async () => {
        const question = makeQuestion(options, match, round);
        const labels = question.choices.map((choice, i) => i + 1 + '. ' + choice.es);
        await both(async (p) => {
          const arena = p.locator('[data-phase="playing"]');
          await expect(arena.locator('audio')).toHaveAttribute('src', question.audio);
          const buttons = arena.locator('[data-answer]');
          await expect(buttons).toHaveCount(4);
          expect(
            await buttons.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
          ).toEqual(labels);
        });
        // Fix who wins, so a reversal or an extra reward cannot pass by chance.
        await both((p, i) => p.locator('[data-answer="' + ((question.correct + i) % 4) + '"]').tap());
        await both(async (p) => {
          const reveal = p.locator('[data-phase="reveal"]');
          await expect(reveal.locator('[data-score="0"]')).toHaveText(String(round));
          await expect(reveal.locator('[data-score="1"]')).toHaveText('0');
          await expect(reveal.locator('[data-state="correct"]')).toHaveAttribute(
            'data-answer',
            String(question.correct),
          );
        });
      },
    );
  }

  await step('Confirmar el 5–0, la bonificación de la primera victoria y los dos saldos', async () => {
    await both(async (p, i) => {
      const coins = i ? 5 : 15;
      const result = p.locator(i ? '[data-result="loss"]' : '[data-result="win"]');
      await expect(result).toBeVisible();
      await expect(result.locator('.da-winnings strong')).toHaveText('+¥' + coins);
      await expect
        .poll(() => wallet(p))
        .toMatchObject({
          coins: start[i].coins + coins,
          xp: start[i].xp + (i ? 3 : 10),
          wins: start[i].wins + (i ? 0 : 1),
          paid: start[i].paid + 1,
        });
    });
    await snap(page, 'Premio del ganador');
    await snap(partner, 'Premio de participación');
    await both((p) => tap(p, 'Volver a la ciudad'));
    await both((p) => expect(button(p, 'Duelos y juegos')).toBeVisible());
  });
}
