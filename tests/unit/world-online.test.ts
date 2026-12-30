import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { lineSource } from '@/components/world/media';
import { walkable } from '@/components/world/path';
import { arrivals } from '@/components/world/places';
import {
  aliasOf,
  beside,
  capacity,
  distance,
  earshot,
  entrances,
  phrases,
  readMember,
  readPacket,
} from '@/components/world/social';

const id = 'a2345678-1234-4321-8111-123456789abc';
const identity = { name: 'Luz 李', avatar: 2, joined: 1720000000000 };
const packet = { id, ...entrances[0], busy: false, seq: 2, phrase: 'hi' };

describe('Míng World · sala de Pekín', () => {
  it('mantiene solo los datos de juego publicados y rechaza las identidades mal formadas', () => {
    expect(aliasOf('  Luz   李\u202e! ')).toBe('Luz 李');
    expect(aliasOf('abcdefghijklmn')).toBe('abcdefghijkl');
    expect(readMember(id, { ...identity, email: 'privado', achievements: 14 })).toEqual({ id, ...identity });
    for (const name of ['', 'Ana\u0000', '👤', 'Un nombre larguísimo', '<b>Ana</b>']) {
      expect(readMember(id, { ...identity, name })).toBeNull();
    }
    expect(readMember(id, { ...identity, avatar: 4 })).toBeNull();
    expect(readMember('sin-id', identity)).toBeNull();
  });

  it('no acepta texto libre, coordenadas imposibles ni datos inesperados de otros clientes', () => {
    expect(readPacket({ ...packet, url: 'private', name: 'otra persona' })).toEqual(packet);
    for (const change of [
      { x: Infinity },
      { z: NaN },
      { x: 5, z: 0 },
      { heading: 360 },
      { heading: -4 },
      { seq: -1 },
      { busy: 'sí' },
      { phrase: 'hola' },
      { phrase: '__proto__' },
      { phrase: ['hi'] },
    ])
      expect(readPacket({ ...packet, ...change })).toBeNull();
    expect(readPacket(null)).toBeNull();
  });

  it('usa exclusivamente frases disponibles con voz para emisor y oyente', () => {
    for (const phrase of phrases) {
      expect(readPacket({ ...packet, phrase })?.phrase).toBe(phrase);
      for (const voice of ['player', 'npc'] as const) {
        const source = lineSource(phrase, phrase === 'glad' ? 'npc' : voice);
        expect(existsSync('public' + source), source).toBe(true);
      }
    }
  });

  it('coloca a los ocho jugadores en puntos separados y a distancia de conversación', () => {
    expect(entrances).toHaveLength(capacity);
    for (const [i, a] of entrances.entries()) {
      expect(walkable(a.x, a.z)).toBe(true);
      for (const b of entrances.slice(i + 1)) {
        expect(distance(a, b)).toBeGreaterThan(0.9);
        expect(distance(a, b)).toBeLessThan(earshot);
      }
    }
  });

  it('permite encontrarse en cada destino, incluso en un callejón o al lado de una pared', () => {
    for (const [x, z] of Object.values(arrivals)) {
      for (const heading of [0, 90, 180, 270]) {
        const target = { x, z, heading };
        const pos = beside(target, [target]);
        expect(pos).not.toBeNull();
        if (!pos) continue;
        expect(walkable(pos.x, pos.z)).toBe(true);
        expect(distance(target, pos)).toBeLessThan(earshot);
        const theta = (pos.heading * Math.PI) / 180;
        expect(pos.x + Math.sin(theta) * distance(target, pos)).toBeCloseTo(x);
        expect(pos.z - Math.cos(theta) * distance(target, pos)).toBeCloseTo(z);
      }
    }
  });
});
