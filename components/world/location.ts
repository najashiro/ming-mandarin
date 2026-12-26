import { home, type Point } from './path';

export const mapWidth = 432;
export const mapHeight = 360;
export const radarSpan = 188;

// The illustrated street shortens the campus and stretches the market. Anchor
// its crossings to the same Z coordinates as the places in the 3D world.
const crossings = [
  [-37, 33],
  [-29, 97],
  [-21, 120],
  [-14.5, 161],
  [-6.5, 211],
  [2, 250],
  [8, 312],
  [10.1, 326],
] as const;

export function projectPlayer({ x, z }: Point) {
  let row = 1;
  while (row < crossings.length - 1 && z > crossings[row][0]) row++;
  const [start, top] = crossings[row - 1];
  const [end, bottom] = crossings[row];
  const y = top + ((z - start) / (end - start)) * (bottom - top);

  // Keep the main road narrow, opening out into the courtyard and the hutong.
  const streetX = x < -3.5 ? -14 + (x + 3.5) * 10 : x * 4;
  const campus = Math.min(1, Math.max(0, (-z - 19) / 5));
  const bridge = Math.min(1, Math.max(0, (x - 11) / 8));
  return { x: 187 + streetX + (x * 8 - streetX) * campus, y: y - 25 * bridge };
}

export function radarOffset(value: number, extent: number) {
  return Math.min(extent - radarSpan, Math.max(0, value - radarSpan / 2));
}

// Only the visible map subscribes. A stationary character (including a paused
// scene) must not schedule renders, and each game instance owns its position.
export function createLocator() {
  const listeners = new Set<() => void>();
  let position = { ...home, heading: 0 };
  return {
    read: () => position,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update(x: number, z: number, yaw: number) {
      // Three.js looks down -Z at yaw 0. Compass bearings grow clockwise.
      const heading = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
      if (position.x === x && position.z === z && position.heading === heading) return;
      position = { x, z, heading };
      listeners.forEach((listener) => listener());
    },
  };
}

export type Locator = ReturnType<typeof createLocator>;
