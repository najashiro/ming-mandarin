import { afterEach, expect, it, vi } from 'vitest';
import { backupCode, removeSave, restore, upload } from '@/components/world/club-cloud';
import { clubKey, freshWallet } from '@/components/world/duel-wallet';

afterEach(() => vi.unstubAllGlobals());

it('guarda y recupera con un formato común de Chromium y WebKit, sin enviar la clave ni el alias', async () => {
  const local = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => local.set(k, v),
    removeItem: (k: string) => local.delete(k),
  });
  const reload = vi.fn();
  vi.stubGlobal('location', { reload });
  let stored = '';
  let request = '';
  vi.stubGlobal('fetch', async (_url: string, options: RequestInit) => {
    const body = JSON.parse(String(options.body));
    if (body.op === 'save') {
      request = String(options.body);
      stored = body.value;
    }
    return Response.json({ value: stored, version: 'saved' });
  });
  local.set(clubKey, JSON.stringify({ ...freshWallet(), coins: 37, owned: ['panda'] }));
  local.set('ming-world:online:alias', 'Marisol');
  const key = await upload();
  expect(stored.startsWith('mw2_')).toBe(true);
  expect(request).not.toContain('Marisol');
  expect(request).not.toContain(key);
  local.clear();
  const copy = await restore(key);
  expect(copy).toMatchObject({ name: 'Marisol', coins: 37 });
  copy.apply();
  expect(reload).toHaveBeenCalledOnce();
  expect(JSON.parse(local.get(clubKey)!)).toMatchObject({ owned: ['panda'], coins: 37 });
  expect(backupCode()).toBe(key);
  await removeSave();
  expect(backupCode()).toBe('');
  expect(local.get('ming-world:online:alias')).toBe('Marisol');
});
