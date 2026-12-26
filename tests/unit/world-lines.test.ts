import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { devNull } from 'node:os';
import { describe, expect, it } from 'vitest';
import { errandLines } from '@/components/world/errands';
import { lines, type LineId } from '@/components/world/lines';
import { clock, hours, steps, turnAt, type Chapter, type TurnKey } from '@/components/world/mission';
import { lineSource, type Voice } from '@/components/world/media';
import directions from '@/data/directions-language.json';
import lessons123 from '@/data/lessons123-public.json';
import lesson4 from '@/data/lesson4-public.json';
import lesson5 from '@/data/lesson5-public.json';
import lesson6 from '@/data/lesson6-public.json';
import lesson7 from '@/data/lesson7-public.json';
import timeAudio from '@/data/time-audio.json';
import worldAudio from '@/docs/world-audio.json';
import { FRUITS } from '@/data/fruit-market';
import { marketOrder } from '@/lib/fruit-market-language';
import { marketTextAudio } from '@/lib/fruit-market-audio';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import { buildAcceptedTimeAnswers } from '@/lib/time-game';

const cast: Record<Chapter, string> = {
  intro: 'echo', plaza: 'shimmer', visit: 'ash', call: 'ash', market: 'coral',
  door: 'onyx', time: 'sage', directions: 'coral',
};

describe('Míng World · audio y ayudas de lectura', () => {
  it('conserva cada turno de la llamada y del mercado con sus lecturas y traducciones', () => {
    for (const dialogue of [lesson6.dialogues[1], lesson7.dialogues[0]]) {
      for (const turn of dialogue.turns) {
        const id = `l${dialogue.lesson}t${turn.turn}` as LineId;
        expect(lines[id], id).toMatchObject({ zh: turn.hanzi, py: turn.pinyin, es: turn.spanish });
      }
    }
  });

  it('verifica las líneas de las misiones contra las frases, el vocabulario y el audio de referencia', () => {
    const corpus = [lessons123, lesson4, lesson5, lesson6, lesson7]
      .flatMap((lesson) => [...lesson.phrases, ...lesson.vocabulary]);
    // These short alternatives come from the game, workbook and audio indexes.
    const alternatives = new Set(['buy', 'bargain', 'thanks', 'okay', 'buyTwo']);
    for (const [id, { zh, py, es, src }] of Object.entries(lines)) {
      expect(es.trim(), id).not.toBe('');
      if (id in errandLines) continue;
      if (!alternatives.has(id)) {
        expect(corpus.some((p) => p.hanzi === zh && p.pinyin === py && p.spanish === es), id).toBe(true);
      }
      const expected = id === 'buyTwo' ? marketTextAudio(zh, py)?.[0] : audioForMandarinText(zh, py);
      expect(src, id).toBe(expected);
      expect(src, id).toMatch(/^\/audio\/[a-z0-9/-]+\.mp3$/);
      expect(statSync(`public${src}`).size, id).toBeGreaterThan(1024);
    }
  });

  it('coteja los nueve horarios, sus respuestas y las indicaciones del campus con los datos de Míng', () => {
    expect(clock).toHaveLength(9);
    expect(hours).toHaveLength(clock.length);
    expect(new Set(hours).size).toBe(clock.length);
    const times = new Map(timeAudio.clips.map((clip) => [clip.input, clip.expectedPinyin]));
    expect(lines.askHour.py).toBe(times.get(lines.askHour.zh));
    clock.forEach((time, stage) => {
      const [h, m] = time.split(':');
      const key = hours[stage];
      const line = errandLines[key];
      expect(key).toBe(`at${Number(h) - 12}${m}`);
      expect(line.es).toBe(`Son las ${Number(h) - 12}:${m}.`);
      const expressions = buildAcceptedTimeAnswers(Number(h) - 12, Number(m));
      expect(expressions.map(({ hanzi }) => '现在' + hanzi)).toContain(line.zh);
      expect(line.py).toBe(times.get(line.zh));
      const { speaker, replies } = turnAt('time', stage);
      expect(speaker).toBe('askHour');
      expect(replies.filter(([, next]) => next === 'clockThanks')).toEqual([[key, 'clockThanks']]);
    });
    const references = [...Object.values(directions.entries), ...lesson6.phrases];
    for (const id of ['askCanteen', 'askLibrary', 'gratitude', 'canteen', 'library', 'gym', 'office'] as const) {
      const { zh, py, es } = errandLines[id];
      expect(references.some((p) => p.hanzi === zh && p.pinyin === py && p.spanish === es), id).toBe(true);
    }
  });

  it('cubre cada voz y cada opción con una toma propia en el manifiesto y en disco', () => {
    const clips = new Map(worldAudio.clips.map((clip) => [clip.file, clip]));
    const played = new Set<string>();
    expect(worldAudio.model).toBe('gpt-4o-mini-tts');
    expect(clips.size).toBe(worldAudio.clips.length);
    expect(new Set(worldAudio.clips.map((clip) => clip.id)).size).toBe(clips.size);

    function check(key: LineId, role: Voice, voice: string) {
      const file = `${role}/${key}.mp3`;
      const { zh, py, src } = lines[key];
      const url = lineSource(key, role);
      expect(url, file).toBe('/audio/world/' + file);
      expect(clips.get(file), file).toMatchObject({
        id: `world-${role}-${key}`, lineId: key, role, voice, input: zh, expectedPinyin: py,
      });
      if (played.has(file)) return;
      played.add(file);
      const data = readFileSync('public' + url);
      expect(data.length, file).toBeGreaterThan(1400);
      // MPEG frame sync or an ID3 tag. No network or audio decoder needed.
      expect(data.toString('ascii', 0, 3) === 'ID3' || (data.readUInt16BE(0) & 0xffe0) === 0xffe0, file).toBe(true);
      if (key in errandLines) expect(src).toBe(url);
      else expect(data.equals(readFileSync('public' + src)), file).toBe(false);
    }

    for (const chapter of steps) {
      const reachable = new Set<TurnKey>([chapter]);
      for (const key of reachable) {
        const stages = key === 'time' ? clock.keys() : [0];
        for (const stage of stages) {
          const { speaker, replies } = turnAt(key, stage);
          check(speaker, 'npc', cast[chapter]);
          for (const [reply, next] of replies) {
            check(reply, 'player', 'cedar');
            if (next !== 'exit' && next !== 'success') reachable.add(next);
          }
        }
      }
    }
    expect(played).toEqual(new Set(clips.keys()));
    const files = ['npc', 'player'].flatMap((role) =>
      readdirSync('public/audio/world/' + role).filter((file) => file.endsWith('.mp3')).map((file) => role + '/' + file),
    );
    expect(new Set(files)).toEqual(played);
  });

  it('solo incluye el audio del juego en la generación solicitada con --scope=world', () => {
    const dryRun = (...args: string[]) => spawnSync(process.execPath, [
      'scripts/generate-pronunciation-audio.mjs', '--dry-run', ...args,
    ], { encoding: 'utf8', env: { NODE_ENV: 'test', OPENAI_ENV_FILE: devNull } });
    const world = dryRun('--scope=world');
    expect(world.status, world.stderr).toBe(0);
    expect(world.stdout).toContain(`${worldAudio.clips.length} clips; ${worldAudio.clips.length} existentes; 0 faltantes`);
    const defaultRun = dryRun('--only=' + worldAudio.clips[0].id);
    expect(defaultRun.status).toBe(1);
    expect(defaultRun.stderr).toContain('No existe el clip solicitado');
  });

  it('usa el pedido de dos jin de fresas del mercado de Míng sin agregar otras frutas', () => {
    const order = marketOrder(FRUITS.find((item) => item.id === 'strawberry')!);
    expect(lines.buyTwo).toMatchObject({ zh: order.hanzi, py: order.pinyin });
  });
});
