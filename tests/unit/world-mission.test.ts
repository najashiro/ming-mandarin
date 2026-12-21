import { describe, expect, it } from 'vitest';
import { lines } from '@/components/world/lines';
import {
  complete, completed, fresh, loadProgress, matchReply, record, steps,
  storageKey, turns, type TurnKey,
} from '@/components/world/mission';
import { home, move, walkable, type Point } from '@/components/world/path';

const keys = Object.keys(turns) as TurnKey[];

describe('Míng World · El número 35', () => {
  it('permite llegar a cada escena y terminar desde cualquier turno, incluso tras pedir aclaraciones', () => {
    const reachable = new Set<TurnKey>(steps);
    for (const k of reachable) {
      for (const [, next] of turns[k].replies) {
        if (next !== 'exit' && next !== 'success') reachable.add(next);
      }
    }
    expect(reachable).toEqual(new Set(keys));

    // Work backwards from successes. An exit, self-loop or closed cycle alone cannot win.
    const canFinish = new Set<TurnKey>();
    for (let i = 0; i < keys.length; i++) {
      for (const k of keys) {
        if (turns[k].replies.some(([, next]) =>
          next === 'success' || (next !== 'exit' && canFinish.has(next))
        )) canFinish.add(k);
      }
    }
    expect(canFinish).toEqual(reachable);
  });

  it('acepta cada alternativa hablada exactamente como la misma alternativa táctil', () => {
    for (const key of keys) {
      const turn = turns[key];
      expect(lines[turn.speaker].src, key).toBeTruthy();
      for (const reply of turn.replies) {
        const utterance = lines[reply[0]].zh;
        expect(matchReply(key, utterance), key).toEqual(reply);
        expect(matchReply(key, utterance.replace(/[\s\p{P}]/gu, '')), key).toEqual(reply);
      }
    }
  });

  it('tolera puntuación, espacios y cifras de dictado sin confundir cantidades, palabras sueltas ni otra escena', () => {
    expect(matchReply('market', ' 草莓 怎么卖 ? ')?.[0]).toBe('l7t8');
    expect(matchReply('deal', '我要２斤草莓')?.[0]).toBe('buyTwo');
    expect(matchReply('taste', '便宜点儿吧，14块一斤，好吗')?.[0]).toBe('l7t12');
    for (const speech of ['', '？', '草莓', '我要3斤草莓', '我不要两斤草莓', lines.birthday.zh]) {
      expect(matchReply('deal', speech), speech).toBeUndefined();
    }
    expect(matchReply('taste', '便宜点儿吧，15块一斤，好吗')).toBeUndefined();
  });

  it('permite rechazar el trato y volver sin completar la compra ni contabilizarla dos veces', () => {
    expect(turns.deal.replies.some(([, next]) => next === 'exit')).toBe(true);
    const start = fresh();
    const bought = complete(start, 'market');
    expect(start.market).toBe(false);
    expect(bought.market).toBe(true);
    const replay = complete(loadProgress(JSON.stringify(bought)), 'market');
    expect(replay).toEqual(bought);
    expect(completed(replay)).toBe(1);
  });

  it('exige la llamada y las fresas antes de entregar el regalo, en cualquier orden', () => {
    for (const first of ['market', 'call'] as const) {
      const one = complete(fresh(), first);
      expect(complete(one, 'door')).toEqual(one);
      const both = complete(one, first === 'market' ? 'call' : 'market');
      const ending = complete(both, 'door');
      expect(ending.door).toBe(true);
      expect(completed(ending)).toBe(3);
      expect(loadProgress(JSON.stringify(ending))).toEqual(ending);
    }
  });

  it('separa la autonomía de la modalidad de respuesta y preserva el primer resultado en repeticiones', () => {
    expect(storageKey).toMatch(/^ming-world:/);
    const spoken = record(fresh(), 'call', 'spoken');
    expect(spoken.helped).toEqual([]);
    expect(record(spoken, 'call', 'spoken').spoken).toEqual(['call']);
    const first = complete(spoken, 'call');
    expect(record(first, 'call', 'helped')).toEqual(first);
    const withHelp = record(record(first, 'market', 'helped'), 'market', 'helped');
    const both = record(withHelp, 'market', 'spoken');
    expect(both.helped).toEqual(['market']);
    expect(both.spoken).toEqual(['call', 'market']);
    expect(completed(both)).toBe(1);
    expect(loadProgress(JSON.stringify(both))).toEqual(both);
  });

  it('descarta partidas dañadas y filtra contadores duplicados o ajenos', () => {
    for (const raw of [null, '{', 'null', '{}', '[]',
      JSON.stringify({ ...fresh(), market: 'true' }),
      JSON.stringify({ ...fresh(), door: true, call: true }),
      JSON.stringify({ ...fresh(), door: true, market: true }),
    ]) expect(loadProgress(raw)).toEqual(fresh());
    const raw = JSON.stringify({ ...fresh(), helped: ['call', 'xxx', 'call', 2], spoken: 'market', xp: 500 });
    expect(loadProgress(raw)).toEqual({ ...fresh(), helped: ['call'] });
  });
});

describe('Míng World · caminar por la calle y el hutong', () => {
  // Small steps like those emitted by keyboard and stick in a rendered frame.
  function walk(p: Point, dx: number, dz: number, frames: number) {
    for (let i = 0; i < frames; i++) {
      move(p, dx, dz);
      expect(walkable(p.x, p.z)).toBe(true);
    }
  }

  it('respeta el reposo y los cuatro sentidos sin modificar el punto de partida', () => {
    const p = { ...home };
    move(p, 0, 0);
    expect(p).toEqual(home);
    move(p, 0.125, -0.125);
    expect(p.x).toBeGreaterThan(home.x);
    expect(p.z).toBeLessThan(home.z);
    move(p, -0.125, 0.125);
    expect(p).toEqual(home);
  });

  it('bloquea el puesto, los edificios y los extremos de la calle, manteniendo el deslizamiento diagonal', () => {
    for (const [x, z] of [[3, 2], [-4, 2], [4, 8], [0, 11], [0, -20], [-14, -6.5], [-7, -4], [-7, -9]]) {
      expect(walkable(x, z), `${x}, ${z}`).toBe(false);
    }
    const p = { x: 1.35, z: 2 };
    move(p, 0.1, -0.1);
    expect(p).toEqual({ x: 1.35, z: 1.9 });
    const q = { x: -6, z: -7.8 };
    move(q, -0.1, -0.1);
    expect(q).toEqual({ x: -6.1, z: -7.8 });
  });

  it('llega al puesto y al número 35 desde el inicio y permite regresar a la calle a pie', () => {
    const p = { ...home };
    walk(p, 0, -0.125, 48);
    walk(p, 0.125, 0, 10);
    expect(p).toEqual({ x: 1.25, z: 2 });
    walk(p, 0, -0.125, 68);
    walk(p, -0.125, 0, 94);
    expect(p).toEqual({ x: -10.5, z: -6.5 });
    walk(p, 0.125, 0, 84);
    walk(p, 0, 0.125, 116);
    expect(p).toEqual(home);
  });
});
