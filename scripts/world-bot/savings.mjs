// Opt-in local fixture. Empty profiles in the regular suite always have to
// earn coins. No fixture is installed in a public build or an existing wallet.
export async function prepareWallet(page, loadWorld) {
  const { freshWallet, clubKey } = await loadWorld('duel-wallet');
  const saved = { ...freshWallet(), coins: 650 };
  await page.addInitScript(
    ({ key, saved }) => {
      if (!['localhost', '127.0.0.1'].includes(location.hostname) || localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify(saved));
    },
    { key: clubKey, saved },
  );
}

const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).tap();

export async function runSavings({ page, partner, step, snap, expect }) {
  const both = (fn) => Promise.all([page, partner].map(fn));
  const balance = (p, n) => expect(p.locator('.mw-stats span').last()).toHaveText('¥' + n);
  async function visit(p, name) {
    await tap(p, 'Duelos y juegos');
    await tap(p, /Avenida de Pekín/);
    await tap(p, name);
    await p.locator('button.av-place').filter({ hasText: name }).tap();
  }
  await step('Comprar una bici por perfil con un saldo local simulado de ¥650', async () => {
    await both(async (p) => {
      await balance(p, 650);
      await visit(p, 'Bicicletas');
      await tap(p, 'Comprar bicicleta · ¥150');
      await balance(p, 500);
    });
    await snap(partner, 'Dos ciclistas en la avenida');
  });
  await step('Bajar y volver a montar sin otro cobro', async () => {
    await both(async (p) => {
      for (const action of ['Bajar de la bicicleta', 'Montar en bicicleta', 'Bajar de la bicicleta']) {
        await p.locator('button.av-place').filter({ hasText: 'Bicicletas' }).tap();
        await tap(p, action);
        await balance(p, 500);
      }
    });
  });
  await step('Amueblar dos apartamentos y cambiar los temas gratis después de comprar', async () => {
    await both(async (p, i) => {
      await visit(p, 'Mi apartamento');
      const themes = p.locator('.av-themes button');
      await themes.nth(i).tap();
      await balance(p, 0);
      await p.locator('button.av-place').filter({ hasText: 'Mi apartamento' }).tap();
      await expect(themes.nth(i)).toHaveAttribute('aria-pressed', 'true');
      await themes.nth(i + 1).tap();
      await balance(p, 0);
      await p.locator('button.av-place').filter({ hasText: 'Mi apartamento' }).tap();
      await expect(themes.nth(i + 1)).toHaveAttribute('aria-pressed', 'true');
      await snap(p, 'Decoración guardada en el perfil de prueba');
      await tap(p, 'Cerrar');
    });
  });
}
