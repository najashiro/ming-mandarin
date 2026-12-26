import { describe, expect, it, vi } from 'vitest';
import {
  createLocator,
  mapHeight,
  mapWidth,
  projectPlayer,
  radarOffset,
  radarSpan,
} from '@/components/world/location';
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

  it('mantiene la flecha dentro del círculo incluso al bordear los extremos de la ciudad', () => {
    const radius = radarSpan / 2;
    let maxDistance = 0;
    for (let x = -13.1; x <= 21.12; x += 0.25) {
      for (let z = -36.65; z <= 10.1; z += 0.25) {
        if (!walkable(x, z)) continue;
        const point = projectPlayer({ x, z });
        const dx = point.x - radarOffset(point.x, mapWidth) - radius;
        const dy = point.y - radarOffset(point.y, mapHeight) - radius;
        maxDistance = Math.max(maxDistance, Math.hypot(dx, dy));
      }
    }
    expect(maxDistance).toBeLessThan(radius * 0.65);
  });

  it('convierte el giro de la cámara en rumbo y solo avisa de cambios reales', () => {
    const locator = createLocator();
    const first = locator.read();
    const listener = vi.fn();
    const stop = locator.subscribe(listener);
    locator.update(0, 8, Math.PI * 2);
    expect(locator.read()).toBe(first);
    expect(listener).not.toHaveBeenCalled();
    locator.update(0, 8, Math.PI / 2);
    expect(locator.read().heading).toBe(270);
    locator.update(8, -29, -Math.PI / 2);
    expect(locator.read()).toEqual({ x: 8, z: -29, heading: 90 });
    stop();
    locator.update(0, 0, 0);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
