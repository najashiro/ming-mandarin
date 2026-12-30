import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveReport } from '../../scripts/world-bot/report.mjs';
import { lines } from '../../components/world/lines';
import { clean, gameUrl, isolate, SetupError } from '../../scripts/world-bot/safety.mjs';

const fixture = 'online:{key:"sb_publishable_example",url:"https://demo.supabase.co",channel:"original"}';
const room = 'qa-' + randomUUID();
const invitation = 'https://example.org/pekin-' + 'a'.repeat(32);
afterEach(() => vi.unstubAllEnvs());

describe('Bot de pruebas de Míng World', () => {
  it('compara el saludo de ambos avatares y limita las muestras a los MP3 del encuentro', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ming-bots-'));
    try {
      const own = { file: 'encounter-1.mp3', voice: 'Cedar' };
      const heard = { file: 'encounter-2.mp3', voice: 'Audio del curso' };
      const exchange = ['MingBotA', 'MingBotB'].map((speaker, i, pair) => ({
        ...lines.hi,
        speaker,
        listener: pair[1 - i],
        avatar: i + 2,
        own,
        heard,
      }));
      const report = {
        started: new Date().toISOString(),
        seed: 1,
        ms: 1,
        steps: 1,
        runs: [
          {
            id: 'encounter',
            title: 'Encuentro',
            devices: 'Prueba',
            ms: 1,
            status: 'ok',
            steps: [],
            shots: [],
            issues: [],
            exchange,
          },
        ],
      };
      await writeFile(join(dir, own.file), 'emisor');
      await writeFile(join(dir, heard.file), 'receptor');
      await saveReport(dir, report);
      const html = await readFile(join(dir, 'informe.html'), 'utf8');
      expect(html).toContain('con la misma grabación de Cedar');
      expect(html).toContain('el compañero oyó una grabación distinta');
      expect(html.match(/<audio controls/g)).toHaveLength(4);
      expect(html).toContain('data:audio/mpeg;base64,' + Buffer.from('receptor').toString('base64'));
      heard.file = '../encounter-2.mp3';
      await expect(saveReport(dir, report)).rejects.toThrow('Nombre de audio no válido');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it('solo sustituye la sala de la configuración del juego sin alterar otras propiedades', () => {
    for (const quote of ['"', "'", String.fromCharCode(96)]) {
      const script = ('const other={channel:"original"}; mount({' + fixture + '})').replaceAll('"', quote);
      const result = isolate(script, room);
      expect(result.replace(room, 'original')).toBe(script);
      expect(result).toContain('other={channel:' + quote + 'original' + quote);
      expect(result).toContain('channel:' + quote + room + quote);
    }
  });
  it('impide entrar con un canal desconocido, sin configuración o con dos configuraciones', () => {
    expect(() => isolate(fixture, 'original')).toThrow(SetupError);
    expect(() => isolate('mount({})', room)).toThrow(SetupError);
    expect(() => isolate(fixture + ',' + fixture, room)).toThrow(SetupError);
    expect(() => isolate(fixture.replace('online:', 'other:'), room)).toThrow(SetupError);
  });
  it('normaliza la invitación y rechaza parámetros, contraseñas y destinos sin invitación', () => {
    vi.stubEnv('WORLD_BOT_URL', invitation);
    expect(gameUrl().href).toBe(invitation + '/');
    for (const url of [
      invitation + '?a=b',
      invitation.replace('https:', 'http:'),
      invitation.replace('//', '//a:b@'),
      'https://example.org',
    ]) {
      vi.stubEnv('WORLD_BOT_URL', url);
      expect(() => gameUrl()).toThrow(SetupError);
    }
  });
  it('elimina invitaciones, canales, claves y datos de acceso de los diagnósticos', () => {
    const output = clean(
      [invitation, 'sb_publishable_example', room, 'token=sensible', '/Users/test/game'].join(' '),
    );
    expect(output).not.toMatch(/pekin|publishable|example|sensible|Users|qa-/);
    expect(clean('Error HTTP 404 · fruta.mp3')).toBe('Error HTTP 404 · fruta.mp3');
  });
});
