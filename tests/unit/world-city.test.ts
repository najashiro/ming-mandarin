import { describe, it, expect } from 'vitest';
import {
  featured,
  freshWallet,
  period,
  payDaily,
  renew,
  settleCabinet,
  transferJobs,
} from '@/components/world/duel-wallet';
import { reviewDeck } from '@/components/world/learning';
import { makeQuestion } from '@/components/world/duel-bank';
const date = Date.parse('2026-12-30T19:00:00Z');
describe('Avenida de Pekín', () => {
  it('libera los dos encargos antiguos exactamente una vez y separa el dinero de historia', () => {
    let w = freshWallet(date);
    w = transferJobs(w, { time: true, directions: false });
    expect(w.coins).toBe(5);
    w = transferJobs(w, { time: true, directions: true });
    expect(w.coins).toBe(15);
    w = transferJobs({ ...w, coins: 0 }, { time: false, directions: false });
    expect(transferJobs(w, { time: true, directions: true }).coins).toBe(0);
  });
  it('paga hasta 23 yuanes diarios con una máquina destacada que rota', () => {
    let w = freshWallet(date);
    const machine = featured(w.day);
    w = settleCabinet(w, machine, 3, date);
    expect(w.coins).toBe(6);
    w = settleCabinet(w, machine, 2, date);
    expect(w.coins).toBe(6);
    for (const id of [0, 1, 2, 1, 2] as const) w = settleCabinet(w, id, 5, date);
    expect(w.coins).toBe(23);
    const tomorrow = date + 86400000;
    expect(featured(period(tomorrow).day)).not.toBe(machine);
    expect(settleCabinet(w, machine, 5, tomorrow).coins).toBe(28);
  });
  it('conserva compras, evita doble cobro y renueva premios por día y semana de Lima', () => {
    const w = payDaily({ ...freshWallet(date), home: true, weekly: true, bike: true }, 'fruit', 15);
    expect(payDaily(w, 'fruit', 15).coins).toBe(15);
    expect(renew(w, date + 86400000)).toMatchObject({ weekly: true, paidToday: [] });
    const after = renew(w, date + 7 * 86400000);
    expect(after).toMatchObject({ weekly: false, home: true, bike: true, coins: 15 });
    expect(payDaily(after, 'fruit', 15).coins).toBe(30);
  });
  it('prioriza hasta dos dificultades del dispositivo solo en la práctica individual', () => {
    const cards = Array.from({ length: 25 }, (_, i) =>
      makeQuestion(
        { mode: 'race', lessons: [1, 2, 3, 4, 5, 6, 7], topic: 'all', help: true },
        'lesson',
        i + 1,
      ),
    );
    const quiz = reviewDeck(cards, { [cards[12].zh]: 2, [cards[21].zh]: 4 });
    expect(quiz).toHaveLength(5);
    expect(quiz[0]).toBe(cards[21]);
    expect(quiz[3]).toBe(cards[12]);
    expect(new Set(quiz).size).toBe(5);
  });
});
