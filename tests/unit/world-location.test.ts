import { describe, expect, it } from 'vitest';
import { mapHeight, mapWidth, playerPosition, projectPlayer } from '@/components/world/location';
import { home, walkable } from '@/components/world/path';

describe('Míng World · ubicación en Pekín', () => {
  it('sitúa los cruces y las dos calles laterales en el mismo plano que el recorrido', () => {
    expect(projectPlayer(home)).toEqual({ x: 187, y: 312 });
    expect(projectPlayer({ x: 0, z: 2 })).toEqual({ x: 187, y: 250 });
    expect(projectPlayer({ x: 0, z: -6.5 })).toEqual({ x: 187, y: 211 });
    expect(projectPlayer({ x: -12.8, z: -6.5 })).toEqual({ x: 80, y: 211 });
    expect(projectPlayer({ x: 0, z: -14.5 })).toEqual({ x: 187, y: 161 });
    expect(projectPlayer({ x: 0, z: -29 })).toEqual({ x: 187, y: 97 });
    expect(projectPlayer({ x: 19, z: -29 })).toEqual({ x: 339, y: 72 });
  });

  it('deja espacio para la flecha en los extremos del plano', () => {
    let margin = Infinity;
    for (let x = -13.1; x <= 21.12; x += 0.25) {
      for (let z = -36.65; z <= 10.1; z += 0.25) {
        if (!walkable(x, z)) continue;
        const point = projectPlayer({ x, z });
        margin = Math.min(margin, point.x, mapWidth - point.x, point.y, mapHeight - point.y);
      }
    }
    expect(margin).toBeGreaterThan(30);
  });

  it('conserva las coordenadas y el rumbo de cuando se abrió el mapa', () => {
    const player = { ...home };
    const position = playerPosition(player, 2 * Math.PI);
    Object.assign(player, { x: 8, z: -29 });
    expect(position).toEqual({ x: 0, z: 8, heading: 0 });
    expect(playerPosition(player, Math.PI / 2).heading).toBe(270);
    expect(playerPosition(player, -Math.PI / 2)).toEqual({ x: 8, z: -29, heading: 90 });
  });
});
