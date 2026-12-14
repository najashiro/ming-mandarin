import { expect, it, vi } from 'vitest';
import { neighborEncounters } from '@/components/dragon-colors/encounters';

it('espera la voz principal y solo saluda si el aprendiz sigue cerca', () => {
  const speak = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  const visit = neighborEncounters(speak);
  visit('taichi', 0);
  visit('taichi', 0.5);
  visit(null, 0.7);
  visit(null, 1.3);
  expect(speak.mock.calls).toEqual([['taichi']]);
  visit('potter', 2);
  visit('potter', 2.1);
  visit('potter', 2.6);
  visit('potter', 60);
  expect(speak.mock.calls).toEqual([['taichi'], ['potter']]);
});

it('recuerda el último saludo por vecino entre visitas, y vuelve a permitirlo al regresar', () => {
  const speak = vi.fn().mockReturnValue(true);
  const visit = neighborEncounters(speak);
  visit('porter', 0);
  visit('porter', 0.5);
  visit('calligrapher', 3);
  visit('calligrapher', 3.6);
  visit('porter', 5);
  visit('porter', 12.4);
  expect(speak.mock.calls).toEqual([['porter'], ['calligrapher']]);
  visit('porter', 12.6);
  expect(speak).toHaveBeenCalledTimes(3);
  expect(speak).toHaveBeenLastCalledWith('porter');
});
