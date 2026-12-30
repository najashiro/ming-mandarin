import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const tap = (p, name) => p.getByRole('button', { name, exact: true }).tap();

// The street uses detached Audio objects. Observe real play calls inside these
// disposable browsers without playing, unmuting or replacing any sound.
async function observeAudio(page) {
  await page.evaluate(() => {
    if (window.mingBotAudio) {
      window.mingBotAudio.length = 0;
      return;
    }
    const original = HTMLMediaElement.prototype.play;
    window.mingBotAudio = [];
    HTMLMediaElement.prototype.play = function (...args) {
      const event = { path: '', ended: false };
      window.mingBotAudio.push(event);
      this.addEventListener(
        'playing',
        () => {
          const url = new URL(this.currentSrc);
          if (url.origin === location.origin && !this.muted && this.volume > 0) event.path = url.pathname;
        },
        { once: true },
      );
      this.addEventListener(
        'ended',
        () => {
          event.ended = this.currentTime > 0;
        },
        { once: true },
      );
      const play = original.apply(this, args);
      play.catch((err) => {
        event.error = err.name;
      });
      return play;
    };
  });
}

async function finished({ p, alias }, turn, expect) {
  await expect
    .poll(() => p.evaluate(() => window.mingBotAudio[0]), {
      message: alias + ' debe reproducir la grabación del turno ' + turn + ' hasta el final',
      timeout: 15000,
      intervals: [150, 250, 350],
    })
    .toMatchObject({ ended: true });
  const events = await p.evaluate(() => window.mingBotAudio);
  expect(events, 'Cada frase debe sonar una sola vez por dispositivo').toHaveLength(1);
  expect(events[0].path, 'El reproductor debe tener sonido y usar un MP3 de Míng').toMatch(
    /^\/audio\/(?:world\/(?:[\w-]+\/)+|mandarin\/)[\w-]+\.mp3$/,
  );
  return events[0].path;
}

// Download the published MP3 through each browser context. Never record the microphone.
async function publishedAudio(p, path) {
  const res = await p.request.get(new URL(path, p.url()).href, { maxRedirects: 0, timeout: 12000 });
  try {
    if (!res.ok()) throw Error('No se pudo guardar la muestra. HTTP ' + res.status());
    return await res.body();
  } finally {
    await res.dispose();
  }
}

export async function runEncounter({ page, partner, dir, recordTurn, expect, step, snap, loadWorld, issue }) {
  const { lines } = await loadWorld('lines');
  const { phrases } = await loadWorld('social');
  const { avatarLineSource, playerVoice } = await loadWorld('avatar-voice');
  const firstTake = new Map();
  const bots = [
    { p: page, alias: 'MingBotA', avatar: 2 },
    { p: partner, alias: 'MingBotB', avatar: 3 },
  ];
  const both = (fn) => Promise.all(bots.map(fn));

  await step('Separarse en la ciudad y comprobar que la voz de la calle solo llega de cerca', async () => {
    await tap(partner, 'Mapa y misiones');
    const map = partner.getByRole('dialog', { name: 'Mapa de Pekín' });
    await map.locator('[data-mission="intro"]').tap();
    await map.locator('.mw-travel').tap();
    await tap(partner, 'Hablar con compañeros');
    await expect(partner.locator('.mw-phrases [role="status"]')).toContainText('Solo práctica');
    await observeAudio(partner);
    await partner.locator('[data-phrase="hi"]').tap();
    expect(await finished(bots[1], 1, expect)).toBe(avatarLineSource('hi', bots[1].avatar - 1));
    await expect(page.locator('.mw-heard')).toHaveCount(0);
    await tap(partner, 'Cerrar');
  });
  await step('MingBotB busca a MingBotA y comprueba los dos avatares al encontrarse', async () => {
    await tap(partner, 'Compañeros en línea');
    await expect(partner.locator('.mw-member[data-member] small')).toContainText('En la ciudad');
    await tap(partner, 'Encontrar a MingBotA');
    await both(async ({ p, avatar }, i) => {
      await tap(p, 'Compañeros en línea');
      const other = p.locator('.mw-member[data-member]');
      await expect(other.locator('small')).toContainText('Cerca');
      await expect(other).toContainText(bots[1 - i].alias);
      await expect(other.locator('.mw-face')).toHaveAttribute('data-avatar', String(bots[1 - i].avatar - 1));
      await expect(p.locator('.mw-member:not([data-member]) .mw-face')).toHaveAttribute(
        'data-avatar',
        String(avatar - 1),
      );
      await tap(p, 'Volver a la calle');
    });
    await snap(page, 'Los dos avatares se encuentran en Pekín');
  });

  // Each response waits for the incoming line, its sender and both audio
  // elements. Nothing is delivered through the bot instead of the game.
  const turns = [
    'hi',
    'hi',
    'glad',
    'gladToo',
    'practiceTogether',
    'greatIdea',
    'thanks',
    'youreWelcome',
    'goodbye',
    'goodbye',
  ];
  for (const [i, id] of turns.entries()) {
    const speaker = bots[i % 2],
      listener = bots[1 - (i % 2)];
    const line = lines[id];
    await step(speaker.alias + ' → ' + listener.alias + ' · ' + line.zh, async () => {
      expect(phrases).toContain(id);
      const send = async () => {
        await both(({ p }) => observeAudio(p));
        await tap(speaker.p, 'Hablar con compañeros');
        await expect(speaker.p.locator('.mw-phrases [role="status"]')).toContainText(listener.alias);
        await speaker.p.locator('[data-phrase="' + id + '"]').tap();
        // Verify the local utterance before treating a missing remote bubble as a delivery problem.
        await expect(speaker.p.locator('.mw-heard bdi')).toHaveText('我');
        await expect(speaker.p.locator('.mw-heard span')).toHaveText(line.zh);
      };
      const receive = async () => {
        const bubble = listener.p.locator('.mw-heard');
        await expect(bubble.locator('bdi'), listener.alias + ' debe identificar al emisor').toHaveText(
          speaker.alias,
          { timeout: 5000 },
        );
        await expect(bubble.locator('span')).toHaveText(line.zh);
      };
      await send();
      try {
        await receive();
      } catch {
        // Repeating an unacknowledged phrase must not turn a failure into a clean run.
        issue(
          listener.p,
          'No se confirmó la recepción de «' + line.zh + '» en el primer intento. Se repite una vez.',
        );
        await snap(listener.p, 'Primer intento sin confirmación');
        await send();
        await receive();
      }
      if (i === 0 || i === 1 || id === 'practiceTogether')
        await snap(listener.p, speaker.alias + ' · ' + line.zh);
      const [said, received] = await Promise.all([speaker, listener].map((b) => finished(b, i + 1, expect)));
      const avatar = speaker.avatar - 1;
      const voice = playerVoice(avatar);
      expect(said, 'La frase debe usar la voz del avatar que habla').toBe(avatarLineSource(id, avatar));
      expect(received, 'El compañero debe oír el mismo MP3 del emisor').toBe(said);
      const [own, heard, local] = await Promise.all([
        publishedAudio(speaker.p, said),
        publishedAudio(listener.p, received),
        readFile('public' + said),
      ]);
      expect(own.equals(heard), 'Los dos dispositivos deben recibir un archivo idéntico').toBe(true);
      expect(own.equals(local), 'El MP3 publicado debe coincidir con el catálogo local').toBe(true);

      // Both players greet and say goodbye. Different URLs alone could hide duplicate audio.
      const first = firstTake.get(id);
      if (first) {
        expect(voice, 'Los avatares 2 y 3 deben tener voces distintas').not.toBe(first.voice);
        expect(own.equals(first.audio), 'Los avatares repitieron la misma grabación').toBe(false);
      } else if (id === 'hi' || id === 'goodbye') {
        firstTake.set(id, { voice, audio: own });
      }
      const file = 'encounter-' + (i + 1) + '.mp3';
      await writeFile(join(dir, file), own);
      const clip = { file, voice: voice[0].toUpperCase() + voice.slice(1) };
      recordTurn({
        speaker: speaker.alias,
        listener: listener.alias,
        avatar: speaker.avatar,
        zh: line.zh,
        py: line.py,
        es: line.es,
        own: clip,
        heard: clip,
      });
    });
  }
  await step('Despedirse y salir sin dejar un jugador fantasma', async () => {
    await tap(partner, 'Compañeros en línea');
    await tap(partner, 'Salir de la sala');
    await expect(partner.getByLabel('Alias', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Compañeros en línea' })).toHaveAttribute(
      'data-count',
      '1',
      { timeout: 16000 },
    );
    await expect(page.getByRole('button', { name: 'Ver a MingBotB' })).toHaveCount(0);
  });
}
