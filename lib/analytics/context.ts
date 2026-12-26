import 'server-only';

import { isIP } from 'node:net';
import { userAgent } from 'next/server';

function geography(headers: Headers, vercel: boolean) {
  const rawCountry = vercel ? headers.get('x-vercel-ip-country')?.toUpperCase() ?? '' : '';
  if (!/^[A-Z]{2}$/.test(rawCountry) || rawCountry === 'XX' || rawCountry === 'ZZ') {
    return { country: '', region: '', city: '' };
  }

  const subdivision = headers.get('x-vercel-ip-country-region')?.toUpperCase() ?? '';
  const region = /^[A-Z0-9]{1,3}$/.test(subdivision) ? `${rawCountry}-${subdivision}` : '';
  let city = '';
  try {
    const name = decodeURIComponent(headers.get('x-vercel-ip-city') ?? '').trim().normalize('NFC');
    if (/^\p{L}[\p{L}\p{M} .’'()-]{0,59}$/u.test(name)) city = `${name} · ${rawCountry}`;
  } catch { /* La ciudad puede faltar o tener una codificación inválida. */ }
  return { country: rawCountry, region, city };
}

import { allowedSource } from './source';

const systems = new Map([
  ['Android', 'Android'], ['iOS', 'iOS'], ['Mac OS', 'macOS'], ['Windows', 'Windows'],
  ['Chromium OS', 'ChromeOS'], ['Linux', 'Linux'], ['Ubuntu', 'Linux'], ['Debian', 'Linux'], ['Fedora', 'Linux'],
]);
const browsers = new Map([
  ['Chrome', 'Chrome'], ['Chrome Mobile', 'Chrome'], ['Chrome WebView', 'WebView'],
  ['Safari', 'Safari'], ['Mobile Safari', 'Safari'], ['WebKit', 'WebView'],
  ['Edge', 'Edge'], ['Firefox', 'Firefox'], ['Firefox Focus', 'Firefox'], ['Samsung Internet', 'Samsung Internet'],
  ['Opera', 'Opera'], ['Opera Mini', 'Opera'], ['Opera Mobile', 'Opera'], ['Yandex', 'Yandex'],
]);

export function analyticsDimensions(request: Request, source: unknown, vercel = process.env.VERCEL === '1') {
  const agent = userAgent(request);
  // Algunos navegadores de personas también incluyen "Yandex" o "WhatsApp" en su agente.
  const bot = /\b(?:googlebot|adsbot-google|google-inspectiontool|bingbot|bingpreview|duckduckbot|baiduspider|yandexbot|applebot|gptbot|oai-searchbot|claudebot|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|ahrefsbot|semrushbot)\b|^whatsapp\//i.test(agent.ua);
  const mobileMac = agent.os.name === 'Mac OS' && /\bMobile\//i.test(agent.ua);
  const os = mobileMac ? 'iOS' : systems.get(agent.os.name ?? '') ?? '';
  const browser = browsers.get(agent.browser.name ?? '') ?? '';
  let device = '';
  if (mobileMac || agent.device.type === 'tablet') device = 'Tableta';
  else if (agent.device.type === 'mobile') device = 'Móvil';
  else if (!agent.device.type && ['Windows', 'macOS', 'ChromeOS', 'Linux'].includes(os)) device = 'PC';

  return {
    ...geography(request.headers, vercel),
    device, os, browser, source: allowedSource(source), bot,
  };
}

// Solo para el diagnóstico del administrador actual. No forma parte de analyticsDimensions.
export function maskedOwnIp(request: Request, vercel = process.env.VERCEL === '1'): string | null {
  if (!vercel) return null;
  const address = request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-forwarded-for') ?? '';
  if (isIP(address) === 4) return `${address.slice(0, address.lastIndexOf('.'))}.×`;
  if (isIP(address) !== 6 || address.includes('%')) return null;

  // Normalizar también las IPv6 comprimidas y las direcciones IPv4 representadas como IPv6.
  const normalized = new URL(`http://[${address}]/`).hostname.slice(1, -1);
  const [head, tail] = normalized.split('::');
  const prefix = head ? head.split(':') : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(':') : [];
    prefix.push(...Array(8 - prefix.length - end.length).fill('0'), ...end);
  }
  return `${prefix.slice(0, 3).join(':')}:…`;
}
