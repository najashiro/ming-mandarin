import { devices, expect } from '@playwright/test';
import { isolate, SetupError } from './safety.mjs';

export const profiles = {
  mobile: { ...devices['iPhone 13'], viewport: { width: 390, height: 710 }, deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1280, height: 825 }, hasTouch: true },
};
export async function createPlayer({ browser, profile, url, room, alias, avatar = 1, observe }) {
  const context = await browser.newContext({
    ...profiles[profile],
    serviceWorkers: 'block',
    locale: 'es-PE',
  });
  context.setDefaultTimeout(11000);
  const page = await context.newPage();
  observe(page, alias);
  let isolated = 0,
    issue;
  const assets = url.pathname + 'assets/';
  await context.route('**/*', async (route) => {
    const request = route.request();
    const target = new URL(request.url());
    if (
      target.origin !== url.origin ||
      target.pathname.startsWith('/api/') ||
      !['GET', 'HEAD'].includes(request.method())
    ) {
      return route.abort('blockedbyclient');
    }
    if (
      request.resourceType() !== 'script' ||
      !target.pathname.startsWith(assets) ||
      !/^index-[\w-]+\.js$/.test(target.pathname.slice(assets.length))
    )
      return route.continue();
    try {
      const original = await route.fetch({ maxRedirects: 0, timeout: 25000 });
      if (!original.ok())
        throw new SetupError('No se descargó el programa del juego. HTTP ' + original.status());
      const body = isolate(await original.text(), room);
      isolated++;
      await route.fulfill({ response: original, body });
    } catch (error) {
      issue =
        error instanceof SetupError ? error : new SetupError('Falló la descarga del programa del juego.');
      await route.abort().catch(() => {});
    }
  });
  // A second barrier also covers reloads made by the game itself. Realtime
  // sends the subscription as a text frame before presence or movement.
  await context.addInitScript((topic) => {
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (typeof data === 'string' && data.includes('"phx_join"')) {
        const packet = JSON.parse(data);
        const channel = Array.isArray(packet) ? packet[2] : packet.topic;
        if (channel !== topic) throw new Error('El bot bloqueó una sala distinta a la de prueba.');
      }
      return send.call(this, data);
    };
    window.addEventListener(
      'webglcontextlost',
      () => console.error('Se perdió el contexto WebGL de la escena.'),
      true,
    );
  }, 'realtime:ming-world-' + room);

  async function enter(reload = false) {
    const before = isolated;
    const nav = { waitUntil: 'domcontentloaded', timeout: 45000 };
    let res;
    try {
      res = await (reload ? page.reload(nav) : page.goto(url.href, nav));
    } catch {
      throw new SetupError('No se pudo acceder al juego. Comprueba la conexión y la invitación.');
    }
    if (issue) throw issue;
    if (!res?.ok() || page.url() !== url.href)
      throw new SetupError('La invitación no abrió el juego. HTTP ' + (res?.status() || 'sin respuesta'));
    if (isolated !== before + 1)
      throw new SetupError('No se verificó una única sala temporal. Entrada cancelada.');
    const input = page.getByLabel('Alias', { exact: true });
    await input.waitFor({ timeout: 22000 });
    if (reload) await expect(input, 'El alias debe conservarse al volver a entrar').toHaveValue(alias);
    else {
      await input.fill(alias);
      const choice = page.getByRole('button', { name: 'Avatar ' + avatar, exact: true });
      await choice.tap();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByRole('button', { name: 'Entrar a Pekín', exact: true }).tap();
    await page.getByRole('button', { name: 'Duelos y juegos', exact: true }).waitFor({ timeout: 32000 });
  }
  return { page, enter, alias };
}
