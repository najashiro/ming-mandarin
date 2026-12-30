import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { devNull } from 'node:os';
import { describe, expect, it } from 'vitest';
import { avatarLineSource, playerVoice } from '@/components/world/avatar-voice';
import { counter, options } from '@/components/world/checkout-lines';
import { missions } from '@/components/world/companion-missions';
import type { LineId } from '@/components/world/lines';
import { lineSource } from '@/components/world/media';
import { phrases } from '@/components/world/social';
import original from '@/docs/world-audio.json';
import extra from '@/docs/world-avatar-audio.json';

describe('Míng World · voz del avatar', () => {
  it('cubre las respuestas, la calle, ambos papeles en pareja y las tres compras con dos tomas por frase', () => {
    const players = original.clips.filter((clip) => clip.role === 'player');
    const spoken = new Set<Parameters<typeof avatarLineSource>[0]>([
      ...players.map((clip) => clip.lineId as LineId),
      ...phrases,
      ...Object.values(missions).flatMap((mission) => mission.turns.map((turn) => turn[1])),
      ...Object.values(options).flatMap(([, yes, no]) => [yes, no]),
      'pay',
    ]);
    const catalog = [...players, ...extra.clips];
    const byFile = new Map(catalog.map((clip) => ['/audio/world/' + clip.file, clip]));
    expect(byFile.size).toBe(catalog.length);
    expect(new Set(catalog.map((c) => c.id)).size).toBe(catalog.length);
    expect([0, 1, 2, 3].map(playerVoice)).toEqual(['marin', 'cedar', 'marin', 'cedar']);
    const used = new Set<string>();
    for (const key of spoken) {
      const paths = [0, 1, 2, 3].map((avatar) => avatarLineSource(key, avatar));
      expect(paths, key).toEqual([paths[0], paths[1], paths[0], paths[1]]);
      const { zh, py } = counter[key];
      const takes = paths.slice(0, 2).map((path, i) => {
        expect(byFile.get(path), path).toMatchObject({
          input: zh,
          expectedPinyin: py,
          voice: playerVoice(i),
          role: 'player',
        });
        used.add(path);
        const bytes = readFileSync('public' + path);
        expect(bytes.length, path).toBeGreaterThan(1400);
        expect(bytes.readUInt16BE(0) & 0xffe0, path).toBe(0xffe0);
        return bytes;
      });
      expect(takes[0].equals(takes[1]), key).toBe(false);
    }
    expect(used).toEqual(new Set(byFile.keys()));
    expect(used.size).toBe(new Set([...spoken].map((id) => counter[id].zh)).size * 2);
  });

  it('mantiene el saludo de los personajes y las grabaciones de la versión individual', () => {
    for (const clip of original.clips) {
      const role = clip.role === 'npc' ? 'npc' : 'player';
      expect(lineSource(clip.lineId as LineId, role)).toBe('/audio/world/' + clip.file);
    }
    for (const avatar of [0, 1, 2, 3]) {
      expect(avatarLineSource('introHello', avatar)).toBe(avatarLineSource('hi', avatar));
      expect(avatarLineSource('introHello', avatar)).not.toBe(lineSource('introHello', 'npc'));
    }
  });

  it('excluye las voces nuevas de la generación predeterminada', () => {
    const dryRun = (...args: string[]) =>
      spawnSync(process.execPath, ['scripts/generate-pronunciation-audio.mjs', '--dry-run', ...args], {
        encoding: 'utf8',
        env: { NODE_ENV: 'test', OPENAI_ENV_FILE: devNull },
      });
    const scoped = dryRun('--scope=world-avatars');
    expect(scoped.status, scoped.stderr).toBe(0);
    expect(scoped.stdout).toContain(`${extra.clips.length} existentes; 0 faltantes`);
    expect(dryRun('--only=' + extra.clips[0].id).status).toBe(1);
  });
});
