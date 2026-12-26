import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lines, type LineId } from '@/components/world/lines';
import { turns } from '@/components/world/mission';
import { lineSource } from '@/components/world/media';
import lesson6 from '@/data/lesson6-public.json';
import lesson7 from '@/data/lesson7-public.json';
import { FRUITS } from '@/data/fruit-market';
import { marketOrder } from '@/lib/fruit-market-language';
import { marketTextAudio } from '@/lib/fruit-market-audio';
import { audioForMandarinText } from '@/lib/mandarin-audio';

describe('Míng World · audio y ayudas de lectura', () => {
  it('conserva cada turno de la llamada y del mercado con sus lecturas y traducciones', () => {
    for (const dialogue of [lesson6.dialogues[1], lesson7.dialogues[0]]) {
      for (const turn of dialogue.turns) {
        const id = `l${dialogue.lesson}t${turn.turn}` as LineId;
        expect(lines[id], id).toMatchObject({ zh: turn.hanzi, py: turn.pinyin, es: turn.spanish });
      }
    }
  });

  it('resuelve cada lectura a su grabación completa en el disco', () => {
    for (const [id, { zh, py, es, src }] of Object.entries(lines)) {
      const expected = id === 'buyTwo' ? marketTextAudio(zh, py)?.[0] : audioForMandarinText(zh, py);
      expect(src, id).toBe(expected);
      expect(src, id).toMatch(/^\/audio\/[a-z0-9/-]+\.mp3$/);
      expect(statSync(`public${src}`).size, id).toBeGreaterThan(1024);
      expect(es.trim(), id).not.toBe('');
    }
  });

  it('mantiene una toma propia para cada opción y conserva la grabación de cada interlocutor', () => {
    for (const { speaker, replies } of Object.values(turns)) {
      expect(lineSource(speaker, 'npc')).toBe(lines[speaker].src);
      for (const [reply] of replies) {
        const voice = readFileSync('public' + lineSource(reply, 'player'));
        expect(voice.length, reply).toBeGreaterThan(1024);
        expect(voice.equals(readFileSync('public' + lines[reply].src)), reply).toBe(false);
      }
    }
  });

  it('usa el pedido de dos jin de fresas del mercado de Míng sin agregar otras frutas', () => {
    const order = marketOrder(FRUITS.find((item) => item.id === 'strawberry')!);
    expect(lines.buyTwo).toMatchObject({ zh: order.hanzi, py: order.pinyin });
  });
});
