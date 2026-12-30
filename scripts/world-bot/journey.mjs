// Two full passports from fresh profiles. Take different paths through the
// dialogues and let the game finish each reply, including the long recordings.
const tap = (p, name) => p.getByRole('button', { name, exact: true }).tap();
const map = (p) => p.getByRole('dialog', { name: 'Mapa de Pekín' });
const mission = (p, key) => map(p).locator('[data-mission="' + key + '"]');
const titles = {
  intro: 'presentación',
  plaza: 'familia',
  visit: 'planes',
  market: 'fresas',
  call: 'llamada',
  door: 'cumpleaños',
  time: 'hora',
  directions: 'campus',
};

export async function runJourney({ page, partner, step, snap, expect, loadWorld, issue }) {
  const { steps, turnAt, clock, isJob, rewards } = await loadWorld('mission');
  const { lines } = await loadWorld('lines');
  const routes = [steps, ['time', 'market', 'call', 'directions', 'door', 'visit', 'plaza', 'intro']];
  const both = (fn) => Promise.all([page, partner].map(fn));
  const checkWallet = (p, i, stage) => {
    const earned = routes[i].slice(0, stage).reduce((sum, key) => sum + (rewards[key] ?? 0), 0);
    return expect(p.locator('.mw-stats span').last()).toHaveText('¥' + earned);
  };
  async function talk(p, i, key, stage) {
    const dialog = p.locator('.mw-dialogue');
    let turn = key;
    for (let n = 0; n < 12; n++) {
      await expect(dialog).toHaveAttribute('data-turn', turn, { timeout: 16000 });
      const { speaker, replies } = turnAt(turn, stage);
      await expect(dialog.locator('.mw-utterance .mw-words strong')).toHaveText(lines[speaker].zh);
      // The line fades in. Wait for it to be legible before capturing the clue.
      if ((turn === 'directions' && i) || (turn === 'payment' && !i))
        await expect(dialog.locator('.mw-utterance')).toHaveCSS('opacity', '1');
      if (turn === 'time') await expect(dialog.locator('.mw-time-clue')).toHaveText(clock[stage]);
      if (turn === 'directions') {
        await expect(dialog.getByLabel('Plano del campus')).toBeVisible();
        if (i) await snap(p, 'Dar indicaciones con el plano del campus');
      }
      if (turn === 'payment') {
        await expect(dialog.locator('.mw-receipt')).toHaveText('两斤草莓 · ¥30');
        if (!i) await snap(p, 'El regalo se paga con los ¥30 reservados para las fresas');
      }
      const progress = replies.filter(([, next]) => next !== 'exit' && next !== turn);
      const [answer, next] = i ? progress.at(-1) : progress[0];
      await dialog.locator('[data-reply="' + answer + '"]').tap();
      if (next === 'success') {
        await expect(dialog).toBeHidden({ timeout: 16000 });
        await expect(p.locator('.mw')).toHaveAttribute('data-stage', String(stage + 1));
        return;
      }
      turn = next;
    }
    throw Error('El diálogo no llega a la meta en ' + titles[key] + '.');
  }
  async function visit(p, i, stage) {
    const key = routes[i][stage];
    const route = map(p);
    await expect(p.locator('.mw-stats span').first()).toHaveText(clock[stage]);
    await tap(p, 'Mapa y misiones');
    await expect(route.locator('.mw-journey-meter')).toContainText(stage + '/' + steps.length);
    await tap(route, isJob(key) ? 'Encargos de vecinos' : 'Misiones');
    await mission(p, key).tap();
    await expect(mission(p, key)).toHaveAttribute('aria-pressed', 'true');
    await expect(mission(p, key).locator('.is-done')).toHaveCount(0);
    await route.locator('.mw-travel').tap();
    if (key === 'call') await tap(p, 'Contestar a Song Hua');
    else await p.locator('.mw-pin[data-site="' + key + '"]').tap();
    await talk(p, i, key, stage);
    const panel = stage === steps.length - 1 ? 'bag' : key === 'door' ? 'complete' : 'street';
    await expect(p.locator('.mw')).toHaveAttribute('data-panel', panel);
    if (panel === 'complete' && !i) await snap(p, 'Celebración del cumpleaños en el número 35');
    if (panel === 'bag') {
      await expect(p.locator('.mw-passport.is-full b')).toHaveText('8/8');
      await expect(p.locator('.mw-stamps button:enabled')).toHaveCount(steps.length);
      await snap(p, 'Pasaporte con los ocho sellos');
    }
    if (panel !== 'street') await tap(p, 'Cerrar');
    await checkWallet(p, i, stage + 1);
    if (await p.locator('.mw-warning').isVisible())
      issue(p, 'Aviso de audio al completar ' + titles[key] + '.');
  }
  await step('Comprobar el acceso bloqueado al número 35 antes de la llamada y las fresas', async () => {
    await both(async (p, i) => {
      await checkWallet(p, i, 0);
      await tap(p, 'Mapa y misiones');
      await mission(p, 'door').tap();
      await expect(map(p).locator('.mw-route-hint')).toContainText('35号');
      await expect(map(p).locator('.mw-travel')).toHaveAttribute('aria-label', 'Ir a Supermercado');
      await tap(map(p), 'Cerrar');
    });
  });
  for (let stage = 0; stage < steps.length; stage++) {
    const [a, b] = routes.map((route) => titles[route[stage]]);
    await step(stage + 1 + '/8 · MingBotA — ' + a + ' · MingBotB — ' + b, () =>
      both((p, i) => visit(p, i, stage)),
    );
  }
  await step('Revisar ambos mapas completos, sus relojes y las recompensas de los dos encargos', async () => {
    await both(async (p) => {
      await expect(p.locator('.mw-stats span').first()).toHaveText(clock[steps.length]);
      await tap(p, 'Mapa y misiones');
      await expect(map(p).locator('.mw-journey-meter')).toContainText('8/8');
      for (const [tab, count] of [
        ['Misiones', 6],
        ['Encargos de vecinos', 2],
      ]) {
        await tap(map(p), tab);
        await expect(map(p).locator('[data-mission] .is-done')).toHaveCount(count);
      }
      await snap(p, 'Ocho misiones, 18:15 y ¥15 ganados');
      await tap(map(p), 'Cerrar');
    });
  });
}
