import { describe, expect, it } from 'vitest';
import { dialogueReturnPath } from '@/lib/dialogue-return';
import { vocabularyReturnPath } from '@/lib/vocabulary-return';

describe('regreso desde las tarjetas de vocabulario', () => {
  it('conserva tema, parámetros y ámbitos de las pantallas de gramática', () => {
    for (const path of [
      '/study/l7/grammar#g-l7-xiang',
      '/study/l1-l2-l3-l4-l5-l6-l7/grammar?view=study#g-l6-gei',
      '/lesson/1/grammar#g-ma',
    ]) expect(vocabularyReturnPath(path)).toBe(path);
  });

  it('mantiene el regreso de los diálogos sin ampliar su restauración de estado', () => {
    for (const path of [
      '/study/l6/dialogues#turn-DLG-L6-1-1',
      '/study/l1-l2-l3/dialogues?view=reading#turn-DLG-L2-1-2',
      '/lesson/1/dialogues#s-hello',
    ]) {
      expect(vocabularyReturnPath(path)).toBe(path);
      expect(dialogueReturnPath(path)).toBe(path);
    }
    expect(dialogueReturnPath('/study/l7/grammar#g-l7-xiang')).toBeUndefined();
  });

  it('rechaza destinos externos, esquemas y rutas que no son pantallas de estudio admitidas', () => {
    for (const path of [
      undefined, null, '',
      'https://example.com/study/l7/grammar',
      'https://ming.local/study/l7/grammar',
      '//example.com/study/l7/grammar',
      '/\\example.com/study/l7/grammar',
      'javascript:alert(1)',
      'study/l7/grammar',
      '/study/l8/grammar',
      '/study/l1-l8/grammar',
      '/study/l7/grammar/other',
      '/study/l7/games/grammar',
      '/lesson/2/grammar',
      '/study/l7/vocabulary',
      '/admin/content#grammar',
      '/study/l7/grammar/../../admin',
    ]) expect(vocabularyReturnPath(path), String(path)).toBeUndefined();
  });
});
