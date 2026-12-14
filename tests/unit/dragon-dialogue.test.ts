import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COLORS, LEVEL_COUNTS } from '@/components/dragon-colors/colors';
import { dragonLine } from '@/components/dragon-colors/dialogue';

// The four L7 vocabulary entries plus 蓝色 from the L7 listening activity.
const learned = ['红色', '绿色', '白色', '黑色', '蓝色'];

describe('Diálogo de los pigmentos', () => {
  it('solo pide colores presentes en las lecciones y mantiene tres dificultades', () => {
    expect(COLORS.map(c => c.hanzi)).toEqual(learned);
    expect(LEVEL_COUNTS).toEqual({ easy: 3, medium: 4, hard: 5 });
  });

  it.each(COLORS)('el encargo y la corrección dicen $hanzi y tienen audios distintos', color => {
    const order = dragonLine('order', color);
    const retry = dragonLine('wrong', color);
    expect(order.hanzi).toContain(color.hanzi);
    expect(retry.hanzi).toContain(color.hanzi);
    expect(retry.clips).not.toEqual(order.clips);
  });

  it('toda intervención tiene solo hanzi/puntuación y voz estática reproducible', () => {
    const lines = [dragonLine('shop'), dragonLine('eye'), dragonLine('right'), dragonLine('won'),
      ...COLORS.flatMap(c => [dragonLine('order', c), dragonLine('wrong', c)])];
    for (const line of lines) {
      expect(line.hanzi).toMatch(/^[\p{Script=Han}，。？！]+$/u);
      expect(line.clips.length).toBeGreaterThan(0);
      for (const clip of line.clips) {
        const url = new URL(clip, 'https://ming.test');
        expect(url.pathname).toMatch(/^\/audio\/.*\.mp3$/);
        if (url.pathname.startsWith('/audio/dragon-colors/dialogue/')) expect(url.searchParams.has('v')).toBe(true);
        expect(readFileSync(join(process.cwd(), 'public', url.pathname)).byteLength).toBeGreaterThan(2000);
      }
    }
  });
});
