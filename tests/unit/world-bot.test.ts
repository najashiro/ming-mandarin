import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { clean, gameUrl, isolate, SetupError } from '../../scripts/world-bot/safety.mjs';

const fixture = 'online:{key:"sb_publishable_example",url:"https://demo.supabase.co",channel:"original"}';
const room = 'qa-' + randomUUID();
const invitation = 'https://example.org/pekin-' + 'a'.repeat(32);
afterEach(() => vi.unstubAllEnvs());

describe('Bot de pruebas de Míng World', () => {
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
