import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canViewProfiles, type AppUser } from '@/app/auth';
import { queryProfiles } from '@/app/admin/users/actions';
import { getProfileDirectory, type Filters } from '@/lib/server/profile-directory';

const { auth, rest } = vi.hoisted(() => ({ auth: vi.fn(), rest: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: 'sesion-de-prueba' }) }) }));
vi.mock('next/navigation', () => ({ redirect: (path: string) => { throw new Error('redirect ' + path); } }));
vi.mock('@/lib/supabase/auth', () => ({ ACCESS_COOKIE: 'access', authRequest: auth }));
vi.mock('@/lib/supabase/rest', () => ({ supabaseRest: rest }));

const viewer: AppUser = {
  userId: '80d5189d-4e7e-49fe-a382-1f33d87f48ed', email: 'admin@example.test',
  displayName: 'Admin', fullName: null, role: 'admin', isAnonymous: false,
};
const filters: Filters = { search: '  Ana  ', status: 'active', order: 'frequency', page: 2, hideSelf: true };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('ADMIN_EMAILS', '');
  auth.mockResolvedValue({ id: viewer.userId, email: viewer.email, app_metadata: { role: viewer.role } });
  rest.mockResolvedValue({ rows: [] });
});
afterEach(() => vi.unstubAllEnvs());

describe('permisos del directorio de perfiles', () => {
  it('acepta el rol de administración o un correo incluido explícitamente en ADMIN_EMAILS', () => {
    expect(canViewProfiles(viewer)).toBe(true);
    expect(canViewProfiles({ ...viewer, role: null })).toBe(false);
    vi.stubEnv('ADMIN_EMAILS', 'otra@example.test, ADMIN@example.test ');
    expect(canViewProfiles({ ...viewer, role: null })).toBe(true);
  });

  it('excluye a moderadores sin permiso específico, visitantes anónimos y sesiones ausentes', () => {
    expect(canViewProfiles({ ...viewer, role: 'moderator' })).toBe(false);
    vi.stubEnv('ADMIN_EMAILS', viewer.email!);
    expect(canViewProfiles({ ...viewer, isAnonymous: true })).toBe(false);
    expect(canViewProfiles(null)).toBe(false);
  });
});

describe('presentación de la actividad', () => {
  it('resuelve el catálogo, descarta entradas desconocidas y no devuelve identificadores de actividad', async () => {
    rest.mockResolvedValueOnce({ rows: [{
      name: 'Ana', id: 'privado', email: 'demo@example.invalid', exerciseIds: ['order-recent', 'order-recent', 'ejercicio-privado'],
      scopes: ['lesson-4', 'l4', 'l1-l2-l3-l4-l5-l6-l7', '1.1', 'libre'],
      gameIds: ['hora', 'hora', 'workbook-order', 'workbook-dialogue', 'nombre libre de un juego'],
    }] });
    const { rows } = await getProfileDirectory(viewer.userId, filters);
    expect(rows).toEqual([{
      name: 'Ana', lessons: ['Lección 01'], examScopes: ['Hanzi 1.1', 'Lección 04', 'Repaso L1–L7'],
      games: ['Cuaderno de ejercicios', '¿Qué hora es?'],
    }]);
  });
});

describe('consulta del directorio desde el servidor', () => {
  it('deriva p_viewer de la sesión y limita el cuerpo de la RPC a los filtros admitidos', async () => {
    const input = { ...filters, p_viewer: 'otro', viewerId: 'otro' };
    await queryProfiles(input);
    expect(rest).toHaveBeenCalledExactlyOnceWith('rpc/admin_profile_directory', {
      method: 'POST',
      body: { p_viewer: viewer.userId, p_hide_self: true, p_search: 'Ana', p_status: 'active', p_order: 'frequency', p_page: 2 },
    });
  });

  it('rechaza filtros inválidos antes de llamar a la base de datos', async () => {
    for (const change of [
      { search: 'a'.repeat(41) }, { search: null }, { status: 'otro' }, { order: 'otro' },
      { page: 0 }, { page: 1.5 }, { page: 1_000_001 }, { hideSelf: 'false' },
    ]) {
      expect(await queryProfiles({ ...filters, ...change } as Filters)).toBeNull();
    }
    expect(rest).not.toHaveBeenCalled();
  });

  it('comprueba de nuevo el permiso aunque el moderador invoque la acción directamente', async () => {
    auth.mockResolvedValueOnce({ id: viewer.userId, email: viewer.email, app_metadata: { role: 'moderator' } });
    await expect(queryProfiles(filters)).rejects.toThrow('redirect /');
    expect(rest).not.toHaveBeenCalled();
  });

  it('no envía errores internos al navegador', async () => {
    rest.mockRejectedValueOnce(new Error('detalle interno de la base de datos'));
    expect(await queryProfiles(filters)).toBeNull();
  });
});
