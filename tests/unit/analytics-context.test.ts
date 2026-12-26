import { sourceCategory } from '@/lib/analytics/source';
import { describe, expect, it, vi } from 'vitest';
import { analyticsDimensions, maskedOwnIp } from '@/lib/analytics/context';

vi.mock('server-only', () => ({}));

const request = (headers: Record<string, string> = {}) => new Request('https://ming.example/api/analytics/collect', { headers });
const geo = {
  'x-vercel-ip-country': 'PE',
  'x-vercel-ip-country-region': 'LIM',
  'x-vercel-ip-city': 'Lima',
};

describe('contexto analítico de la solicitud', () => {
  it('solo usa geografía de Vercel y nunca incluye IP, URL, agente ni valores libres', () => {
    const access = request({
      ...geo,
      'x-vercel-forwarded-for': '203.0.113.84',
      'x-vercel-ip-latitude': '-12.052',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    });
    expect(analyticsDimensions(access, 'Otra referencia', true)).toEqual({
      country: 'PE', region: 'PE-LIM', city: 'Lima · PE',
      device: 'PC', os: 'Windows', browser: 'Chrome', source: 'Otra referencia', bot: false,
    });
    expect(analyticsDimensions(access, null, false)).toMatchObject({ country: '', region: '', city: '' });
  });

  it('decodifica ciudades y mantiene desconocidos sin inventar dimensiones', () => {
    expect(analyticsDimensions(request({
      'x-vercel-ip-country': 'br', 'x-vercel-ip-city': 'S%C3%A3o%20Paulo',
    }), null, true)).toEqual({
      country: 'BR', region: '', city: 'São Paulo · BR',
      device: '', os: '', browser: '', source: '', bot: false,
    });
    expect(analyticsDimensions(request({ ...geo, 'x-vercel-ip-country': 'XX' }), null, true))
      .toMatchObject({ country: '', region: '', city: '' });
    expect(analyticsDimensions(request({ ...geo, 'x-vercel-ip-city': '%E0%A4', 'x-vercel-ip-country-region': 'US-CA' }), null, true))
      .toMatchObject({ country: 'PE', region: '', city: '' });
    expect(analyticsDimensions(request({ ...geo, 'x-vercel-ip-city': 'https://example.org/' }), null, true).city).toBe('');
  });

  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', 'Móvil', 'iOS', 'Safari'],
    ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36 EdgA/111.0.0.0', 'Móvil', 'Android', 'Edge'],
    ['Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1', 'Tableta', 'iOS', 'Safari'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1', 'Tableta', 'iOS', 'Safari'],
    ['Mozilla/5.0 (Linux; Android 13; SM-X716B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', 'Tableta', 'Android', 'Chrome'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:123.0) Gecko/20100101 Firefox/123.0', 'PC', 'Linux', 'Firefox'],
  ])('agrupa plataformas sin modelo ni versión (%s)', (ua, device, os, browser) => {
    expect(analyticsDimensions(request({ 'user-agent': ua }), '')).toMatchObject({ device, os, browser, bot: false });
  });

  it.each([
    ['https://www.google.com.pe', '', 'Buscadores'],
    ['https://www.google.com', ' WhatsApp ', 'WhatsApp'],
    ['https://l.instagram.com', 'campaña privada', 'Redes sociales'],
    ['https://www.google.com.ejemplo.com', undefined, 'Otra referencia'],
    ['https://wa.me.ejemplo.com', 'constructor', 'Otra referencia'],
    ['https://mail.google.com', null, 'Correo'],
    ['https://web.whatsapp.com', null, 'WhatsApp'],
    ['https://www.ming.example', null, 'Directo o sin referencia'],
    ['https://ming-preview.vercel.app', null, 'Directo o sin referencia'],
    ['javascript:alert(1)', 'texto libre', 'Directo o sin referencia'],
    [null, 'newsletter', 'Correo'],
    [{ url: 'https://google.com' }, ['whatsapp'], 'Directo o sin referencia'],
  ])('agrupa procedencias y prioriza solo campañas reconocidas (%s)', (referrer, campaign, source) => {
    expect(sourceCategory('ming.example', referrer, campaign)).toBe(source);
  });

  it('señala rastreadores conocidos sin excluir navegadores por menciones sueltas', () => {
    for (const ua of ['Googlebot/2.1', 'facebookexternalhit/1.1', 'WhatsApp/2.23.14', 'Mozilla/5.0 (compatible; bingbot/2.0)']) {
      expect(analyticsDimensions(request({ 'user-agent': ua }), '').bot).toBe(true);
    }
    for (const ua of ['', 'Mozilla/5.0 Yandex', 'Mozilla/5.0 Mobile Safari/604.1 WhatsApp/2.22', 'MiRobot']) {
      expect(analyticsDimensions(request({ 'user-agent': ua }), '').bot).toBe(false);
    }
  });
});

describe('autodiagnóstico privado de red', () => {
  it.each([
    ['203.0.113.42', '203.0.113.×'],
    ['2001:DB8:abcd:1234:5678:abcd:abcd:abcd', '2001:db8:abcd:…'],
    ['2001:db8::1', '2001:db8:0:…'],
    ['::ffff:192.0.2.56', '0:0:0:…'],
    ['::1', '0:0:0:…'],
    ['fe80::1%eth0', null],
    ['198.51.100.3, 192.0.2.9', null],
    ['999.3.4.5', null],
    ['', null],
  ])('solo devuelve un prefijo enmascarado en Vercel (%s)', (address, expected) => {
    const access = request({ 'x-forwarded-for': address });
    expect(maskedOwnIp(access, true)).toBe(expected);
    expect(maskedOwnIp(access, false)).toBeNull();
  });

  it('prefiere el dato de la plataforma sin recurrir a cabeceras arbitrarias', () => {
    expect(maskedOwnIp(request({ 'x-vercel-forwarded-for': '203.0.113.27', 'x-forwarded-for': '198.51.100.16' }), true)).toBe('203.0.113.×');
    expect(maskedOwnIp(request({ 'client-ip': '203.0.113.27' }), true)).toBeNull();
  });
});
