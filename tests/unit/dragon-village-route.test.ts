import { expect, it } from 'vitest';
import { clearVillageSegment, villageRoute } from '@/components/dragon-colors/village-route';
import { marketX, muralX, obstacles, spawn } from '@/components/dragon-colors/world-village';

type Point = { x: number; z: number };
const clear = (from: Point, to: Point) => clearVillageSegment(from, to, obstacles, []);

it('camina en línea recta por la calle que une el mural y el mercado', () => {
  const market = { x: marketX, z: spawn.z };
  expect(villageRoute(spawn, market, clear)).toEqual([market]);
});

it('detecta un cruce mínimo por la esquina de una casa', () => {
  const house = { x: 0, z: 0, w: 1.54, d: 1.54 };
  expect(clearVillageSegment({ x: 0, z: 1.998 }, { x: 2, z: -0.002 }, [house], [])).toBe(false);
  expect(clearVillageSegment({ x: 0, z: 2.002 }, { x: 2, z: 0.002 }, [house], [])).toBe(true);
});

it('rodea al vecino que se ha detenido entre el aprendiz y el puesto', () => {
  const resident = { x: 0.5, z: spawn.z }, goal = { x: marketX, z: spawn.z };
  const streetClear = (from: Point, to: Point) => clearVillageSegment(from, to, obstacles, [resident]);
  expect(streetClear(spawn, goal)).toBe(false);
  const path = villageRoute(spawn, goal, streetClear);
  expect(path.length).toBeGreaterThan(1);
  expect(path.at(-1)).toEqual(goal);
  expect(path.every((p, i) => streetClear(i ? path[i - 1] : spawn, p))).toBe(true);
});

it.each([marketX, muralX])('rodea las casas desde la calle de atrás hasta el destino %s', x => {
  const start = { x: 13.5, z: -8.5 }, goal = { x, z: spawn.z };
  expect(clear(start, goal)).toBe(false);
  const path = villageRoute(start, goal, clear);
  expect(path.at(-1)).toEqual(goal);
  expect(path.length).toBeGreaterThan(1);
  let from = start;
  for (const to of path) {
    expect(clear(from, to)).toBe(true);
    from = to;
  }
});
