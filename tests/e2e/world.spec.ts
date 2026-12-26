import { expect, test, type Page } from '@playwright/test';
import { lines } from '../../components/world/lines';
import { lineSource } from '../../components/world/media';
import type { TurnKey } from '../../components/world/mission';

const world = '/world/beijing-08a4a065c30cdbac0a74191994917d98';
const locationAudio = lineSource('location', 'player');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tap = (page: Page, name: string) => button(page, name).tap();
const exact = (page: Page, text: string) => page.getByText(text, { exact: true });

async function enterStreet(page: Page) {
  await expect(page.locator('.mw-stick')).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.mw-atlas, .mw-minimap')).toHaveCount(0);
}

async function openMap(page: Page) {
  await tap(page, 'Mapa y misiones');
  await expect(page.locator('.mw-atlas')).toBeVisible();
}

async function explore(page: Page) {
  await page.goto(world, { waitUntil: 'domcontentloaded' });
  await enterStreet(page);
}

// Keep the real MP3 and its natural ended event, even on the longest routes.
async function fasterAudio(page: Page) {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.defaultPlaybackRate = this.playbackRate = 3;
      return play.call(this);
    };
  });
}

async function reply(page: Page, text: string, next?: TurnKey) {
  const dialog = page.locator('.mw-dialogue');
  await dialog.locator('.mw-choice [data-reply]').filter({ hasText: text }).tap();
  if (next) await expect(dialog).toHaveAttribute('data-turn', next, { timeout: 15_000 });
  else await expect(dialog).toHaveCount(0, { timeout: 15_000 });
}

if (process.env.WORLD_BASE_URL) test.use({ baseURL: process.env.WORLD_BASE_URL });
test.use({
  viewport: { width: 844, height: 390 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1,
});

test('la prueba solo abre con su enlace y no figura en inicio ni en Juegos', async ({ page, request }) => {
  test.setTimeout(90_000);
  const response = await request.get(world);
  expect(response.ok()).toBe(true);
  expect(response.headers()['x-robots-tag']).toMatch(/noindex, nofollow/);
  expect(response.headers()['referrer-policy']).toBe('no-referrer');
  expect((await request.get('/world/beijing')).status()).toBe(404);
  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.locator('a[href*="/world/"]')).toHaveCount(0);
  await page.goto('/study/l1-l2-l3-l4-l5-l6-l7/games');
  await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
  await expect(page.locator('.game-grid [data-game="mercado-frutas"]')).toBeVisible();
  await expect(page.locator('a[href*="/world/"]')).toHaveCount(0);
  await expect(page.getByText(/Míng World/i)).toHaveCount(0);
});

test('el mapa se abre junto a la mochila y distingue la posición de la misión elegida', async ({ page }) => {
  test.setTimeout(60_000);
  const map = button(page, 'Mapa y misiones');
  const atlas = page.locator('.mw-atlas');
  const marker = atlas.locator('.mw-map-player');
  const plaza = atlas.locator('[data-mission="plaza"]');
  const position = () =>
    marker.evaluate(({ dataset }) => ({
      x: parseFloat(dataset.x ?? ''),
      z: parseFloat(dataset.z ?? ''),
      heading: (parseFloat(dataset.heading ?? '') + 360) % 360,
    }));

  await explore(page);
  await expect(
    page.locator('.mw-tools [aria-label="Mapa y misiones"] + [aria-label="Mochila"]'),
  ).toBeVisible();
  await expect(map).toBeInViewport({ ratio: 0.99 });
  expect(await map.evaluate((el) => el.getBoundingClientRect().left > innerWidth / 2)).toBe(true);
  await openMap(page);
  await expect(marker).toBeVisible();
  expect(await position()).toEqual({ x: 0, z: 8, heading: 0 });
  const start = await marker.evaluate((el) => parseFloat(el.style.top));
  await tap(page, 'Explorar libremente');
  await enterStreet(page);
  await page.keyboard.down('ArrowUp');
  try {
    await expect(button(page, 'Entrar al callejón')).toBeVisible({ timeout: 20_000 });
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  await page.mouse.move(420, 195);
  await page.mouse.down();
  await page.mouse.move(500, 195);
  await page.mouse.up();
  await openMap(page);
  const walked = await position();
  expect(walked.z).toBeLessThan(0);
  expect(await marker.evaluate((el) => parseFloat(el.style.top))).toBeLessThan(start);
  expect(walked.heading).toBeGreaterThan(5);
  expect(walked.heading).toBeLessThan(45);
  const rotation = await marker.locator('.mw-map-arrow').evaluate((el) => el.style.transform);
  expect(parseFloat(rotation.replace('rotate(', ''))).toBeCloseTo(walked.heading, 2);
  await expect(atlas.locator('[data-mission="intro"]')).toHaveAttribute('aria-pressed', 'true');
  await plaza.tap();
  await expect(plaza).toHaveAttribute('aria-pressed', 'true');
  expect(await position()).toEqual(walked);
  await tap(page, 'Cerrar');
  await enterStreet(page);
  await openMap(page);
  expect(await position()).toEqual(walked);
  await plaza.tap();
  await atlas.locator('.mw-travel').tap();
  await enterStreet(page);
  await openMap(page);
  expect(await position()).toEqual({ x: 8, z: -29, heading: 90 });
  await expect(plaza).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'Cerrar');
  await page.locator('.mw-pin[data-site="plaza"]').tap();
  await expect(page.locator('.mw-dialogue')).toHaveAttribute('data-turn', 'plaza');
  await expect(map).toBeHidden();
  await expect(atlas).toBeHidden();
  await tap(page, 'Cerrar');
  await enterStreet(page);
  await openMap(page);
  expect((await position()).x).toBeGreaterThan(12);
});

test('recorre Pekín por toque, escucha, negocia, paga una vez y entrega las fresas en el 35', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await fasterAudio(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const phone = button(page, 'Contestar a Song Hua');
  await explore(page);
  await expect(phone).toBeVisible({ timeout: 25_000 });
  await expect(phone).toContainText('0/8');
  await expect(exact(page, '¥30')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await tap(page, 'Mochila');
  await expect(page.locator('.mw-pin')).toBeHidden();
  await expect(button(page, 'Invitación')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Fresas')).toHaveCount(0);
  await tap(page, 'Cerrar');

  await test.step('la voz se reproduce sin enviar la opción y las ayudas se ocultan en el turno siguiente', async () => {
    await phone.tap();
    await expect(exact(page, '你现在在什么地方？')).toBeVisible();
    await expect(exact(page, 'Nǐ xiànzài zài shénme dìfang?')).toHaveCount(0);
    const audio = page.waitForResponse((r) => r.ok() && r.url().endsWith(locationAudio));
    await tap(page, 'Escuchar 我在超市前边。');
    await audio;
    await expect(exact(page, '你现在在什么地方？')).toBeVisible();
    await tap(page, 'Mostrar pinyin');
    await expect(exact(page, 'Nǐ xiànzài zài shénme dìfang?')).toBeVisible();
    await expect(exact(page, '¿Dónde estás ahora?')).toHaveCount(0);
    await tap(page, 'Mostrar español');
    await expect(exact(page, '¿Dónde estás ahora?')).toBeVisible();
    await reply(page, '我在超市前边。', 'find');
    await expect(button(page, 'Mostrar pinyin')).toBeVisible();
    await expect(exact(page, '¿Hay un restaurante enfrente?')).toHaveCount(0);
    await reply(page, '有。有一个很大的饭馆。', 'route');
    await reply(page, '等一下，你说什么？', 'again');
    await reply(page, '什么叫“胡同”？', 'explain');
    const visibleHistory = page.locator('.mw-history li:visible');
    await expect(visibleHistory).toHaveCount(2);
    await expect(visibleHistory.last()).toHaveAttribute('data-line', 'l6t9');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(visibleHistory).toHaveCount(5);
    await expect(visibleHistory.first()).toHaveAttribute('data-line', 'l6t5');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(visibleHistory).toHaveCount(2);
    await expect(exact(page, '就是小街道。')).toBeVisible();
    await reply(page, '对，这儿有一条胡同。', 'address');
    await expect(exact(page, '我家就在这条胡同里，是35号。')).toBeVisible();
    await reply(page, '谢谢！');
  });

  await test.step('el vendedor acepta la oferta y el cobro ocurre al pagar', async () => {
    await tap(page, 'Hablar con la vendedora');
    await reply(page, '草莓怎么卖？', 'cost');
    await reply(page, '您的草莓真贵。', 'taste');
    await reply(page, '便宜点儿吧，十四块一斤，好吗？', 'deal');
    await expect(exact(page, '三十块两斤。')).toBeVisible();
    await reply(page, '我要两斤草莓。', 'payment');
    await expect(exact(page, '两斤草莓 · ¥30')).toBeVisible();
    await reply(page, '我给您钱。');
    await expect(exact(page, '¥0')).toBeVisible();
    await tap(page, 'Mochila');
    await expect(button(page, 'Fresas')).toHaveAttribute('aria-pressed', 'true');
    await tap(page, 'Mostrar pinyin');
    await expect(exact(page, 'cǎoméi')).toBeVisible();
    await tap(page, 'Cerrar');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await enterStreet(page);
    await expect(button(page, 'Consultar misión')).toContainText('2/8', { timeout: 20_000 });
    await tap(page, 'Hablar con la vendedora');
    await expect(button(page, 'Fresas')).toBeVisible();
    await tap(page, 'Cerrar');
    await expect(exact(page, '¥0')).toBeVisible();
  });

  await test.step('camina hasta ver el callejón y entrega el regalo en el número 35', async () => {
    const lane = button(page, 'Entrar al callejón');
    const stick = await page.locator('.mw-stick').boundingBox();
    if (!stick) throw new Error('Falta la palanca');
    await page.mouse.move(stick.x + stick.width / 2, stick.y + 8);
    await page.mouse.down();
    try {
      await expect(lane).toBeVisible({ timeout: 20_000 });
    } finally {
      await page.mouse.up();
    }
    await lane.tap();
    await tap(page, 'Visitar el número 35');
    await reply(page, '生日快乐！这是你的生日礼物。', 'toast');
    await reply(page, '干杯！祝林强生日快乐！');
    await expect(exact(page, '3 / 3')).toBeVisible();
    await tap(page, 'Mostrar pinyin');
    await expect(page.getByText(/Completaste 2 de 3 escenas sin pistas de lectura/)).toBeVisible();
    await tap(page, 'Cerrar');
    await tap(page, 'Mochila');
    await expect(button(page, 'Fresas')).toHaveCount(0);
    await tap(page, 'Cerrar');
  });

  await test.step('cancelar conserva la partida y reiniciar devuelve el saldo inicial', async () => {
    await expect(button(page, 'Mapa de misiones')).toContainText('3/8');
    await tap(page, 'Visitar el número 35');
    await tap(page, 'Reiniciar partida');
    await tap(page, 'Cancelar');
    await expect(exact(page, '3 / 3')).toBeVisible();
    await tap(page, 'Reiniciar partida');
    await tap(page, 'Reiniciar');
    await expect(phone).toContainText('0/8');
    await expect(exact(page, '¥30')).toBeVisible();
    await expect(button(page, 'Hablar con la vendedora')).toBeVisible();
  });
  expect(errors).toEqual([]);
});

test('elige misiones en cualquier orden y conserva el nombre y el progreso entre visitas', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await fasterAudio(page);
  await explore(page);
  await openMap(page);
  const atlas = page.locator('.mw-atlas');
  const name = atlas.getByLabel('Nombre del jugador', { exact: true });
  await name.fill('Luz');

  async function travel(id: 'intro' | 'plaza' | 'visit') {
    await atlas.locator(`[data-mission="${id}"]`).tap();
    await atlas.locator('.mw-travel').tap();
    await expect(atlas).toBeHidden();
    await page.locator(`.mw-pin[data-site="${id}"]`).tap();
    await expect(page.locator('.mw-dialogue')).toHaveAttribute('data-turn', id);
  }

  async function reopenMap(count: number) {
    await expect(page.locator('.mw')).toHaveAttribute('data-stage', String(count));
    await openMap(page);
    await expect(name).toHaveValue('Luz');
  }

  await test.step('queda para ir al cine antes de hacer las misiones iniciales', async () => {
    await travel('visit');
    await reply(page, lines.grammarClass.zh, 'visitTired');
    await reply(page, lines.notTired.zh, 'visitMovie');
    await reply(page, lines.movieTitle.zh, 'visitConfirm');
    await reply(page, lines.greatIdea.zh);
    await reopenMap(1);
  });

  await test.step('se presenta en el campus y responde en chino sin activar las ayudas', async () => {
    await travel('intro');
    await reply(page, lines.hi.zh, 'introName');
    await expect(page.locator('.mw-utterance')).toContainText(lines.askName.zh);
    await expect(exact(page, lines.askName.es)).toHaveCount(0);
    await expect(exact(page, lines.askName.py)).toHaveCount(0);
    await reply(page, lines.mary.zh, 'introCountry');
    await reply(page, lines.peru.zh, 'introStudy');
    await reply(page, lines.alsoChinese.zh, 'introMeet');
    await reply(page, lines.gladToo.zh);
    await reopenMap(2);
  });

  await test.step('pregunta por la foto de familia en la plaza y retoma la partida al recargar', async () => {
    await travel('plaza');
    await reply(page, lines.whosePhoto.zh, 'plazaPhoto');
    await reply(page, lines.askBrother.zh, 'plazaBrother');
    await reply(page, lines.askParents.zh, 'plazaParents');
    await reply(page, lines.interestingPhoto.zh);
    await reopenMap(3);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await enterStreet(page);
    await expect(button(page, 'Contestar a Song Hua')).toContainText('3/8');
    await expect(exact(page, '¥30')).toBeVisible();
    await reopenMap(3);
  });
});

type AudioWindow = typeof window & { worldAudio: { sources: string[]; player?: HTMLMediaElement } };

// These checks control only the browser's media events. The game owns all transitions.
async function controlledCall(page: Page) {
  await page.addInitScript(() => {
    const state: AudioWindow['worldAudio'] = { sources: [] };
    (window as AudioWindow).worldAudio = state;
    HTMLMediaElement.prototype.play = function () {
      state.player = this;
      state.sources.push(new URL(this.src).pathname);
      return Promise.resolve();
    };
  });
  const sources = () => page.evaluate(() => (window as AudioWindow).worldAudio.sources);
  const signal = (type: 'ended' | 'error') =>
    page.evaluate((event) => {
      const { player } = (window as AudioWindow).worldAudio;
      if (!player) throw Error('No se inició la reproducción');
      player.dispatchEvent(new Event(event));
    }, type);
  await explore(page);
  await tap(page, 'Contestar a Song Hua');
  await expect.poll(sources).toEqual([lineSource('where', 'npc')]);
  await signal('ended');
  await page.locator('[data-reply="location"]').tap();
  const selected = page.locator('.mw-choice.is-selected [data-reply="location"]');
  await expect(selected).toBeVisible();
  await expect(selected).toBeDisabled();
  return { sources, signal, selected };
}

test('escucha una sola respuesta antes de avanzar y repite el historial sin enviar otro turno', async ({
  page,
}) => {
  const { sources, signal, selected } = await controlledCall(page);
  const box = await selected.boundingBox();
  if (!box) throw Error('Falta la respuesta seleccionada');
  // A second physical tap must not queue another play, even if the button is now disabled.
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('.mw-utterance')).toContainText(lines.where.zh);
  const pair = [lineSource('where', 'npc'), locationAudio];
  expect(await sources()).toEqual(pair);
  await signal('ended');
  const current = page.locator('.mw-utterance');
  await expect(current).toContainText(lines.l6t4.zh);
  const history = page.locator('.mw-history');
  const player = history.locator('[data-role="player"][data-line="location"]');
  await expect(player).toHaveCount(1);
  await expect(player).toContainText(lines.location.zh);
  await expect(history.locator('[data-role="npc"][data-line="where"]')).toContainText(lines.where.zh);
  await signal('ended');
  await player.getByRole('button').tap();
  await expect.poll(sources).toEqual([...pair, lineSource('l6t4', 'npc'), locationAudio]);
  await signal('ended');
  await expect(current).toContainText(lines.l6t4.zh);
  await expect(player).toHaveCount(1);
  await expect(page.locator('[data-reply="l6t5"]')).toBeEnabled();
});

test('cerrar cancela la respuesta en curso y un fallo del MP3 permite continuar', async ({ page }) => {
  const { sources, signal, selected } = await controlledCall(page);
  await tap(page, 'Cerrar');
  await signal('ended');
  await expect(button(page, 'Contestar a Song Hua')).toContainText('0/8');
  expect(await sources()).toEqual([lineSource('where', 'npc'), locationAudio]);
  await tap(page, 'Contestar a Song Hua');
  await expect(page.locator('.mw-history [data-role="player"]')).toHaveCount(0);
  await signal('ended');
  await page.locator('[data-reply="location"]').tap();
  await expect(selected).toBeVisible();
  await signal('error');
  await expect(page.locator('.mw-utterance')).toContainText(lines.l6t4.zh);
  await signal('ended');
  await expect(page.locator('[data-reply="l6t5"]')).toBeEnabled();
});

test('el dictado exige una frase completa, respeta la elección del jugador y permite seguir por toque', async ({
  page,
}) => {
  await fasterAudio(page);
  // Fake recognition results only. No microphone is used and no voice leaves the test.
  await page.addInitScript(() => {
    const utterances = ['草莓', '我不知道。'];
    class Dictation {
      lang = '';
      onresult?: (e: unknown) => void;
      start() {
        if (this.lang !== 'zh-CN') throw Error('locale');
        setTimeout(() => this.onresult?.({ results: [[{ transcript: utterances.shift() }]] }), 120);
      }
      abort() {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: Dictation });
  });
  const api: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/')) api.push(req.url());
  });
  await explore(page);
  await tap(page, 'Contestar a Song Hua');
  await tap(page, 'Responder por voz');
  await expect(page.getByText(/Tu navegador puede enviar/)).toBeVisible();
  await tap(page, 'Usar micrófono');
  await expect(page.getByText(/No reconocí/)).toBeVisible();
  await expect(exact(page, '你现在在什么地方？')).toBeVisible();
  await tap(page, 'Responder por voz');
  await expect(page.locator('.mw-utterance')).toContainText('对面有没有一个饭馆？', { timeout: 15_000 });
  await reply(page, '有。有一个很大的饭馆。', 'route');
  await expect(exact(page, '你先过马路。饭馆后边有一条胡同。')).toBeVisible();
  await tap(page, 'Cerrar');
  expect(api).toEqual([]);
});

test('girar el iPhone suelta la palanca y conserva el diálogo, el saldo y la mochila', async ({ page }) => {
  test.setTimeout(60_000);
  await fasterAudio(page);
  const portrait = { width: 393, height: 710 };
  const landscape = { width: 852, height: 294 };
  const resize = async (viewport: typeof portrait) => {
    await page.setViewportSize(viewport);
    await expect
      .poll(() => page.locator('.mw canvas').evaluate((el: HTMLCanvasElement) => el.width / el.height))
      .toBeCloseTo(viewport.width / viewport.height, 1);
  };
  await page.setViewportSize(portrait);
  await explore(page);
  const stick = page.locator('.mw-stick');
  await expect(stick).toBeVisible({ timeout: 25_000 });
  const bounds = await stick.boundingBox();
  if (!bounds) throw new Error('Falta la palanca');
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height * 0.4);
  await page.mouse.down();
  try {
    await expect(stick).toHaveAttribute('style', /--y:/);
    await resize(landscape);
    await expect(stick).not.toHaveAttribute('style', /--y:/);
  } finally {
    await page.mouse.up();
  }
  await tap(page, 'Hablar con la vendedora');
  await reply(page, '草莓怎么卖？', 'cost');
  await reply(page, '您的草莓真贵。', 'taste');
  await tap(page, 'Mostrar pinyin');
  await tap(page, 'Mostrar español');
  const translation = page.locator('.mw-utterance [lang="es"]');
  await expect(translation).toBeInViewport({ ratio: 0.99 });
  await resize({ width: 667, height: 275 });
  await expect(page.locator('[data-reply="l7t12"]')).toBeInViewport({ ratio: 0.99 });
  await expect(button(page, 'Responder por voz')).toBeInViewport({ ratio: 0.99 });
  await resize(portrait);
  await expect(translation).toBeInViewport({ ratio: 0.99 });
  await resize(landscape);
  await expect(translation).toBeInViewport({ ratio: 0.99 });
  await reply(page, '便宜点儿吧，十四块一斤，好吗？', 'deal');
  await reply(page, '我要两斤草莓。', 'payment');
  await reply(page, '我给您钱。');
  await resize(portrait);
  await resize(landscape);
  await expect(button(page, 'Hablar con la vendedora')).toBeInViewport();
  const phone = button(page, 'Contestar a Song Hua');
  await expect(phone).toContainText('1/8');
  const call = await phone.boundingBox();
  expect(call?.x).toBeGreaterThan(landscape.width / 2);
  await resize({ width: 852, height: 393 });
  await expect(exact(page, '¥0')).toBeVisible();
  await tap(page, 'Mochila');
  await resize(landscape);
  await expect(button(page, 'Fresas')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'Cerrar');
  await expect(phone).toContainText('1/8');
});

test.describe('aviso de pantalla completa al girar', () => {
  const portrait = { width: 393, height: 710 };
  const landscape = { width: 852, height: 294 };

  async function openMobile(page: Page, device: 'safari' | 'android' | 'standalone' | 'crios' | 'denied') {
    await page.setViewportSize(portrait);
    await page.addInitScript((device) => {
      const android = device === 'android' || device === 'denied';
      Object.defineProperties(navigator, {
        userAgent: {
          value:
            device === 'crios'
              ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/131.0.0.0 Mobile/15E148 Safari/604.1'
              : android
                ? 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'
                : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
        },
        standalone: { value: device === 'standalone' },
      });
      Object.defineProperties(screen, {
        width: { get: () => (innerWidth > innerHeight ? 852 : 393) },
        height: { get: () => (innerWidth > innerHeight ? 393 : 852) },
      });
      let fullscreen: Element | null = null;
      Object.defineProperties(document, {
        fullscreenEnabled: { value: android },
        webkitFullscreenEnabled: { value: false },
        fullscreenElement: { get: () => fullscreen },
      });
      Object.defineProperties(Element.prototype, {
        webkitRequestFullscreen: { value: undefined },
        requestFullscreen: {
          value: android
            ? async function (this: Element) {
                if (this !== document.documentElement || navigator.userActivation?.isActive === false) {
                  throw new Error('La pantalla completa requiere un gesto sobre el documento');
                }
                if (device === 'denied') throw new TypeError('Fullscreen denied');
                fullscreen = document.documentElement;
                document.dispatchEvent(new Event('fullscreenchange'));
              }
            : undefined,
        },
      });
    }, device);
    await explore(page);
    const tip = page.locator('.mw-screen-tip');
    await expect(tip).toBeHidden();
    await page.setViewportSize(landscape);
    return tip;
  }

  test('Safari explica cómo ocultar la barra y retira el aviso al recuperar la altura', async ({ page }) => {
    const tip = await openMobile(page, 'safari');
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Ocultar barra de herramientas');
    await expect(button(page, 'Activar pantalla completa')).toHaveCount(0);
    await page.setViewportSize({ width: 852, height: 393 });
    await expect(tip).toBeHidden();
    await page.setViewportSize(portrait);
    await expect(tip).toBeHidden();
  });

  test('el aviso se puede cerrar y no cubre la ayuda ni la llamada', async ({ page }) => {
    const tip = await openMobile(page, 'safari');
    for (const action of ['Ayuda en español', 'Contestar a Song Hua']) {
      await expect(tip).toBeVisible();
      await tap(page, action);
      await expect(tip).toBeHidden();
      await page.setViewportSize(portrait);
      await tap(page, 'Cerrar');
      await expect(page.locator('.mw-stick')).toBeVisible();
      await page.setViewportSize(landscape);
    }
    await tap(page, 'Cerrar aviso de pantalla completa');
    await expect(tip).toBeHidden();
    await expect(button(page, 'Contestar a Song Hua')).toBeVisible();
    await page.setViewportSize(portrait);
    await page.setViewportSize(landscape);
    await page.waitForTimeout(650);
    await expect(tip).toBeHidden();
    await tap(page, 'Ayuda en español');
    await expect(page.locator('.mw-screen-help')).toContainText('Ocultar barra de herramientas');
  });

  test('otro navegador de iPhone dirige a Safari sin ofrecer un botón incompatible', async ({ page }) => {
    const tip = await openMobile(page, 'crios');
    await expect(tip).toContainText('Ábrelo en Safari');
    await expect(button(page, 'Activar pantalla completa')).toHaveCount(0);
  });

  test('si se deniega el cambio se puede cerrar el aviso y seguir jugando', async ({ page }) => {
    const tip = await openMobile(page, 'denied');
    await tap(page, 'Activar pantalla completa');
    await expect(tip).toContainText('El navegador bloqueó');
    await tap(page, 'Cerrar aviso de pantalla completa');
    await tap(page, 'Contestar a Song Hua');
    await expect(exact(page, '你现在在什么地方？')).toBeVisible();
  });

  test('Android solo solicita pantalla completa al tocar y escucha fullscreenchange', async ({ page }) => {
    const tip = await openMobile(page, 'android');
    await expect(tip).toBeVisible();
    expect(await page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    await tap(page, 'Activar pantalla completa');
    await expect
      .poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement))
      .toBe(true);
    await expect(tip).toBeHidden();
  });

  test('el juego ya abierto como app no muestra el aviso', async ({ page }) => {
    const tip = await openMobile(page, 'standalone');
    // Wait past the delayed appearance to avoid a trivially true negative assertion.
    await page.waitForTimeout(650);
    await expect(tip).toBeHidden();
  });
});

test('da la hora, orienta a una alumna, gana yuanes solo una vez y completa el pasaporte', async ({
  page,
}) => {
  test.setTimeout(100_000);
  await fasterAudio(page);
  await explore(page);
  const storageKey = 'ming-world:beijing-35:v1';
  await page.evaluate((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        name: 'Yue',
        intro: true,
        plaza: true,
        visit: true,
        call: true,
        market: true,
        door: true,
        helped: ['intro'],
        spoken: ['plaza'],
      }),
    );
  }, storageKey);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await enterStreet(page);
  await openMap(page);
  const atlas = page.locator('.mw-atlas');
  await expect(atlas.getByLabel('Nombre del jugador')).toHaveValue('Yue');
  await expect(atlas.locator('.mw-wallet')).toHaveText('¥0');
  async function job(key: 'time' | 'directions') {
    await tap(page, 'Encargos de vecinos');
    await atlas.locator(`[data-mission="${key}"]`).tap();
    await atlas.locator('.mw-travel').tap();
    await page.locator(`.mw-pin[data-site="${key}"]`).tap();
    await expect(page.locator('.mw-dialogue')).toHaveAttribute('data-turn', key);
  }
  async function choose(key: string, next?: TurnKey) {
    await page.locator(`[data-reply="${key}"]`).tap();
    await expect(page.locator('.mw-choice.is-selected')).toHaveCount(0, { timeout: 12_000 });
    if (next) await expect(page.locator('.mw-dialogue')).toHaveAttribute('data-turn', next);
  }
  await job('time');
  await expect(page.locator('.mw-time-clue')).toContainText('17:45');
  await choose('at530', 'time');
  await expect(page.locator('.mw-history [data-role="player"]')).toContainText('Yue');
  await choose('at545', 'clockThanks');
  await choose('youreWelcome');
  await expect(page.locator('.mw-stats')).toContainText('¥5');
  await openMap(page);
  await job('time');
  await expect(page.locator('.mw-time-clue')).toContainText('18:00');
  await choose('at600', 'clockThanks');
  await choose('goodbye');
  await expect(page.locator('.mw-stats')).toContainText('¥5');
  await openMap(page);
  await job('directions');
  await expect(page.locator('.mw-campus-clue')).toContainText('食堂');
  await choose('office', 'directions');
  await choose('canteen', 'findLibrary');
  await choose('gym', 'findLibrary');
  await choose('library', 'jobThanks');
  await choose('youreWelcome');
  await expect(page.locator('.mw-passport')).toContainText('8/8');
  await expect(page.locator('.mw-passport')).toContainText('Yue');
  await expect(page.locator('.mw-stamps button:enabled')).toHaveCount(8);
  await tap(page, 'La foto de familia');
  await expect(page.locator('.mw-bag .mw-words')).toContainText(lines.familyPhoto.zh);
  await tap(page, 'Cerrar');
  await expect(page.locator('.mw-stats')).toContainText('¥15');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await enterStreet(page);
  await openMap(page);
  await expect(atlas.locator('.mw-wallet')).toHaveText('¥15');
  await expect(page.locator('.mw')).toHaveAttribute('data-stage', '8');
});
