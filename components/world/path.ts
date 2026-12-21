// Walkable area in metres. Slide on each wall rather than dropping a diagonal input.
export type Point = { x: number; z: number };
export const home = { x: 0, z: 8 };
export function walkable(x: number, z: number) {
  if (x < -3.46) return x >= -13.1 && z >= -7.82 && z <= -5.18;
  if (x > 3.43 || z < -19 || z > 10.1) return false;
  return x < 1.37 || z < -0.14 || z > 4.23;
}
export function move(p: Point, dx: number, dz: number) {
  if (walkable(p.x + dx, p.z)) p.x += dx;
  if (walkable(p.x, p.z + dz)) p.z += dz;
}
