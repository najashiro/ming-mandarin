import { globSync } from 'node:fs';
import { stripVTControlCharacters } from 'node:util';

export class SetupError extends Error {}
export function gameUrl() {
  let address = process.env.WORLD_BOT_URL;
  if (!address) {
    const copies = globSync('dist/world-online/pekin-*/index.html');
    if (copies.length === 1)
      address = 'https://ming-world-online.vercel.app/' + copies[0].split('/')[2] + '/';
  }
  let url;
  try {
    url = new URL(address);
  } catch {
    throw new SetupError(
      'Falta la invitación. Configura WORLD_BOT_URL o genera la versión multijugador en dist/world-online.',
    );
  }
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/[a-z0-9-]{24,80}\/?$/.test(url.pathname)
  ) {
    throw new SetupError('Usa el enlace completo de invitación al multijugador, sin parámetros.');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

// The static build defines WORLD_CONFIG exactly once. Only the copy delivered to
// this browser is changed. A different format must never join the public room.
export function isolate(source, room) {
  const config =
    /(online:\{key:[\x60"']sb_publishable_[\w-]+[\x60"'],url:[\x60"']https:\/\/[a-z0-9]+\.supabase\.co[\x60"'],channel:([\x60"']))[\w-]+\2\}/g;
  const matches = [...source.matchAll(config)];
  if (matches.length !== 1 || !/^qa-[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(room))
    throw new SetupError('No pude aislar la sala. Se canceló la entrada para proteger a los jugadores.');
  return source.replace(config, (_, prefix, quote) => prefix + room + quote + '}');
}

export function clean(message) {
  return stripVTControlCharacters(String(message))
    .replace(
      /(?:https?|wss?):\/\/[^\s"']+|(?:pekin-|sb_publishable_)[\w-]+|[a-z\d-]{32,}|\/Users\/[^\n]+/gi,
      '[privado]',
    )
    .replace(/(?:apikey|token|secret)=[^\s&]+/gi, '[privado]')
    .slice(0, 750)
    .trim();
}
