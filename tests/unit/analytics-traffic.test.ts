import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analyticsFilters, classifyTraffic } from '@/lib/analytics/traffic';
import { lessonName, moduleName, number, percent, shortDate } from '@/lib/analytics/presentation';
import {
  analyticsSessionId, DEVICE_COOKIE, DEVICE_MAX_AGE, deviceMarker, isAnalyticsOwner, isDeviceMarked, verifyDeviceMarker,
} from '@/lib/server/analytics-device';
import { getAnalyticsDashboard, recordAnalyticsActivity } from '@/lib/server/analytics';
import { POST as markBrowser } from '@/app/api/admin/analytics/device/route';

const { get, set, user, admin, rest } = vi.hoisted(() => ({
  get: vi.fn(), set: vi.fn(), user: vi.fn(), admin: vi.fn(), rest: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get, set }) }));
vi.mock('@/app/auth', () => ({ getCurrentUser: user, isAuthorizedAdmin: admin }));
vi.mock('@/lib/supabase/rest', () => ({ supabaseRest: rest }));

const owner = '21b572ff-195a-49f6-9756-02bbe743da77';
const event = {
  sessionId: '32d93c5e-2f21-49e0-9244-632ae2ba590f',
  visitorId: '8e53e930-3911-4480-9eb5-10380a42b525',
  eventType: 'page_view', route: '/study/l4/games',
};
const request = (headers: Record<string, string> = {}) => new Request('https://ming.example/api/analytics/collect', { headers });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('SUPABASE_SECRET_KEY', 'solo-para-pruebas-locales');
  vi.stubEnv('ANALYTICS_OWNER_ID', owner);
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('VERCEL_ENV', 'production');
  user.mockResolvedValue(null);
  admin.mockResolvedValue(false);
});
afterEach(() => vi.unstubAllEnvs());

describe('filtros y clasificación del tráfico', () => {
  it('acepta solo rangos y segmentos del panel', () => {
    expect(analyticsFilters()).toEqual({ days: 30, segment: 'auto' });
    expect(analyticsFilters('90', 'legacy')).toEqual({ days: 90, segment: 'legacy' });
    expect(analyticsFilters('7', 'own')).toEqual({ days: 7, segment: 'own' });
    expect(analyticsFilters('1', 'all')).toEqual({ days: 1, segment: 'all' });
    expect(analyticsFilters('7d', 'constructor')).toEqual({ days: 30, segment: 'auto' });
    expect(analyticsFilters('-1', '__proto__')).toEqual({ days: 30, segment: 'auto' });
  });

  it.each([
    [true, true, true, true, 'test'],
    [false, true, true, true, 'bot'],
    [false, false, true, false, 'own'],
    [false, false, false, true, 'own'],
    [false, false, false, false, 'external'],
  ] as const)('prioriza pruebas, bots y visitas propias (%s, %s, %s, %s)', (preview, bot, owner, marked, result) => {
    expect(classifyTraffic({ preview, bot, owner, marked })).toBe(result);
  });
});

describe('presentación en español de Perú', () => {
  it('distingue cero de una tasa que aún carece de base y redondea a un decimal', () => {
    expect(percent(0, 0)).toBe('—');
    expect(percent(0, 20)).toBe('0 %');
    expect(percent(1, 6)).toBe('16.7 %');
    expect(number(15552)).toBe('15,552');
    expect(shortDate('2026-01-01')).toMatch(/^1\s+ene\.?$/);
  });

  it('traduce módulos y ámbitos conocidos y conserva los demás', () => {
    expect(moduleName('games')).toBe('Juegos');
    expect(moduleName('constructor')).toBe('constructor');
    expect(lessonName('l4')).toBe('Lección 04');
    expect(lessonName('7')).toBe('Lección 07');
    expect(lessonName('l1-l2-l3')).toBe('L1 · L2 · L3');
    expect(lessonName('global')).toBe('global');
  });
});

describe('marca privada de este navegador', () => {
  it('reconoce únicamente el ID de propietario configurado', () => {
    expect(isAnalyticsOwner(owner)).toBe(true);
    expect(isAnalyticsOwner(event.visitorId)).toBe(false);
    expect(isAnalyticsOwner(null)).toBe(false);
    vi.stubEnv('ANALYTICS_OWNER_ID', undefined);
    expect(isAnalyticsOwner(owner)).toBe(false);
  });

  it('vence exactamente a los 90 días y descarta valores sin firma válida', () => {
    const start = Date.UTC(2026, 10, 1);
    const expires = start + 90 * 24 * 60 * 60 * 1000;
    const marker = deviceMarker(start);
    expect(verifyDeviceMarker(marker, expires - 1)).toBe(true);
    expect(verifyDeviceMarker(marker, expires)).toBe(false);
    expect(verifyDeviceMarker(undefined, start)).toBe(false);
    expect(verifyDeviceMarker('true', start)).toBe(false);
    vi.stubEnv('SUPABASE_SECRET_KEY', 'otra-clave-de-prueba');
    expect(verifyDeviceMarker(marker, start)).toBe(false);
  });

  it('lee la marca solo de la cookie propia', async () => {
    expect(await isDeviceMarked()).toBe(false);
    get.mockReturnValue({ value: deviceMarker() });
    expect(await isDeviceMarked()).toBe(true);
    expect(get).toHaveBeenCalledWith(DEVICE_COOKIE);
  });

  it('mantiene la sesión estable y la separa si cambia el usuario o el segmento', () => {
    const original = analyticsSessionId(event.sessionId, 'anon:a', 'external');
    expect(analyticsSessionId(event.sessionId, 'anon:a', 'external')).toBe(original);
    expect(analyticsSessionId(event.sessionId, 'user:b', 'external')).not.toBe(original);
    expect(analyticsSessionId(event.sessionId, 'anon:a', 'own')).not.toBe(original);
    expect(analyticsSessionId(event.visitorId, 'anon:a', 'external')).not.toBe(original);
  });

  const change = (marked: boolean, origin = 'https://ming.example') => new Request('https://ming.example/api/admin/analytics/device', {
    method: 'POST', headers: { origin, host: 'ming.example', 'content-type': 'application/json' }, body: JSON.stringify({ marked }),
  });

  it('la marca no concede acceso y un administrador distinto del propietario no puede cambiarla', async () => {
    get.mockReturnValue({ value: deviceMarker() });
    expect((await markBrowser(change(true))).status).toBe(401);
    user.mockResolvedValue({ userId: event.visitorId });
    admin.mockResolvedValue(true);
    expect((await markBrowser(change(true))).status).toBe(403);
    user.mockResolvedValue({ userId: owner });
    expect((await markBrowser(change(true, 'https://otro.example'))).status).toBe(403);
    expect(set).not.toHaveBeenCalled();
  });

  it('permite al propietario activar y retirar la cookie protegida', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    user.mockResolvedValue({ userId: owner });
    admin.mockResolvedValue(true);
    const response = await markBrowser(change(true));
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ marked: true });
    expect(set).toHaveBeenCalledWith(DEVICE_COOKIE, expect.any(String), {
      httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: DEVICE_MAX_AGE,
    });
    expect(verifyDeviceMarker(set.mock.calls[0][1])).toBe(true);
    await markBrowser(change(false));
    expect(set).toHaveBeenLastCalledWith(DEVICE_COOKIE, '', expect.objectContaining({ maxAge: 0 }));
  });
});

describe('recogida en el servidor', () => {
  it('envía a Supabase solo las siete dimensiones permitidas y decide el segmento en el servidor', async () => {
    const input = {
      ...event, route: event.route + '?token=privado#seccion', source: 'https://ejemplo.org/privado',
      userId: owner, traffic: 'own', marked: true, bot: true, dimensions: { country: 'CN' }, ip: '203.0.113.7',
    };
    await recordAnalyticsActivity(input, request({
      'x-vercel-forwarded-for': '203.0.113.7', 'x-vercel-ip-country': 'PE',
      'x-vercel-ip-country-region': 'LIM', 'x-vercel-ip-city': 'Lima',
      'user-agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:123.0) Gecko/20100101 Firefox/123.0',
      referer: 'https://ming.example/?token=privado',
    }));
    expect(rest).toHaveBeenCalledExactlyOnceWith('rpc/record_analytics_activity_v2', {
      method: 'POST', prefer: 'return=minimal',
      body: {
        p_session_id: analyticsSessionId(event.sessionId, 'anon:' + event.visitorId, 'external'),
        p_visitor_key: 'anon:' + event.visitorId, p_user_id: null, p_anonymous_id: event.visitorId,
        p_event_type: 'page_view', p_route: event.route, p_lesson_id: 'l4', p_module: 'games',
        p_content_id: '', p_active_seconds: 0, p_correct: null, p_traffic: 'external',
        p_dimensions: { country: 'PE', region: 'PE-LIM', city: 'Lima · PE', device: 'PC', os: 'Linux', browser: 'Firefox', source: '' },
      },
    });
  });

  it('identifica al propietario autenticado y conserva el anonimato de una visita desde un dispositivo marcado', async () => {
    user.mockResolvedValueOnce({ userId: owner, isAnonymous: false });
    await recordAnalyticsActivity({ ...event, source: 'WhatsApp' }, request());
    expect(rest.mock.calls[0][1].body).toMatchObject({
      p_traffic: 'own', p_user_id: owner, p_anonymous_id: null, p_visitor_key: 'user:' + owner, p_dimensions: { source: 'WhatsApp' },
    });
    get.mockReturnValue({ value: deviceMarker() });
    await recordAnalyticsActivity(event, request());
    expect(rest.mock.calls[1][1].body).toMatchObject({ p_traffic: 'own', p_user_id: null, p_anonymous_id: event.visitorId });
  });

  it('separa bots y despliegues de prueba sin usar la etiqueta del cliente', async () => {
    const robot = request({ 'user-agent': 'Googlebot/2.1' });
    await recordAnalyticsActivity(event, robot);
    vi.stubEnv('VERCEL_ENV', 'preview');
    await recordAnalyticsActivity(event, robot);
    expect(rest.mock.calls.map(([, options]) => options.body.p_traffic)).toEqual(['bot', 'test']);
  });

  it('omite administración y elimina enlaces privados de ensayo', async () => {
    await recordAnalyticsActivity({ ...event, route: '/admin/analytics' }, request());
    expect(rest).not.toHaveBeenCalled();
    await recordAnalyticsActivity({ ...event, route: '/ensayo/enlace-privado?dato=1' }, request());
    expect(rest.mock.calls[0][1].body.p_route).toBe('/ensayo');
  });

  it('consulta los agregados del rango y segmento seleccionados', async () => {
    await getAnalyticsDashboard(90, 'external');
    expect(rest).toHaveBeenCalledExactlyOnceWith('rpc/admin_analytics_dashboard_v2', {
      method: 'POST', body: { p_days: 90, p_traffic: 'external' },
    });
  });
});

describe('privacidad de rutas e identificadores', () => {
  it('agrupa rutas desconocidas y descarta direcciones, URL y campos libres', async () => {
    for (const contentId of ['203.0.113.7', 'Ana López', 'https://ejemplo.test', 'correo@ejemplo.test']) {
      await recordAnalyticsActivity({ ...event, eventType: 'exercise_completed', route: '/otra/203.0.113.7', contentId }, request());
      expect(rest.mock.calls.at(-1)?.[1].body).toMatchObject({ p_route: '/other', p_content_id: '' });
    }
    for (const contentId of ['好', 'hora:l4:level-1:practice:reloj-3']) {
      await recordAnalyticsActivity({ ...event, eventType: 'exercise_completed', contentId }, request());
      expect(rest.mock.calls.at(-1)?.[1].body.p_content_id).toBe(contentId);
    }
  });
});
