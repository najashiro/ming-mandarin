import { afterEach, describe, expect, it, vi } from 'vitest';
import { readWorkbookHistory, rememberWorkbookAnswer, WORKBOOK_HISTORY_KEY } from '@/lib/workbook-history';
import { workbookCounts } from '@/lib/workbook-session';
import { getWorkbookQuestions } from '@/lib/workbook-games';

afterEach(() => vi.unstubAllGlobals());

describe('memoria local y cantidades', () => {
  it('solo ofrece cantidades que pueden cumplirse sin duplicar preguntas', () => {
    expect(workbookCounts(getWorkbookQuestions('l1'), 'all')).toEqual([5]);
    expect(workbookCounts(getWorkbookQuestions('l5'), 'all')).toEqual([5, 10, 15]);
    expect(workbookCounts([], 'all')).toEqual([]);
    expect(workbookCounts(getWorkbookQuestions('l1').slice(0, 3), 'order')).toEqual([3]);
  });
  it('persiste el resultado y filtra registros corruptos', () => {
    let saved = '{}';
    vi.stubGlobal('window', { localStorage: {
      getItem: () => saved,
      setItem: (key: string, value: string) => { expect(key).toBe(WORKBOOK_HISTORY_KEY); saved = value; },
    } });
    const history = rememberWorkbookAnswer({}, 'a', false, 100);
    expect(readWorkbookHistory()).toEqual(history);
    rememberWorkbookAnswer(history, 'a', true, 200);
    expect(readWorkbookHistory()).toEqual({ a: { correct: true, lastSeen: 200 } });
    saved = '{"a":{"correct":true,"lastSeen":200},"bad":{"lastSeen":"yesterday"},"empty":null}';
    expect(readWorkbookHistory()).toEqual({ a: { correct: true, lastSeen: 200 } });
    saved = '{broken';
    expect(readWorkbookHistory()).toEqual({});
  });
  it('sigue funcionando si el navegador bloquea el almacenamiento', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('blocked'); } });
    expect(readWorkbookHistory()).toEqual({});
    expect(rememberWorkbookAnswer({}, 'a', true, 123)).toEqual({ a: { correct: true, lastSeen: 123 } });
  });
});
