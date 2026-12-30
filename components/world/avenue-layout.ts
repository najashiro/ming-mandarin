import type { PlayerPosition } from './location';

export type AvenuePlace = 'shop' | 'film' | 'arcade' | 'cafe' | 'home' | 'bike';
export const avenuePlaces = ['shop', 'cafe', 'arcade', 'film', 'bike', 'home'] as const;
export const frontage = 4.35;
export const avenueArrival = { x: -1.42, z: 12.45, heading: 173 };
export const avenueArrivals: Record<AvenuePlace, PlayerPosition> = {
  shop: { x: -3.08, z: 16.5, heading: 270 },
  cafe: { x: 3.08, z: 16.5, heading: 90 },
  arcade: { x: -3.08, z: 25.5, heading: 270 },
  film: { x: 3.08, z: 25.5, heading: 90 },
  bike: { x: -3.08, z: 34.5, heading: 270 },
  home: { x: 3.08, z: 34.5, heading: 90 },
};

// Leave the middle of each doorway open. If two players arrive before
// their position packets cross, a 0.72 m separation still leaves both
// within the interaction zone, even on the west side of the avenue.
export function avenueLanding(place: AvenuePlace, people: readonly { x: number; z: number }[]): PlayerPosition {
  const entry = avenueArrivals[place];
  const side = Math.sign(entry.x);
  for (const lateral of [3.4, 4.3]) {
    for (const offset of [0, 0.9, -0.9, 1.8, -1.8]) {
      const x = lateral * side;
      const z = entry.z + offset;
      if (avenueWalkable(x, z) && people.every((p) => Math.hypot(p.x - x, p.z - z) > 0.8)) {
        return { x, z, heading: entry.heading };
      }
    }
  }
  return entry;
}

// Dimensions shared by the world, room packets, companion finding, and map.
// Keep imports here free of WebGL code so the invitation can start quickly.
export function venueAt(x: number, z: number): AvenuePlace | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (Math.abs(x) < 2.55 || z < 12 || z >= 39 || Math.abs(x) > 11.1) return null;
  const place = avenuePlaces[Math.floor((z - 12) / 9) * 2 + Number(x > 0)];
  return Math.abs(z - avenueArrivals[place].z) < (Math.abs(x) < frontage ? 2.1 : 4.1) ? place : null;
}

export const cabinetOffsets = [-2.08, 0, 2.08] as const;
export function nearestCabinet(x: number, z: number): 0 | 1 | 2 | null {
  if (venueAt(x, z) !== 'arcade') return null;
  const depth = -x - frontage;
  if (depth < 3.47 || depth > 4.8) return null;
  for (const i of [0, 1, 2] as const) {
    if (Math.abs(z - (avenueArrivals.arcade.z - cabinetOffsets[i])) < 0.96) return i;
  }
  return null;
}

export const cinemaSeats = [4.08, 2.25].flatMap((depth, row) =>
  [-3.15, -2.25, -1.35, 1.35, 2.25, 3.15].map((offset, n) => ({
    offset,
    depth,
    label: (row === 0 ? 'A' : 'B') + (n + 1),
  })),
);

export function nearestSeat(x: number, z: number): string | null {
  if (venueAt(x, z) !== 'film') return null;
  let label: string | null = null;
  let best = Infinity;
  for (const { depth, offset, label: seat } of cinemaSeats) {
    const distance = Math.hypot(x - frontage - depth, z - avenueArrivals.film.z - offset);
    if (distance < best) {
      best = distance;
      label = seat;
    }
  }
  return label;
}

export function avenueWalkable(x: number, z: number) {
  const lateral = Math.abs(x);
  if (z > 38.82 || lateral > 10.75) return false;
  // Twin passages around the central stone pillar of the paifang.
  if (z < 12.18) return lateral > 0.58 && lateral < 3.12;
  if (lateral < 3.98) {
    if (lateral > 2.8 && [12.5, 21, 30, 38.5].some((n) => Math.abs(z - n) < 0.67)) return false;
    return true;
  }
  const place = venueAt(x, z);
  if (!place) return false;
  const d = lateral - frontage;
  const u = Math.abs(z - avenueArrivals[place].z);
  if (d < 0.55) return u < 1.45;
  if (u > 3.92 || d > 6.16) return false;
  switch (place) {
    case 'film':
      return d < 5.87 && u < 3.59 && (u < 0.75 || (Math.abs(d - 2.25) > 0.71 && Math.abs(d - 4.08) > 0.71));
    case 'arcade':
      return d < 4.72 && (u < 2.84 || d < 1.35);
    case 'shop':
      return (
        (u < 1.77 || d > 2.06) &&
        (u > 1.66 || d < 4.12) &&
        (u < 3.03 || d < 2.05 || d > 5.46) &&
        (u < 1.72 || d < 5.77)
      );
    case 'cafe':
      return (u < 1.64 || d > 3.73) && d < 4.45;
    case 'home':
      return (u < 1.91 || d < 1.75) && (u > 1.69 || d < 5.18);
    case 'bike':
      return (u < 2.2 || d < 1.12) && d < 4.75;
  }
}
