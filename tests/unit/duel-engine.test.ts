import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDuelEngine, type DuelEngine, ROUND_MS } from '@/components/world/duel-engine';
import type { DuelMode, DuelOptions, DuelState, Fighter } from '@/components/world/duel-types';

const settings = (mode: DuelMode): DuelOptions => ({ mode, lessons: [1, 2], topic: 'all', help: false });
const players: Fighter[] = ['Mar', 'Luna', 'Estrella', 'Sol'].map((name, avatar) => ({
  name,
  avatar,
  id: crypto.randomUUID(),
}));
function room() {
  const states: DuelState[] = players.map(() => ({ incoming: null, outgoing: null, active: null, live: [] }));
  const paid = players.map(() => vi.fn());
  const messages = players.map(() => vi.fn());
  const sent: { from: number; data: unknown }[] = [];
  const engines: DuelEngine[] = [];
  function deliver(from: number, data: unknown) {
    for (const [i, engine] of engines.entries())
      if (i !== from) engine.receive(players[from], structuredClone(data));
  }
  for (const [i, me] of players.entries()) {
    engines.push(
      createDuelEngine({
        me,
        send(data) {
          sent.push({ from: i, data: structuredClone(data) });
          deliver(i, data);
        },
        update(state) {
          states[i] = state;
        },
        finish: paid[i],
        notify: messages[i],
      }),
    );
  }
  for (const engine of engines) engine.peers(players);
  function start(mode: DuelMode = 'race') {
    expect(engines[0].invite(players[1], settings(mode))).toBe(true);
    expect(states[1].incoming?.id).toBe(states[0].outgoing?.id);
    expect(states[2].incoming).toBeNull();
    expect(engines[1].accept()).toBe(true);
    expect(states[0].active).toEqual(states[1].active);
    expect(states[0].active?.phase).toBe('countdown');
    vi.advanceTimersByTime(3000);
  }
  function play(a: boolean, b: boolean, delay = 200, guestFirst = false) {
    const m = states[0].active!;
    expect(m.phase).toBe('playing');
    expect(m.question).toEqual(states[1].active?.question);
    const choices = [a, b].map((correct) => (m.question.correct + Number(!correct)) % 4);
    const first = Number(guestFirst);
    vi.advanceTimersByTime(100);
    expect(engines[first].answer(choices[first])).toBe(true);
    expect(engines[first].answer(choices[first])).toBe(false);
    expect(states[1 - first].active?.picks[first]).toBeNull();
    vi.advanceTimersByTime(delay);
    expect(engines[1 - first].answer(choices[1 - first])).toBe(true);
    expect(states[0].active?.phase).toBe('reveal');
    expect(states[0].active).toEqual(states[1].active);
    vi.advanceTimersByTime(1800);
  }
  return { start, play, states, engines, paid, sent, deliver, messages };
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-30T10:10:00Z'));
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('Míng World · duelos en la sala', () => {
  it('solicita consentimiento, acepta rechazo y vencimiento, valida opciones y no muestra desafíos de desconocidos', () => {
    const { engines, states, messages, sent } = room();
    expect(engines[0].invite(players[1], { ...settings('race'), lessons: [8] })).toBe(false);
    expect(engines[0].invite(players[1], { ...settings('race'), topic: '<b>z</b>' })).toBe(false);
    expect(engines[0].invite(players[1], settings('dragon'))).toBe(true);
    engines[1].decline();
    expect(messages[0]).toHaveBeenCalledWith(expect.stringContaining('no aceptó'));
    for (const packet of sent.slice(0, 1)) engines[1].receive(players[0], packet.data);
    expect(states[1].incoming).toBeNull();
    vi.advanceTimersByTime(1100);
    expect(engines[0].invite(players[1], settings('race'))).toBe(true);
    vi.advanceTimersByTime(25100);
    expect(states[1].incoming).toBeNull();
    expect(states[0].outgoing).toBeNull();
    engines[1].receive(
      { ...players[2], id: 'unknown' },
      { kind: 'invite', to: players[1].id, id: crypto.randomUUID(), options: settings('race') },
    );
    expect(states[1].incoming).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(['race', 'dragon'] as const)(
    'mantiene %s compartida, desempate, público, aplausos y cobro único',
    (mode) => {
      const { engines, states, paid, sent, deliver, start, play } = room();
      start(mode);
      const id = states[0].active!.id;
      expect(states[2].live).toHaveLength(1);
      expect(engines[2].watch(id)).toBe(true);
      expect(engines[2].answer(2)).toBe(false);
      expect(engines[2].cheer()).toBe(true);
      expect(engines[2].cheer()).toBe(false);
      expect(states[0].active?.cheers).toBe(1);
      for (let i = 0; i < 5; i++) play(true, true, 200, i % 2 === 0);
      expect(states[2].active?.scores).toEqual([5, 5]);
      expect(states[0].active?.phase).toBe('playing');
      play(true, false);
      expect(states[2].active?.phase).toBe('finished');
      expect(states[2].active?.winner).toBe(0);
      expect(states[1].active).toEqual(states[0].active);
      expect(states[3].live).toEqual([]);
      for (const packet of [...sent]) deliver(packet.from, packet.data);
      expect(paid.map((p) => p.mock.calls.length)).toEqual([1, 1, 0, 0]);
      expect(paid[0]).toHaveBeenCalledWith(states[0].active, 0);
      expect(paid[1]).toHaveBeenCalledWith(states[1].active, 1);
      expect(vi.getTimerCount()).toBe(0);
      start(mode);
      expect(states[0].active?.id).not.toBe(id);
    },
  );
  it('resuelve las diez rondas de caracteres por aciertos y tiempo', () => {
    const { start, play, states } = room();
    start('hanzi');
    for (let i = 0; i < 10; i++) play(i !== 0, i !== 1, 200, true);
    const result = states[0].active!;
    expect(result.scores).toEqual([9, 9]);
    expect(result.times).toEqual([3000, 1000]);
    expect(result.winner).toBe(1);
    expect(result.phase).toBe('finished');
  });
  it('termina tras doce rondas de carrera si nadie toma la delantera', () => {
    const { start, play, states } = room();
    start();
    for (let i = 0; i < 12; i++) play(i % 3 === 0, i % 3 === 0);
    expect(states[1].active).toMatchObject({ round: 12, winner: null, phase: 'finished', scores: [4, 4] });
  });
  it('descarta duplicados, remitentes ajenos, rondas fuera de orden y resultados inventados', () => {
    const { start, states, engines, sent, play, paid } = room();
    start();
    const before = states[1].active!;
    const msg = { kind: 'answer', id: before.id, round: 1, pick: 1, spent: 42, to: players[0].id };
    engines[0].receive(players[3], msg);
    engines[0].receive(players[1], { ...msg, pick: 9 });
    engines[0].receive(players[1], { ...msg, round: 9 });
    const frame = sent.at(-1)!.data as object;
    engines[1].receive(players[0], { ...frame, phase: 'finished', seq: 100, remaining: 0 });
    engines[1].receive(players[0], { ...frame, plays: [[0, 50, 0, -10]], seq: 200 });
    engines[1].receive(players[0], { ...frame, round: 15, plays: [[]], seq: 10 });
    engines[1].receive(players[3], { ...frame, seq: 200 });
    engines[1].receive(players[0], { ...frame, seq: 300, options: { ...settings('race'), help: true } });
    expect(states[1].active).toEqual(before);
    expect(paid[1]).not.toHaveBeenCalled();
    play(true, false);
    engines[0].receive(players[1], msg);
    play(false, true);
    expect(states[0].active?.scores).toEqual([1, 1]);
  });
  it('un espectador que llega a mitad de una partida puede entrar y salir sin cancelarla', () => {
    const { start, states, engines, play } = room();
    engines[3].peers([]);
    start();
    play(true, false);
    play(false, true);
    engines[3].peers(players);
    vi.advanceTimersByTime(3100);
    expect(engines[3].watch(states[0].active!.id)).toBe(true);
    expect(states[3].active).toEqual(states[0].active);
    engines[3].leave();
    expect(states[3].active).toBeNull();
    expect(states[1].active?.phase).toBe('playing');
    expect(states[3].live).toHaveLength(1);
    engines[1].leave();
    expect(states.every((s) => !s.active && !s.live.length)).toBe(true);
  });
  it('cancela por ausencia o pérdida de presencia y nunca otorga premio por abandono', () => {
    const { start, states, engines, paid } = room();
    start();
    vi.advanceTimersByTime(ROUND_MS + 800);
    expect(states[0].active?.picks).toEqual([-1, -1]);
    vi.advanceTimersByTime(1800 + ROUND_MS + 800);
    expect(states.every((s) => !s.active && !s.live.length)).toBe(true);
    start();
    engines[0].peers(players.slice(2));
    engines[1].peers([]);
    expect(states[0].active).toBeNull();
    expect(states[1].active).toBeNull();
    expect(paid.every((fn) => !fn.mock.calls.length)).toBe(true);
  });
  it('la práctica local no notifica a otros ni paga al jugador', () => {
    const { engines, states, paid, sent } = room();
    expect(engines[0].practice(settings('race'))).toBe(true);
    expect(states[0].active?.players[1].id).toBe('bot');
    vi.advanceTimersByTime(3000);
    for (let i = 0; i < 12 && states[0].active?.phase !== 'finished'; i++) {
      expect(engines[0].answer(states[0].active!.question.correct)).toBe(true);
      vi.advanceTimersByTime(6200);
    }
    expect(states[0].active?.phase).toBe('finished');
    expect(sent).toHaveLength(0);
    expect(paid.every((fn) => !fn.mock.calls.length)).toBe(true);
    engines[0].dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});
