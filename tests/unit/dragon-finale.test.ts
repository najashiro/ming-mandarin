import { expect, it, vi } from 'vitest';
import { awakeningSequence, FINALE, type FinaleMoment, type FinaleSound } from '@/components/dragon-colors/finale';

it('espera cada voz, repite la que se interrumpió y muestra el resultado una sola vez', async () => {
  const cues: FinaleSound[] = [];
  const moments: FinaleMoment[] = [];
  let complete!: (finished: boolean) => void;
  const advance = awakeningSequence(cue => {
    cues.push(cue);
    return new Promise(resolve => { complete = resolve; });
  }, moment => moments.push(moment));

  expect(advance(0.1)).toBe(0.1);
  expect(cues).toEqual([]);
  expect(advance(12)).toBe(FINALE.landed);
  expect(advance(12)).toBe(FINALE.landed);
  expect(cues).toEqual(['roar']);
  complete(true);
  await vi.waitFor(() => { advance(1); expect(cues).toEqual(['roar', 'thanks']); });
  expect(moments).toEqual(['bow']);
  expect(advance(12)).toBeLessThan(FINALE.takeoff);
  complete(false);
  await vi.waitFor(() => { advance(0.1); expect(cues).toEqual(['roar', 'thanks', 'thanks']); });
  expect(moments).toEqual(['bow']);
  complete(true);
  await vi.waitFor(() => { advance(12); expect(moments).toContain('finished'); });
  expect(advance(12)).toBe(FINALE.end);
  expect(moments).toEqual(['bow', 'flight', 'finished']);
});

it('un audio indisponible permite seguir hasta el vuelo', async () => {
  const moments: FinaleMoment[] = [];
  const advance = awakeningSequence(() => Promise.reject(new Error('sin conexión')), moment => moments.push(moment));
  await vi.waitFor(() => { advance(12); expect(moments).toContain('finished'); });
  expect(moments).toEqual(['bow', 'flight', 'finished']);
});
