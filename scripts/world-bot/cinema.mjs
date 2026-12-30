// Watch a real screening from two independent profiles. The seed rotates
// through the four shorts. Never move the clocks or pre-fund either wallet.
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).tap();
const film = (p) => p.locator('.cf-film');
const subtitle = (p) => film(p).locator('.cf-subtitle');

// Observe the clips that actually play, including the matching subtitle at
// playback time. Ignore duplicate browser events for the same line.
async function observeReel(p) {
  await p.evaluate(() => {
    const reel = (window.cinemaBotReel = []);
    document.addEventListener(
      'timeupdate',
      (e) => {
        const audio = e.target;
        if (
          !(audio instanceof HTMLAudioElement) ||
          !audio.closest('.cf-film') ||
          audio.paused ||
          audio.muted ||
          !audio.currentSrc ||
          audio.currentTime <= 0
        )
          return;
        const file = new URL(audio.currentSrc).pathname;
        if (reel.at(-1)?.file === file) return;
        const text = document.querySelector('.cf-subtitle [lang="zh-Hans"]')?.textContent;
        reel.push({ file, text, ended: false });
      },
      true,
    );
    document.addEventListener(
      'ended',
      (e) => {
        const audio = e.target;
        if (!(audio instanceof HTMLAudioElement) || !audio.closest('.cf-film') || !audio.currentSrc) return;
        if (reel.at(-1)?.file === new URL(audio.currentSrc).pathname) reel.at(-1).ended = true;
      },
      true,
    );
  });
}

export async function runCinema({ page, partner, step, snap, expect, loadWorld, seed, issue }) {
  const { films } = await loadWorld('city');
  const index = seed % films.length;
  const title = films[index];
  const both = (fn) => Promise.all([page, partner].map(fn));
  const balance = (p, amount) => expect(p.locator('.mw-stats span').last()).toHaveText('¥' + amount);
  const clubCash = (p) => expect(p.locator('.cl-money')).toHaveText('¥10');
  const screeningTime = (p) =>
    film(p)
      .locator('progress')
      .evaluate((el) => el.value);
  const guest = page.getByLabel('Invitar al cine', { exact: true });
  const progressTogether = async () => {
    await expect
      .poll(
        async () => {
          const [left, right] = await both(screeningTime);
          return left > 0 && right > 0 && Math.abs(left - right) < 1000;
        },
        { message: 'Las dos proyecciones deben avanzar con menos de un segundo de diferencia' },
      )
      .toBe(true);
  };
  async function invite() {
    await expect(guest.locator('option').filter({ hasText: 'MingBotB' })).toBeEnabled();
    await guest.selectOption({ label: 'MingBotB' });
    await page.locator('.cl-shortcuts button').filter({ hasText: title }).tap();
    await tap(page, 'B3');
    await expect(button(page, 'B3')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'B4')).toHaveAttribute('data-neighbour', 'true');
    await tap(page, 'Invitar y pagar dos · ¥10');
    await page.locator('.av-picks button').first().tap();
    await tap(page, 'Pagar ¥10');
    await expect(partner.locator('.cl-card h3')).toHaveText(title);
    await expect(partner.locator('.cl-card p')).toContainText('MingBotA te invita al cine');
    await both(clubCash);
  }
  await step('Ganar ¥10 cada uno repartiendo pedidos y acudir juntos al cine de la avenida', async () => {
    await both(async (p) => {
      await balance(p, 0);
      await tap(p, 'Duelos y juegos');
      await tap(p, 'Trabajos y retos');
      await tap(p, /Repartir un pedido/);
      await tap(p, /Llevar pedido al estadio/);
      await tap(p, 'Entregar pedido');
      await balance(p, 10);
      await tap(p, 'Duelos y juegos');
      await tap(p, /Avenida de Pekín/);
      await tap(p, 'Cine');
      await expect(p.locator('button.av-place')).toContainText('Cine');
    });
    await snap(page, 'Los dos jugadores en el cine');
  });
  await step('Comprobar la cartelera, sus cuatro niveles y las doce butacas', async () => {
    await page.locator('button.av-place').tap();
    const filmsOnScreen = page.locator('.cl-shortcuts button');
    await expect(filmsOnScreen).toHaveCount(4);
    for (const [i, name] of films.entries()) {
      const showing = filmsOnScreen.filter({ hasText: name });
      await expect(showing.locator('small')).toHaveText(['L1–2', 'L3–4', 'L5–6', 'L7'][i]);
    }
    await expect(filmsOnScreen.filter({ hasText: '★' })).toHaveCount(1);
    await expect(page.locator('.av-seats button')).toHaveCount(12);
    await snap(page, 'Cartelera y butacas');
  });
  await step('Rechazar la primera invitación y comprobar que nadie ha pagado', async () => {
    await invite();
    await tap(partner, 'Rechazar');
    await expect(guest).toBeVisible();
    await both(clubCash);
    await tap(partner, 'Cerrar');
  });
  await step('Aceptar «' + title + '» con dos entradas y verificar el nombre del acompañante', async () => {
    await both(observeReel);
    await invite();
    await tap(partner, 'Aceptar invitación');
    await both(async (p, i) => {
      await expect(film(p).locator('h2')).toHaveText(title);
      await expect(film(p).locator('header bdi')).toHaveText(i ? 'MingBotA' : 'MingBotB');
      await expect(button(p, 'Pausar película')).toHaveCount(0);
      await expect(subtitle(p).locator('[lang="zh-Hans"]')).toBeVisible();
      await expect(subtitle(p).locator('span')).toHaveCount(0);
      const enable = button(p, 'Activar audio');
      await expect
        .poll(async () => (await enable.isVisible()) || p.evaluate(() => window.cinemaBotReel.length > 0))
        .toBe(true);
      if (await enable.isVisible()) await enable.tap();
    });
    await progressTogether();
  });
  await step('Activar la ayuda solo en el móvil y comprobar que el diálogo sigue sincronizado', async () => {
    await tap(partner, 'Ayuda de la película');
    await expect(subtitle(partner).locator('[lang="zh-Latn"]')).toBeVisible();
    await expect(subtitle(partner).locator('[lang="es"]')).toBeVisible();
    await expect(subtitle(page).locator('span')).toHaveCount(0);
    await snap(partner, 'Pinyin y español en el móvil');
    await snap(page, 'La misma función solo en chino');
    await tap(partner, 'Ayuda de la película');
    await expect(subtitle(partner).locator('span')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => window.cinemaBotReel.length)).toBeGreaterThan(1);
    await progressTogether();
  });
  await step(
    'Ver el corto hasta el final y comparar los audios y subtítulos de las dos pantallas',
    async () => {
      const reels = await both(async (p) => {
        await expect(button(p, 'Volver a la ciudad')).toBeVisible({ timeout: 100000 });
        await expect(film(p).locator('.cf-title strong')).toHaveText('Fin');
        const reel = await p.evaluate(() => window.cinemaBotReel);
        const count = [11, 16, 17, 17][index];
        if (reel.length !== count)
          issue(p, 'Se oyeron ' + reel.length + ' de ' + count + ' intervenciones de «' + title + '».');
        const interrupted = reel.filter((cue) => !cue.ended).map((cue) => cue.text);
        if (interrupted.length)
          issue(p, 'Intervenciones cortadas antes del final: ' + interrupted.join(' · '));
        if (reel.some((cue) => !cue.text)) issue(p, 'Se oyó una intervención sin subtítulo chino.');
        return reel;
      });
      if (
        reels[0].length !== reels[1].length ||
        reels[0].some(({ file, text }, i) => file !== reels[1][i]?.file || text !== reels[1][i]?.text)
      )
        issue(partner, 'El orden del audio o de los subtítulos no coincide con el de su acompañante.');
      await snap(page, 'Fin de la proyección en pareja');
    },
  );
  await step('Salir del cine y verificar un solo cobro de ¥10 y entradas contiguas B3 y B4', async () => {
    await both(async (p, i) => {
      await tap(p, 'Volver a la ciudad');
      await balance(p, i ? 10 : 0);
      await tap(p, 'Mochila');
      const ticket = p.locator('.av-ticket');
      await expect(ticket).toContainText(title);
      await expect(ticket).toContainText('Con compañía');
      await expect(ticket.locator('strong')).toHaveText(i ? 'B4' : 'B3');
    });
    await snap(page, 'Entrada de quien invitó');
    await snap(partner, 'Entrada del acompañante');
  });
}
