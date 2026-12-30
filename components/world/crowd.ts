import { move, walkable, type Point } from './path';
import { neighbours, residents } from './places';
export const fixedPeople: Point[] = neighbours.map((key) => ({ x: residents[key][0], z: residents[key][1] }));
/** Move the active body out of an occupied footprint, sliding along people and walls. */
export function separate(body: Point, other: Point, radius: number, bias = 1) {
  const dx = body.x - other.x,
    dz = body.z - other.z;
  if (Math.abs(dx) > radius || Math.abs(dz) > radius) return;
  const dist = Math.hypot(dx, dz);
  if (dist >= radius) return;
  const angle = dist < 0.001 ? (bias * Math.PI) / 2 : Math.atan2(dx, dz);
  for (const offset of [0, 0.32, -0.32, 0.67, -0.67, 1, -1, 1.45, -1.45, Math.PI]) {
    const x = other.x + Math.sin(angle + offset * bias) * radius,
      z = other.z + Math.cos(angle + offset * bias) * radius;
    if (walkable(x, z)) {
      body.x = x;
      body.z = z;
      return;
    }
  }
}
export function moveAmongPeople(body: Point, dx: number, dz: number, others: readonly Point[]) {
  const startX = body.x,
    startZ = body.z;
  move(body, dx, dz);
  for (const person of fixedPeople) separate(body, person, 0.79);
  for (const person of others) separate(body, person, 0.72);
  return Math.hypot(body.x - startX, body.z - startZ);
}
export function trail(p: Point, sin: number, cos: number, distance: number) {
  let safe = 0;
  for (let n = 0.1; n <= distance; n += 0.1) {
    const x = p.x + sin * n,
      z = p.z + cos * n;
    if (
      !walkable(x, z) ||
      !walkable(x + 0.12 * cos, z - 0.12 * sin) ||
      !walkable(x - 0.12 * cos, z + 0.12 * sin)
    )
      break;
    safe = n;
  }
  return safe;
}
