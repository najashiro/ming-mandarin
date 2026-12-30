import { randomInt, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { chromium, webkit, expect as check } from '@playwright/test';
import { gameUrl, clean, SetupError } from './safety.mjs';
import { createPlayer } from './session.mjs';

const scenarios = [
  ['walk', 'Paseo y primera misión', 'runWalk'],
  ['city', 'Trabajos, cine y compras', 'runCity'],
  ['encounter', 'Encuentro en la calle y voces', 'runEncounter', true],
  ['social', 'Misión en pareja y chat', 'runSocial', true],
  ['duel', 'Duelo de escucha', 'runDuel', true],
  ['cinema', 'Una sesión de cine para dos', 'runCinema', true],
  ['arcade', 'Dos jugadores en el salón de juegos', 'runArcade', true],
  ['outings', 'Paseo de dos amigos por la avenida', 'runOutings', true],
  ['gestures', 'Gestos compartidos y cambio de cámara', 'runGestures', true],
  ['journey', 'Las ocho misiones por los barrios de Pekín', 'runJourney', true],
  ['explore', 'Exploración de controles', 'runExplore'],
  ['savings', 'Bicicletas y apartamentos con saldo de prueba local', 'runSavings', true],
];
const expect = check.configure({ timeout: 10000 });
const { values: args } = parseArgs({
  options: {
    only: { type: 'string' },
    seed: { type: 'string' },
    steps: { type: 'string', default: '12' },
    headed: { type: 'boolean' },
    help: { type: 'boolean' },
  },
});
const ids = args.only?.split(',') ?? scenarios.map((s) => s[0]).filter((id) => id !== 'savings');
const seed = Number(args.seed ?? randomInt(0x100000000)),
  steps = Number(args.steps);
if (
  args.help ||
  !ids.every((id) => scenarios.some((s) => s[0] === id)) ||
  !Number.isInteger(seed) ||
  seed < 0 ||
  seed > 0xffffffff ||
  !Number.isInteger(steps) ||
  steps < 1 ||
  steps > 100
) {
  console.log(
    'pnpm bot:world [--only ' +
      scenarios.map(([id]) => id).join(',') +
      '] [--seed 0…4294967295] [--steps 1…100] [--headed]',
  );
  process.exit(args.help ? 0 : 2);
}

const start = Date.now();
const report = { started: new Date(start).toISOString(), ms: 0, seed, steps, build: '', runs: [] };
const dir = join('output', 'world-bot', report.started.replace(/[:.]/g, '-'));
await mkdir(dir, { recursive: true });
let vite;
async function loadWorld(name) {
  if (!vite) {
    const { createServer } = await import('vite');
    vite = await createServer({
      configFile: false,
      envDir: false,
      appType: 'custom',
      server: { middlewareMode: true, watch: null, hmr: false, ws: false },
      optimizeDeps: { noDiscovery: true },
    });
  }
  return vite.ssrLoadModule('/components/world/' + name + '.ts');
}

// A WebGL context can exist even if the canvas renders a single flat colour.
// Inspect the centre of the street, away from the HUD, before retrying.
async function streetRendered(page) {
  const { width, height } = page.viewportSize();
  const frame = await page.screenshot({
    clip: {
      x: Math.floor(width * 0.3),
      y: Math.floor(height * 0.33),
      width: Math.floor(width * 0.4),
      height: Math.floor(height * 0.35),
    },
  });
  const { channels } = await sharp(frame).removeAlpha().stats();
  return channels.slice(0, 3).some((channel) => channel.stdev > 4);
}

async function run([id, title, fn, paired = false]) {
  const begin = Date.now(),
    browsers = [],
    players = new Map();
  const devices = paired ? 'Escritorio en Chromium e iPhone simulado en WebKit' : 'iPhone simulado en WebKit';
  const result = { id, title, devices, ms: 0, status: 'ok', steps: [], issues: [], shots: [] };
  report.runs.push(result);
  const room = 'qa-' + randomUUID();
  let current = 'Preparar la prueba',
    closing = false;
  console.log('\n' + title);
  function issue(page, detail) {
    const player = players.get(page);
    detail = clean(detail);
    if (
      closing ||
      result.issues.length >= 30 ||
      result.issues.some((i) => i.player === player && i.detail === detail && i.step === current)
    )
      return;
    result.issues.push({ step: current, player, detail });
    console.log('  ! ' + player + ' · ' + detail);
  }
  function observe(page, alias) {
    players.set(page, alias);
    page.on('pageerror', (e) => issue(page, 'Error de JavaScript · ' + e.message));
    page.on('crash', () => issue(page, 'El navegador cerró la escena de forma inesperada.'));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/i.test(m.text()))
        issue(page, 'Consola · ' + m.text());
    });
    const resource = (req) => {
      const path = new URL(req.url()).pathname;
      return /^\/(audio|images)\//.test(path) ? path.split('/').pop() : req.resourceType();
    };
    page.on('response', (res) => {
      const name = new URL(res.url()).pathname.split('/').pop();
      if (res.request().resourceType() === 'script' && /^index-[\w-]+\.js$/.test(name)) {
        if (report.build && name !== report.build)
          issue(page, 'Cambió la versión del juego durante la prueba.');
        else report.build = name;
      }
      if (res.status() >= 400) issue(page, 'HTTP ' + res.status() + ' · ' + resource(res.request()));
    });
    page.on('requestfailed', (req) => {
      const reason = req.failure()?.errorText || '';
      // WebKit cancels partially buffered media when the speaker changes.
      if (!/abort|cancel/i.test(reason)) issue(page, 'Petición fallida · ' + resource(req) + ' · ' + reason);
    });
  }
  async function snap(page, label) {
    if (page.isClosed()) return;
    const player = players.get(page);
    const file = id + '-' + player + '-' + (result.shots.length + 1) + '.jpg';
    await page.screenshot({ path: join(dir, file), type: 'jpeg', quality: 82, timeout: 6500 });
    result.shots.push({ step: current, player, label, file, ...page.viewportSize() });
  }
  async function step(title, action) {
    current = title;
    const record = { title, ms: 0, ok: false };
    result.steps.push(record);
    const at = Date.now(),
      count = result.issues.length;
    try {
      await action();
      record.ok = result.issues.length === count;
      if (!record.ok && !result.shots.some((shot) => shot.step === current))
        await Promise.all([...players.keys()].map((p) => snap(p, 'Incidencia en este paso').catch(() => {})));
      console.log((record.ok ? '  ✓ ' : '  ! ') + title);
    } catch (e) {
      record.error = clean(e.message);
      throw e;
    } finally {
      record.ms = Date.now() - at;
    }
  }
  const count = (page, n) =>
    expect(
      page.getByRole('button', { name: 'Compañeros en línea', exact: true }),
      'Número de jugadores en la sala de prueba',
    ).toHaveAttribute('data-count', String(n), { timeout: 16000 });
  try {
    const url = gameUrl();
    if (id === 'savings' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
      throw new SetupError('Para probar con saldo simulado usa una compilación local de Míng World.');
    }
    const scenario = await import('./' + (id === 'duel' ? 'social' : id) + '.mjs');
    async function joinPlayer(profile, alias, avatar) {
      let browser;
      try {
        browser = await (profile === 'desktop' ? chromium : webkit).launch({ headless: !args.headed });
      } catch {
        throw new SetupError(
          'No se pudo iniciar ' +
            profile +
            '. Verifica la instalación con pnpm exec playwright install chromium webkit.',
        );
      }
      browsers.push(browser);
      const person = await createPlayer({ browser, profile, url, room, alias, avatar, observe });
      if (id === 'savings') await scenario.prepareWallet(person.page, loadWorld);
      await person.enter();
      await count(person.page, browsers.length);
      await expect
        .poll(() => streetRendered(person.page), {
          message: 'La escena 3D parece vacía o de un solo color al entrar',
          timeout: 7000,
        })
        .toBe(true);
      return person;
    }
    let first, second;
    await step('Entrar con un perfil nuevo en una sala temporal', async () => {
      first = await joinPlayer(paired ? 'desktop' : 'mobile', 'MingBotA', id === 'encounter' ? 2 : 1);
      await expect(first.page.locator('.mw-canvas')).toBeVisible();
      if (id === 'walk') await snap(first.page, 'Punto de partida');
    });
    if (paired)
      await step('Conectar al segundo jugador y comprobar que ambos se ven en la sala', async () => {
        second = await joinPlayer('mobile', 'MingBotB', id === 'encounter' ? 3 : 2);
        await count(first.page, 2);
      });
    const reenter = async () => {
      await first.enter(true);
      await count(first.page, 1);
    };
    await scenario[fn]({
      page: first.page,
      partner: second?.page,
      dir,
      recordTurn(turn) {
        (result.exchange ??= []).push(turn);
      },
      expect,
      step,
      snap,
      issue,
      reenter,
      loadWorld,
      steps,
      seed,
    });
    if (result.issues.length) result.status = 'review';
  } catch (e) {
    result.status = e instanceof SetupError || e.code === 'ERR_MODULE_NOT_FOUND' ? 'blocked' : 'review';
    const desc = clean(e.message);
    if (!result.steps.at(-1)?.error)
      result.steps.push({ title: 'Preparar o continuar el recorrido', ok: false, ms: 0, error: desc });
    console.log('  × ' + current + '\n' + desc);
    await Promise.all([...players.keys()].map((p) => snap(p, 'Pantalla al detenerse').catch(() => {})));
  } finally {
    closing = true;
    await Promise.allSettled(browsers.map((b) => b.close()));
    result.ms = Date.now() - begin;
  }
}
console.log('Míng World · Semilla ' + seed + ' · ' + dir);
try {
  for (const scenario of scenarios.filter((s) => ids.includes(s[0]))) {
    await run(scenario);
    report.ms = Date.now() - start;
    await writeFile(join(dir, 'informe.json'), JSON.stringify(report, null, 2) + '\n');
    if (report.runs.at(-1).status === 'blocked') break;
  }
} finally {
  await vite?.close();
}
const { saveReport } = await import('./report.mjs');
await saveReport(dir, report);
console.log('\nInforme · ' + join(dir, 'informe.html'));
if (process.env.WORLD_BOT_OPEN === '1' && process.platform === 'darwin') {
  const { spawnSync } = await import('node:child_process');
  spawnSync('open', [join(dir, 'informe.html')]);
}
process.exitCode = report.runs.some((r) => r.status === 'blocked')
  ? 2
  : report.runs.some((r) => r.status === 'review')
    ? 1
    : 0;
