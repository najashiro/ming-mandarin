import { describe, it, expect } from 'vitest';
import { freshWallet, settle, renew, recordArcade, rankOf } from '@/components/world/duel-wallet';
import type { Match } from '@/components/world/duel-types';
import { fixedPeople, moveAmongPeople, separate, trail } from '@/components/world/crowd';
import { walkable } from '@/components/world/path';
import { distance } from '@/components/world/social';

const day = Date.parse('2026-12-30T15:00:00Z');
const match = (id: string, winner: 0 | 1 | null) =>
  ({ phase: 'finished', players: [{ id: 'a' }, { id: 'b' }], id, winner }) as Match;
describe('Club de Pekín', () => {
  it('paga solo los primeros tres duelos y una bonificación por la primera victoria', () => {
    const initial = freshWallet(day);
    const lose = settle(initial, match('a', 1), 0, day);
    expect(lose.prize?.coins).toBe(5);
    const draw = settle(lose.wallet, match('b', null), 0, day);
    expect(draw.prize?.coins).toBe(7);
    const win = settle(draw.wallet, match('c', 0), 0, day);
    expect(win.prize).toMatchObject({ coins: 15, bonus: 5 });
    expect(settle(win.wallet, match('c', 0), 0, day).prize).toBeNull();
    const last = settle(win.wallet, match('d', 0), 0, day);
    expect(last.prize?.limited).toBe(true);
    expect(last.wallet).toMatchObject({ coins: 27, paid: 3, xp: 29, wins: 2, points: 29 });
    expect(rankOf(last.wallet.xp).name).toBe('Plata');
    const tomorrow = settle(last.wallet, match('e', 0), 0, day + 86400000);
    expect(tomorrow.prize?.coins).toBe(15);
    expect(renew(tomorrow.wallet, day + 7 * 86400000)).toMatchObject({
      coins: 42,
      paid: 0,
      xp: 39,
      wins: 0,
      points: 0,
    });
  });
  it('no cobra partidas de práctica o inconclusas', () => {
    const w = freshWallet(day),
      game = match('a', 0);
    game.players[1].id = 'bot';
    expect(settle(w, game, 0, day).prize).toBeNull();
    expect(settle(w, { ...match('b', 0), phase: 'playing' }, 0, day).prize).toBeNull();
  });
  it('paga únicamente la mejora por máquina y el bonus de tres una vez', () => {
    let w = freshWallet(day);
    for (const i of [1, 1, 3, 2, 5]) w = recordArcade(w, 0, i, day);
    expect(w.coins).toBe(5);
    for (const m of [1, 2, 0, 2, 1] as const) w = recordArcade(w, m, 5, day);
    expect(w.coins).toBe(18);
    expect(recordArcade(w, 2, 5, day + 86400000).coins).toBe(23);
  });
  it('mantiene la distancia al cruzar al peatón del encargo de la hora', () => {
    const resident = fixedPeople.find((p) => p.x === -2.35)!;
    const walker = { x: -2.12, z: -3.03 };
    separate(walker, resident, 0.78);
    expect(distance(walker, resident)).toBeGreaterThan(0.77);
    expect(walkable(walker.x, walker.z)).toBe(true);
    const hero = { x: 0, z: 4 },
      peer = { x: 0, z: 3 };
    for (let i = 0; i < 30; i++) moveAmongPeople(hero, 0, -0.1, [peer]);
    expect(distance(peer, hero)).toBeGreaterThan(0.7);
    expect(trail({ x: 0, z: 9.9 }, 0, 1, 3)).toBeLessThan(0.3);
  });
});
