import { describe, expect, it } from 'vitest';
import { getArcadeGame, getArcadeGamePath } from '@/data/arcade-games';
import { LEVEL_COUNTS } from '@/components/dragon-colors/colors';
import { applyBrush, dragonName, startRound, type Level } from '@/components/dragon-colors/game';

describe('El ojo del dragón', () => {
  it('se abre desde los catálogos que incluyen el vocabulario de L7', () => {
    expect(getArcadeGame('l6', 'ojo-del-dragon')).toBeUndefined();
    expect(getArcadeGamePath('l7', getArcadeGame('l7', 'ojo-del-dragon')!)).toBe('/study/l7/games/dragon-colors');
  });

  it.each(Object.keys(LEVEL_COUNTS) as Level[])('%s incluye toda su paleta en seis encargos', level => {
    const round = startRound(level, 'river');
    expect(round.mural.variant).not.toBe('river');
    expect(new Set(round.orders).size).toBe(LEVEL_COUNTS[level]);
    expect(round.orders).toHaveLength(6);
    expect(round.orders.every((p,i) => p !== round.orders[i-1])).toBe(true);
  });

  it.each([
    ['easy', 'hatchling', 'Dragón bebé'],
    ['medium', 'young', 'Dragón joven'],
    ['hard', 'master', 'Dragón maestro'],
  ] as const)('%s conserva su edad hasta la galería', (level, stage, label) => {
    let round = startRound(level);
    expect(round.mural.stage).toBe(stage);
    for (const color of round.orders) round = applyBrush({ ...round, carried: color });
    const { mural } = applyBrush(round);
    expect(mural).toMatchObject({ stage, awakened: true });
    expect(dragonName(mural)).toContain(label);
  });

  it('mantiene el nombre de los dragones guardados antes de introducir las edades', () => {
    expect(dragonName({ variant: 'river' })).toBe('Dragón del río');
  });

  it('conserva la primera pincelada equivocada y solo la cubre el color correcto', () => {
    const round = startRound('hard');
    const target = round.orders[0];
    const [wrong, other] = round.palette.filter(c => c !== target);
    const error = applyBrush({...round, carried: wrong});
    expect(error).toMatchObject({lives:2, carried:null, mural:{active:0}});
    expect(error.mural.paints[0]).toBe(wrong.hex);
    expect(applyBrush(error)).toBe(error);
    const second = applyBrush({...error, carried:other});
    expect(second.mural.paints[0]).toBe(wrong.hex);
    const repaired = applyBrush({...second, carried:target});
    expect(repaired.mural.paints[0]).toBe(target.hex);
    expect(repaired).toMatchObject({lives:1, mural:{active:1}});
    const lost = applyBrush({...second, carried:wrong});
    expect(lost.lives).toBe(0);
    expect(applyBrush(lost)).toBe(lost);
  });

  it('reserva el despertar para el toque final sobre la pupila', () => {
    let round = startRound('medium');
    for (const color of round.orders) round = applyBrush({...round, carried:color});
    expect(round.mural).toMatchObject({active:6, awakened:false});
    const finished = applyBrush(round);
    expect(finished.mural.awakened).toBe(true);
    expect(applyBrush(finished)).toBe(finished);
  });
});
