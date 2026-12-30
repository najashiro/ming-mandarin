import { avenueWalkable } from './avenue-layout';
// Walkable area in metres. Slide on each wall rather than dropping a diagonal input.
export type Point = { x: number; z: number };
export const home = { x: 0, z: 8 };
export function walkable(x: number, z: number) {
  if (z > 10.1) return avenueWalkable(x, z);
  if (z <= -20.65) {
    if (x < -8.9 || z < -36.65) return false;
    const lane = Math.abs(z + 29);
    // The garden opens east of the campus onto a bridge and an octagonal pavilion.
    if (x > 8.9) {
      if (x < 10.25) return lane <= 2.48;
      if (x <= 12.42) return lane < 5.5;
      if (x < 16.99) return lane <= 1.32;
      const dx = Math.abs(x - 19);
      return dx < 2.12 && lane < 2.12 && dx + lane < 3.05;
    }
    if (z < -33.3 && Math.abs(x) > 7.35) return false; // Flower beds and ginkgos
    if (z > -23.25 && (x < -7.28 || x > 6.75)) return false;
    if (Math.abs(z + 24) < 0.8 && Math.abs(Math.abs(x) - 2.78) < 0.7) return false;
    if (Math.abs(z + 24) < 0.8 && x < -6.96) return false;
    if (x >= 4.28 && z >= -25.8 && z <= -22.56) return false; // Canteen
    if (x >= 4.28 && z > -21.32) return false; // Bicycle rack
    return true;
  }
  if (x < -3.46) return x >= -13.1 && z >= -7.82 && z <= -5.18;
  if (x > 3.43) return false;
  if (x > 2.42 && z >= -10 && z <= -6.9) return false;
  return x < 1.37 || z < -0.14 || z > 4.23;
}
export function move(p: Point, dx: number, dz: number) {
  if (walkable(p.x + dx, p.z)) p.x += dx;
  if (walkable(p.x, p.z + dz)) p.z += dz;
}
