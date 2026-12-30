// Standalone invitation build. Publish only dist/world-online as a static project,
// without linking the Míng website or using its shared preview credentials.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';

const { MW_INVITE: invite, MW_PUBLIC_KEY: key, MW_REALTIME_URL: url, MW_CHANNEL: channel } = process.env;
if (!/^[a-z0-9-]{24,80}$/.test(invite || '') || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key || '') ||
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url || '') || !channel) {
  throw new Error('Falta la invitación o la configuración pública de Míng World.');
}
const dest = resolve('dist/world-online');
await rm(dest, { recursive: true, force: true });
await build({
  root: resolve('standalone/world'),
  configFile: false,
  envDir: false,
  publicDir: false,
  base: '/' + invite + '/',
  define: { WORLD_CONFIG: JSON.stringify({ key, url, channel }) },
  build: { emptyOutDir: true, outDir: resolve(dest, invite), target: 'es2020', sourcemap: false },
});

// The original dialogue code uses root-relative URLs. Ship just the game audio.
await cp('public/audio/world', dest + '/audio/world', { recursive: true });
await mkdir(dest + '/audio/mandarin', { recursive: true });
const lines = await readFile('components/world/lines.ts', 'utf8');
const counter = await readFile('components/world/checkout-lines.ts','utf8');
const recordings = new Set((lines+counter).match(/\/audio\/mandarin\/[\w-]+\.mp3/g));
if (!recordings.size) throw new Error('No se encontraron los audios de las misiones.');
for (const src of recordings) await cp('public' + src, dest + src);
const duelAssets = JSON.parse(await readFile('scripts/world-duel-media.json', 'utf8'));
for (const src of duelAssets) {
  if (!/^\/(audio|images)\/[a-zA-Z0-9_/-]+\.(mp3|webp|png|jpg)$/.test(src)) throw new Error('Ruta de recurso inválida');
  await cp('public' + src, dest + src);
}
await cp('public/favicon.svg', dest + '/favicon.svg');
await writeFile(dest + '/robots.txt', 'User-agent: *\nDisallow: /\n');
await writeFile(dest + '/404.html', '<!doctype html><html lang="es"><meta name="robots" content="noindex"><title>404</title><p>Abre la invitación completa para entrar.</p></html>');
await writeFile(dest + '/vercel.json', JSON.stringify({
  framework: null,
  trailingSlash: true,
  headers: [{ source: '/(.*)', headers: [
    { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
    { key: 'Referrer-Policy', value: 'no-referrer' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
  ] }],
}, null, 2));

// The serverless entry point is deliberately outside the Vite client tree.
await mkdir(dest + '/api', { recursive: true });
await cp('standalone/services/world.js', dest + '/api/world.js');
await writeFile(dest + '/package.json', JSON.stringify({
  private: true, type: 'module', dependencies: {'@vercel/blob': '3.0.1'},
}));
