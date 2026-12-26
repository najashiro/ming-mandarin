import { describe, expect, it } from 'vitest';
import { lines } from '@/components/world/lines';
import {
  balance, clock, complete, completed, fresh, hours, jobs, loadProgress, matchReply, playerName,
  record, steps, storageKey, suggest, turnAt, turns, unlocked, type TurnKey,
} from '@/components/world/mission';
import { home, move, walkable, type Point } from '@/components/world/path';
import { arrivals, neighbours, residents } from '@/components/world/places';

const keys = Object.keys(turns) as TurnKey[];

describe('Míng World · misiones de Pekín', () => {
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

describe('Míng World · rutas elegibles, encargos y guardado', () => {
  it('sugiere primero la presentación y permite escoger cualquier otra misión salvo la entrega', () => {
    let p = fresh();
    expect(steps).toEqual(['intro', 'plaza', 'visit', 'call', 'market', 'door', 'time', 'directions']);
    expect(completed(p)).toBe(0);
    for (const id of steps) expect(unlocked(p, id), id).toBe(id !== 'door');
    for (const [index, id] of steps.entries()) {
      expect(suggest(p)).toBe(id);
      p = complete(p, id);
      expect(completed(p)).toBe(index + 1);
    }
    expect(suggest(p)).toBe('intro');
    expect(loadProgress(JSON.stringify(p))).toEqual(p);
  });

  it('recupera la elección al volver y conserva una misión pendiente durante un encargo', () => {
    const p = loadProgress(JSON.stringify({ ...fresh(), name: 'Luz', active: 'visit', market: true }));
    expect(suggest(p)).toBe('visit');
    const helped = complete(p, 'directions');
    expect(helped.active).toBe('visit');
    const finished = complete(helped, 'visit');
    expect(finished.active).toBeNull();
    expect(suggest(finished)).toBe('call');
    expect(suggest(complete(finished, 'call'))).toBe('door');
  });

  it('carga las partidas originales del número 35 sin perder escenas, ayudas ni voz', () => {
    expect(storageKey).toBe('ming-world:beijing-35:v1');
    const old = { call: true, market: false, door: false, helped: ['call'], spoken: ['market'] };
    const p = loadProgress(JSON.stringify(old));
    expect(p).toEqual({ ...fresh(), ...old });
    expect(suggest(p)).toBe('market');
    const party = loadProgress(JSON.stringify({ ...old, market: true, door: true }));
    expect(completed(party)).toBe(3);
    expect(suggest(party)).toBe('intro');
    expect(balance(party)).toBe(0);
  });

  it('limpia nombre, misión activa, registros y campos extra sin aceptar saldos guardados', () => {
    const p = loadProgress(JSON.stringify({
      ...fresh(), name: '  Mari\u0301a\u0000\u200F  ', active: 'door',
      time: 'true', directions: 1, balance: 1000, intro: true,
      helped: ['time', 'bad-id', 'time'], spoken: ['intro', null, 'directions', 'intro'],
    }));
    expect(p).toEqual({
      ...fresh(), name: 'María', intro: true, helped: ['time'], spoken: ['intro', 'directions'],
    });
    expect(balance(p)).toBe(30);
    expect(loadProgress(JSON.stringify({ ...p, active: 'foo' })).active).toBeNull();
    expect(playerName('😀'.repeat(22))).toBe('😀'.repeat(18));
    expect(playerName({})).toBe('');
  });

  it('acredita cada encargo una vez y descuenta solo la primera compra, en cualquier orden', () => {
    for (const buyFirst of [false, true]) {
      let p = fresh();
      if (buyFirst) p = complete(p, 'market');
      expect(balance(p)).toBe(buyFirst ? 0 : 30);
      for (const job of jobs) {
        const before = balance(p);
        p = complete(record(p, job, 'spoken'), job);
        expect(balance(p)).toBe(before + (job === 'time' ? 5 : 10));
        const saved = loadProgress(JSON.stringify(p));
        expect(saved).toEqual(p);
        expect(complete(record(saved, job, 'helped'), job)).toEqual(p);
      }
      p = complete(p, 'market');
      expect(completed(p)).toBe(3);
      expect(balance(p)).toBe(15);
      expect(balance(complete(p, 'market'))).toBe(15);
    }
  });

  it('ofrece una única respuesta válida en cada cuarto de hora y repite la pregunta si fallas', () => {
    expect(clock).toHaveLength(steps.length + 1);
    expect(hours).toHaveLength(clock.length);
    for (const [stage, display] of clock.entries()) {
      const [hour, minute] = display.split(':').map(Number);
      expect(hour * 60 + minute).toBe(16 * 60 + 15 + stage * 15);
      const turn = turnAt('time', stage);
      expect(turn.speaker).toBe('askHour');
      expect(new Set(turn.replies.map(([id]) => id)).size).toBe(3);
      expect(turn.replies.filter(([, next]) => next !== 'time')).toEqual([[hours[stage], 'clockThanks']]);
      const spokenTime = '现在' + (hour - 12) + ':' + String(minute).padStart(2, '0');
      expect(matchReply('time', spokenTime, stage)).toEqual([hours[stage], 'clockThanks']);
      for (const reply of turn.replies) {
        expect(matchReply('time', lines[reply[0]].zh, stage)).toEqual(reply);
      }
      expect(matchReply('time', '现在11:30', stage)).toBeUndefined();
    }
    expect(turns.clockThanks.replies.every(([, next]) => next === 'success')).toBe(true);
  });

  it('requiere ubicar el comedor y luego la biblioteca antes de aceptar el agradecimiento', () => {
    expect(turns.directions.speaker).toBe('askCanteen');
    expect(turns.findLibrary.speaker).toBe('askLibrary');
    for (const [key, answer, next] of [
      ['directions', 'canteen', 'findLibrary'],
      ['findLibrary', 'library', 'jobThanks'],
    ] as const) {
      const replies = turnAt(key).replies;
      expect(replies.filter(([, dest]) => dest !== key)).toEqual([[answer, next]]);
      expect(replies.filter(([, dest]) => dest === key)).toHaveLength(2);
      expect(matchReply(key, lines[answer].zh)).toEqual([answer, next]);
    }
    expect(turns.jobThanks.replies.every(([, next]) => next === 'success')).toBe(true);
  });
});

describe('Míng World · caminar por Pekín', () => {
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
    for (const [x, z] of [[3, 2], [-4, 2], [4, 8], [0, 11], [0, -39], [-14, -6.5], [-7, -4], [-7, -9]]) {
      expect(walkable(x, z), `${x}, ${z}`).toBe(false);
    }
    const p = { x: 1.35, z: 2 };
    move(p, 0.1, -0.1);
    expect(p).toEqual({ x: 1.35, z: 1.9 });
    const q = { x: -6, z: -7.8 };
    move(q, -0.1, -0.1);
    expect(q).toEqual({ x: -6.1, z: -7.8 });
  });

  it('permite recorrer la calle, entrar al campus, cruzar el puente y volver desde el pabellón', () => {
    const p = { ...home };
    walk(p, 0, -0.125, 224);
    expect(p).toEqual({ x: 0, z: -20 });
    walk(p, 0, -0.125, 72);
    expect(p).toEqual({ x: 0, z: -29 });
    walk(p, 0.125, 0, 152);
    expect(p).toEqual({ x: 19, z: -29 });
    walk(p, -0.125, 0, 152);
    walk(p, 0, 0.125, 296);
    expect(p).toEqual(home);
  });

  it('bloquea el puesto nuevo, columnas, comedor, muros, parterres, agua y bordes del pabellón', () => {
    for (const [x, z] of [
      [3.3, -8.4], [-2.78, -24], [2.78, -24], [6.8, -24], [5.6, -21], [-8, -24],
      [-9.6, -29], [8.6, -35], [9.5, -26], [14, -27], [15, -31], [21, -27], [22, -29],
    ]) expect(walkable(x, z), [x, z].join()).toBe(false);
    const p = { x: 14, z: -27.7 };
    move(p, 0.125, 0.125);
    expect(p).toEqual({ x: 14.125, z: -27.7 });
  });

  it('conecta todos los destinos, interlocutores y puntos de regreso sin atravesar obstáculos', () => {
    // Interpolate actual stick-sized steps. Checking only the end coordinates would miss a closed gate.
    function approach(p: Point, x: number, z: number) {
      const frames = Math.max(1, Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.12));
      walk(p, (x - p.x) / frames, (z - p.z) / frames, frames);
      expect(p.x).toBeCloseTo(x, 6);
      expect(p.z).toBeCloseTo(z, 6);
    }
    for (const id of steps) {
      const [x, z] = arrivals[id];
      const p = { ...home };
      approach(p, home.x, z);
      approach(p, x, z);
    }
    // Portrait and landscape framing, then the exit pose used by scene.mode('outside').
    for (const id of neighbours) {
      const [x, z, yaw] = residents[id], [startX, startZ] = arrivals[id];
      const p = { x: startX, z: startZ };
      approach(p, x, z);
      for (const distance of [1.63, 2.12, 2.68]) {
        approach(p, x + Math.sin(yaw) * distance, z + Math.cos(yaw) * distance);
      }
    }
    // The vendor stands behind the counter. Her camera stays on the street.
    const [x, z] = arrivals.market;
    approach({ x, z }, 3 + Math.sin(-1.13) * 2.5, 2 + Math.cos(-1.13) * 2.5);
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
