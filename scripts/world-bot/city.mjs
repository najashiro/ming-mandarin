// All changes are made through the controls, including earning the first yuan.
// Compare the on-screen counters before and after a real reload, never seed the wallet.
export async function runCity({ page, step, snap, expect, reenter, loadWorld }) {
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const tap = (name) => button(name).tap();
  const club = () => tap('Duelos y juegos');
  const work = async () => {
    await club();
    await tap('Trabajos y retos');
  };
  const streetBalance = (amount) => expect(page.locator('.mw-stats span').last()).toHaveText('¥' + amount);
  const clubBalance = (amount) => expect(page.locator('.cl-money')).toHaveText('¥' + amount);
  const choices = page.locator('.av-picks button');
  const pay = async (amount) => {
    await choices.first().tap();
    await expect(choices.first()).toHaveAttribute('aria-pressed', 'true');
    await tap('Pagar ¥' + amount);
  };
  const ticket = async () => {
    const entry = page.locator('.av-ticket');
    await expect(entry).toContainText('Mi nuevo amigo');
    await expect(entry).toContainText('Individual');
    await expect(entry.locator('strong')).toHaveText('B4');
  };

  await step('Aceptar el reparto con ¥0 y cobrar ¥10 al entregarlo en el estadio', async () => {
    await streetBalance(0);
    await work();
    await tap(/Repartir un pedido/);
    await clubBalance(0);
    await tap(/Llevar pedido al estadio/);
    await tap('Entregar pedido');
    await streetBalance(10);
    await expect(button('Entregar pedido')).toHaveCount(0);
  });

  await step(
    'Comprobar que no se puede volver a cobrar el reparto y completar cinco pedidos de fruta',
    async () => {
      await work();
      await expect(button(/Repartir un pedido/)).toBeDisabled();
      const { wordRows } = await loadWorld('duel-vocab');
      const answers = new Map(wordRows.map((row) => [row[6], row[2]]));
      await tap(/Trabajar en la frutería/);
      const audio = page.locator('.cl-card audio');
      for (let i = 1; i <= 5; i++) {
        await expect(page.locator('.cl-card h3')).toHaveText('Prepara el pedido · ' + i + '/5');
        const answer = answers.get(await audio.getAttribute('src'));
        expect(answer, 'El audio del pedido ' + i + ' debe pertenecer al catálogo de Míng').toBeTruthy();
        await tap('Escuchar de nuevo');
        await expect
          .poll(() => audio.evaluate((a) => !a.error && a.readyState >= 2 && a.currentTime > 0), {
            message: 'El audio del pedido ' + i + ' debe reproducirse al tocar Escuchar de nuevo',
            timeout: 10000,
          })
          .toBe(true);
        await clubBalance(10);
        await tap(answer);
      }
      await expect(page.locator('.av-prize')).toContainText('+¥15');
      await expect(button(/Trabajar en la frutería/)).toBeDisabled();
      await clubBalance(25);
      await snap(page, 'Encargos completados y saldo de ¥25');
      await tap('Cerrar');
      await streetBalance(25);
    },
  );

  await step('Ir al cine, elegir Mi nuevo amigo y cancelar la compra de B4 sin perder yuanes', async () => {
    await club();
    await tap(/Avenida de Pekín/);
    await tap('Cine');
    await page.locator('button.av-place').filter({ hasText: 'Cine' }).tap();
    await tap(/Mi nuevo amigo/);
    await tap('B4');
    await tap('Comprar entrada · ¥5');
    await choices.last().tap();
    await expect(button('Pagar ¥5')).toHaveCount(0);
    await tap('Volver sin comprar');
    await clubBalance(25);
    await expect(button('B4')).toHaveAttribute('aria-pressed', 'true');
  });

  await step('Pagar ¥5, pausar la película y alternar el pinyin y los subtítulos en español', async () => {
    await tap('Comprar entrada · ¥5');
    await pay(5);
    await expect(page.locator('.cf-film h2')).toHaveText('Mi nuevo amigo');
    const subtitles = page.locator('.cf-subtitle');
    await expect(subtitles.locator('[lang="zh-Hans"]')).toBeVisible();
    await tap('Pausar película');
    await expect(subtitles.locator('span')).toHaveCount(0);
    await tap('Ayuda de la película');
    await expect(subtitles.locator('[lang="zh-Latn"]')).toBeVisible();
    await expect(subtitles.locator('[lang="es"]')).toBeVisible();
    await snap(page, 'Película con ayuda de pronunciación y traducción');
    await tap('Ayuda de la película');
    await expect(subtitles.locator('span')).toHaveCount(0);
    await tap('Continuar película');
    await expect(button('Pausar película')).toBeVisible();
    await tap('Salir del cine');
    await streetBalance(20);
  });

  await step(
    'Revisar la entrada en la mochila y comprobar que el armario impide comprar sin saldo suficiente',
    async () => {
      await tap('Mochila');
      await ticket();
      await tap(/Mi armario/);
      await tap(/Panda/);
      await expect(button('Te faltan ¥30')).toBeDisabled();
      await clubBalance(20);
    },
  );

  await step(
    'Comprar Azul de Pekín por ¥10 y volver a ponérselo desde el armario sin otro cobro',
    async () => {
      await tap(/Azul de Pekín/);
      await tap('Comprar y vestir · ¥10');
      await pay(10);
      await clubBalance(10);
      await tap('Armario');
      await expect(button(/Azul de Pekín/)).toContainText('Puesto');
      for (const item of [/Conjunto inicial/, /Azul de Pekín/]) {
        await tap(item);
        await tap('Ponerme este conjunto');
        await expect(button(item)).toContainText('Puesto');
        await clubBalance(10);
      }
      await tap('Cerrar');
      await streetBalance(10);
    },
  );

  await step('Recargar y verificar saldo, entrada, ropa y encargos ya pagados', async () => {
    await reenter(page);
    await streetBalance(10);
    await tap('Mochila');
    await ticket();
    await tap(/Mi armario/);
    await tap('Armario');
    await expect(button(/Azul de Pekín/)).toContainText('Puesto');
    await expect(page.locator('.ma-kind strong')).toHaveText('1');
    await clubBalance(10);
    await snap(page, 'Armario y saldo después de recargar');
    await tap('Volver al club');
    await tap('Trabajos y retos');
    await expect(button(/Repartir un pedido/)).toBeDisabled();
    await expect(button(/Trabajar en la frutería/)).toBeDisabled();
    await tap('Cerrar');
    await streetBalance(10);
  });
}
